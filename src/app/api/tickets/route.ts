import { NextResponse } from "next/server";
import { requireSessionAgent } from "@/server/current-agent";
import { apiErrorResponse } from "@/server/errors";
import { listTickets } from "@/server/ticket-service";

export async function GET() {
  try {
    const agent = await requireSessionAgent();
    return NextResponse.json(await listTickets(agent));
  } catch (error) {
    return apiErrorResponse(error, "tickets:list");
  }
}
