import { NextResponse } from "next/server";
import { requireCurrentAgent } from "@/app/api/_server/current-agent";
import { apiErrorResponse, parseRequest, parseRouteId } from "@/app/api/_server/errors";
import { saveTicketDraft } from "@/app/api/_server/ticket-service";
import { saveDraftSchema } from "@/utils/schemas";

type TicketRouteContext = {
  params: Promise<{
    ticketId: string;
  }>;
};

export async function PUT(request: Request, context: TicketRouteContext) {
  try {
    const agent = await requireCurrentAgent();
    const input = await parseRequest(request, saveDraftSchema);
    const { ticketId: rawTicketId } = await context.params;
    const ticketId = parseRouteId(rawTicketId, "티켓 식별자");
    return NextResponse.json(await saveTicketDraft(ticketId, agent, input));
  } catch (error) {
    return apiErrorResponse(error, "tickets:draft");
  }
}
