import type { Agent } from "@/types/entities";
import { prisma } from "../prisma";

export async function listAgents(): Promise<Agent[]> {
  return prisma.agent.findMany({
    where: { isActive: true },
    select: { agentId: true, name: true, role: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
}
