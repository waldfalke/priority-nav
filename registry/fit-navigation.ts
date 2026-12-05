export type ItemWidth = { full: number; compact?: number; group?: string }
export type Presentation = "full" | "compact" | "hidden"
export type FitPolicy = "maximize-items" | "preserve-labels"

export function fitNavigation(items: ItemWidth[], available: number, gap: number, more: number, policy: FitPolicy = "maximize-items"): Presentation[] {
  const minimum = items.map(({ full, compact }) => Math.min(full, compact ?? full))
  let prefixWidth = 0
  let fullWidth = 0
  let count = 0
  let fullCount = 0
  let firstCompactGroup = 0
  let occupied = 0

  // Check every complete prefix. Showing the final link removes the trigger and its gap.
  for (let index = 0; index < items.length; index++) {
    const item = items[index]
    const itemGap = index > 0 ? gap : 0
    prefixWidth += minimum[index] + itemGap
    fullWidth += item.full + itemGap
    if (item.group && item.group === items[index + 1]?.group) continue

    const reserve = index < items.length - 1 ? more + gap : 0
    if (fullWidth + reserve <= available) fullCount = index + 1
    if (prefixWidth + reserve <= available) {
      count = index + 1
      occupied = prefixWidth + reserve
      if (!firstCompactGroup) firstCompactGroup = count
    }
  }

  if (policy === "preserve-labels") {
    // At the narrowest sizes, keep the first group available if its compact form fits.
    if (!fullCount && firstCompactGroup) {
      return items.map(({ full }, index) =>
        index >= firstCompactGroup ? "hidden" : minimum[index] < full ? "compact" : "full")
    }
    return items.map((_, index) => index < fullCount ? "full" : "hidden")
  }

  return items.map(({ full }, index) => {
    if (index >= count) return "hidden"
    const upgrade = full - minimum[index]
    if (upgrade > available - occupied) return "compact"
    occupied += upgrade
    return "full"
  })
}

export function occupiedWidth(items: ItemWidth[], layout: readonly Presentation[], gap: number, more: number): number {
  let total = 0
  let count = 0
  for (const [index, item] of items.entries()) {
    const mode = layout[index] ?? "hidden"
    if (mode === "hidden") continue
    const width = mode === "compact" ? Math.min(item.full, item.compact ?? item.full) : item.full
    total += width + (count++ ? gap : 0)
  }
  return count < items.length ? total + more + (count ? gap : 0) : total
}
