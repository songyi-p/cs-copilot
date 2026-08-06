import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { ZodError } from "zod";
import { fulfillmentStatusLabel, orderStatusLabel } from "@/utils/constants";
import {
  MAX_MISSING_INFO,
  MAX_POLICY_REASON_LEN,
  MAX_POLICY_REFS,
  MAX_REPLY_LEN,
  MAX_SCORE_REASON_LEN,
  aiOutputSchema,
  aiReqSchema,
  parseAiOutput,
  type AiReq,
  type AiSuggestion,
  type OrderContext,
  type OrderFacts,
  type PolicyContext,
} from "@/utils/schemas";

const DEFAULT_MODEL = "gpt-5.4-nano";
const PROMPT_CACHE_KEY = "cs-copilot-ai-suggestion-v7";

const systemPrompt = `당신은 쇼핑몰 고객센터 담당자를 돕는 AI 코파일럿입니다. 제공된 고객 문의, 주문 정보, 정책 섹션만 근거로 고객 답변 초안과 다음 처리안을 제안하세요. 정책 조건과 주문 사실을 대조하고, 판단에 부족한 정보를 구체적으로 밝히세요.

안전 원칙:
- 입력에 없는 고객 정보, 재고, 배송 추적, 증빙 결과, 정책을 추측하지 마세요.
- customerFacts는 상담 시스템이 이미 확보한 고객 정보의 존재 여부입니다. customerIdentified가 true이면 고객을 특정하기 위한 이름·연락처를 다시 요청하지 마세요.
- customerFacts에서 available이 true인 이름·연락처·이메일·배송지는 고객에게 다시 요청하거나 missingInformation에 포함하지 마세요. 실제 개인정보 값은 추측하지 마세요.
- 주문의 fulfillment를 출고 판단의 기준으로 사용하세요. isBeforeShipment가 true이면 출고 여부를 다시 확인해 달라고 요청하지 마세요.
- 환불·취소·교환·쿠폰 지급이 승인 또는 실행된 것처럼 말하지 마세요.
- 영문 상태 코드·JSON 필드명 대신 자연스러운 한국어 업무 표현을 사용하세요.
- policyReferences는 실제 사용한 전달 정책의 policyId·section을 그대로 복사해 최대 ${MAX_POLICY_REFS}개 작성하고, reason은 한 문장 ${MAX_POLICY_REASON_LEN}자 이내로 작성하세요.

recommendedAction: 환불 조건=REFUND_REVIEW, 지연 쿠폰=DELAY_COUPON, 교환=EXCHANGE_REVIEW, 반품=RETURN_REVIEW, 불량·오배송 증빙=DEFECT_EVIDENCE_REQUEST, 출고 전 취소=CANCELLATION_REQUEST, 주문 변경·합배송=ORDER_CHANGE_CHECK, 배송지 변경=ADDRESS_CHANGE_CHECK, 배송 추적·완료 미수령=DELIVERY_TRACE, 환불 기간=REFUND_STATUS_NOTICE, 반품·교환비=RETURN_FEE_NOTICE, 회원 혜택=MEMBERSHIP_GUIDE, 적용 정책이 없거나 상충해 담당자 판단 없이는 안전한 다음 단계를 정할 수 없음=ESCALATE.

confidenceScore: 1=적용 정책이 없거나 상충하고 핵심 사실도 부족해 안전한 다음 단계를 정할 수 없음, 2=관련 정책은 있으나 핵심 사실이 부족해 담당자 판단 또는 이관 필요, 3=정책과 다음 단계는 식별했지만 사진·재고·택배·출고 확인 필요, 4=정책과 사실이 충분하나 실제 승인 필요, 5=추가 확인 없이 정확한 안내 가능.

출력: replyDraft는 정중한 한국어 ${MAX_REPLY_LEN}자 이내, confidenceReason은 한 문장 ${MAX_SCORE_REASON_LEN}자 이내, missingInformation은 실제 필요한 항목만 최대 ${MAX_MISSING_INFO}개(없으면 빈 배열)로 작성하세요. 정책 근거가 없으면 confidenceScore="1", recommendedAction="ESCALATE". confidenceScore는 "1"~"5" 문자열로 반환하세요.`;

const MS_PER_DAY = 24 * 60 * 60 * 1_000;

const startOfUtcDay = (value: string | Date) => {
  if (
    (typeof value !== "string" && !(value instanceof Date)) ||
    (typeof value === "string" && !value.trim())
  ) {
    throw new RangeError(`날짜 값이 올바르지 않습니다: ${String(value)}`);
  }

  const date = typeof value === "string" ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : value;
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`날짜 값이 올바르지 않습니다: ${String(value)}`);
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

const elapsedCalendarDays = (from: string, to: Date) =>
  Math.max(0, Math.floor((startOfUtcDay(to) - startOfUtcDay(from)) / MS_PER_DAY));

