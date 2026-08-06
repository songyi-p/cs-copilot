import "dotenv/config";
import evaluationCases from "@/data/ai-evaluation-cases.json";
import { buildAiRequest } from "@/app/api/_server/ai-request";
import { requestAiSuggestion } from "@/app/api/_server/ai-suggestion";
import { prisma } from "@/app/api/_server/prisma";
import {
  findInformationRequestViolations,
  isInformationRequestCode,
  type InformationRequestCode,
} from "@/utils/ai-evaluation";

type EvaluationCase = {
  ticketId: string;
  forbiddenInformationRequests?: string[];
};

const evaluationAgent = {
  agentId: "ai-evaluation",
  name: "AI 평가",
  role: "ADMIN" as const,
};

async function main() {
  const cases = (evaluationCases as EvaluationCase[]).flatMap((evaluationCase) => {
    const forbiddenRequests = evaluationCase.forbiddenInformationRequests ?? [];
    const invalidCode = forbiddenRequests.find((code) => !isInformationRequestCode(code));

    if (invalidCode) {
      throw new Error(
        `${evaluationCase.ticketId}의 금지 정보 코드가 올바르지 않습니다: ${invalidCode}`,
      );
    }

    return forbiddenRequests.length
      ? [
          {
            ticketId: evaluationCase.ticketId,
            forbiddenRequests: forbiddenRequests as InformationRequestCode[],
          },
        ]
      : [];
  });

  if (cases.length === 0) {
    throw new Error("개인정보 재요청을 검증할 평가 케이스가 없습니다.");
  }

  const failures: Array<{
    ticketId: string;
    violations: ReturnType<typeof findInformationRequestViolations>;
  }> = [];

  for (const evaluationCase of cases) {
    const requestId = `information-request-evaluation-${evaluationCase.ticketId}`;
    const input = await buildAiRequest(
      evaluationCase.ticketId,
      evaluationAgent,
      requestId,
    );
    const suggestion = await requestAiSuggestion(input, requestId);
    const violations = findInformationRequestViolations(
      suggestion,
      evaluationCase.forbiddenRequests,
    );

    if (violations.length > 0) {
      failures.push({
        ticketId: evaluationCase.ticketId,
        violations,
      });
    }
  }

  const passed = cases.length - failures.length;
  console.info(`\n개인정보 불필요 재요청 검증: ${passed}/${cases.length} 통과`);

  for (const failure of failures) {
    console.info(`\n❌ ${failure.ticketId}`);
    for (const violation of failure.violations) {
      console.info(
        `  - ${violation.code} (${violation.source}): ${violation.excerpt}`,
      );
    }
  }

  if (failures.length > 0) {
    process.exitCode = 1;
  } else {
    console.info("\n✅ 이미 확보된 개인정보를 다시 요청한 답변이 없습니다.");
  }
}

main()
  .catch((error: unknown) => {
    const message =
      error instanceof Error
        ? error.message
        : "알 수 없는 AI 개인정보 재요청 검증 오류가 발생했습니다.";
    console.error(`[ai:verify-information-requests] ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error("[ai:verify-information-requests] DB 연결을 종료하지 못했습니다.", error);
      process.exitCode = 1;
    }
  });
