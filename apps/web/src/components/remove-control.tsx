import { useLayoutEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import { useLanguage } from "@/context/language-context"
import { cn } from "@/lib/utils"

const TAP_SIZE = 44

/** Row classes whose tint follows the armed state of its `RemoveControl`. */
export function removableRowClass(armed: boolean) {
  return cn(
    "transition-colors duration-200 motion-reduce:transition-none",
    armed && "bg-destructive/15",
  )
}

/**
 * Two-step remove button: the X and the "Remove" label are two states of one
 * persistent button, so focus and the confirming tap stay on the same element.
 * Width is animated in pixels because `auto` can't be transitioned. The two
 * contents fade one after the other inside the same 200ms (outgoing first),
 * so they never overlap legibly.
 */
export function RemoveControl({
  armed,
  onArm,
  onRemove,
  label,
}: {
  armed: boolean
  onArm: () => void
  onRemove: () => void
  label: string
}) {
  const { t } = useLanguage()
  const textRef = useRef<HTMLSpanElement>(null)
  const [armedWidth, setArmedWidth] = useState(TAP_SIZE)

  // Re-measured when the language changes, since the label's width does.
  useLayoutEffect(() => {
    setArmedWidth(Math.max(TAP_SIZE, textRef.current?.offsetWidth ?? 0))
  }, [t])

  return (
    <button
      type="button"
      aria-label={label}
      data-confirming={armed || undefined}
      onClick={armed ? onRemove : onArm}
      style={{ width: armed ? armedWidth : TAP_SIZE }}
      className={cn(
        "relative h-11 shrink-0 justify-self-end overflow-hidden rounded-lg transition-[width,background-color,color] duration-200 motion-reduce:transition-none",
        armed
          ? "bg-destructive text-white"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 flex w-11 items-center justify-center transition-opacity duration-100 motion-reduce:transition-none",
          armed ? "opacity-0" : "delay-100",
        )}
      >
        <X className="size-4" />
      </span>
      <span
        ref={textRef}
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 right-0 flex items-center px-4 text-sm font-semibold whitespace-nowrap transition-opacity duration-100 motion-reduce:transition-none",
          armed ? "delay-100" : "opacity-0",
        )}
      >
        {t("common.remove")}
      </span>
    </button>
  )
}
