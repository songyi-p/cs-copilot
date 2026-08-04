import axios from "axios";
import { signOut } from "next-auth/react";
import { z } from "zod";
import {
  aiSuggestionSchema,
  type AiSuggestion,
  type AiReq,
} from "@/utils/schemas";
import type {
  Agent,
  ApproveTicketInput,
  MutationResult,
  Order,
  PolicySearchResult,
  SaveDraftInput,
  Ticket,
  TicketDetailData,
  TicketListData,
  TransferTicketInput,
} from "@/utils/types";

const errorResponseSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
});

const aiStreamEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("draft_delta"), delta: z.string() }),
  z.object({ type: z.literal("result"), suggestion: z.unknown() }),
  z.object({ type: z.literal("error"), message: z.string().trim().min(1) }),
]);

type AiStreamEvent = z.infer<typeof aiStreamEventSchema>;

const assertTicketId: (value: unknown) => asserts value is string = (value) => {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value !== value.trim() ||
    value.length > 100
  ) {
    throw new RequestError("티켓 식별자가 올바르지 않습니다.", "INVALID_TICKET_ID");
  }
};

export class RequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "RequestError";
  }
}

const apiClient = axios.create({
  headers: { "Content-Type": "application/json" },
  timeout: 100_000,
});

let isRedirectingToLogin = false;

const redirectToLogin = () => {
  if (typeof window === "undefined" || isRedirectingToLogin) return;

  isRedirectingToLogin = true;
  void signOut({ redirectTo: "/" }).catch(() => {
    window.location.replace("/");
  });
};

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      redirectToLogin();
    }

    return Promise.reject(error);
  }
);

const toRequestError = (error: unknown, fallback: string) => {
  if (axios.isCancel(error)) return error;
  if (axios.isAxiosError(error)) {
    const parsedError = errorResponseSchema.safeParse(error.response?.data);
    const message = parsedError.success ? parsedError.data.error : fallback;
    const code = parsedError.success
      ? parsedError.data.code ?? "REQUEST_FAILED"
      : "REQUEST_FAILED";

    return new RequestError(
      message,
      code,
      { cause: error },
    );
  }

  return error instanceof Error
    ? error
    : new RequestError(fallback, "UNKNOWN_REQUEST_ERROR", { cause: error });
};

export const buildAiReq = (
  ticket: Ticket,
  order: Order | undefined,
  policies: PolicySearchResult[]
): AiReq => ({
  inquiryTitle: ticket.title,
  inquiryContent: ticket.inquiry,
  ticketCategory: ticket.category,
  order: order
    ? {
        orderId: order.orderId,
        productName: order.productName,
        orderStatus: order.orderStatus,
        orderedAt: order.orderedAt,
        deliveryExpectedAt: order.deliveryExpectedAt,
        deliveredAt: order.deliveredAt,
        paymentAmount: order.paymentAmount,
      }
    : null,
  policies: policies.map(({ policyId, section, content }) => ({
    policyId,
    section,
    content,
  })),
});

const parseAiStreamEvent = (line: string): AiStreamEvent => {
  let event: unknown;
  try {
    event = JSON.parse(line);
  } catch (error) {
    throw new RequestError(
      "AI 제안 스트림의 JSON 형식이 올바르지 않습니다.",
      "INVALID_STREAM_JSON",
      { cause: error },
    );
  }

  const parsedEvent = aiStreamEventSchema.safeParse(event);
  if (!parsedEvent.success) {
    throw new RequestError(
      "AI 제안 스트림 이벤트 형식이 올바르지 않습니다.",
      "INVALID_STREAM_EVENT",
    );
  }
  return parsedEvent.data;
};

const consumeAiStreamLine = (
  line: string,
  onTextDelta?: (delta: string) => void,
): AiSuggestion | undefined => {
  if (!line.trim()) return undefined;

  const event = parseAiStreamEvent(line);
  if (event.type === "draft_delta") {
    if (event.delta) onTextDelta?.(event.delta);
    return undefined;
  }
  if (event.type === "result") {
    return aiSuggestionSchema.parse(event.suggestion);
  }

  throw new RequestError(event.message, "AI_STREAM_ERROR");
};

