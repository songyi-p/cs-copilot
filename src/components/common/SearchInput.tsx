import type { ChangeEvent } from "react";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { cn } from "@/utils/lib";

export function SearchInput({
  value,
  placeholder,
  ariaLabel,
  isLoading = false,
  onChange,
  onClear,
  className,
}: {
  value: string;
  placeholder: string;
  ariaLabel: string;
  isLoading?: boolean;
  onChange: (value: string) => void;
  onClear: () => void;
  className?: string;
}) {
  const changeValue = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <div
      className={cn(
        "flex h-8 items-center gap-2 rounded-md bg-canvas px-2.5 text-[#8995a8] focus-within:ring-2 focus-within:ring-brand/20 max-mobile:h-8.75 max-mobile:px-2.75",
        className,
      )}
    >
      <span aria-hidden="true" className="text-xs">
        ⌕
      </span>
      <input
        type="search"
        value={value}
        maxLength={100}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={changeValue}
        className="min-w-0 flex-1 border-0 bg-transparent text-[11px] text-[#43464a] outline-none placeholder:text-[#898d96] max-mobile:text-xs [&::-webkit-search-cancel-button]:hidden"
      />
      {isLoading && (
        <LoadingSpinner
          aria-label="검색 중"
          size="sm"
          className="border-t-brand"
        />
      )}
      {!isLoading && value && (
        <button
          type="button"
          aria-label="검색어 지우기"
          onClick={onClear}
          className="grid size-4 cursor-pointer place-items-center rounded-full border-0 bg-[#d7dde7] text-[10px] leading-none text-white hover:bg-[#b8c1d0]"
        >
          ×
        </button>
      )}
    </div>
  );
}
