"use client";

import { useActionState, useState } from "react";
import { startDemoSession, type DemoLoginState } from "@/app/actions";
import { Button } from "@/components/common/Button";
import { agentRoleLabel } from "@/utils/constants";
import type { Agent } from "@/utils/types";

const initialState: DemoLoginState = {
  error: "",
};

export function DemoLogin({ agents }: { agents: Agent[] }) {
  const [state, formAction, pending] = useActionState(
    startDemoSession,
    initialState
  );
  const [selectedAgentId, setSelectedAgentId] = useState(
    agents.find((agent) => agent.agentId === "agent-yoon")?.agentId ??
      agents[0]?.agentId ??
      ""
  );
  const selectedAgent = agents.find(
    (agent) => agent.agentId === selectedAgentId
  );

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-5 py-10">
      <section className="select-none w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-[0_24px_70px_#23304a14] max-mobile:p-6">
        <div className="mb-8">
          <div className="mb-5 flex items-center gap-2.5 text-base font-extrabold text-navy">
            <span className="text-xl text-[#826ee0]">✦</span>
            <span>CS Copilot</span>
          </div>
          <p className="mb-2 font-mono text-[10px] font-medium tracking-[1.3px] text-eyebrow">
            DEMO WORKSPACE
          </p>
          <h1 className="mb-3 text-[26px] font-extrabold tracking-[-0.7px]">
            상담 업무 데모를 시작하세요
          </h1>
          <p className="m-0 text-sm leading-6 text-muted">
            데모 계정을 선택해 배정된 문의와 처리 이력을 확인합니다.
          </p>
        </div>

        <label
          className="mb-2 block text-[11px] font-extrabold text-label"
          htmlFor="demo-agent"
        >
          데모 계정 선택
        </label>
        <div className="relative mb-3">
          <select
            id="demo-agent"
            className="w-full cursor-pointer appearance-none rounded-md border border-[#dce2ea] bg-white px-3.5 py-2.75 pr-11 text-sm font-semibold text-ink outline-[#7389e8]"
            value={selectedAgentId}
            onChange={(event) => setSelectedAgentId(event.target.value)}
          >
            {agents.map((agent) => (
              <option key={agent.agentId} value={agent.agentId}>
                {agent.name} {agentRoleLabel[agent.role]}
              </option>
            ))}
          </select>
          <svg
            className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden
          >
            <path
              d="m4 6 4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#e4e8f1] bg-[#f8faff] p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e2a570] text-sm font-extrabold text-[#482e20]">
            {selectedAgent?.name.slice(0, 1) ?? "-"}
          </span>
          <div>
            <strong className="block text-sm">
              {selectedAgent?.name ?? "계정을 선택해 주세요"}
            </strong>
            <span className="text-[11px] text-muted">
              고객 지원{" "}
              {selectedAgent ? agentRoleLabel[selectedAgent.role] : "계정"} ·
              데모 계정
            </span>
          </div>
        </div>

        {state.error && (
          <p
            className="mb-4 rounded-md border border-[#f0cccc] bg-[#fff7f7] px-3.5 py-3 text-xs font-semibold text-status-escalated"
            role="alert"
          >
            {state.error}
          </p>
        )}

        <form action={formAction}>
          <input name="agentId" type="hidden" value={selectedAgentId} />
          <Button
            variant="primary"
            className="w-full justify-center py-3"
            type="submit"
            disabled={pending || !selectedAgent}
            trailingIcon={pending ? undefined : "→"}
          >
            {pending
              ? "데모 세션을 준비하는 중"
              : `${selectedAgent?.name ?? "선택한 계정"} ${
                  selectedAgent ? agentRoleLabel[selectedAgent.role] : ""
                }로 데모 시작`}
          </Button>
        </form>
        <p className="mt-4 mb-0 text-center text-[10px] leading-4 text-faint">
          실제 고객 메시지 발송이나 환불은 실행되지 않습니다.
        </p>
      </section>
    </main>
  );
}
