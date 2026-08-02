import { useEffect, useRef, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { getAiSuggestion } from "@/utils/req";
import { JsonStringFieldExtractor } from "@/utils/json-stream";
import type { AiSuggestion } from "@/utils/types";

export const useAiSuggestion = (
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
    queryKey: ["ai-suggestion", ticketId],
    queryFn: async ({ signal }) => {
      const generation = ++requestGeneration.current;
      setStreamedReplyDraft("");
      const extractor = new JsonStringFieldExtractor("replyDraft", (text) => {
        if (requestGeneration.current === generation) {
          setStreamedReplyDraft((value) => value + text);
        }
      });
      try {
        const suggestion = await getAiSuggestion(ticketId, signal, (delta) => extractor.push(delta));
        extractor.finish();
        return suggestion;
      } catch (error) {
        if (requestGeneration.current === generation) setStreamedReplyDraft("");
        throw error;
      }
    },
    enabled: enabled && Boolean(ticketId),
  });
  return { ...query, streamedReplyDraft };
};
