import type { ComponentProps, ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Shared row columns: 40px leading, text, trailing control, 16px gutters; the dividers' `left` (gutter + leading column + gap) must match. */
export const ROW_GRID =
  "grid min-h-14 w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-1.5 text-left"

/** List whose rows are separated by dividers inset past the leading column. */
export function RowList({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "[&>li]:relative [&>li+li]:before:absolute [&>li+li]:before:top-0 [&>li+li]:before:right-4 [&>li+li]:before:left-[4.25rem] [&>li+li]:before:h-px [&>li+li]:before:bg-border",
        className,
      )}
      {...props}
    />
  )
}

/** Title plus optional second line, truncated so rows keep their height. */
export function RowText({
  title,
  subtitle,
  subtitleClassName,
}: {
  title: ReactNode
  subtitle?: ReactNode
  subtitleClassName?: string
}) {
  return (
    <span className="block min-w-0">
      <span className="block truncate text-[15px] font-medium">{title}</span>
      {subtitle != null && (
        <span
          className={cn(
            "block truncate text-[13px] text-muted-foreground",
            subtitleClassName,
          )}
        >
          {subtitle}
        </span>
      )}
    </span>
  )
}
