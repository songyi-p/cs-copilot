import { NextResponse } from "next/server";
import { requireSessionAgent } from "../_server/current-agent";
import { apiErrorResponse } from "../_server/errors";
import { listTickets } from "../_server/ticket-service";

export async function GET(request: Request) {
  try {
    const agent = await requireSessionAgent();
    const searchQuery = new URL(request.url).searchParams.get("q") ?? "";
    return NextResponse.json(await listTickets(agent, searchQuery));
  } catch (error) {
    return apiErrorResponse(error, "tickets:list");
  }
}
