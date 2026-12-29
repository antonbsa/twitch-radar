import { Plus } from "lucide-react"

/** Section title with its "+ Add" text button at the right. */
export function SectionHeading({
  title,
  addLabel,
  addText,
  onAdd,
}: {
  title: string
  /** Accessible name of the add button; defaults to its visible text. */
  addLabel?: string
  addText: string
  onAdd?: () => void
}) {
  return (
    <div className="mx-4 mt-5 flex min-h-11 items-center justify-between gap-2">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          className="-mr-2 flex h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary"
        >
          <Plus aria-hidden="true" className="size-4" />
          {addText}
        </button>
      )}
    </div>
  )
}
