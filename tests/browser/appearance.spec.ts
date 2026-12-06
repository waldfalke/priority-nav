import { expect, test, type Locator } from "@playwright/test"

const theme = `.workspace-header .pn-root {
  --pn-ink: #263a30;
  --pn-surface: #f7f4e8;
  --pn-active: #cce2c4;
  --pn-hover: #e2ecd8;
  --pn-line: #607963;
  --pn-focus: #963b26;
  --pn-radius: 1rem;
}`

async function minimumRowWidth(nav: Locator) {
  return nav.evaluate(root => {
    const minimums = new Map<string, number>()
    for (const probe of root.querySelectorAll<HTMLElement>("[data-pn-measure]")) {
      const index = probe.dataset.pnIndex!
      minimums.set(index, Math.min(minimums.get(index) ?? Infinity, probe.getBoundingClientRect().width))
    }
    const gap = parseFloat(getComputedStyle(root.querySelector(".pn-row")!).columnGap)
    return [...minimums.values()].reduce((sum, value) => sum + value, (minimums.size - 1) * gap)
  })
}

for (const viewport of [390, 1280]) {
  test(`paint-only theme preserves fit at ${viewport}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewport, height: 900 })
    await page.goto("/")
    await page.evaluate(() => document.fonts.ready)
    const nav = page.getByRole("navigation", { name: "Workspace" })
    const rowLinks = nav.locator(".pn-row > li > a")
    const trigger = nav.locator("button.pn-trigger")
    await expect(trigger).toHaveCount(viewport === 390 ? 1 : 0)
    const snapshot = () => rowLinks.evaluateAll(links => links.map(link => ({
      item: link.getAttribute("data-pn-item"),
      mode: link.getAttribute("data-pn-mode"),
      width: link.getBoundingClientRect().width,
    })))
    const original = await snapshot()
    const threshold = await minimumRowWidth(nav)
    const overview = nav.getByRole("link", { name: "Overview" })
    const defaultPaint = await overview.evaluate(link => getComputedStyle(link).backgroundColor)
    const style = await page.addStyleTag({ content: theme })
    await expect(overview).toHaveCSS("background-color", "rgb(204, 226, 196)")
    await expect(overview).toHaveCSS("border-radius", "16px")
    await expect(trigger).toHaveCount(viewport === 390 ? 1 : 0)
    expect(await snapshot()).toEqual(original)
    expect(await minimumRowWidth(nav)).toBe(threshold)
    if (viewport === 390) {
      await expect(trigger).toHaveCSS("border-top-color", "rgb(96, 121, 99)")
      await trigger.click()
      await expect(nav.locator(".pn-panel")).toHaveCSS("background-color", "rgb(247, 244, 232)")
      await page.keyboard.press("Tab")
      await expect(nav.locator(".pn-panel a").first()).toBeFocused()
      await expect(nav.locator(".pn-panel a").first()).toHaveCSS("outline-color", "rgb(150, 59, 38)")
      await page.keyboard.press("Escape")
      await expect(trigger).toBeFocused()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport)
    } else {
      const settings = nav.getByRole("link", { name: "Settings" })
      await settings.hover()
      await expect(settings).toHaveCSS("background-color", "rgb(226, 236, 216)")
    }
    await style.evaluate(node => node.parentNode?.removeChild(node))
    await expect(overview).toHaveCSS("background-color", defaultPaint)
    expect(await snapshot()).toEqual(original)
  })
}

test("control size moves the overflow threshold and focus without a viewport resize", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await page.evaluate(() => document.fonts.ready)
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const row = nav.locator(".pn-row")
  const rowLinks = row.locator(":scope > li > a")
  const trigger = nav.locator("button.pn-trigger")
  const setRowWidth = (px: number) => row.evaluate((node, size) => { node.style.inlineSize = `${size}px` }, px)
  const settings = nav.getByRole("link", { name: "Settings" })
  await expect(rowLinks).toHaveCount(6)
  const original = await minimumRowWidth(nav)
  await setRowWidth(Math.ceil(original) - 1)
  await expect(trigger).toBeVisible()
  await setRowWidth(Math.ceil(original))
  await expect(rowLinks).toHaveCount(6)
  await settings.focus()

  const style = await page.addStyleTag({ content: ".workspace-header .pn-root { --pn-control-size: 4rem; }" })
  const updated = await minimumRowWidth(nav)
  await test.info().attach("all-links thresholds", {
    body: JSON.stringify({ original, updated }),
    contentType: "application/json",
  })
  expect(updated).toBeGreaterThan(original)
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await expect(nav.locator(".pn-panel").getByRole("link", { name: "Settings" })).toBeFocused()
  const geometry = await nav.evaluate(root => {
    const visible = [...root.querySelectorAll<HTMLElement>(".pn-row > li > a")].map((link, index) => {
      const probe = root.querySelector(`[data-pn-index="${index}"][data-pn-measure="${link.dataset.pnMode}"]`)!
      return Math.abs(link.getBoundingClientRect().width - probe.getBoundingClientRect().width)
    })
    const button = root.querySelector(".pn-row .pn-trigger")!.getBoundingClientRect()
    const probe = root.querySelector("[data-pn-more]")!.getBoundingClientRect()
    const last = root.querySelector(".pn-row > li:nth-last-child(2) > a")!.getBoundingClientRect()
    return { difference: Math.max(...visible, Math.abs(button.width - probe.width)), clearance: button.left - last.right }
  })
  expect(geometry.difference).toBeLessThan(0.1)
  expect(geometry.clearance).toBeGreaterThanOrEqual(0)
  await setRowWidth(Math.ceil(updated) - 1)
  await expect(trigger).toBeVisible()
  await setRowWidth(Math.ceil(updated))
  await expect(rowLinks).toHaveCount(6)
  await expect(row.getByRole("link", { name: "Settings" })).toBeFocused()
  await style.evaluate(node => node.parentNode?.removeChild(node))
  await setRowWidth(Math.ceil(original))
  await expect(rowLinks).toHaveCount(6)
  await expect(settings).toBeFocused()
})
