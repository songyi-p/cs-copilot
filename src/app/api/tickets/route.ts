import { NextResponse } from "next/server";
import { requireSessionAgent } from "../_server/current-agent";
import { apiErrorResponse } from "../_server/errors";
import { listTickets } from "../_server/ticket-service";

export async function GET() {
  try {
    const agent = await requireSessionAgent();
    return NextResponse.json(await listTickets(agent));
  } catch (error) {
    return apiErrorResponse(error, "tickets:list");
  }
}
