const ticketRootKey = ["tickets"] as const;
const aiSuggestionRootKey = ["ai-suggestion"] as const;

export const queryKeys = {
  tickets: {
    all: ticketRootKey,
    list: (agentId: string, searchQuery = "") =>
      [...ticketRootKey, agentId, "list", searchQuery] as const,
    detail: (agentId: string, ticketId: string) =>
      [...ticketRootKey, agentId, "detail", ticketId] as const,
  },
  agents: {
    list: ["agents"] as const,
  },
  aiSuggestion: {
    all: aiSuggestionRootKey,
    detail: (agentId: string, ticketId: string) =>
      [...aiSuggestionRootKey, agentId, ticketId] as const,
  },
} as const;
