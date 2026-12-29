import { Skeleton } from "@/components/ui/skeleton"
import { ROW_GRID } from "@/components/list-rows"
import { cn } from "@/lib/utils"

/** Loading placeholder with the same columns and height as an alert row. */
export function AlertRowSkeleton({ round = false }: { round?: boolean }) {
  return (
    <div aria-hidden data-testid="alert-row-skeleton" className={ROW_GRID}>
      <Skeleton className={cn("h-[54px] w-10", round && "h-10 rounded-full")} />
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-24" />
      </div>
      <span />
    </div>
  )
}
