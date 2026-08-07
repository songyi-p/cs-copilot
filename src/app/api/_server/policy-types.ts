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

export type PolicySearchResult = PolicySearchItem & {
  matchedKeywords: string[];
  matchedTerms: string[];
  score: number;
};
