"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryKeys } from "@/hooks/queryKeys";
import { getTickets } from "@/utils/req";
import type { TicketListData } from "@/types/api";
import type { Agent } from "@/types/entities";

const SEARCH_DELAY_MS = 250;

export function useTicketListQuery(currentAgent: Agent) {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchTerm.trim().replace(/\s+/g, " "));
    }, SEARCH_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const ticketsQuery = useQuery<TicketListData>({
    queryKey: queryKeys.tickets.list(currentAgent.agentId, searchQuery),
    queryFn: ({ signal }) => getTickets(searchQuery, signal),
    placeholderData: keepPreviousData,
  });

  return {
    tickets: ticketsQuery.data?.tickets ?? [],
    customers: ticketsQuery.data?.customers ?? [],
    searchTerm,
    searchQuery,
    hasSearch: Boolean(searchTerm.trim()),
    isSearching: searchTerm.trim().replace(/\s+/g, " ") !== searchQuery || ticketsQuery.isFetching,
    setSearchTerm,
    clearSearch: () => setSearchTerm(""),
    ticketsQuery,
  };
}
