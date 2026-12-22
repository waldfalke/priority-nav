import { expect, test, type Page } from "@playwright/test"

async function width(page: Page, value: number) {
  await page.getByRole("slider", { name: "Navigation width" }).fill(String(value))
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

test("keeps More aligned and compact icons square, including the inbox badge", async ({ page }) => {
  await page.goto("/?embed")
  await page.evaluate(() => document.fonts.ready.then(() => null))
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const more = nav.getByRole("button", { name: "More" })
  for (const size of [360, 392, 430]) {
    await width(page, size)
    await expect(more).toBeVisible()
    await expect.poll(() => more.evaluate(button => {
      const row = button.closest(".pn-row")!
      return Math.abs(row.getBoundingClientRect().right - button.getBoundingClientRect().right)
    })).toBeLessThan(0.5)
    const compact = nav.locator('.pn-row > li > a[data-pn-mode="compact"]')
    await expect(compact.first()).toBeVisible()
    await expect.poll(() => compact.evaluateAll(links => links.length > 0 && links.every(link => {
      const box = link.getBoundingClientRect()
      return Math.abs(box.width - box.height) < 0.5
    }))).toBe(true)
  }

  await width(page, 530)
  const inbox = nav.locator('.pn-row > li > a[data-pn-item="inbox"]')
  await expect(inbox).toHaveAttribute("data-pn-mode", "compact")
  await expect(inbox.locator(".pn-badge")).toHaveText("3")
  const inboxBox = (await inbox.boundingBox())!
  expect(Math.abs(inboxBox.width - inboxBox.height)).toBeLessThan(0.5)
})

test("keeps item order and aligns each menu icon to its first text line", async ({ page }) => {
  await page.goto("/?embed")
  await page.evaluate(() => document.fonts.ready.then(() => null))
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const topLinks = nav.locator(".pn-row > li > a")
  const order = ["overview", "projects", "analytics", "library", "inbox", "settings"]
  await expect(topLinks).toHaveCount(6)
  expect(await topLinks.evaluateAll(links => links.map(link => link.getAttribute("data-pn-item")))).toEqual(order)

  await width(page, 110)
  const menu = nav.getByRole("button", { name: "Menu" })
  await menu.click()
  const panelLinks = nav.locator(".pn-panel a")
  expect(await panelLinks.evaluateAll(links => links.map(link => link.getAttribute("data-pn-item")))).toEqual(order)
  expect(await panelLinks.getByText("Library", {exact: true}).count()).toBe(1)
  await page.keyboard.press("Escape")
  await expect(menu).toBeFocused()

  await page.setViewportSize({ width: 240, height: 650 })
  await page.getByRole("button", { name: "Long labels" }).click()
  await nav.getByRole("button", { name: "Menu" }).click()
  const library = nav.getByRole("link", { name: "Templates and documentation" })
  const layout = await library.evaluate(link => {
    const range = document.createRange()
    range.selectNodeContents(link.querySelector(".pn-label")!)
    const lines = [...range.getClientRects()]
    const icon = link.querySelector(".pn-icon svg")!.getBoundingClientRect()
    return { lines: lines.length, delta: Math.abs(icon.top + icon.height / 2 - lines[0].top - lines[0].height / 2) }
  })
  expect(layout.lines).toBeGreaterThan(1)
  expect(layout.delta).toBeLessThan(3)
})

test("reports the rendered size of the navigation panel", async ({ page }) => {
  await page.goto("/?embed")
  await width(page, 360)
  await expect(page.locator("output")).toHaveText("360 px")
  await page.locator(".workspace-frame").evaluate(element => { element.style.display = "none" })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(page.locator("output")).toHaveText("360 px")
  await page.locator(".workspace-frame").evaluate(element => { element.style.display = "" })
  await width(page, 392)
  await expect(page.locator("output")).toHaveText("392 px")
})

test("the keyboard demonstration moves a focused link with the width", async ({ page }) => {
  await page.goto("/?embed")
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const overview = nav.getByRole("link", { name: "Overview" })
  await overview.focus()
  await page.keyboard.press("ArrowLeft")
  await expect(page.locator("output")).toHaveText("110 px")
  await expect(nav.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "true")
  await expect(overview).toBeFocused()
  await page.keyboard.press("ArrowRight")
  await expect(nav.getByRole("button", { name: "More" })).toHaveCount(0)
  await expect(overview).toBeFocused()
})

test("the phone embed shows the entire expanded menu without inner scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 326, height: 520 })
  await page.goto("/?embed")
  await page.getByRole("button", { name: "Long labels" }).click()
  await width(page, 110)
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const separation = await page.locator(".workspace-frame").evaluate(frame => {
    const header = frame.querySelector(".workspace-header")!
    const content = frame.querySelector(".workspace-content")!
    return content.getBoundingClientRect().top - header.getBoundingClientRect().bottom
  })
  expect(separation).toBeGreaterThanOrEqual(10)
  await nav.getByRole("button", { name: "Menu" }).click()
  const geometry = await nav.locator(".pn-panel").evaluate(panel => ({
    scrollHeight: panel.scrollHeight,
    clientHeight: panel.clientHeight,
    panelBottom: panel.getBoundingClientRect().bottom,
    viewportBottom: innerHeight,
  }))
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight)
  expect(geometry.panelBottom).toBeLessThanOrEqual(geometry.viewportBottom)
  await nav.getByRole("link", { name: "Workspace preferences" }).click()
  await expect(page.locator(".workspace-title")).toHaveText("Workspace preferences")
})


