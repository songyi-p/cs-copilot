"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/queryKeys";
import { getAgents } from "@/utils/req";
import type { Agent } from "@/types/entities";

const AGENT_LIST_STALE_TIME = 10 * 60 * 1000;

export function useAgentsQuery() {
  return useQuery<Agent[]>({
    queryKey: queryKeys.agents.list,
    queryFn: ({ signal }) => getAgents(signal),
    staleTime: AGENT_LIST_STALE_TIME,
  });
}
