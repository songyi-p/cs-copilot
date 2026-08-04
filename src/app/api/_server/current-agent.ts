import { auth } from "@/utils/auth";
import { prisma, requireDatabaseConfig } from "../_server/prisma";
import { ServerError } from "../_server/errors";

export type CurrentAgent = {
  agentId: string;
  name: string;
  role: "AGENT" | "ADMIN";
};

const getSessionAgent = async (): Promise<CurrentAgent> => {
  const session = await auth();

  const user = session?.user;
  const agentId = user?.agentId;
  if (typeof agentId !== "string" || !agentId.trim() || agentId !== agentId.trim()) {
    throw new ServerError("로그인이 필요합니다.", 401, "UNAUTHORIZED");
  }

  const role = user?.role;
  if (role !== "AGENT" && role !== "ADMIN") {
    throw new ServerError("로그인 정보가 올바르지 않습니다.", 401, "UNAUTHORIZED");
  }

  return {
    agentId,
    name: user?.name ?? "",
    role,
  };
};

export const requireSessionAgent = getSessionAgent;

export async function requireCurrentAgent(): Promise<CurrentAgent> {
  const sessionAgent = await getSessionAgent();

  requireDatabaseConfig();
  const agent = await prisma.agent.findUnique({
    where: {
      agentId: sessionAgent.agentId,
      isActive: true,
    },
    select: {
      agentId: true,
      name: true,
      role: true,
    },
  });

  if (!agent) {
    throw new ServerError("활성 상담사 계정을 찾을 수 없습니다.", 403, "INACTIVE_AGENT");
  }

  return agent;
}
