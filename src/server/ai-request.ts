import { getTicketDetail } from "@/server/ticket-service";
import { searchPolicies } from "@/server/policy-search";
import type { CurrentAgent } from "@/server/current-agent";
import type { AiReq } from "@/utils/types";

export async function buildAiRequest(
  ticketId: string,
  agent: CurrentAgent,
  requestId?: string,
): Promise<AiReq> {
  const startedAt = performance.now();
  const ticketStartedAt = performance.now();
  const detail = await getTicketDetail(ticketId, agent);
  const ticketMs = Math.round(performance.now() - ticketStartedAt);
  const policySearchStartedAt = performance.now();
  const policies = await searchPolicies({
    title: detail.ticket.title,
    inquiry: detail.ticket.inquiry,
    ticketCategory: detail.ticket.category,
    orderStatus: detail.order?.orderStatus,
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

  return {
    inquiryTitle: detail.ticket.title,
    inquiryContent: detail.ticket.inquiry,
    ticketCategory: detail.ticket.category,
    order: detail.order
      ? {
          orderId: detail.order.orderId,
          productName: detail.order.productName,
          orderStatus: detail.order.orderStatus,
          orderedAt: detail.order.orderedAt,
          deliveryExpectedAt: detail.order.deliveryExpectedAt,
          deliveredAt: detail.order.deliveredAt,
          paymentAmount: detail.order.paymentAmount,
        }
      : null,
    policies: policies.map(({ policyId, section, content }) => ({ policyId, section, content })),
  };
}
