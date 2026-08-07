"use client";

import { useEffect, useState } from "react";
import { useTicketMutation } from "@/hooks/mutations/useTicketMutation";
import { useAgentsQuery } from "@/hooks/queries/useAgentsQuery";
import { useAiSuggestionQuery } from "@/hooks/queries/useAiSuggestionQuery";
import { useTicketDetailQuery } from "@/hooks/queries/useTicketDetailQuery";
import type { Agent } from "@/types/entities";
import type { AiSuggestion } from "@/utils/schemas";

type AiStatus = "loading" | "error" | "success";
type WorkspaceStatus = AiStatus | "empty";

const resolveAiStatus = ({
  isFetching,
  isError,
}: {
  isFetching: boolean;
  isError: boolean;
}): AiStatus => {
  if (isFetching) return "loading";
  if (isError) return "error";
  return "success";
};

const resolveWorkspaceStatus = ({
  isListPending,
  isAgentsPending,
  hasError,
  isEmpty,
  isDetailPending,
}: {
  isListPending: boolean;
  isAgentsPending: boolean;
  hasError: boolean;
  isEmpty: boolean;
  isDetailPending: boolean;
}): WorkspaceStatus => {
  if (isListPending || isAgentsPending) return "loading";
  if (hasError) return "error";
  if (isEmpty) return "empty";
  if (isDetailPending) return "loading";
  return "success";
};

export function useDashboard(currentAgent: Agent) {
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"success" | "error">("success");

  const agentsQuery = useAgentsQuery();
  const { queryState: ticketState, ...ticketQuery } = useTicketDetailQuery(currentAgent);
  const { ticket } = ticketQuery;
  const showResult = (message: string, tone: "success" | "error") => {
    setNotice(message);
    setNoticeTone(tone);
  };
  const mutation = useTicketMutation(currentAgent.agentId, showResult);

  useEffect(() => {
    setDraft(ticketQuery.savedDraft);
  }, [ticketQuery.savedDraft, ticket?.ticketId]);

  const saveDraft = (suggestion?: AiSuggestion) => {
    if (!ticket || !ticketQuery.canEdit || ticket.status === "RESOLVED") return;
    const finalDraft = draft || suggestion?.replyDraft || "";
    if (!finalDraft.trim()) {
      showResult("저장할 답변 초안을 입력해 주세요.", "error");
      return;
    }
    if (!draft) setDraft(finalDraft);
    mutation.saveDraft({ ticketId: ticket.ticketId, draft: finalDraft, suggestion });
  };

  const approveTicket = (suggestion?: AiSuggestion) => {
    if (!ticket || !ticketQuery.canEdit || !suggestion) return;
    mutation.approveTicket({
      ticketId: ticket.ticketId,
      finalResponse: draft || suggestion.replyDraft,
      suggestion,
    });
  };

  const transferTicket = (toAgentId: string, note: string, suggestion?: AiSuggestion) => {
    if (!ticket || !ticketQuery.canEdit || ticket.status === "RESOLVED") return;
    mutation.transferTicket({
      ticketId: ticket.ticketId,
      toAgentId,
      note,
      draft: draft || suggestion?.replyDraft || "",
      suggestion,
    });
  };

  const aiQuery = useAiSuggestionQuery(
    currentAgent.agentId,
    ticket?.ticketId ?? "",
    Boolean(ticket && !ticketQuery.aiDisabled),
  );
  const suggestion = ticketQuery.aiDisabled ? undefined : aiQuery.data;
  const workspaceError = ticketState.error ?? agentsQuery.error;
  const aiStatus = resolveAiStatus(aiQuery);
  const workspaceStatus = resolveWorkspaceStatus({
    isListPending: ticketState.isListPending,
    isAgentsPending: agentsQuery.isPending,
    hasError: Boolean(workspaceError),
    isEmpty: ticketState.isEmpty,
    isDetailPending: ticketState.isDetailPending,
  });

  return {
    ...ticketQuery,
    agents: agentsQuery.data ?? [],
    draft,
    notice,
    noticeTone,
    isMutating: mutation.isMutating,
    workspaceStatus,
    workspaceError:
      workspaceError instanceof Error
        ? workspaceError.message
        : "문의 데이터를 불러오지 못했습니다.",
    suggestion,
    streamedReplyDraft: aiQuery.streamedReplyDraft,
    isAiFetching: aiQuery.isFetching,
    aiStatus,
    aiError: aiQuery.isError ? aiQuery.error.message : "",
    setDraft,
    closeNotice: () => setNotice(""),
    selectTicket: (next: Parameters<typeof ticketQuery.selectTicket>[0]) => {
      setNotice("");
      ticketQuery.selectTicket(next);
    },
    retryWorkspace: () => {
      void Promise.all([ticketState.retry(), agentsQuery.refetch()]);
    },
    retryAi: () => aiQuery.refetch(),
    saveDraft: () => saveDraft(suggestion),
    approveTicket: () => approveTicket(suggestion),
    transferTicket: (agentId: string, note: string) => transferTicket(agentId, note, suggestion),
  };
}
