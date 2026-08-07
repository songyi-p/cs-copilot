import type { HTMLAttributes } from "react";
import { cn } from "@/utils/lib";

const sizeStyle = {
  sm: "size-3 border-2 border-spinner-track-muted",
  md: "size-7 border-3 border-spinner-track",
  lg: "size-8 border-3 border-spinner-track",
};

type LoadingSpinnerProps = HTMLAttributes<HTMLSpanElement> & {
  size?: keyof typeof sizeStyle;
};

export function LoadingSpinner({
  size = "md",
  className,
  ...props
}: LoadingSpinnerProps) {
  return (
    <span
      className={cn(
        "animate-spin rounded-full",
        sizeStyle[size],
        "border-t-spinner-accent",
        className,
      )}
      {...props}
    />
  );
}
