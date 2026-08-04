import { endDemoSession } from "@/app/actions";
import { Button } from "@/components/common/Button";
import type { Agent } from "@/utils/types";

export function AppHeader({ agent }: { agent: Agent }) {
  return (
    <header className="flex h-14.5 shrink-0 items-center justify-between bg-navy px-6.25 text-white max-mobile:h-16 max-mobile:px-4">
      <div className="flex items-center gap-2.25 text-[15px] font-extrabold max-mobile:text-base">
        <span className="text-lg text-ai max-mobile:text-xl">✦</span>
        <span>CS Copilot</span>
      </div>
      <div className="text-[13px] font-semibold text-[#d7ddea] max-mobile:hidden">고객 지원 운영</div>
      <div className="flex items-center gap-2.25 text-[11px]">
        <span className="grid size-6.5 place-items-center rounded-full bg-[#e2a570] font-extrabold text-[#482e20] max-mobile:size-7.25">
          {agent.name.slice(0, 1)}
        </span>
        <span className="max-mobile:hidden">{agent.name}</span>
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
      </div>
    </header>
  );
}