test("starts with the available width and isolates the preview card from resizing", async ({ page }) => {
  await page.setViewportSize({ width: 324, height: 518 })
  await page.addInitScript(() => {
    function recordFirstFrame() {
      const slider = document.querySelector<HTMLInputElement>("input[type=range]")
      if (slider) document.documentElement.dataset.firstRangeMax = slider.max
      else requestAnimationFrame(recordFirstFrame)
    }
    requestAnimationFrame(recordFirstFrame)
  })
  await page.goto("/?embed")
  const slider = page.getByRole("slider")
  await expect(page.locator("html")).toHaveAttribute("data-first-range-max", /^[1-3]\d\d$/)

  const card = page.locator(".workspace-content")
  const fullCardWidth = (await card.boundingBox())!.width
  await slider.press("Home")
  await expect(page.locator("output")).toHaveText("110 px")
  expect((await page.locator(".workspace-header").boundingBox())!.width).toBeCloseTo(110, 1)
  expect((await card.boundingBox())!.width).toBe(fullCardWidth)
  expect(fullCardWidth).toBeGreaterThan(220)
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeVisible()

  await page.setViewportSize({ width: 507, height: 518 })
  await expect.poll(async () => Number(await slider.getAttribute("max"))).toBeGreaterThan(400)
  await slider.press("End")
  await expect.poll(async () => Number(await slider.inputValue())).toBe(Number(await slider.getAttribute("max")))
  expect((await page.locator(".workspace-header").boundingBox())!.width).toBeCloseTo(Number(await slider.inputValue()), 1)
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBe(507)
})


test("holds the press feedback until a touch finishes or is cancelled", async ({ page }) => {
  await page.goto("/?embed")
  await width(page, 110)
  for (const name of ["Long labels", "Menu"]) {
    const button = page.getByRole("button", { name, exact: true })
    await button.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true })
    await expect(button).toHaveAttribute("data-pn-pressed", "")
    await button.dispatchEvent("pointercancel", { pointerType: "touch", isPrimary: true })
    await expect(button).not.toHaveAttribute("data-pn-pressed", "")
  }
  await expect(page.getByRole("button", { name: "Long labels" })).toHaveAttribute("aria-pressed", "false")
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toHaveAttribute("aria-expanded", "false")
})


