const ticketRootKey = ["tickets"] as const;

export const queryKeys = {
  tickets: {
    all: ticketRootKey,
    list: [...ticketRootKey, "list"] as const,
    detail: (ticketId: string) => [...ticketRootKey, "detail", ticketId] as const,
  },
  agents: {
    list: ["agents"] as const,
  },
  aiSuggestion: {
    detail: (ticketId: string) => ["ai-suggestion", ticketId] as const,
  },
} as const;
