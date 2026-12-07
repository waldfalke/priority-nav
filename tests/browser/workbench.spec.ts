import { expect, test, type Page } from "@playwright/test"

const width = 800

async function openWorkbench(page: Page, viewport = width) {
  await page.setViewportSize({ width: viewport, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/?workspace")
  await page.evaluate(() => document.fonts.ready)
}

function controls(page: Page) {
  const nav = page.getByRole("navigation", { name: "Workspace" })
  return {
    nav,
    projects: nav.getByRole("link", { name: "Projects", exact: true }),
    search: page.getByRole("searchbox", { name: "Find a file" }),
    result: page.getByRole("button", { name: /Stock reconciliation/ }),
    close: page.getByRole("button", { name: "Close file" }),
    section: page.getByRole("button", { name: "Keep current section" }),
    keepSearch: page.getByRole("button", { name: "Keep search" }),
  }
}

test("the same workspace allocates one fixed row differently for each composition", async ({ page }, info) => {
  await openWorkbench(page)
  const { nav, projects, search, result, close, section, keepSearch } = controls(page)
  const sameNav = await nav.elementHandle()
  await expect(projects).toHaveAttribute("aria-current", "page")
  await page.getByRole("button", { name: "Navigation alone" }).click()
  await expect(search).toHaveCount(0)
  await expect(projects).toBeVisible()
  const aloneWidth = (await nav.boundingBox())!.width
  await keepSearch.click()
  await expect(search).toBeVisible()
  const initialWidth = (await nav.boundingBox())!.width
  expect(aloneWidth).toBeGreaterThan(initialWidth)
  await search.fill("Stock")
  await result.click()
  await expect(close).toBeFocused()
  const strip = page.getByRole("group", { name: "Workspace toolbar" })
  const measure = async () => ({ toolbar: (await strip.boundingBox())!.width, nav: (await nav.boundingBox())!.width,
    search: (await search.boundingBox())!.width, navY: (await nav.boundingBox())!.y, searchY: (await search.boundingBox())!.y })
  const searchFirst = await measure()
  expect(searchFirst.nav).toBeLessThan(initialWidth)
  await expect(projects).toBeHidden()
  const menu = nav.getByRole("button")
  await menu.click()
  await expect(projects).toHaveAttribute("aria-current", "page")
  await page.keyboard.press("Escape")
  await expect(menu).toBeFocused()
  await info.attach("keep-search", { path: await capture(page, info.outputPath("keep-search.png")) })

  await section.click()
  await expect(projects).toBeVisible()
  await expect(projects).toHaveText("Projects")
  await expect(projects).toHaveAttribute("aria-current", "page")
  await expect(section).toBeFocused()
  await expect(search).toHaveValue("Stock")
  await expect(close).toBeVisible()
  expect(await nav.evaluate((node, previous) => node === previous, sameNav)).toBe(true)
  const sectionFirst = await measure()
  expect(sectionFirst.toolbar).toBe(searchFirst.toolbar)
  expect(sectionFirst.nav).toBeGreaterThan(searchFirst.nav)
  expect(sectionFirst.searchY - sectionFirst.navY).toBeGreaterThan(32)
  expect(Math.abs(searchFirst.searchY - searchFirst.navY)).toBeLessThan(12)
  await info.attach("keep-current-section", { path: await capture(page, info.outputPath("keep-current-section.png")) })
  await info.attach("same-width measurements", { body: JSON.stringify({ aloneWidth, initialWidth, searchFirst, sectionFirst }), contentType: "application/json" })

  await keepSearch.click()
  await expect(projects).toBeHidden()
  await close.click()
  await expect(result).toBeFocused()
  await expect(projects).toHaveAttribute("aria-current", "page")
  await expect(search).toHaveValue("Stock")
  expect((await nav.boundingBox())!.width).toBe(initialWidth)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
})

async function capture(page: Page, path: string) {
  await page.screenshot({ path, fullPage: true })
  return path
}

test("space changes keep the focused input and move a focused current link into and out of disclosure", async ({ page }) => {
  await openWorkbench(page, 1200)
  const { nav, projects, search, result, section, keepSearch } = controls(page)
  await search.fill("Stock")
  await result.click()
  await search.focus()
  await search.press("End")
  await page.setViewportSize({ width, height: 900 })
  await expect(projects).toBeHidden()
  await expect(search).toBeFocused()
  await expect(search).toHaveValue("Stock")
  await page.keyboard.type("!")
  await expect(search).toHaveValue("Stock!")
  await page.keyboard.press("Backspace")

  await page.setViewportSize({ width: 1200, height: 900 })
  await section.click()
  await search.focus()
  const searchOffset = async () => (await search.boundingBox())!.y - (await nav.boundingBox())!.y
  expect(Math.abs(await searchOffset())).toBeLessThan(12)
  await page.setViewportSize({ width, height: 900 })
  expect(await searchOffset()).toBeGreaterThan(32)
  await expect(search).toBeFocused()
  await expect(search).toHaveValue("Stock")

  await page.setViewportSize({ width: 1200, height: 900 })
  await keepSearch.click()
  await expect(projects).toBeVisible()
  await projects.focus()
  await page.setViewportSize({ width, height: 900 })
  await expect(nav.getByRole("button")).toHaveAttribute("aria-expanded", "true")
  await expect(projects).toBeFocused()
  await expect(nav.locator(".pn-panel").getByRole("link", { name: "Projects" })).toBeFocused()
  await page.setViewportSize({ width: 1200, height: 900 })
  await expect(nav.locator(".pn-row").getByRole("link", { name: "Projects" })).toBeFocused()
})

test("phone keeps the search and card usable, with current section reachable in overflow", async ({ page }, info) => {
  await openWorkbench(page, 390)
  const { nav, projects, search, result, close, section } = controls(page)
  await search.fill("Stock")
  await result.click()
  await expect(close).toBeVisible()
  await expect(projects).toBeHidden()
  await nav.getByRole("button").click()
  await expect(projects).toHaveAttribute("aria-current", "page")
  await info.attach("phone-fallback", { path: await capture(page, info.outputPath("phone-fallback.png")) })
  await page.keyboard.press("Escape")
  await section.click()
  await expect(projects).toBeVisible()
  await close.click()
  await expect(search).toHaveValue("Stock")
  await expect(result).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
