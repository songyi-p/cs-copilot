import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { syncPolicies } from "@/app/api/_server/policy-sync";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL 또는 DIRECT_URL이 필요합니다.");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

syncPolicies(prisma)
  .then(({ policyCount, sectionCount }) =>
    console.info(`${policyCount}개 정책, ${sectionCount}개 섹션을 동기화했습니다.`),
  )
  .catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "알 수 없는 정책 동기화 오류가 발생했습니다.";
    console.error(`[db:sync-policies] ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error("[db:sync-policies] Prisma 연결을 종료하지 못했습니다.", error);
      process.exitCode = 1;
    }
  });
