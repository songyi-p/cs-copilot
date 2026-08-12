import { prisma } from "../prisma";
import { embedText, toVectorLiteral } from "./embedding";

class PolicySearchError extends Error {
  constructor(message: string, readonly code: "INVALID_INPUT", options?: ErrorOptions) {
    super(message, options);
    this.name = "PolicySearchError";
  }
}

type PolicySearchInput = {
  title: string;
  inquiry: string;
  ticketCategory: string;
  orderStatus?: string;
  requestId?: string;
  ranking?: PolicyRankingStrategy;
};

export type PolicyRankingStrategy = "similarity" | "boosted";

export type PolicySearchItem = {
  sectionId: string;
  policyId: string;
  policyTitle: string;
  category: string;
  section: string;
  content: string;
  keywords: string[];
  ticketCategories: string[];
  orderStatuses: string[];
};

export type PolicyCandidate = {
  sectionId: string;
  policyId: string;
  policyTitle: string;
  category: string;
  section: string;
  content: string;
  keywords: string[];
  ticketCategories: string[];
  orderStatuses: string[];
  similarity: number;
};

type PolicySearchResult = PolicySearchItem & {
  matchedKeywords: string[];
  matchedTerms: string[];
  score: number;
};

const CANDIDATE_LIMIT = 12;

const normalize = (value: string) => value.toLocaleLowerCase("ko-KR").replace(/\s+/g, " ");

export async function findPolicyCandidates(input: PolicySearchInput): Promise<PolicyCandidate[]> {
  const queryEmbedding = toVectorLiteral(await embedText(`${input.title} ${input.inquiry}`));
  return prisma.$queryRaw<PolicyCandidate[]>`
    SELECT s."sectionId" AS "sectionId", s."policyId" AS "policyId", p."title" AS "policyTitle",
      p."category" AS "category", s."section" AS "section", s."content" AS "content",
      s."keywords" AS "keywords", s."ticketCategories" AS "ticketCategories",
      s."orderStatuses" AS "orderStatuses",
      1 - (s."embedding" <=> ${queryEmbedding}::vector) AS "similarity"
    FROM "PolicySection" s JOIN "Policy" p ON p."policyId" = s."policyId"
    WHERE s."embedding" IS NOT NULL
    ORDER BY s."embedding" <=> ${queryEmbedding}::vector ASC LIMIT ${CANDIDATE_LIMIT}
  `;
}

export function rankPolicyCandidates(
  candidates: PolicyCandidate[],
  { title, inquiry, ticketCategory, orderStatus }: PolicySearchInput,
  ranking: PolicyRankingStrategy = "boosted",
): PolicySearchResult[] {
  const normalizedQuery = normalize(`${title} ${inquiry}`);
  return candidates
    .map((item) => {
      const matchedKeywords = item.keywords.filter((keyword) =>
        normalizedQuery.includes(normalize(keyword)),
      );
      const categoryBoost = item.ticketCategories.includes(ticketCategory) ? 0.08 : 0;
      const orderBoost = orderStatus && item.orderStatuses.includes(orderStatus) ? 0.04 : 0;
      const keywordBoost = Math.min(matchedKeywords.length * 0.02, 0.08);
      const score =
        ranking === "similarity"
          ? item.similarity
          : item.similarity + (categoryBoost + orderBoost + keywordBoost);
      return {
        sectionId: item.sectionId,
        policyId: item.policyId,
        policyTitle: item.policyTitle,
        category: item.category,
        section: item.section,
        content: item.content,
        keywords: item.keywords,
        ticketCategories: item.ticketCategories,
        orderStatuses: item.orderStatuses,
        matchedKeywords,
        matchedTerms: [] as string[],
        score,
      };
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.sectionId.localeCompare(right.sectionId, "ko"),
    )
    .slice(0, 3);
}

export async function searchPolicies({
  title,
  inquiry,
  ticketCategory,
  orderStatus,
  ranking = "boosted",
}: PolicySearchInput): Promise<PolicySearchResult[]> {
  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof inquiry !== "string" ||
    !inquiry.trim() ||
    typeof ticketCategory !== "string" ||
    !ticketCategory.trim()
  ) {
    throw new PolicySearchError(
      "정책 검색에는 문의 제목, 내용, 카테고리가 모두 필요합니다.",
      "INVALID_INPUT",
    );
  }

  const candidates = await findPolicyCandidates({ title, inquiry, ticketCategory, orderStatus });
  return rankPolicyCandidates(candidates, { title, inquiry, ticketCategory, orderStatus }, ranking);
}