export const deriveOrderFacts = (
  order: OrderContext,
  evaluatedAt = new Date()
): OrderFacts => {
  if (!order || typeof order !== "object") {
    throw new TypeError("주문 정보가 올바르지 않습니다.");
  }
  if (!(evaluatedAt instanceof Date) || Number.isNaN(evaluatedAt.getTime())) {
    throw new RangeError("AI 판단 기준일이 올바르지 않습니다.");
  }

  return {
    ...order,
    evaluatedAt: evaluatedAt.toISOString(),
    daysPastDeliveryExpected: order.deliveryExpectedAt
      ? elapsedCalendarDays(order.deliveryExpectedAt, evaluatedAt)
      : null,
    daysSinceDelivered: order.deliveredAt
      ? elapsedCalendarDays(order.deliveredAt, evaluatedAt)
      : null,
    fulfillment: order.fulfillment
      ? {
          ...order.fulfillment,
          isBeforeShipment:
            order.fulfillment.fulfillmentStatus === "UNFULFILLED" ||
            order.fulfillment.fulfillmentStatus === "PROCESSING",
          hasShipped:
            order.fulfillment.fulfillmentStatus === "SHIPPED" ||
            order.fulfillment.fulfillmentStatus === "DELIVERED" ||
            order.fulfillment.fulfillmentStatus === "RETURNED",
        }
      : null,
  };
};

export const buildAiContext = (
  req: AiReq,
  evaluatedAt = new Date()
) => {
  const order = req.order ? deriveOrderFacts(req.order, evaluatedAt) : null;

  return {
    inquiry: {
      title: req.inquiryTitle,
      content: req.inquiryContent,
      category: req.ticketCategory,
    },
    customerFacts: req.customerFacts,
    order: order
      ? {
          ...order,
          orderStatus: orderStatusLabel[order.orderStatus] ?? order.orderStatus,
          fulfillment: order.fulfillment
            ? {
                ...order.fulfillment,
                fulfillmentStatus:
                  fulfillmentStatusLabel[order.fulfillment.fulfillmentStatus] ??
                  order.fulfillment.fulfillmentStatus,
              }
            : null,
        }
      : null,
    policies: req.policies,
  };
};

class AiSuggestionError extends Error {
  constructor(
    message: string,
    readonly code: "CONFIGURATION" | "PROVIDER" | "INVALID_RESPONSE",
    readonly reason:
      | "MISSING_API_KEY"
      | "PROVIDER_REQUEST"
      | "EMPTY_OUTPUT"
      | "SCHEMA_VALIDATION"
      | "INVALID_POLICY_REFERENCE",
    readonly upstreamStatus?: number
  ) {
    super(message);
    this.name = "AiSuggestionError";
  }
}

export const parseAiReq = (value: unknown): AiReq => aiReqSchema.parse(value);

const normalizePolicyRef = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLocaleLowerCase("ko-KR");

const capConfidenceScore = (
  score: AiSuggestion["confidenceScore"],
  maximum: AiSuggestion["confidenceScore"],
) => Math.min(score, maximum) as AiSuggestion["confidenceScore"];

const resolveConfidenceScore = (
  suggestion: AiSuggestion,
  hasReferences: boolean,
  hasMissingInformation: boolean,
  reviewRequired: boolean,
): AiSuggestion["confidenceScore"] => {
  if (!hasReferences) return 1;
  if (suggestion.recommendedAction === "ESCALATE") {
    return capConfidenceScore(suggestion.confidenceScore, 2);
  }
  if (hasMissingInformation) {
    return capConfidenceScore(suggestion.confidenceScore, 3);
  }
  if (reviewRequired) {
    return capConfidenceScore(suggestion.confidenceScore, 4);
  }
  return suggestion.confidenceScore;
};

export const validateSuggestion = (
  suggestion: AiSuggestion,
  policies: PolicyContext[]
) => {
  const policyReferences = suggestion.policyReferences
    .flatMap((reference) => {
      const suppliedPolicy = policies.find(
        (policy) =>
          normalizePolicyRef(policy.policyId) === normalizePolicyRef(reference.policyId) &&
          normalizePolicyRef(policy.section) === normalizePolicyRef(reference.section)
      );

      return suppliedPolicy
        ? [{ ...reference, policyId: suppliedPolicy.policyId, section: suppliedPolicy.section }]
        : [];
    })
    .filter(
      (reference, index, references) =>
        references.findIndex(
          (candidate) =>
            candidate.policyId === reference.policyId && candidate.section === reference.section
        ) === index
    );

  const hasReferences = policyReferences.length > 0;
  const hasMissingInformation = suggestion.missingInformation.length > 0;
  const isInformationOnlyAction =
    suggestion.recommendedAction === "REFUND_STATUS_NOTICE" ||
    suggestion.recommendedAction === "RETURN_FEE_NOTICE" ||
    suggestion.recommendedAction === "MEMBERSHIP_GUIDE";
  const reviewRequired =
    !hasReferences || hasMissingInformation || !isInformationOnlyAction;
  const confidenceScore = resolveConfidenceScore(
    suggestion,
    hasReferences,
    hasMissingInformation,
    reviewRequired,
  );
  const shouldEscalate = !hasReferences || confidenceScore === 1;

  return {
    ...suggestion,
    policyReferences,
    confidenceScore,
    recommendedAction: shouldEscalate ? "ESCALATE" : suggestion.recommendedAction,
    reviewRequired,
  } satisfies AiSuggestion;
};

