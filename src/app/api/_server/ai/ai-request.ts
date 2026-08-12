import { getAiTicketContext } from "../ticket";
import { searchPolicies } from "./policy-retrieval";
import type { CurrentAgent } from "../auth/current-agent";
import { aiReqSchema, type AiReq } from "@/utils/schemas";

export async function buildAiRequest(ticketId: string, agent: CurrentAgent): Promise<AiReq> {
  const context = await getAiTicketContext(ticketId, agent);
  const policies = await searchPolicies({
    title: context.inquiryTitle,
    inquiry: context.inquiryContent,
    ticketCategory: context.ticketCategory,
    orderStatus: context.order?.orderStatus,
  });

  return aiReqSchema.parse({
    ...context,
    policies: policies.map(({ policyId, section, content }) => ({ policyId, section, content })),
  });
}
