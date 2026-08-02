import { useEffect, useRef, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { getAiSuggestion } from "@/utils/req";
import type { AiSuggestion } from "@/utils/types";

export const useAiSuggestion = (
  ticketId: string,
  enabled = true,
): UseQueryResult<AiSuggestion, Error> & { streamedReplyDraft: string } => {
  const [rawOutput, setRawOutput] = useState("");
  const requestGeneration = useRef(0);
  useEffect(() => {
    requestGeneration.current += 1;
    setRawOutput("");
  }, [ticketId]);
  const query = useQuery<AiSuggestion, Error>({
    queryKey: ["ai-suggestion", ticketId],
    queryFn: async ({ signal }) => {
      const generation = ++requestGeneration.current;
      setRawOutput("");
      try {
        return await getAiSuggestion(ticketId, signal, (delta) => {
          if (requestGeneration.current === generation) {
            setRawOutput((value) => value + delta);
          }
        });
      } catch (error) {
        if (requestGeneration.current === generation) setRawOutput("");
        throw error;
      }
    },
    enabled: enabled && Boolean(ticketId),
  });
  const match = rawOutput.match(/"replyDraft"\s*:\s*"([\s\S]*)/);
  const streamedReplyDraft = match ? match[1].split(/(?<!\\)"/)[0].replace(/\\n/g, "\n").replace(/\\"/g, '"') : "";
  return { ...query, streamedReplyDraft };
};