test("softens row movement around More and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/?embed")
  await page.evaluate(() => document.fonts.ready.then(() => null))
  await page.getByRole("button", { name: "Long labels" }).click()
  await width(page, 350)
  const projects = page.locator('.pn-row [data-pn-item="projects"]')
  await projects.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)))
  const start = (await projects.boundingBox())!.x
  const movement = await page.evaluate(async () => {
    const slider = document.querySelector<HTMLInputElement>("input[type=range]")!
    const link = document.querySelector<HTMLAnchorElement>('.pn-row [data-pn-item="projects"]')!
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
    set.call(slider, "450")
    slider.dispatchEvent(new Event("input", { bubbles: true }))
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const animation = link.getAnimations().find(animation => animation.id === "priority-nav-layout")
    const first = link.getBoundingClientRect().left
    if (animation) await animation.finished
    return { animated: Boolean(animation), first, settled: link.getBoundingClientRect().left }
  })
  expect(movement.animated).toBe(true)
  expect(movement.first).toBeGreaterThan(movement.settled)
  expect(movement.settled).toBeLessThan(start - 75)

  const shrinking = await page.evaluate(async () => {
    const slider = document.querySelector<HTMLInputElement>("input[type=range]")!
    const trigger = document.querySelector<HTMLButtonElement>(".pn-trigger")!
    const row = trigger.closest(".pn-row")!
    const layer = document.querySelector(".pn-exit-layer")!
    const size = () => ({
      width: trigger.getBoundingClientRect().width,
      height: row.getBoundingClientRect().height,
      edge: Math.abs(trigger.getBoundingClientRect().right - row.getBoundingClientRect().right),
    })
    const before = size()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
    set.call(slider, "350")
    slider.dispatchEvent(new Event("input", { bubbles: true }))
    const sizes = [size()]
    await new Promise(resolve => requestAnimationFrame(() => { sizes.push(size()); resolve(null) }))
    await new Promise(resolve => requestAnimationFrame(() => { sizes.push(size()); resolve(null) }))
    return { before, sizes, departing: layer.children.length, hidden: layer.getAttribute("aria-hidden") }
  })
  expect(shrinking.departing).toBeGreaterThan(0)
  expect(shrinking.hidden).toBe("true")
  for (const dimensions of shrinking.sizes) {
    expect(dimensions.width).toBeCloseTo(shrinking.before.width)
    expect(dimensions.height).toBeCloseTo(shrinking.before.height)
    expect(dimensions.edge).toBeLessThan(.5)
  }
  await expect(page.locator(".pn-exit-layer a")).toHaveCount(0)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect.poll(() => page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true)
  await width(page, 450)
  await expect(page.locator('.pn-row [data-pn-item="analytics"]')).toBeVisible()
  expect(await projects.evaluate(el => el.getAnimations().length)).toBe(0)
})


test("updates a React-driven width even without a row resize notification", async ({ page }) => {
  await page.addInitScript(() => {
    const observe = ResizeObserver.prototype.observe
    ResizeObserver.prototype.observe = function (element, options) {
      if (!element.matches(".pn-row")) observe.call(this, element, options)
    }
  })
  await page.setViewportSize({ width: 324, height: 518 })
  await page.goto("/?embed")
  await page.getByRole("button", { name: "Long labels" }).click()
  await page.getByRole("button", { name: "More", exact: true }).click()
  await page.getByRole("link", { name: "Workspace preferences" }).click()
  await expect(page.locator(".workspace-title")).toHaveText("Workspace preferences")

  await width(page, 110)
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeVisible()
})

