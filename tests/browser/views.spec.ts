import { expect, test } from "@playwright/test"
import { states, themes } from "../../demo/states-data"

test("the public page switches between Demo and States in the same document and keeps old links working", async ({ page }) => {
  await page.goto("/")
  const views = page.getByRole("navigation", { name: "Priority Nav examples" })
  const demo = views.getByRole("link", { name: "Demo", exact: true })
  const stand = views.getByRole("link", { name: "States", exact: true })
  const slider = page.getByRole("slider", { name: "Navigation width" })
  const long = page.getByRole("button", { name: "Long labels", exact: true })
  await expect(demo).toHaveAttribute("aria-current", "page")
  await expect(slider).toBeVisible()
  await page.locator(".masthead").evaluate(element => element.setAttribute("data-test-mount", "original"))
  await slider.fill("310")
  await long.click()
  const workspace = page.getByRole("navigation", { name: "Workspace", exact: true })
  await workspace.locator("[data-slot=overflow-trigger]").click()
  await workspace.getByRole("link", { name: "Workspace preferences", exact: true }).click()
  await workspace.locator("[data-slot=overflow-trigger]").click()
  await stand.click()
  await expect(page).toHaveURL(/\/\?view=states$/)
  await expect(stand).toHaveAttribute("aria-current", "page")
  await expect(page.locator("[data-atlas-example]")).toHaveCount(states.length + 1)
  await expect(page.locator(".stand-viewport")).toHaveCount(0)
  await expect(page.locator(".masthead")).toHaveAttribute("data-test-mount", "original")
  await expect(page.getByRole("slider")).toHaveCount(0)
  await demo.click()
  await expect(demo).toHaveAttribute("aria-current", "page")
  await expect(page).toHaveURL(/#settings$/)
  await expect(slider).toHaveValue("310")
  await expect(long).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator(".workspace-title")).toHaveText("Workspace preferences")
  await expect(workspace.locator("[data-slot=overflow-trigger]")).toHaveAttribute("aria-expanded", "false")
  await page.goBack()
  await expect(stand).toHaveAttribute("aria-current", "page")
  await page.goForward()
  await expect(demo).toHaveAttribute("aria-current", "page")
  await expect(slider).toHaveValue("310")

  await page.goto("/states.html")
  await expect(page.locator(".stand-state")).toHaveCount(states.length)
  await expect(page.locator(".stand-cell")).toHaveCount(states.length * themes.length)
  await Promise.all([
    page.waitForURL(/\/\?view=states$/),
    page.getByRole("link", { name: "Navigation states", exact: true }).click(),
  ])
  await expect(stand).toHaveAttribute("aria-current", "page")
  await expect(page.locator("[data-atlas-example]")).toHaveCount(states.length + 1)
})

test("the language popup stays inside a narrow viewport and keeps the selected view", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto("/?lang=zh-CN")
  const trigger = page.getByRole("button", { name: /语言.*简体中文/ })
  const popup = page.getByRole("list", { name: "语言", exact: true })
  const chevron = trigger.locator("svg")
  await expect(chevron).toHaveCSS("rotate", "none")
  await trigger.press("Enter")
  await expect(popup).toBeVisible()
  await expect(chevron).toHaveCSS("rotate", "180deg")
  expect(await popup.evaluate(element => {
    const box = element.getBoundingClientRect()
    return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight
  })).toBe(true)
  await expect(popup.getByRole("button", { name: "简体中文", exact: true })).toHaveAttribute("aria-current", "true")
  await page.keyboard.press("Tab")
  await expect(popup.getByRole("link", { name: "English", exact: true })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(popup).toBeHidden()
  await expect(trigger).toBeFocused()
  await expect(chevron).toHaveCSS("rotate", "none")

  await page.getByRole("link", { name: "状态", exact: true }).click()
  await trigger.click()
  await popup.getByRole("link", { name: "العربية", exact: true }).click()
  await expect(page).toHaveURL(/\?view=states&lang=ar$/)
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl")
  await page.getByRole("button", { name: /اللغة.*العربية/ }).click()
  const arabicPopup = page.getByRole("list", { name: "اللغة", exact: true })
  await expect(arabicPopup).toBeVisible()
  expect(await arabicPopup.evaluate(element => {
    const box = element.getBoundingClientRect()
    return box.left >= 0 && box.right <= innerWidth
  })).toBe(true)
  await page.locator("h1").click()
  await expect(arabicPopup).toBeHidden()
})

