"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { endDemoSession, switchDemoSession } from "@/app/actions";
import { Button } from "@/components/common/Button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { agentRoleLabel } from "@/utils/constants";
import type { Agent } from "@/utils/types";

export function AppHeader({
  agent,
  agents,
}: {
  agent: Agent;
  agents: Agent[];
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const otherAgents = agents.filter(
    (item) => item.agentId !== agent.agentId && item.name !== agent.name
  );

  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    const closeMenuWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };

    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeMenuWithEscape);

    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeMenuWithEscape);
    };
  }, []);

  const confirmSwitch = async () => {
    if (!selectedAgent) return;

    const formData = new FormData();
    formData.set("agentId", selectedAgent.agentId);
    setSelectedAgent(null);
    await switchDemoSession(formData);
    router.refresh();
  };

  return (
    <>
      <header className="flex h-14.5 shrink-0 items-center justify-between bg-navy px-6.25 text-white max-mobile:h-16 max-mobile:px-4">
        <div className="flex items-center gap-2.25 text-[15px] font-extrabold max-mobile:text-base">
          <span className="text-lg text-ai max-mobile:text-xl">✦</span>
          <span>CS Copilot</span>
        </div>
        <div className="text-[13px] font-semibold text-[#d7ddea] max-mobile:hidden">
          고객 지원 운영
        </div>
        <div
          ref={menuRef}
          className="relative flex items-center gap-2.25 text-[11px]"
        >
          <button
            type="button"
            className="flex items-center gap-2.25 rounded-md p-1 text-white hover:bg-white/10"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
          >
            <span className="grid size-6.5 place-items-center rounded-full bg-[#e2a570] font-extrabold text-[#482e20] max-mobile:size-7.25">
              {agent.name.slice(0, 1)}
            </span>
            <span className="max-mobile:hidden">
              {agent.name} {agentRoleLabel[agent.role]}
            </span>
            <svg
              className={`size-3 text-[#b9c5dc] transition-transform ${
                isMenuOpen ? "rotate-180" : ""
              }`}
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden
            >
              <path
                d="m3 4.5 3 3 3-3"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <span className="ml-1 text-[10px] text-[#b9c5dc] max-mobile:hidden">
            <span className="text-[#68d4a8]">●</span> 온라인
          </span>
          <form action={endDemoSession}>
            <Button
              variant="ghost"
              size="sm"
              type="submit"
              className="ml-1 border-[#43506a] bg-transparent px-1.75 py-0.75 text-[9px] text-[#d7ddea] max-mobile:px-2 max-mobile:py-1 max-mobile:text-[10px]"
            >
              로그아웃
            </Button>
          </form>
          {isMenuOpen && (
            <div
              className="absolute top-[calc(100%+8px)] right-0 z-50 min-w-42 rounded-lg border border-line bg-white p-1.5 text-ink shadow-[0_12px_32px_#10182b33]"
              role="menu"
            >
              {otherAgents.length ? (
                otherAgents.map((item) => (
                  <button
                    key={item.agentId}
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold hover:bg-canvas"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setSelectedAgent(item);
                    }}
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-[#f1c9a7] text-[10px] font-extrabold text-[#482e20]">
                      {item.name.slice(0, 1)}
                    </span>
                    {item.name} {agentRoleLabel[item.role]}
                  </button>
                ))
              ) : (
                <p className="m-0 px-3 py-2 text-xs text-muted">
                  변경 가능한 상담사가 없습니다.
                </p>
              )}
            </div>
          )}
        </div>
      </header>
      <ConfirmDialog
        open={Boolean(selectedAgent)}
        title="계정 변경"
        description={`${agent.name} ${
          agentRoleLabel[agent.role]
        } 계정을 로그아웃하고 ${
          selectedAgent
            ? `${selectedAgent.name} ${agentRoleLabel[selectedAgent.role]}`
            : ""
        } 계정으로 로그인하시겠습니까?`}
        confirmLabel="확인"
        onCancel={() => setSelectedAgent(null)}
        onConfirm={confirmSwitch}
      />
    </>
  );
}
