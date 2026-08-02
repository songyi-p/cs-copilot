import { prisma } from "@/server/prisma";
import type { PolicySearchResult } from "@/utils/types";
import { embedText, toVectorLiteral } from "./embedding";

type PolicySearchInput = {
  title: string;
  inquiry: string;
  ticketCategory: string;
  orderStatus?: string;
  requestId?: string;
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

const SEARCH_CACHE_TTL_MS = 2 * 60 * 1000;
const SEARCH_CACHE_MAX_ENTRIES = 500;
const searchCache = new Map<string, { expiresAt: number; results: PolicySearchResult[] }>();

function rememberSearchResult(key: string, results: PolicySearchResult[]) {
  if (searchCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of searchCache) {
      if (v.expiresAt <= now) searchCache.delete(k);
    }
  }
  searchCache.set(key, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, results });
}

export async function searchPolicies({
  title,
  inquiry,
  ticketCategory,
  orderStatus,
  requestId,
}: PolicySearchInput): Promise<PolicySearchResult[]> {
  const startedAt = performance.now();
  const cacheKey = JSON.stringify({ title, inquiry, ticketCategory, orderStatus });
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    console.info("[ai-suggestion] policy-search", {
      requestId,
      cacheHit: true,
      resultCount: cached.results.length,
      totalMs: Math.round(performance.now() - startedAt),
    });
    return cached.results;
  }

  const queryText = `${title} ${inquiry}`;
  const embeddingStartedAt = performance.now();
  const queryEmbedding = toVectorLiteral(await embedText(queryText));
  const embeddingMs = Math.round(performance.now() - embeddingStartedAt);

  const vectorQueryStartedAt = performance.now();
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
  const vectorQueryMs = Math.round(performance.now() - vectorQueryStartedAt);

  const rankingStartedAt = performance.now();
  const normalizedQuery = normalize(queryText);

  const results = candidates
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

  rememberSearchResult(cacheKey, results);
  console.info("[ai-suggestion] policy-search", {
    requestId,
    cacheHit: false,
    queryChars: queryText.length,
    embeddingMs,
    vectorQueryMs,
    rankingMs: Math.round(performance.now() - rankingStartedAt),
    candidateCount: candidates.length,
    resultCount: results.length,
    totalMs: Math.round(performance.now() - startedAt),
  });
  return results;
}
