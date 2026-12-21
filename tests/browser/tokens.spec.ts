import { expect, test } from "@playwright/test"

// The component places the panel in the top layer by a length token it reads through its probe.
// The browser resolves the token there, so a calc() gives the JS the same px the CSS would use.
const offsets = [
  { token: null, expected: "0.4 * rem" },
  { token: "calc(.25rem + 3px)", expected: "0.25 * rem + 3" },
] as const

for (const { token, expected } of offsets) {
  test(`the panel stands ${token ?? "the default offset"} from its trigger`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await page.goto("/")
    await page.evaluate(() => document.fonts.ready)
    if (token) await page.addStyleTag({ content: `.workspace-header .pn-root { --pn-panel-offset: ${token}; }` })
    const nav = page.getByRole("navigation", { name: "Workspace" })
    const trigger = nav.locator("button.pn-trigger")
    await trigger.click()
    const panel = nav.locator(".pn-panel")
    await expect(panel).toBeVisible()
    const rem = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize))
    const want = expected === "0.4 * rem" ? 0.4 * rem : 0.25 * rem + 3
    await expect.poll(() => page.evaluate(() => {
      const anchor = document.querySelector(".workspace-header .pn-trigger")!.getBoundingClientRect()
      const menu = document.querySelector<HTMLElement>(".workspace-header .pn-panel")!
      const box = menu.getBoundingClientRect()
      return menu.hasAttribute("data-pn-above") ? anchor.top - box.bottom : box.top - anchor.bottom
    })).toBeCloseTo(want, 1)
  })
}


test("an invalid easing token cannot stop a resize", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", error => errors.push(error.message))
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/?embed")
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const slider = page.getByRole("slider", { name: "Navigation width" })
  await expect(page.locator(".pn-row a[data-pn-item]")).toHaveCount(6)
  await page.addStyleTag({ content: ".pn-root { --pn-motion-easing: ease, linear; }" })
  await slider.press("Home")
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  expect(errors).toEqual([])
  await expect(page.locator(".pn-row .pn-trigger")).toBeVisible()
  await expect(page.locator(".pn-exit-layer a")).toHaveCount(0)
})