const readAiSuggestionStream = async (
  body: ReadableStream<Uint8Array>,
  onTextDelta?: (delta: string) => void,
): Promise<AiSuggestion> => {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let suggestion: AiSuggestion | undefined;
  let streamCompleted = false;
  let streamError: unknown;

  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        suggestion = consumeAiStreamLine(line, onTextDelta) ?? suggestion;
      }
      if (!done) continue;

      suggestion = consumeAiStreamLine(buffer, onTextDelta) ?? suggestion;
      streamCompleted = true;
      break;
    }

    if (!suggestion) {
      throw new RequestError("AI 제안 결과 이벤트가 없습니다.", "MISSING_RESULT_EVENT");
    }
    return suggestion;
  } catch (error) {
    streamError = error;
    throw error;
  } finally {
    if (!streamCompleted) {
      try {
        await reader.cancel();
      } catch (cancelError) {
        if (!streamError) {
          throw new RequestError(
            "AI 제안 스트림을 정리하지 못했습니다.",
            "STREAM_CLEANUP_FAILED",
            { cause: cancelError },
          );
        }
        console.warn("[ai-suggestion] response stream cleanup failed", cancelError);
      }
    }
    reader.releaseLock();
  }
};

export const getAiSuggestion = async (
  ticketId: string,
  signal?: AbortSignal,
  onTextDelta?: (delta: string) => void,
): Promise<AiSuggestion> => {
  assertTicketId(ticketId);

  try {
    const response = await fetch("/api/ai-suggestion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId }),
      signal,
    });

    if (response.status === 401) {
      redirectToLogin();
      throw new RequestError("로그인이 필요합니다.", "UNAUTHORIZED");
    }

    if (!response.ok) {
      throw new RequestError(
        "AI 제안을 생성하지 못했습니다.",
        `AI_REQUEST_HTTP_${response.status}`,
      );
    }
    if (!response.body) {
      throw new RequestError("AI 제안 응답 본문이 없습니다.", "EMPTY_RESPONSE_BODY");
    }
    return await readAiSuggestionStream(response.body, onTextDelta);
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      throw new RequestError("AI 제안 응답 형식이 올바르지 않습니다.", "INVALID_AI_RESPONSE", {
        cause: error,
      });
    }

    throw toRequestError(error, "AI 제안을 생성하지 못했습니다.");
  }
};

export const getTickets = async (signal?: AbortSignal): Promise<TicketListData> => {
  try {
    const res = await apiClient.get<TicketListData>("/api/tickets", { signal });
    return res.data;
  } catch (error) {
    throw toRequestError(error, "문의 목록을 불러오지 못했습니다.");
  }
};

export const getTicketDetail = async (
  ticketId: string,
  signal?: AbortSignal
): Promise<TicketDetailData> => {
  try {
    assertTicketId(ticketId);
    const res = await apiClient.get<TicketDetailData>(`/api/tickets/${encodeURIComponent(ticketId)}`, {
      signal,
    });
    return res.data;
  } catch (error) {
    throw toRequestError(error, "문의 상세 정보를 불러오지 못했습니다.");
  }
};

export const getAgents = async (signal?: AbortSignal): Promise<Agent[]> => {
  try {
    const res = await apiClient.get<{ agents: Agent[] }>("/api/agents", { signal });
    return res.data.agents;
  } catch (error) {
    throw toRequestError(error, "상담사 목록을 불러오지 못했습니다.");
  }
};

export const saveTicketDraft = async (
  ticketId: string,
  input: SaveDraftInput
): Promise<MutationResult> => {
  try {
    assertTicketId(ticketId);
    const res = await apiClient.put<MutationResult>(
      `/api/tickets/${encodeURIComponent(ticketId)}/draft`,
      input
    );
    return res.data;
  } catch (error) {
    throw toRequestError(error, "답변 초안을 저장하지 못했습니다.");
  }
};

export const approveTicketResponse = async (
  ticketId: string,
  input: ApproveTicketInput
): Promise<MutationResult> => {
  try {
    assertTicketId(ticketId);
    const res = await apiClient.post<MutationResult>(
      `/api/tickets/${encodeURIComponent(ticketId)}/approve`,
      input
    );
    return res.data;
  } catch (error) {
    throw toRequestError(error, "답변을 승인하지 못했습니다.");
  }
};

export const transferTicketToAgent = async (
  ticketId: string,
  input: TransferTicketInput
): Promise<MutationResult> => {
  try {
    assertTicketId(ticketId);
    const res = await apiClient.post<MutationResult>(
      `/api/tickets/${encodeURIComponent(ticketId)}/transfer`,
      input
    );
    return res.data;
  } catch (error) {
    throw toRequestError(error, "티켓을 이관하지 못했습니다.");
  }
};
