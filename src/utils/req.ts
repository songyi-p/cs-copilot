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
    return new Error(parsedError.success ? parsedError.data.error : fallback);
  }

  return error instanceof Error ? error : new Error(fallback);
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

export const getAiSuggestion = async (
  ticketId: string,
  signal?: AbortSignal,
  onTextDelta?: (delta: string) => void,
): Promise<AiSuggestion> => {
  try {
    const response = await fetch("/api/ai-suggestion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId }),
      signal,
    });

    if (response.status === 401) {
      redirectToLogin();
      throw new Error("로그인이 필요합니다.");
    }

    if (!response.ok || !response.body) throw new Error("AI 제안을 생성하지 못했습니다.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let suggestion: AiSuggestion | undefined;
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line) as { type: string; delta?: string; suggestion?: unknown; message?: string };
        if (event.type === "draft_delta" && event.delta) onTextDelta?.(event.delta);
        if (event.type === "result") suggestion = aiSuggestionSchema.parse(event.suggestion);
        if (event.type === "error") throw new Error(event.message);
      }
      if (done) break;
    }
    if (!suggestion) throw new Error("AI 제안을 생성하지 못했습니다.");
    return suggestion;
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      throw new Error("AI 제안 응답 형식이 올바르지 않습니다.");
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
    const res = await apiClient.get<TicketDetailData>(`/api/tickets/${ticketId}`, {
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
    const res = await apiClient.put<MutationResult>(
      `/api/tickets/${ticketId}/draft`,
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
    const res = await apiClient.post<MutationResult>(
      `/api/tickets/${ticketId}/approve`,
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
    const res = await apiClient.post<MutationResult>(
      `/api/tickets/${ticketId}/transfer`,
      input
    );
    return res.data;
  } catch (error) {
    throw toRequestError(error, "티켓을 이관하지 못했습니다.");
  }
};
