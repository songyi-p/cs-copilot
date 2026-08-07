import { useEffect, useRef, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/queryKeys";
import { getAiSuggestion } from "@/utils/req";
import type { AiSuggestion } from "@/utils/schemas";

const AI_SUGGESTION_STALE_TIME = Number.POSITIVE_INFINITY;

export const useAiSuggestionQuery = (
  agentId: string,
  ticketId: string,
  enabled = true,
): UseQueryResult<AiSuggestion, Error> & { streamedReplyDraft: string } => {
  const [streamedReplyDraft, setStreamedReplyDraft] = useState("");
  const requestGeneration = useRef(0);

  useEffect(() => {
    requestGeneration.current += 1;
    setStreamedReplyDraft("");
  }, [ticketId]);

  const query = useQuery<AiSuggestion, Error>({
    queryKey: queryKeys.aiSuggestion.detail(agentId, ticketId),
    queryFn: async ({ signal }) => {
      const generation = ++requestGeneration.current;
      setStreamedReplyDraft("");
      try {
        return await getAiSuggestion(ticketId, signal, (draftDelta) => {
          if (requestGeneration.current === generation) {
            setStreamedReplyDraft((value) => value + draftDelta);
          }
        });
      } catch (error) {
        if (requestGeneration.current === generation) setStreamedReplyDraft("");
        throw error;
      }
    },
    enabled: enabled && Boolean(ticketId),
    staleTime: AI_SUGGESTION_STALE_TIME,
  });

  return { ...query, streamedReplyDraft };
};