test("switches between text and the animated accessible icon in both demos", async ({ page }) => {
  await page.setViewportSize({ width: 324, height: 518 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  for (const url of ["/", "/?embed"]) {
    await page.goto(url)
    if (url === "/") await page.getByRole("checkbox", { name: /Show the current section/ }).uncheck()
    await width(page, 110)
    const menu = page.getByRole("button", { name: "Menu", exact: true })
    await expect(menu).toHaveText("Menu")
    const toggle = page.getByRole("button", { name: "Icon-only menu button" })
    await toggle.click()
    await expect(menu).toHaveText("")
    const box = (await menu.boundingBox())!
    expect(box.width).toBeCloseTo(box.height, 1)
    await menu.press("Enter")
    await expect(menu).toHaveAttribute("aria-expanded", "true")
    expect((await menu.boundingBox())!.width).toBeCloseTo(box.width, 1)
    await expect(menu.locator("path").first()).toHaveCSS("transition-duration", "0.15s, 0.1s")
    await page.emulateMedia({ reducedMotion: "reduce" })
    await expect(menu.locator("path").first()).toHaveCSS("transition-duration", "0s")
    await menu.press("Escape")
    await expect(menu).toBeFocused()
    await expect(menu).toHaveAttribute("aria-expanded", "false")
    await toggle.click()
    await expect(menu).toHaveText("Menu")
    await page.emulateMedia({ reducedMotion: "no-preference" })
  }
})

test("keeps More inside either viewport edge when its menu is wider than the row", async ({ page }) => {
  await page.setViewportSize({ width: 324, height: 518 })
  await page.goto("/?embed")
  for (const [mode, size] of [["text", 156], ["icon", 119]] as const) {
    if (mode === "icon") await page.getByRole("button", { name: "Icon-only menu button" }).click()
    await width(page, size)
    const more = page.getByRole("button", { name: "More", exact: true })
    const menu = page.locator(".pn-panel")
    await more.click()
    const assertInside = async () => {
      const box = (await menu.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(-0.1)
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.1)
    }
    await assertInside()
    await more.press("Escape")
    const rightEdge = await page.addStyleTag({ content: ".workspace-header { position: fixed; top: 160px; right: 0; z-index: 5 }" })
    await page.setViewportSize({ width: 323, height: 518 })
    await more.click()
    await expect(menu).toBeVisible()
    await expect.poll(async () => {
      const box = (await menu.boundingBox())!
      return box ? box.x + box.width : Infinity
    }).toBeLessThanOrEqual(323.1)
    await assertInside()
    await menu.getByRole("link", { name: "Settings", exact: true }).click()
    await expect(page.locator(".workspace-title")).toHaveText("Settings")
    await rightEdge.evaluate(element => { element.parentNode?.removeChild(element) })
    await page.setViewportSize({ width: 324, height: 518 })
  }
})

test("scrolls only the menu to reveal a link that receives focus during resize", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 650 })
  await page.goto("/?embed")
  const settings = page.getByRole("link", { name: "Settings", exact: true })
  await expect(settings).toBeVisible()
  await page.addStyleTag({ content: ".demo-embed .pn-panel { max-block-size: 90px }" })
  await settings.focus()
  const pageScroll = await page.evaluate(() => window.scrollY)
  await settings.press("ArrowLeft")
  const menu = page.locator(".pn-panel")
  await expect(settings).toBeFocused()
  await expect(menu).toBeVisible()
  expect(await menu.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  const menuBox = (await menu.boundingBox())!
  const linkBox = (await settings.boundingBox())!
  expect(linkBox.y).toBeGreaterThanOrEqual(menuBox.y)
  expect(linkBox.y + linkBox.height).toBeLessThanOrEqual(menuBox.y + menuBox.height)
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll)
  await settings.press("ArrowRight")
  await expect(settings).toBeFocused()
  await expect(menu).toHaveCount(0)
})

