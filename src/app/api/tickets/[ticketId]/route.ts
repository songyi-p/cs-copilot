import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSessionAgent } from "@/app/api/_server/current-agent";
import { apiErrorResponse, parseRouteId } from "@/app/api/_server/errors";
import { getTicketDetail } from "@/app/api/_server/ticket-service";

type TicketRouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

export async function GET(_request: Request, context: TicketRouteContext) {
  const requestId = randomUUID();
  const startedAt = performance.now();
  let stage = "auth";

  try {
    const agent = await requireSessionAgent();
    const sessionMs = performance.now() - startedAt;

    stage = "params";
    const { ticketId: rawTicketId } = await context.params;
    const ticketId = parseRouteId(rawTicketId, "티켓 식별자");

    stage = "ticket-detail";
    const detail = await getTicketDetail(ticketId, agent);
    const totalMs = performance.now() - startedAt;

    console.info("[tickets:detail] completed", {
      requestId,
      ticketId,
      sessionMs: Math.round(sessionMs),
      detailMs: Math.round(totalMs - sessionMs),
      totalMs: Math.round(totalMs),
    });

    return NextResponse.json(detail);
  } catch (error) {
    console.error("[tickets:detail] failed", {
      requestId,
      stage,
      totalMs: Math.round(performance.now() - startedAt),
    });
    return apiErrorResponse(error, "tickets:detail");
  }
}
