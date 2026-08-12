import { NextResponse } from "next/server";
import { requireSessionAgent } from "../_server/auth/current-agent";
import { apiErrorResponse } from "../_server/errors";
import { listAgents } from "../_server/agent/queries";

export async function GET() {
  try {
    await requireSessionAgent();
    return NextResponse.json({ agents: await listAgents() });
  } catch (error) {
    return apiErrorResponse(error, "agents:list");
  }
}