test("keeps the notification badge compact beside the Inbox icon", async ({ page }) => {
  await page.goto("/?embed")
  await width(page, 530)
  const inbox = page.locator('.pn-row [data-pn-item="inbox"][data-pn-mode="compact"]')
  const badge = inbox.locator('[data-demo-badge="count"]')
  await expect(badge).toHaveText("3")
  await expect(badge).toHaveCSS("background-color", "rgb(228, 230, 255)")
  await expect(badge).toHaveCSS("color", "rgb(23, 25, 61)")
  const box = (await badge.boundingBox())!
  const icon = (await inbox.locator(".pn-icon").boundingBox())!
  expect(box.height).toBeLessThanOrEqual(14)
  const overlapWidth = Math.max(0, Math.min(box.x + box.width, icon.x + icon.width) - Math.max(box.x, icon.x))
  const overlapHeight = Math.max(0, Math.min(box.y + box.height, icon.y + icon.height) - Math.max(box.y, icon.y))
  expect(overlapWidth * overlapHeight).toBeLessThanOrEqual(icon.width * icon.height * 0.1)
})

test("keeps the disclosure on one line and shows the current section when it fits", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 })
  await page.goto("/#settings")
  await width(page, 210)
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const trigger = nav.locator("[data-slot=overflow-trigger]")
  const label = trigger.locator("[data-slot=overflow-label]")
  const current = page.getByRole("checkbox", { name: /Show the current section/ })
  const iconOnly = page.getByRole("button", { name: "Icon-only menu button" })
  await expect(label).toHaveText("Settings")
  await iconOnly.click()
  await expect(label).toHaveCount(0)
  await expect(trigger).toHaveAccessibleName(/^(Menu|More)$/)
  await expect(current).toBeDisabled()
  await expect(current).not.toBeChecked()
  await iconOnly.click()
  await expect(current).toBeEnabled()
  await expect(current).toBeChecked()
  await expect(label).toHaveText("Settings")
  await width(page, 110)
  await expect(trigger).toHaveAccessibleName("Menu")
  await expect(label).toHaveText("Menu")
  expect(await label.evaluate(element => {
    const text = document.createRange()
    text.selectNodeContents(element)
    return text.getClientRects().length
  })).toBe(1)
  await expect(trigger).toHaveAccessibleDescription("Inbox: 3")
  await page.getByRole("checkbox", { name: /Show a dot for hidden notifications/ }).uncheck()
  await expect(trigger).not.toHaveAttribute("aria-description", /Inbox/)
  await trigger.click()
  await expect(nav.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute("aria-current", "page")
  await trigger.press("Escape")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test("holds the open menu through growth and removes a revoked link immediately", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 850 })
  await page.goto("/tests/browser/fixtures/clipping-host.html?hold#section-1")
  const grid = page.locator("#grid")
  await grid.evaluate(element => {
    element.style.setProperty("--inspector-width", "790px")
    element.setAttribute("data-inspector", "")
  })
  const nav = page.getByRole("navigation", { name: "External host" })
  await nav.getByRole("button", { name: "Menu", exact: true }).click()
  const menu = nav.locator(".pn-panel")
  const revoked = menu.getByRole("link", { name: "Section 5", exact: true })
  await expect(revoked).toBeVisible()
  await grid.evaluate(element => element.removeAttribute("data-inspector"))
  await expect.poll(() => page.locator("#nav-column").evaluate(element => element.clientWidth)).toBe(900)
  await expect(revoked).toBeVisible()
  await revoked.dispatchEvent("pointerdown", { isPrimary: true, button: 0 })
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("revoke-section", { detail: "section-5" })))
  await expect(nav.getByRole("link", { name: "Section 5", exact: true })).toHaveCount(0)
  const next = nav.getByRole("link", { name: "Section 6", exact: true })
  await expect(next).toBeVisible()
  await next.dispatchEvent("click", { detail: 1, button: 0 })
  await expect(page).toHaveURL(/#section-1$/)
  await next.focus()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/#section-6$/)
})

