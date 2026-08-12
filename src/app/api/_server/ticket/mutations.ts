import { aiActionLabel } from "@/utils/constants";
import type { MutationResult } from "@/types/api";
import type { ApproveTicketInput, SaveDraftInput, TransferTicketInput } from "@/utils/schemas";
import type { CurrentAgent } from "../auth/current-agent";
import { ServerError } from "../errors";
import { prisma } from "../prisma";
import { assertTicketAccess } from "./access";
import { ticketMutationSelect, type TicketMutationRecord } from "./selects";

export const getAiDecision = (finalResponse: string, suggestedResponse: string) =>
  finalResponse === suggestedResponse ? ("ADOPTED" as const) : ("EDITED" as const);

const assertNotResolved = (ticket: TicketMutationRecord) => {
  if (ticket.status === "RESOLVED") {
    throw new ServerError("이미 처리 완료된 티켓입니다.", 409, "TICKET_RESOLVED");
  }
};

const assertApprovable = (ticket: TicketMutationRecord) => {
  assertNotResolved(ticket);
};

const historySuggestion = (
  suggestion: SaveDraftInput["suggestion"] | TransferTicketInput["suggestion"],
) => ({
  suggestedAction: suggestion?.recommendedAction ?? "MANUAL_REVIEW",
  aiConfidenceScore: suggestion?.confidenceScore,
  policyReferences: suggestion?.policyReferences,
});

export async function saveTicketDraft(
  ticketId: string,
  agent: CurrentAgent,
  input: SaveDraftInput,
): Promise<MutationResult> {
  await prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.findUnique({
      where: { ticketId },
      select: ticketMutationSelect,
    });

    assertTicketAccess(ticket, agent, "edit");
    assertNotResolved(ticket);

    await tx.ticketDraft.upsert({
      where: { ticketId },
      update: { content: input.draft, savedById: agent.agentId },
      create: { ticketId, content: input.draft, savedById: agent.agentId },
    });

    await tx.actionHistory.create({
      data: {
        ticketId,
        ...historySuggestion(input.suggestion),
        finalAction: "DRAFT_SAVED",
        actionLabel: "답변 초안 저장",
        eventType: "DRAFT_SAVED",
        agentId: agent.agentId,
        finalResponse: input.draft,
      },
    });
  });

  return { message: "답변 초안이 저장되었습니다." };
}

export async function approveTicket(
  ticketId: string,
  agent: CurrentAgent,
  input: ApproveTicketInput,
): Promise<MutationResult> {
  await prisma.$transaction(
    async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { ticketId },
        select: ticketMutationSelect,
      });

      assertTicketAccess(ticket, agent, "edit");
      assertApprovable(ticket);

      const updated = await tx.ticket.updateMany({
        where: {
          ticketId,
          version: ticket.version,
          status: { in: ["OPEN", "IN_REVIEW"] },
        },
        data: { status: "RESOLVED", version: { increment: 1 } },
      });

      if (updated.count !== 1) {
        throw new ServerError(
          "다른 작업자가 티켓을 먼저 변경했습니다. 최신 상태를 다시 확인해 주세요.",
          409,
          "TICKET_CONFLICT",
        );
      }

      await tx.ticketDraft.deleteMany({ where: { ticketId } });
      await tx.actionHistory.create({
        data: {
          ticketId,
          suggestedAction: input.suggestion.recommendedAction,
          finalAction: "APPROVED_RESPONSE",
          actionLabel: aiActionLabel[input.suggestion.recommendedAction],
          eventType: "RESPONSE_APPROVED",
          aiDecision: getAiDecision(input.finalResponse, input.suggestion.replyDraft),
          agentId: agent.agentId,
          finalResponse: input.finalResponse,
          aiConfidenceScore: input.suggestion.confidenceScore,
          policyReferences: input.suggestion.policyReferences,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  return { message: "답변이 승인되었습니다." };
}

export async function transferTicket(
  ticketId: string,
  agent: CurrentAgent,
  input: TransferTicketInput,
): Promise<MutationResult> {
  await prisma.$transaction(
    async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { ticketId },
        select: ticketMutationSelect,
      });

      assertTicketAccess(ticket, agent, "edit");
      assertNotResolved(ticket);

      if (input.toAgentId === ticket.assigneeId) {
        throw new ServerError("현재 담당자에게 다시 이관할 수 없습니다.", 400, "SAME_AGENT");
      }

      const target = await tx.agent.findUnique({
        where: { agentId: input.toAgentId, isActive: true },
        select: { agentId: true, name: true },
      });

      if (!target) {
        throw new ServerError("이관할 상담사를 찾을 수 없습니다.", 400, "AGENT_NOT_FOUND");
      }

      const updated = await tx.ticket.updateMany({
        where: {
          ticketId,
          version: ticket.version,
          assigneeId: ticket.assigneeId,
        },
        data: {
          assigneeId: target.agentId,
          status: "IN_REVIEW",
          version: { increment: 1 },
        },
      });

      if (updated.count !== 1) {
        throw new ServerError(
          "다른 작업자가 티켓을 먼저 변경했습니다. 최신 상태를 다시 확인해 주세요.",
          409,
          "TICKET_CONFLICT",
        );
      }

      if (input.draft) {
        await tx.ticketDraft.upsert({
          where: { ticketId },
          update: { content: input.draft, savedById: agent.agentId },
          create: { ticketId, content: input.draft, savedById: agent.agentId },
        });
      }

      await tx.actionHistory.create({
        data: {
          ticketId,
          ...historySuggestion(input.suggestion),
          finalAction: "ESCALATE",
          actionLabel: `${agent.name} → ${target.name} 담당자 이관`,
          eventType: "ESCALATED",
          agentId: agent.agentId,
          fromAgentId: ticket.assigneeId,
          toAgentId: target.agentId,
          note: input.note || undefined,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  return {
    message: input.draft
      ? "답변 초안과 함께 담당자에게 이관했습니다."
      : "답변 초안 없이 담당자에게 이관했습니다.",
  };
}
