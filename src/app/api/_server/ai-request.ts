import { getAiTicketContext } from "../_server/ticket-service";
import { searchPolicies } from "../_server/policy-search";
import type { CurrentAgent } from "../_server/current-agent";
import { aiReqSchema } from "@/utils/schemas";
import type { AiReq } from "@/utils/schemas";

export async function buildAiRequest(
  ticketId: string,
  agent: CurrentAgent,
  requestId?: string,
): Promise<AiReq> {
  const startedAt = performance.now();
  const ticketStartedAt = performance.now();
  const context = await getAiTicketContext(ticketId, agent);
  const ticketMs = Math.round(performance.now() - ticketStartedAt);
  const policySearchStartedAt = performance.now();
  const policies = await searchPolicies({
    title: context.inquiryTitle,
    inquiry: context.inquiryContent,
    ticketCategory: context.ticketCategory,
    orderStatus: context.order?.orderStatus,
    requestId,
  });
  const policySearchMs = Math.round(performance.now() - policySearchStartedAt);

  console.info("[ai-suggestion] request-context", {
    requestId,
    ticketMs,
    policySearchMs,
    policyCount: policies.length,
    policyChars: policies.reduce((total, policy) => total + policy.content.length, 0),
    totalMs: Math.round(performance.now() - startedAt),
  });

  return aiReqSchema.parse({
    ...context,
    policies: policies.map(({ policyId, section, content }) => ({ policyId, section, content })),
  });
}
