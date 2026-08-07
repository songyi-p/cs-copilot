"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useTicketListQuery } from "@/hooks/queries/useTicketListQuery";
import { queryKeys } from "@/hooks/queryKeys";
import { getTicketDetail } from "@/utils/req";
import type { TicketDetailData } from "@/types/api";
import type { ActionHistory, Agent, Ticket } from "@/types/entities";

export function useTicketDetailQuery(currentAgent: Agent) {
  const [activeId, setActiveId] = useState("");
  const search = useTicketListQuery(currentAgent);
  const { tickets, ticketsQuery } = search;

  const selectedId =
    activeId && tickets.some((item) => item.ticketId === activeId)
      ? activeId
      : tickets[0]?.ticketId ?? "";
  const detailQuery = useQuery<TicketDetailData>({
    queryKey: queryKeys.tickets.detail(currentAgent.agentId, selectedId),
    queryFn: ({ signal }) => getTicketDetail(selectedId, signal),
    enabled: Boolean(selectedId),
    placeholderData: keepPreviousData,
  });

  const isSwitchingTicket =
    detailQuery.isFetching && detailQuery.data?.ticket.ticketId !== selectedId;
  const detail = detailQuery.data;
  const ticket = detail?.ticket;
  const ticketHistory: ActionHistory[] = detail?.histories ?? [];

  return {
    ...search,
    tickets,
    ticket,
    customer: detail?.customer,
    order: detail?.order,
    shipment: detail?.shipment,
    savedDraft: detail?.draft ?? "",
    assignee: detail?.assignee,
    ticketHistory,
    savedReply: ticketHistory.find((item) => item.finalResponse)?.finalResponse ?? "",
    canEdit: Boolean(
      ticket && (currentAgent.role === "ADMIN" || ticket.assigneeId === currentAgent.agentId),
    ),
    aiDisabled: !ticket || ticket.status === "RESOLVED",
    selectedId,
    isSwitchingTicket,
    selectTicket: (next: Ticket) => setActiveId(next.ticketId),
    queryState: {
      error: ticketsQuery.error ?? detailQuery.error,
      isListPending: ticketsQuery.isPending,
      isEmpty: tickets.length === 0 && !search.hasSearch && !search.isSearching,
      isDetailPending: tickets.length > 0 && (detailQuery.isPending || !detail),
      retry: () => Promise.all([ticketsQuery.refetch(), detailQuery.refetch()]),
    },
  };
}
