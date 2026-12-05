import assert from "node:assert/strict"
import test from "node:test"
import { fitNavigation } from "../registry/fit-navigation.ts"

const items = [
  { full: 112, compact: 42 },
  { full: 94 },
  { full: 110, compact: 44 },
]
const fit = (width: number) => fitNavigation(items, width, 8, 78)

test("a full row never reserves space for the disclosure", () => {
  assert.deepEqual(fit(332), ["full", "full", "full"])
})
test("retains the longest priority prefix and prefers its earlier labels", () => {
  assert.deepEqual(fit(270), ["full", "full", "compact"])
  assert.deepEqual(fit(230), ["compact", "full", "compact"])
  const extended = [...items, {full:155}]
  assert.deepEqual(fitNavigation(extended, 235, 8, 78), ["compact", "full", "hidden", "hidden"])
  assert.deepEqual(fitNavigation(extended, 355, 8, 78), ["full", "full", "compact", "hidden"])
})
test("has a full-menu fallback and never compacts a misconfigured item", () => {
  assert.deepEqual(fit(119), ["hidden", "hidden", "hidden"])
  assert.deepEqual(fitNavigation([{full:55,compact:90}], 55, 8, 78), ["full"])
})
test("counts fractional widths and each gap without rounding up to a fit", () => {
  const sized = [{ full:40.25 }, { full:40.25 }]
  assert.deepEqual(fitNavigation(sized, 88.49, 8, 30), ["full", "hidden"])
  assert.deepEqual(fitNavigation(sized, 88.5, 8, 30), ["full", "full"])
})

test("preserving labels keeps an earlier full label when the next item starts fitting", () => {
  const sized = [{ full: 100, compact: 40 }, { full: 80 }, { full: 200 }]
  assert.deepEqual(fitNavigation(sized, 159, 0, 40, "preserve-labels"), ["full", "hidden", "hidden"])
  assert.deepEqual(fitNavigation(sized, 160, 0, 40, "preserve-labels"), ["full", "hidden", "hidden"])
  assert.deepEqual(fitNavigation(sized, 220, 0, 40, "preserve-labels"), ["full", "full", "hidden"])
  assert.deepEqual(fitNavigation(sized, 320, 0, 40, "preserve-labels"), ["full", "full", "hidden"])
  assert.deepEqual(fitNavigation(sized, 380, 0, 40, "preserve-labels"), ["full", "full", "full"])
})

test("consecutive items in a group cross into overflow together in either policy", () => {
  const sized = [{ full: 45, group: "history" }, { full: 45, group: "history" }, { full: 100 }]
  for (const policy of ["maximize-items", "preserve-labels"] as const) {
    assert.deepEqual(fitNavigation(sized, 129, 0, 40, policy), ["hidden", "hidden", "hidden"])
    assert.deepEqual(fitNavigation(sized, 130, 0, 40, policy), ["full", "full", "hidden"])
  }
})

test("generated layouts keep group boundaries, prefix order and the available width", () => {
  let seed = 41
  const next = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % max
  }

  for (let sample = 0; sample < 100; sample++) {
    const length = 2 + next(17)
    const gap = next(12)
    const more = 25 + next(85)
    const sized = Array.from({ length }, (_, index) => {
      const full = 35 + next(120)
      return { full, compact: next(2) ? 30 : undefined, group: index % 4 < 2 ? String(Math.floor(index / 4)) : undefined }
    })
    for (const policy of ["maximize-items", "preserve-labels"] as const) {
      for (let available = more; available < 850; available += 13.25) {
        const layout = fitNavigation(sized, available, gap, more, policy)
        let hidden = false
        const occupied: number[] = []
        for (let i = 0; i < length; i++) {
          const mode = layout[i]
          if (i > 0 && sized[i].group && sized[i].group === sized[i - 1].group) {
            assert.equal(mode === "hidden", layout[i - 1] === "hidden")
          }
          if (mode === "hidden") {
            hidden = true
            continue
          }
          assert.equal(hidden, false)
          if (mode === "compact") assert.notEqual(sized[i].compact, undefined)
          occupied.push(mode === "compact" ? sized[i].compact! : sized[i].full)
        }
        if (hidden) occupied.push(more)
        const total = occupied.reduce((sum, item) => sum + item, 0) + gap * Math.max(0, occupied.length - 1)
        assert.ok(total <= available, `${policy}: ${total} > ${available}`)
      }
    }
  }
})
