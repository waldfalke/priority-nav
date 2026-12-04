export type ItemWidth = { full: number; compact?: number }
export type Presentation = "full" | "compact" | "hidden"

export function fitNavigation(items: ItemWidth[], available: number, gap: number, more: number): Presentation[] {
  const minimum = items.map(({ full, compact }) => Math.min(full, compact ?? full))
  let prefixWidth = 0
  let count = 0
  let occupied = 0

  // Check every prefix. Showing the final link removes the trigger and its gap.
  for (let index = 0; index < items.length; index++) {
    prefixWidth += minimum[index] + (index > 0 ? gap : 0)
    const needsMore = index < items.length - 1
    const width = prefixWidth + (needsMore ? more + gap : 0)
    if (width <= available) {
      count = index + 1
      occupied = width
    }
  }

  return items.map(({ full }, index) => {
    if (index >= count) return "hidden"
    const upgrade = full - minimum[index]
    if (upgrade > available - occupied) return "compact"
    occupied += upgrade
    return "full"
  })
}