test("Spanish is selectable and stays selected through both views", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto("/?view=states&lang=de")
  await page.locator(".language-trigger").click()
  await expect(page.locator(".language-menu li")).toHaveCount(6)
  expect(await page.locator(".language-menu").evaluate(menu => menu.scrollHeight <= menu.clientHeight + 1)).toBe(true)
  await page.getByRole("link", { name: "Español", exact: true }).click()
  await expect(page).toHaveURL(/\?view=states&lang=es$/)
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await expect(page.getByRole("heading", { name: "Estados de la navegación", exact: true })).toBeVisible()
  await expect(page.locator("[data-atlas-example]")).toHaveCount(states.length + 1)
  await page.getByRole("link", { name: "Demo", exact: true }).click()
  await expect(page).toHaveURL(/\?lang=es$/)
  await expect(page.getByRole("slider", { name: "Ancho de la barra", exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Estados", exact: true }).click()
  await expect(page).toHaveURL(/\?view=states&lang=es$/)
})

test("the German fit selector stays in one row and truncates its long label", async ({ page }) => {
  for (const width of [1105, 390, 320]) {
    await page.setViewportSize({ width, height: 780 })
    await page.goto("/?lang=de")
    const buttons = page.locator(".fit-policy button")
    await expect(buttons).toHaveCount(2)
    const box = await buttons.evaluateAll(elements => elements.map(el => {
      const rect = el.getBoundingClientRect()
      return { top: rect.top, width: rect.width, height: rect.height }
    }))
    expect(box[0].top).toBe(box[1].top)
    expect(box.every(button => button.width >= 44 && button.height >= 44)).toBe(true)
    const long = page.getByRole("button", { name: "Beschriftungen behalten", exact: true })
    await expect(long.locator("span")).toHaveCSS("text-overflow", "ellipsis")
    await expect.poll(() => long.locator("span").evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
    await long.press("Enter")
    await expect(long).toHaveAttribute("aria-pressed", "true")
  }
})

test("the narrow embed switches in place and tells its host the new height", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("Missing browser test URL")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.setContent(`<style>body{margin:0}iframe{display:block;width:100%;border:0}</style>
    <iframe id="preview" title="Priority Nav"></iframe>
    <script>
      const frame = document.getElementById("preview");
      window.addEventListener("message", event => {
        if (event.source === frame.contentWindow && event.data?.type === "priority-nav:height") {
          frame.height = String(event.data.height);
        }
      });
      frame.src = "${baseURL}/?embed=combined";
    </script>`)
  const host = page.locator("#preview")
  const frame = page.frameLocator("#preview")
  const views = frame.getByRole("navigation", { name: "Priority Nav examples" })
  const demo = views.getByRole("link", { name: "Demo", exact: true })
  const stand = views.getByRole("link", { name: "States", exact: true })
  const reportedHeight = async () => Number(await host.getAttribute("height"))
  const heightMatchesContent = async () => {
    const contentHeight = await frame.locator("main").evaluate(async root => {
      await document.fonts.ready
      return Math.ceil(root.getBoundingClientRect().height)
    })
    return await reportedHeight() === contentHeight
  }
  await expect(frame.getByRole("slider")).toBeVisible()
  await expect.poll(heightMatchesContent).toBe(true)
  const demoHeight = await reportedHeight()

  await stand.click()
  await expect(host).toHaveCount(1)
  await expect(stand).toHaveAttribute("aria-current", "page")
  const picker = frame.getByRole("group", { name: "State" })
  await expect(picker.getByRole("button")).toHaveCount(states.length)
  await expect(frame.locator(".stand-state")).toHaveCount(1)
  await expect(frame.locator(".stand-cell")).toHaveCount(themes.length)
  const openMenu = picker.getByRole("button", { name: "Menu, open", exact: true })
  await openMenu.click()
  await expect(openMenu).toHaveAttribute("aria-pressed", "true")
  await expect(frame.getByRole("heading", { name: "Menu, open" })).toBeVisible()
  const specimens = frame.locator(".stand-window")
  await expect(specimens).toHaveCount(themes.length)
  for (const specimen of await specimens.all()) {
    // WebKit can pause rendering in an off-screen child frame.
    await specimen.scrollIntoViewIfNeeded()
    const sample = specimen.contentFrame()
    await expect(sample.locator("html")).toHaveAttribute("data-stand-ready", "")
    await expect(sample.getByRole("button", { name: "Menu", exact: true })).toHaveAttribute("aria-expanded", "true")
  }
  await expect(openMenu).toBeFocused()
  await expect(frame.locator(".stand-masthead, .masthead")).toHaveCount(0)
  await expect.poll(heightMatchesContent).toBe(true)
  const standHeight = await reportedHeight()
  expect(standHeight).toBeGreaterThan(demoHeight)
  await expect.poll(() => frame.locator("html").evaluate(root => ({
    horizontal: root.scrollWidth > root.clientWidth,
    vertical: root.scrollHeight > root.clientHeight,
  }))).toEqual({ horizontal: false, vertical: false })

  await demo.click()
  await expect(frame.getByRole("slider")).toBeVisible()
  await expect.poll(heightMatchesContent).toBe(true)
  expect(await reportedHeight()).toBeLessThan(standHeight)
})

test("every state is reachable at 320px and wide specimens expose a scrollable viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto("/?embed=combined&view=states")
  const picker = page.getByRole("group", { name: "State", exact: true })
  for (const state of states) {
    const button = picker.getByRole("button", { name: state.title, exact: true })
    await button.click()
    await expect(button).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("heading", { name: state.title, exact: true })).toBeVisible()
    await expect(page.locator(".stand-cell")).toHaveCount(themes.length)
    const widths = await page.locator(".stand-viewport").evaluateAll(viewports =>
      viewports.map(view => ({ overflow: view.scrollWidth > view.clientWidth, labelled: view.hasAttribute("aria-describedby") }))
    )
    expect(widths.every(view => view.overflow === view.labelled)).toBe(true)
  }
  await picker.getByRole("button", { name: "Current page", exact: true }).click()
  const viewport = page.getByRole("region", { name: "Current page, shadcn · light preview", exact: true })
  await expect(viewport).toHaveAttribute("tabindex", "0")
  await expect(page.getByText("Scroll sideways to see the full preview").first()).toBeVisible()
  expect(await viewport.evaluate(element => {
    element.scrollLeft = element.scrollWidth
    return element.scrollLeft
  })).toBeGreaterThan(0)
  expect(await page.locator("html").evaluate(root => root.scrollWidth)).toBe(320)
})

