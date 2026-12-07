import { expect, test, type Page } from "@playwright/test"

const scopedUrl = "/?workspace&search=scoped"

async function geometry(page: Page) {
  return page.getByRole("group", { name: "Workspace toolbar" }).evaluate(bar => {
    const nav = bar.querySelector("nav")!.getBoundingClientRect()
    const input = bar.querySelector("input")!.getBoundingClientRect()
    const slot = bar.querySelector(".workbar-search")!.getBoundingClientRect()
    const select = bar.querySelector("select")?.getBoundingClientRect()
    return {
      viewport: innerWidth,
      bar: bar.getBoundingClientRect().width,
      nav: nav.width,
      slot: slot.width,
      input: input.width,
      scope: select?.width ?? null,
      inline: Math.abs(nav.top - slot.top) < 8,
      outsideSlot: Math.max(0, (select ?? input).right - slot.right),
      outsideViewport: Math.max(0, (select ?? input).right + scrollX - innerWidth),
      pageWidth: document.documentElement.scrollWidth,
    }
  })
}

test("records what survives the search swap and where the second search escapes its slot", async ({ page }, info) => {
  await page.setViewportSize({ width: 800, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  const search = page.getByRole("searchbox", { name: "Find a file" })
  const scope = page.getByRole("combobox", { name: "File type" })
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const projects = nav.getByRole("link", { name: "Projects", exact: true })
  const result = page.getByRole("button", { name: /Stock reconciliation/ })
  const close = page.getByRole("button", { name: "Close file" })
  const keepSection = page.getByRole("button", { name: "Keep current section" })
  const keepSearch = page.getByRole("button", { name: "Keep search" })
  const evidence: Record<string, Awaited<ReturnType<typeof geometry>>> = {}
  const capture = async (label: string) => {
    const path = info.outputPath(label + ".png")
    await page.screenshot({ path, fullPage: true })
    await info.attach(label, { path })
  }

  await page.goto("/?workspace")
  await page.evaluate(() => document.fonts.ready)
  await search.fill("Stock")
  await result.click()
  await expect(projects).toBeHidden()
  evidence.plain800 = await geometry(page)
  expect(evidence.plain800.outsideSlot).toBe(0)

  await page.goto(scopedUrl)
  await page.evaluate(() => document.fonts.ready)
  await scope.selectOption("Document")
  await expect(result).toHaveCount(0)
  await scope.selectOption("Spreadsheet")
  await search.fill("Stock")
  await result.click()
  await expect(close).toBeFocused()
  await expect(projects).toBeHidden()
  evidence.scoped800 = await geometry(page)
  expect(evidence.scoped800).toMatchObject({ bar: evidence.plain800.bar, nav: evidence.plain800.nav, slot: evidence.plain800.slot })
  expect(evidence.scoped800.outsideSlot).toBeGreaterThan(0)
  expect(evidence.scoped800.pageWidth).toBe(800)
  await capture("scoped-800-keep-search")

  await keepSection.click()
  await expect(projects).toHaveText("Projects")
  await expect(projects).toHaveAttribute("aria-current", "page")
  evidence.section800 = await geometry(page)
  expect(evidence.section800).toMatchObject({ bar: evidence.scoped800.bar, inline: false, outsideSlot: 0 })
  await capture("scoped-800-keep-section")

  await keepSearch.click()
  await search.focus()
  await search.press("End")
  await page.setViewportSize({ width: 390, height: 900 })
  await expect(search).toBeFocused()
  await page.keyboard.type("!")
  await expect(search).toHaveValue("Stock!")
  await page.keyboard.press("Backspace")
  await expect(scope).toHaveValue("Spreadsheet")
  evidence.scoped390 = await geometry(page)
  expect(evidence.scoped390.outsideViewport).toBeGreaterThan(0)
  expect(evidence.scoped390.pageWidth).toBeGreaterThan(390)
  await capture("scoped-390-keep-search")
  await nav.getByRole("button").click()
  await expect(projects).toHaveAttribute("aria-current", "page")
  await page.keyboard.press("Escape")

  await keepSection.click()
  await expect(projects).toHaveAttribute("aria-current", "page")
  await expect.poll(async () => (await geometry(page)).pageWidth).toBe(390)
  evidence.section390 = await geometry(page)
  expect(evidence.section390.outsideSlot).toBe(0)
  await capture("scoped-390-keep-section")

  await search.focus()
  await page.setViewportSize({ width: 800, height: 900 })
  await expect(search).toBeFocused()
  await close.click()
  await expect(page.getByRole("heading", { name: "Project files" })).toBeFocused()
  await result.click()
  await close.click()
  await expect(result).toBeFocused()
  await expect(search).toHaveValue("Stock")
  await expect(scope).toHaveValue("Spreadsheet")
  await expect(projects).toHaveAttribute("aria-current", "page")
  evidence.restored800 = await geometry(page)
  expect(evidence.restored800.bar).toBeGreaterThan(evidence.section800.bar)
  await info.attach("portability measurements (CSS px)", {
    body: JSON.stringify(evidence, null, 2),
    contentType: "application/json",
  })
})