export const requestAiSuggestion = async (
  req: AiReq,
  requestId?: string,
): Promise<AiSuggestion> => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AiSuggestionError(
      "OPENAI_API_KEY is not configured.",
      "CONFIGURATION",
      "MISSING_API_KEY"
    );
  }

  const openai = new OpenAI({
    apiKey,
    timeout: 30_000,
    maxRetries: 2,
  });
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  const startedAt = Date.now();

  try {
    const response = await openai.responses.parse({
      model,
      store: false,
      prompt_cache_key: PROMPT_CACHE_KEY,
      input: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(buildAiContext(req)) },
      ],
      text: {
        verbosity: "low",
        format: zodTextFormat(aiOutputSchema, "cs_copilot_suggestion"),
      },
    });

    if (!response.output_parsed) {
      throw new AiSuggestionError(
        "The AI returned no parsed output.",
        "INVALID_RESPONSE",
        "EMPTY_OUTPUT"
      );
    }

    const suggestion = parseAiOutput(response.output_parsed);
    console.info("[ai-suggestion] completed", {
      requestId,
      durationMs: Date.now() - startedAt,
      model,
      serviceTier: response.service_tier,
      inquiryChars: req.inquiryTitle.length + req.inquiryContent.length,
      policyCount: req.policies.length,
      policyChars: req.policies.reduce((total, policy) => total + policy.content.length, 0),
      inputTokens: response.usage?.input_tokens,
      cachedInputTokens: response.usage?.input_tokens_details.cached_tokens,
      outputTokens: response.usage?.output_tokens,
      reasoningTokens: response.usage?.output_tokens_details.reasoning_tokens,
    });
    return validateSuggestion(suggestion, req.policies);
  } catch (error: unknown) {
    if (error instanceof AiSuggestionError) throw error;
    if (error instanceof ZodError) {
      throw new AiSuggestionError(
        "The AI response failed schema validation.",
        "INVALID_RESPONSE",
        "SCHEMA_VALIDATION"
      );
    }
    const upstreamStatus =
      typeof error === "object" && error !== null && "status" in error
        ? Number(error.status) || undefined
        : undefined;
    throw new AiSuggestionError(
      error instanceof Error ? error.message : "The AI request failed.",
      "PROVIDER",
      "PROVIDER_REQUEST",
      upstreamStatus
    );
  }
};

export const streamAiSuggestion = async (
  req: AiReq,
  onTextDelta: (delta: string) => void,
  requestId?: string,
  signal?: AbortSignal,
): Promise<AiSuggestion> => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new AiSuggestionError("OPENAI_API_KEY is not configured.", "CONFIGURATION", "MISSING_API_KEY");

  const startedAt = Date.now();
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  const openai = new OpenAI({ apiKey, timeout: 30_000, maxRetries: 2 });
  try {
    const stream = openai.responses.stream({
      model,
      store: false,
      prompt_cache_key: PROMPT_CACHE_KEY,
      input: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(buildAiContext(req)) },
      ],
      text: { verbosity: "low", format: zodTextFormat(aiOutputSchema, "cs_copilot_suggestion") },
    });
    const abortStream = () => stream.abort();
    if (signal?.aborted) abortStream();
    else signal?.addEventListener("abort", abortStream, { once: true });
    let streamCompleted = false;
    try {
      stream.on("response.output_text.delta", (event) => onTextDelta(event.delta));
      const response = await stream.finalResponse();
      streamCompleted = true;
      if (!response.output_parsed) throw new AiSuggestionError("The AI returned no parsed output.", "INVALID_RESPONSE", "EMPTY_OUTPUT");
      const suggestion = validateSuggestion(parseAiOutput(response.output_parsed), req.policies);
      console.info("[ai-suggestion] stream-completed", { requestId, durationMs: Date.now() - startedAt, model, inputTokens: response.usage?.input_tokens, outputTokens: response.usage?.output_tokens });
      return suggestion;
    } finally {
      if (!streamCompleted) stream.abort();
      signal?.removeEventListener("abort", abortStream);
    }
  } catch (error: unknown) {
    if (error instanceof AiSuggestionError) throw error;
    throw new AiSuggestionError(error instanceof Error ? error.message : "The AI request failed.", "PROVIDER", "PROVIDER_REQUEST");
  }
};

export const getAiErrorStatus = (error: unknown) => {
  if (error instanceof AiSuggestionError && error.code === "CONFIGURATION") return 503;
  if (error instanceof AiSuggestionError) return 502;
  return 500;
};

export const getAiDiagnostics = (error: unknown) => {
  if (error instanceof AiSuggestionError) {
    return {
      code: error.code,
      reason: error.reason,
      upstreamStatus: error.upstreamStatus,
    };
  }

  return { code: "UNKNOWN", reason: "UNEXPECTED_ERROR" };
};
