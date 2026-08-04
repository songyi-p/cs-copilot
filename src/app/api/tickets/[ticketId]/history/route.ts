import { NextResponse } from "next/server";
import { requireCurrentAgent } from "@/app/api/_server/current-agent";
import { apiErrorResponse, parseRouteId } from "@/app/api/_server/errors";
import { getTicketDetail } from "@/app/api/_server/ticket-service";

type TicketRouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

export async function GET(_request: Request, context: TicketRouteContext) {
  try {
    const agent = await requireCurrentAgent();
    const { ticketId: rawTicketId } = await context.params;
    const ticketId = parseRouteId(rawTicketId, "티켓 식별자");
    const detail = await getTicketDetail(ticketId, agent);
    return NextResponse.json({ histories: detail.histories });
  } catch (error) {
    return apiErrorResponse(error, "tickets:history");
  }
}
