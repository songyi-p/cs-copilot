import "dotenv/config";
import { readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import {
  findPolicyCandidates,
  rankPolicyCandidates,
} from "@/app/api/_server/ai/policy-retrieval";

type EvaluationCase = {
  ticketId: string;
  expectedPolicySectionIds: string[];
};

const MIN_RECALL = 0.85;

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL 또는 DIRECT_URL이 필요합니다.");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const casesUrl = new URL("./data/ai-evaluation-cases.json", import.meta.url);
  const cases = JSON.parse(await readFile(casesUrl, "utf8")) as EvaluationCase[];

  if (cases.length === 0) {
    console.warn("평가할 케이스가 존재하지 않습니다.");
    return;
  }

  const ticketIds = cases.map((c) => c.ticketId);
  const tickets = await prisma.ticket.findMany({
    where: { ticketId: { in: ticketIds } },
    include: { order: true },
  });

  const ticketMap = new Map(tickets.map((t) => [t.ticketId, t]));

  let hits = 0;
  let similarityHits = 0;
  let validCaseCount = 0;
  const misses: Array<{ ticketId: string; expected: string[]; got: string[] }> = [];

  for (const evaluationCase of cases) {
    const ticket = ticketMap.get(evaluationCase.ticketId);

    if (!ticket) {
      console.warn(
        `[skip] ${evaluationCase.ticketId} 티켓을 DB에서 찾을 수 없습니다. seed를 먼저 실행하세요.`,
      );
      continue;
    }

    validCaseCount++;

    const input = {
      title: ticket.title,
      inquiry: ticket.inquiry,
      ticketCategory: ticket.category,
      orderStatus: ticket.order?.orderStatus,
    };
    const candidates = await findPolicyCandidates(input);
    const similarityResults = rankPolicyCandidates(candidates, input, "similarity");
    const boostedResults = rankPolicyCandidates(candidates, input, "boosted");

    const similarityIds = similarityResults.map((item) => item.sectionId);
    const boostedIds = boostedResults.map((item) => item.sectionId);
    const similarityHit = evaluationCase.expectedPolicySectionIds.some((id) => similarityIds.includes(id));
    const hit = evaluationCase.expectedPolicySectionIds.some((id) => boostedIds.includes(id));

    if (similarityHit) similarityHits++;
    if (hit) {
      hits++;
    } else {
      misses.push({
        ticketId: evaluationCase.ticketId,
        expected: evaluationCase.expectedPolicySectionIds,
        got: boostedIds,
      });
    }
  }

  if (validCaseCount === 0) {
    console.error("\n유효한 평가 케이스가 없습니다. DB 데이터를 확인해 주세요.");
    process.exitCode = 1;
    return;
  }

  const recall = hits / validCaseCount;
  const similarityRecall = similarityHits / validCaseCount;
  console.info(
    `\n정책 검색 상위 3개 재현율 (similarity only): ${similarityHits}/${validCaseCount} (${(similarityRecall * 100).toFixed(1)}%)`,
  );
  console.info(
    `정책 검색 상위 3개 재현율 (boosted): ${hits}/${validCaseCount} (${(recall * 100).toFixed(1)}%)`,
  );
  console.info(`boost 영향: ${((recall - similarityRecall) * 100).toFixed(1)}%p`);

  if (misses.length > 0) {
    console.info("\n기대 정책을 상위 3개 안에서 찾지 못한 케이스:");
    for (const miss of misses) {
      console.info(
        `  - ${miss.ticketId}: 기대=${miss.expected.join(", ")} / 실제=${
          miss.got.join(", ") || "(없음)"
        }`,
      );
    }
  }

  if (recall < MIN_RECALL) {
    console.error(`\n❌ 재현율이 기준선(${(MIN_RECALL * 100).toFixed(0)}%) 미만입니다.`);
    process.exitCode = 1;
  } else {
    console.info(`\n✅ 재현율 기준선(${(MIN_RECALL * 100).toFixed(0)}%)을 통과했습니다.`);
  }
}

main()
  .catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "알 수 없는 정책 검색 검증 오류가 발생했습니다.";
    console.error(`[ai:verify-policy-search-quality] ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error("[ai:verify-policy-search-quality] Prisma 연결을 종료하지 못했습니다.", error);
      process.exitCode = 1;
    }
  });
