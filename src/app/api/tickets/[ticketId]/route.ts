import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSessionAgent } from "@/app/api/_server/auth/current-agent";
import { apiErrorResponse, parseRouteId } from "@/app/api/_server/errors";
import { getTicketDetail } from "@/app/api/_server/ticket";

type TicketRouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

export async function GET(_request: Request, context: TicketRouteContext) {
  const requestId = randomUUID();
  let stage = "auth";

  try {
    const agent = await requireSessionAgent();

    stage = "params";
    const { ticketId: rawTicketId } = await context.params;
    const ticketId = parseRouteId(rawTicketId, "티켓 식별자");

    stage = "ticket-detail";
    const detail = await getTicketDetail(ticketId, agent);

    return NextResponse.json(detail);
  } catch (error) {
    console.error("[tickets:detail] failed", {
      requestId,
      stage,
    });
    return apiErrorResponse(error, "tickets:detail");
  }
}
