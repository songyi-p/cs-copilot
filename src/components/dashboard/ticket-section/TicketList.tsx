import { useMemo } from "react";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { SearchInput } from "@/components/common/SearchInput";
import type { Customer, Ticket } from "@/types/entities";
import { categoryLabel, statusLabel, statusTone } from "@/utils/constants";
import { formatDate } from "@/utils/lib";
import { cn } from "@/utils/lib";

export function TicketList({
  tickets,
  customers,
  selectedId,
  searchTerm,
  isSearching,
  onSelect,
  onSearchChange,
  onSearchClear,
}: {
  tickets: Ticket[];
  customers: Customer[];
  selectedId: string;
  searchTerm: string;
  isSearching: boolean;
  onSelect: (ticket: Ticket) => void;
  onSearchChange: (value: string) => void;
  onSearchClear: () => void;
}) {
  const customerById = useMemo(() => {
    const customerMap = new Map<string, Customer>();
    for (const customer of customers) {
      customerMap.set(customer.customerId, customer);
    }
    return customerMap;
  }, [customers]);

  return (
    <aside className="flex min-h-0 flex-col overflow-y-auto border-r border-line bg-white scrollbar-gutter-stable max-mobile:border-r-0">
      <div className="flex items-start justify-between px-4.5 pt-5.5 pb-3.5 max-mobile:px-5 max-mobile:pt-6 max-mobile:pb-4">
        <div>
          <p className="mb-1 font-mono text-[10px] font-medium tracking-[1.3px] text-eyebrow">
            INBOX
          </p>
          <h1 className="m-0 text-[17px] font-bold tracking-[-0.5px] max-mobile:text-[19px]">
            문의 목록{" "}
            <span className="align-middle ml-1 text-[11px] text-[#98a3b5] max-mobile:text-xs">
              {tickets.length}
            </span>
          </h1>
        </div>
        <Button variant="ghost" size="icon" aria-label="필터" className="cursor-default">
          ☷
        </Button>
      </div>
      <SearchInput
        value={searchTerm}
        placeholder="문의 검색"
        ariaLabel="문의 검색"
        isLoading={isSearching}
        onChange={onSearchChange}
        onClear={onSearchClear}
        className="mx-3.5 mb-3 max-mobile:mx-4 max-mobile:mb-3.25"
      />
      <div className="min-h-0 flex-1 overflow-y-auto max-mobile:flex max-mobile:overflow-auto">
        {tickets.length === 0 && searchTerm.trim() && !isSearching && (
          <div className="w-full border-t border-border-subtle px-5 py-8 text-center">
            <p className="text-xs font-semibold text-[#697589]">검색 결과가 없습니다</p>
            <p className="mt-1.5 text-[10px] leading-4 text-muted">
              문의 번호, 고객명 또는 문의 내용으로 다시 검색해 보세요.
            </p>
          </div>
        )}
        {tickets.map((ticket) => {
          const customer = customerById.get(ticket.customerId);
          return (
            <button
              className={cn(
                "w-full border-0 border-t border-border-subtle bg-white px-4.5 pt-3 pb-2.75 text-left text-inherit max-mobile:min-w-57.5 max-mobile:border-b max-mobile:border-b-line max-mobile:px-5 max-mobile:pt-3.5 max-mobile:pb-3.25",
                ticket.ticketId === selectedId &&
                  "border-l-3 border-l-brand bg-[#f0f3ff] pl-3.75 max-mobile:pl-4.25",
              )}
              onClick={() => onSelect(ticket)}
              key={ticket.ticketId}
            >
              <div className="flex items-center justify-between">
                <strong className="text-xs max-mobile:text-[13px]">
                  {customer?.name ?? "고객 정보 없음"}
                </strong>
                <time className="text-[9px] text-timestamp max-mobile:text-[10px]">
                  {formatDate(ticket.createdAt)}
                </time>
              </div>
              <p className="my-1.5 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-semibold leading-5.5 max-mobile:my-1.75 max-mobile:text-xs max-mobile:leading-6">
                {ticket.title}
              </p>
              <div className="flex items-center gap-1.5 text-[9px] text-[#8490a0] max-mobile:gap-1.75 max-mobile:text-[10px]">
                <Badge tone={statusTone[ticket.status] ?? "neutral"}>
                  {statusLabel[ticket.status]}
                </Badge>
                <span>{categoryLabel[ticket.category]}</span>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