test("the separate embeds show the demo and one example of every state", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/?embed=demo")
  await expect(page.getByRole("slider", { name: "Navigation width" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Comparison settings" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Priority Nav examples" })).toHaveCount(0)

  await page.goto("/?embed=states")
  await expect(page.getByRole("heading", { name: "Navigation states", level: 1 })).toHaveCSS("font-size", "20px")
  await expect(page.locator("[data-atlas-example]")).toHaveCount(states.length + 1)
  const examples = await page.locator("[data-atlas-example]").evaluateAll(nodes =>
    nodes.map(node => (node as HTMLElement).dataset.atlasExample),
  )
  expect(examples.filter(id => id !== "default").sort()).toEqual(states.map(state => state.id).sort())
  await expect(page.locator(".stand-viewport, .stand-overflow-hint")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "All states" })).toHaveCount(0)
  await expect(page.getByRole("navigation", { name: "Priority Nav examples" })).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 780 })
  const controlBoxes = await page.locator(".atlas-controls figure").evaluateAll(figures =>
    figures.map(figure => ({ top: figure.getBoundingClientRect().top, overflow: figure.scrollWidth > figure.clientWidth })),
  )
  expect(controlBoxes[0].top).toBe(controlBoxes[1].top)
  expect(controlBoxes.some(box => box.overflow)).toBe(false)
  await expect.poll(() => page.locator("html").evaluate(root => root.scrollWidth)).toBe(320)
})

test("the legacy embed keeps the original demo without the view controls", async ({ page }) => {
  await page.goto("/?embed")
  await expect(page.getByRole("slider", { name: "Navigation width" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Priority Nav examples" })).toHaveCount(0)
  await expect(page.getByRole("group", { name: "State", exact: true })).toHaveCount(0)
})

test("the All states menu reveals the chosen pill and the wheel moves the row", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto("/?embed=combined&view=states")
  const toggle = page.getByRole("button", { name: "All states" })
  const menu = page.getByRole("group", { name: "State list" })
  const picker = page.getByRole("group", { name: "State", exact: true })
  const pills = page.locator(".state-pills")
  const firstExample = page.locator(".stand-state").first()
  await expect(firstExample).toBeVisible()
  const exampleBeforeOpen = await firstExample.boundingBox()
  await expect(pills).toHaveAttribute("data-edge-end", "true")
  await expect(picker).toHaveCSS("padding-inline-start", "4px")
  await expect(picker).toHaveCSS("mask-image", /linear-gradient/)
  await toggle.click()
  await expect(menu).toBeVisible()
  expect(await firstExample.boundingBox()).toEqual(exampleBeforeOpen)
  await menu.getByRole("button", { name: "Current page inside More", exact: true }).click()
  const middle = picker.getByRole("button", { name: "Current page inside More", exact: true })
  await expect(middle).toBeFocused()
  await expect(pills).toHaveAttribute("data-edge-start", "true")
  await expect(pills).toHaveAttribute("data-edge-end", "true")
  const track = await picker.boundingBox()
  const active = await middle.boundingBox()
  if (!track || !active) throw new Error("Missing state picker bounds")
  expect(active.x).toBeGreaterThanOrEqual(track.x + 27)
  expect(active.x + active.width).toBeLessThanOrEqual(track.x + track.width - 27)
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-expanded", "true")
  await expect(menu.getByRole("button")).toHaveCount(states.length)
  await expect(menu.getByRole("button", { name: "Current page inside More", exact: true })).toHaveAttribute("aria-pressed", "true")
  await menu.getByRole("button", { name: "Long labels", exact: true }).click()
  const selected = picker.getByRole("button", { name: "Long labels", exact: true })
  await expect(selected).toBeFocused()
  await expect(selected).toHaveAttribute("aria-pressed", "true")
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await expect(pills).toHaveAttribute("data-edge-start", "true")
  await expect(pills).toHaveAttribute("data-edge-end", "false")
  await picker.hover()
  await page.mouse.wheel(0, -180)
  await expect(pills).toHaveAttribute("data-edge-end", "true")
  await toggle.click()
  await expect(menu.getByRole("button", { name: "Long labels", exact: true })).toHaveAttribute("aria-pressed", "true")
  await page.keyboard.press("Escape")
  await expect(toggle).toBeFocused()
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
})
