import { NextResponse } from "next/server";
import { requireCurrentAgent } from "@/app/api/_server/current-agent";
import { apiErrorResponse, parseRequest, parseRouteId } from "@/app/api/_server/errors";
import { transferTicket } from "@/app/api/_server/ticket-service";
import { transferTicketSchema } from "@/utils/schemas";

type TicketRouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

export async function POST(request: Request, context: TicketRouteContext) {
  try {
    const agent = await requireCurrentAgent();
    const input = await parseRequest(request, transferTicketSchema);
    const { ticketId: rawTicketId } = await context.params;
    const ticketId = parseRouteId(rawTicketId, "티켓 식별자");
    return NextResponse.json(await transferTicket(ticketId, agent, input));
  } catch (error) {
    return apiErrorResponse(error, "tickets:transfer");
  }
}
