import { prisma } from "@/server/prisma";
import type { PolicySearchResult } from "@/utils/types";
import { embedText, toVectorLiteral } from "./embedding";

type PolicySearchInput = {
  title: string;
  inquiry: string;
  ticketCategory: string;
  orderStatus?: string;
};

const CANDIDATE_LIMIT = 12;

const normalize = (value: string) => value.toLocaleLowerCase("ko-KR").replace(/\s+/g, " ");

type CandidateRow = {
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

export async function searchPolicies({
  title,
  inquiry,
  ticketCategory,
  orderStatus,
}: PolicySearchInput): Promise<PolicySearchResult[]> {
  const queryText = `${title} ${inquiry}`;
  const queryEmbedding = toVectorLiteral(await embedText(queryText));

  const candidates = await prisma.$queryRaw<CandidateRow[]>`
    SELECT
      s."sectionId"      AS "sectionId",
      s."policyId"        AS "policyId",
      p."title"           AS "policyTitle",
      p."category"        AS "category",
      s."section"         AS "section",
      s."content"         AS "content",
      s."keywords"        AS "keywords",
      s."ticketCategories" AS "ticketCategories",
      s."orderStatuses"   AS "orderStatuses",
      1 - (s."embedding" <=> ${queryEmbedding}::vector) AS "similarity"
    FROM "PolicySection" s
    JOIN "Policy" p ON p."policyId" = s."policyId"
    WHERE s."embedding" IS NOT NULL
    ORDER BY s."embedding" <=> ${queryEmbedding}::vector ASC
    LIMIT ${CANDIDATE_LIMIT}
  `;

  const normalizedQuery = normalize(queryText);

  return candidates
    .map((item) => {
      const matchedKeywords = item.keywords.filter((keyword) =>
        normalizedQuery.includes(normalize(keyword)),
      );
      const categoryBoost = item.ticketCategories.includes(ticketCategory) ? 0.15 : 0;
      const orderBoost = orderStatus && item.orderStatuses.includes(orderStatus) ? 0.08 : 0;
      const keywordBoost = Math.min(matchedKeywords.length * 0.05, 0.15);
      const score = item.similarity + categoryBoost + orderBoost + keywordBoost;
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
