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
