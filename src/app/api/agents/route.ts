import { NextResponse } from "next/server";
import { requireSessionAgent } from "../_server/current-agent";
import { apiErrorResponse } from "../_server/errors";
import { listAgents } from "../_server/ticket-service";

export async function GET() {
  try {
    await requireSessionAgent();
    return NextResponse.json({ agents: await listAgents() });
  } catch (error) {
    return apiErrorResponse(error, "agents:list");
  }
}
