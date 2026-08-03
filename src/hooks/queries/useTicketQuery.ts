"use client";

import { useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/queryKeys";
import { getTicketDetail, getTickets } from "@/utils/req";
import type { ActionHistory, Agent, Ticket, TicketDetailData, TicketListData } from "@/utils/types";

export function useTicketQuery(currentAgent: Agent) {
  const [activeId, setActiveId] = useState("");
  const queryClient = useQueryClient();

  const ticketsQuery = useQuery<TicketListData>({
    queryKey: queryKeys.tickets.list,
    queryFn: ({ signal }) => getTickets(signal),
  });
  const tickets: Ticket[] = ticketsQuery.data?.tickets ?? [];

  const selectedId =
    activeId && tickets.some((item) => item.ticketId === activeId)
      ? activeId
      : tickets[0]?.ticketId ?? "";
  const detailQuery = useQuery<TicketDetailData>({
    queryKey: queryKeys.tickets.detail(selectedId),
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
    tickets,
    customers: ticketsQuery.data?.customers ?? [],
    ticket,
    customer: detail?.customer,
    order: detail?.order,
    savedDraft: detail?.draft ?? "",
    assignee: detail?.assignee,
    ticketHistory,
    savedReply: ticketHistory.find((item) => item.finalResponse)?.finalResponse ?? "",
    canEdit: Boolean(
      ticket && (currentAgent.role === "ADMIN" || ticket.assigneeId === currentAgent.agentId),
    ),
    aiDisabled: !ticket || ticket.status === "RESOLVED" || ticket.status === "ESCALATED",
    selectedId,
    isSwitchingTicket,
    selectTicket: (next: Ticket) => setActiveId(next.ticketId),
    prefetchTicket: (next: Ticket) => {
      if (!next.ticketId || next.ticketId === selectedId) return;
      void queryClient.prefetchQuery({
        queryKey: queryKeys.tickets.detail(next.ticketId),
        queryFn: ({ signal }) => getTicketDetail(next.ticketId, signal),
      });
    },
    queryState: {
      error: ticketsQuery.error ?? detailQuery.error,
      isListPending: ticketsQuery.isPending,
      isEmpty: tickets.length === 0,
      isDetailPending: detailQuery.isPending || !detail,
      retry: () => Promise.all([ticketsQuery.refetch(), detailQuery.refetch()]),
    },
  };
}
