import type { CurrentAgent } from "../auth/current-agent";
import { ServerError } from "../errors";
import type { TicketAccessRecord } from "./selects";

export const canManageTicket = (
  agent: Pick<CurrentAgent, "agentId" | "role">,
  assigneeId: string,
) => agent.role === "ADMIN" || agent.agentId === assigneeId;

export function assertTicketAccess<T extends TicketAccessRecord>(
  ticket: T | null,
  agent: CurrentAgent,
  action: "read" | "edit",
): asserts ticket is T {
  if (!ticket) {
    throw new ServerError("티켓을 찾을 수 없습니다.", 404, "TICKET_NOT_FOUND");
  }

  if (!canManageTicket(agent, ticket.assigneeId)) {
    const status = action === "read" ? 404 : 403;
    throw new ServerError(
      action === "read" ? "티켓을 찾을 수 없습니다." : "현재 담당자만 티켓을 처리할 수 있습니다.",
      status,
      action === "read" ? "TICKET_NOT_FOUND" : "TICKET_FORBIDDEN",
    );
  }
}
