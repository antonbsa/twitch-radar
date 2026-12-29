/**
 * Rendered box art sizes (Twitch's 3:4 poster ratio): `md` for list rows and
 * dialog titles, `cover` for the small stack on a channel row (ADR 0058).
 */
export const BOX_ART_SIZES = {
  md: { width: 40, height: 54 },
  cover: { width: 26, height: 35 },
} as const

export type BoxArtSize = keyof typeof BOX_ART_SIZES

/** Twitch returns box art as a template with `{width}x{height}` placeholders. */
export function boxArtSrc(template: string, size: BoxArtSize = "md"): string {
  const { width, height } = BOX_ART_SIZES[size]
  return template
    .replace("{width}", String(width))
    .replace("{height}", String(height))
}