for (const [url, viewportWidth] of [["/", 390], ["/", 1280], ["/?embed", 390], ["/?embed", 1280]] as const) {
  test(`can drag the width slider with an open menu in ${url} at ${viewportWidth}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto(url)
    const hold = page.getByRole("checkbox", { name: /Keep the open menu stable/ })
    const slider = page.getByRole("slider", { name: "Navigation width" })
    const nav = page.getByRole("navigation", { name: "Workspace" })
    const trigger = nav.locator("[data-slot=overflow-trigger]")
    const menu = nav.locator(".pn-panel")
    const dragSlider = async () => {
      const { x, y, width, height } = (await slider.boundingBox())!
      await page.mouse.move(x + 8, y + height / 2)
      await page.mouse.down()
      await page.mouse.move(x + width - 8, y + height / 2, { steps: 8 })
    }

    await hold.check()
    await slider.fill("110")
    await trigger.click()
    await slider.scrollIntoViewIfNeeded()
    await expect(menu.getByRole("link")).toHaveCount(6)
    await dragSlider()
    try {
      await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(200)
      await expect(menu).toBeVisible()
    } finally {
      await page.mouse.up()
    }
    await expect(menu.getByRole("link")).toHaveCount(6)
    await slider.focus()
    await page.keyboard.press("Escape")
    await expect(menu).toBeHidden()
    await expect(nav.getByRole("button", { name: /More|Menu/ })).toHaveCount(viewportWidth === 390 ? 1 : 0)

    await hold.uncheck()
    await slider.fill("110")
    await trigger.click()
    await slider.scrollIntoViewIfNeeded()
    const sliderBox = (await slider.boundingBox())!
    await page.mouse.click(sliderBox.x + sliderBox.width - 8, sliderBox.y + sliderBox.height / 2)
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(200)
    await expect(menu).toBeHidden()
  })
}

test("opens above its trigger when the list cannot fit at the bottom of the window", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 })
  await page.goto("/?embed")
  await width(page, 110)
  await page.addStyleTag({ content: ".workspace-header { position: fixed; bottom: 0; left: 12px; z-index: 5 }" })
  const trigger = page.getByRole("button", { name: "Menu", exact: true })
  await trigger.click()
  const menu = page.locator(".pn-panel")
  await expect(menu).toHaveAttribute("data-pn-above", "")
  const menuBox = (await menu.boundingBox())!
  const triggerBox = (await trigger.boundingBox())!
  expect(menuBox.y).toBeGreaterThanOrEqual(0)
  expect(menuBox.y + menuBox.height).toBeLessThan(triggerBox.y)
  await menu.getByRole("link", { name: "Settings", exact: true }).click()
  await expect(page.locator(".workspace-title")).toHaveText("Settings")
})

test("the live demo exposes both fit policies without a separate settings screen", async ({ page }) => {
  await page.goto("/")
  const nav = page.getByRole("navigation", { name: "Workspace" })
  const settings = page.getByRole("region", { name: "Comparison settings" })
  await expect(nav).toBeVisible()
  await expect(settings).toBeVisible()
  const keep = settings.getByRole("button", { name: "Keep labels", exact: true })
  const more = settings.getByRole("button", { name: "More items", exact: true })
  await expect(more).toHaveAttribute("aria-pressed", "true")
  await keep.click()
  await expect(keep).toHaveAttribute("aria-pressed", "true")
  await expect(more).toHaveAttribute("aria-pressed", "false")
})

test("keeps a clipped host's menu clickable and preserves focus as a sibling column grows", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 550 })
  await page.goto("/tests/browser/fixtures/clipping-host.html")
  const nav = page.getByRole("navigation", { name: "External host" })
  const link = nav.getByRole("link", { name: "Section 8", exact: true })
  await link.focus()
  const grid = page.locator("#grid")
  await grid.evaluate(element => element.setAttribute("data-inspector", ""))
  const menu = nav.locator(".pn-panel")
  await expect(menu).toBeVisible()
  await expect(link).toBeFocused()
  expect(await link.evaluate(element => {
    const box = element.getBoundingClientRect()
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return element.contains(hit)
  })).toBe(true)

  await grid.evaluate(element => element.removeAttribute("data-inspector"))
  await expect(menu).toHaveCount(0)
  await expect(link).toBeFocused()
  await grid.evaluate(element => element.setAttribute("data-inspector", ""))
  const overflowLink = menu.getByRole("link", { name: "Section 8", exact: true })
  await expect(overflowLink).toBeFocused()
  await overflowLink.click()
  await expect(page).toHaveURL(/#section-8$/)
  await expect(menu).toBeHidden()
  const trigger = nav.getByRole("button", { name: "More", exact: true })
  await expect(trigger).toBeFocused()
  await trigger.press("Enter")
  await page.keyboard.press("Tab")
  await expect(menu.getByRole("link").first()).toBeFocused()
  await page.keyboard.press("Shift+Tab")
  await expect(trigger).toBeFocused()
  for (const hiddenLink of await menu.getByRole("link").all()) {
    await page.keyboard.press("Tab")
    await expect(hiddenLink).toBeFocused()
  }
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("applies a new group while holding an open overflow list", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 550 })
  await page.goto("/tests/browser/fixtures/clipping-host.html?hold")
  const nav = page.getByRole("navigation", { name: "External host" })
  const grid = page.locator("#grid")
  await grid.evaluate(element => element.setAttribute("data-inspector", ""))
  await expect(nav.locator(".pn-row > li > a")).toHaveText(["Section 1"])
  await nav.getByRole("button", { name: "More", exact: true }).click()
  await page.keyboard.press("Tab")
  const menu = nav.locator(".pn-panel")
  const focused = menu.getByRole("link", { name: "Section 2", exact: true })
  await expect(focused).toBeFocused()

  await page.evaluate(() => document.dispatchEvent(new Event("group-sections")))

  await expect(menu.getByRole("link").nth(0)).toHaveText("Section 1")
  await expect(menu.getByRole("link").nth(1)).toHaveText("Section 2")
  await expect(focused).toBeFocused()
})

test("holds the menu during sibling-column resizing and refits when the old row stops fitting", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 550 })
  await page.goto("/tests/browser/fixtures/clipping-host.html?hold")
  const nav = page.getByRole("navigation", { name: "External host" })
  const grid = page.locator("#grid")
  const setInspectorWidth = (width: number) => grid.evaluate(async (element, width) => {
    element.style.setProperty("--inspector-width", `${width}px`)
    element.setAttribute("data-inspector", "")
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, width)
  const column = page.locator("#nav-column")
  const row = nav.locator(".pn-row > li > a")
  const menu = nav.locator(".pn-panel")
  const links = menu.getByRole("link")
  await setInspectorWidth(690)
  await expect(row).toHaveText(["Section 1"])
  await nav.getByRole("button", { name: "More", exact: true }).click()
  await page.keyboard.press("Tab")
  const focused = menu.getByRole("link", { name: "Section 2", exact: true })
  await expect(focused).toBeFocused()

  await setInspectorWidth(700)
  await expect.poll(() => column.evaluate(element => element.getBoundingClientRect().width)).toBe(200)
  await expect(row).toHaveText(["Section 1"])
  await expect(links).toHaveCount(7)
  await expect(focused).toBeFocused()

  await setInspectorWidth(780)
  await expect.poll(() => column.evaluate(element => element.getBoundingClientRect().width)).toBe(120)
  await expect(row).toHaveCount(0)
  await expect(links).toHaveCount(8)
  await expect(focused).toBeFocused()
  await expect(focused).toBeInViewport()

  await setInspectorWidth(0)
  await expect.poll(() => column.evaluate(element => element.getBoundingClientRect().width)).toBe(900)
  await expect(row).toHaveCount(0)
  await expect(links).toHaveCount(8)
  await expect(focused).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await expect(row).toHaveCount(8)
})
