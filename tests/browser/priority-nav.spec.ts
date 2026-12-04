import { expect, test, type Page } from "@playwright/test"

async function width(page: Page, value: number) {
  await page.getByRole("slider", { name: "Panel width" }).fill(String(value))
}

test("all four presentations keep one accessible link for each destination", async ({ page }) => {
  await page.goto("/")
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const overview = nav.getByRole("link", { name: "Overview" })
  await width(page, 850)
  await expect(overview).toHaveAttribute("aria-current", "page")
  await expect(nav.getByRole("button", { name: /More|Menu/ })).toHaveCount(0)

  await width(page, 530)
  await expect(nav.locator('[data-pn-mode="compact"]').first()).toBeVisible()

  await width(page, 275)
  const more = nav.getByRole("button", { name: "More" })
  await more.click()
  await expect(nav.getByRole("link", { name: "Settings" })).toHaveText("Settings")
  await expect(nav.getByRole("link", { name: "Settings" })).toHaveCount(1)
  await page.keyboard.press("Escape")
  await expect(more).toBeFocused()

  await width(page, 110)
  await nav.getByRole("button", { name: "Menu" }).click()
  await expect(nav.getByRole("link")).toHaveCount(6)
  await expect(overview).toHaveText("Overview")
})

test("keeps the same keyboard target when it moves between row and disclosure", async ({ page }) => {
  await page.goto("/")
  await width(page, 850)
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const settings = nav.getByRole("link", { name: "Settings" })
  await settings.focus()
  await page.evaluate(() => {
    const slider = document.querySelector<HTMLInputElement>("input[type=range]")!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "250")
    slider.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await expect(nav.getByRole("button", { name: "More" })).toHaveAttribute("aria-expanded", "true")
  await expect(settings).toBeFocused()
  await page.evaluate(() => {
    const slider = document.querySelector<HTMLInputElement>("input[type=range]")!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "850")
    slider.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await expect(nav.getByRole("button", { name: "More" })).toHaveCount(0)
  await expect(settings).toBeFocused()
})

test("fits inside a phone and reflows after labels get longer", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 })
  await page.goto("/")
  const nav = page.getByRole("navigation", { name: "Workspace" })
  await expect(nav.getByRole("button", { name: "More" })).toBeVisible()
  await page.getByRole("button", { name: "Long labels" }).click()
  await expect(nav.getByRole("button", { name: /More|Menu/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  expect(await nav.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)
})
