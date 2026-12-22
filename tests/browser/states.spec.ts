import { expect, test, type Frame, type Page } from "@playwright/test"
import { rtl, states, themes, type StateId } from "../../demo/states-data"

// Each check runs green, then against a planted fault it must catch, then green again once the fault is removed:
// a check that cannot go red proves nothing.

// The destinations in priority order, as the page reports them (demo/destinations.tsx holds JSX, so not imported here).
let ids: string[] = []
const windowed = states.filter(state => state.window).length * themes.length

type Link = {
  id: string; mode: string; width: number; probe: number; left: number; right: number
  current: boolean; forced: string | null; background: string; badge: string | null
}
type Reading = {
  cell: string
  dir: string
  row: { left: number; right: number }
  links: Link[]
  trigger: null | {
    label: string; name: string | null; expanded: boolean; width: number; probe: number; left: number; right: number
    dot: boolean; forced: string | null; background: string
  }
  panel: null | {
    links: string[]; scrolls: boolean; inside: boolean; left: number; right: number; wrapped: string[]; iconDelta: number
    direction: string
  }
}

async function openStand(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/states.html")
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator("html")).toHaveAttribute("data-stand-mirrored", /^[1-9]\d*$/)
  ids = (await page.locator("html").getAttribute("data-stand-items"))!.split(",")
  await expect.poll(() => page.frames().length).toBe(1 + windowed)
  for (const frame of windows(page)) {
    await frame.waitForFunction(() => document.documentElement.hasAttribute("data-stand-ready"))
    await frame.evaluate(() => document.fonts.ready)
  }
}

test("a German compound fits on a complete line beside the inbox badge", async ({ page }) => {
  await page.setViewportSize({ width: 240, height: 600 })
  for (const theme of ["shadcn-light", "shadcn-dark"]) {
    await page.goto(`/states.html?cell=long-labels&theme=${theme}&lang=de`)
    const inbox = page.getByRole("link", { name: "Nachrichten und Benachrichtigungen", exact: true })
    await expect(inbox).toBeVisible()
    await expect(inbox.locator(".pn-badge")).toHaveText("3")
    const fits = await inbox.locator(".pn-label").evaluate(async label => {
      await document.fonts.ready
      const text = label.firstChild!
      const word = "Benachrichtigungen"
      const start = text.textContent!.indexOf(word)
      const range = document.createRange()
      range.setStart(text, start)
      range.setEnd(text, start + word.length)
      const rects = Array.from(range.getClientRects())
      const bounds = label.closest(".pn-panel-text")!.getBoundingClientRect()
      return rects.length === 1 && rects[0].left >= bounds.left - 1 && rects[0].right <= bounds.right + 1
    })
    expect(fits).toBe(true)
  }
})

function windows(page: Page): Frame[] {
  return page.frames().filter(frame => frame !== page.mainFrame())
}

// Reads every specimen in one document: the row, the menu button, the open panel, against the hidden probes.
function readSpecimens(ids: string[]) {
  const round = (value: number) => Math.round(value * 100) / 100
  return [...document.querySelectorAll<HTMLElement>("[data-cell]")].filter(cell => cell.querySelector(".pn-root")).map(cell => {
    const nav = cell.querySelector<HTMLElement>(".pn-root")!
    const row = nav.querySelector<HTMLElement>(".pn-row")!
    const rowBox = row.getBoundingClientRect()
    const probeWidth = (selector: string) => nav.querySelector(selector)?.getBoundingClientRect().width ?? -1
    const links = [...row.querySelectorAll<HTMLAnchorElement>(":scope > li > a[data-pn-item]")].map(link => {
      const box = link.getBoundingClientRect()
      const id = link.dataset.pnItem!
      const mode = link.dataset.pnMode!
      return {
        id, mode, width: round(box.width), probe: round(probeWidth(`[data-pn-index="${ids.indexOf(id)}"][data-pn-measure="${mode}"]`)),
        left: round(box.left), right: round(box.right), current: link.getAttribute("aria-current") === "page",
        forced: link.getAttribute("data-stand-force"), background: getComputedStyle(link).backgroundColor,
        badge: link.querySelector("[data-slot=item-badge]")?.textContent ?? null,
      }
    })
    const button = row.querySelector<HTMLButtonElement>(".pn-trigger")
    const buttonBox = button?.getBoundingClientRect()
    const trigger = button && buttonBox ? {
      label: button.textContent!.trim(), name: button.getAttribute("aria-label"),
      expanded: button.getAttribute("aria-expanded") === "true", width: round(buttonBox.width),
      probe: round(probeWidth(button.hasAttribute("data-pn-current-label") ? "[data-pn-current-probe]" : "[data-pn-more]")),
      left: round(buttonBox.left), right: round(buttonBox.right), dot: Boolean(button.querySelector("[data-slot=overflow-badge]")),
      forced: button.getAttribute("data-stand-force"), background: getComputedStyle(button).backgroundColor,
    } : null
    const list = nav.querySelector<HTMLElement>(".pn-panel")
    let panel: Reading["panel"] = null
    if (list && !list.hidden) {
      const box = list.getBoundingClientRect()
      const panelLinks = [...list.querySelectorAll<HTMLAnchorElement>("a[data-pn-item]")]
      const wrapped: string[] = []
      let iconDelta = 0
      for (const link of panelLinks) {
        const label = link.querySelector(".pn-label")
        if (!label) continue
        const range = document.createRange()
        range.selectNodeContents(label)
        const lines = [...range.getClientRects()]
        if (new Set(lines.map(line => Math.round(line.top))).size < 2) continue
        wrapped.push(link.dataset.pnItem!)
        const glyph = link.querySelector(".pn-icon svg")?.getBoundingClientRect()
        if (glyph) iconDelta = Math.max(iconDelta, Math.abs(glyph.top + glyph.height / 2 - lines[0].top - lines[0].height / 2))
      }
      const root = document.documentElement
      panel = {
        links: panelLinks.map(link => link.dataset.pnItem!), scrolls: list.scrollHeight > list.clientHeight + 1,
        inside: box.left >= 0 && box.top >= 0 && box.right <= root.clientWidth && box.bottom <= root.clientHeight,
        left: round(box.left), right: round(box.right), wrapped, iconDelta: round(iconDelta),
        direction: panelLinks[0] ? getComputedStyle(panelLinks[0]).direction : "",
      }
    }
    return { cell: cell.dataset.cell!, dir: getComputedStyle(row).direction, row: { left: round(rowBox.left), right: round(rowBox.right) }, links, trigger, panel }
  })
}

async function readAll(page: Page): Promise<Reading[]> {
  const readings = await page.evaluate(readSpecimens, ids)
  for (const frame of windows(page)) readings.push(...await frame.evaluate(readSpecimens, ids))
  return readings
}

// --- 1. Each specimen shows what its caption says ---------------------------------------------------------------

const near = (a: number, b: number, tolerance = 0.5) => Math.abs(a - b) <= tolerance

function captionProblems(readings: Reading[]): string[] {
  const byCell = new Map(readings.map(reading => [reading.cell, reading]))
  const problems: string[] = []
  const say = (reading: Reading, problem: string) => problems.push(`${reading.cell}: ${problem}`)
  // Every link in the row and no More. A caption that does not name labels does not demand them.
  const allInRow = (r: Reading) => {
    if (r.links.length !== ids.length) say(r, "not every link in the row")
    if (r.trigger) say(r, "a menu button where every link should fit")
  }
  const forcedOn = (r: Reading, target: string, state: string) => {
    const marked = target === "more" ? r.trigger?.forced : r.links.find(link => link.id === target)?.forced
    if (marked !== state) say(r, `${target} is not shown in ${state}`)
  }
  const shows: Record<StateId, (r: Reading, theme: string) => void> = {
    current: r => { allInRow(r); if (!r.links.find(link => link.id === "overview")?.current) say(r, "Overview is not the current page") },
    hover: r => { allInRow(r); forcedOn(r, "settings", "hover") },
    focus: r => { allInRow(r); forcedOn(r, "projects", "focus-visible") },
    pressed: r => { if (r.trigger?.label !== "More") say(r, "no More button"); forcedOn(r, "more", "active") },
    badge: r => {
      allInRow(r)
      const badges = Object.fromEntries(r.links.map(link => [link.id, link.badge]))
      if (badges.analytics !== "128" || badges.library !== "New" || badges.inbox !== "3") say(r, `badges read ${JSON.stringify(badges)}`)
    },
    "icon-only": r => {
      const compact = r.links.filter(link => link.mode === "compact").map(link => link.id)
      if (r.links.length !== ids.length || r.trigger) say(r, "not every link stays in the row")
      if (compact.join() !== "overview,projects,inbox") say(r, `icon-only links are ${compact.join() || "none"}`)
      if (r.links.find(link => link.id === "inbox")?.badge !== "3") say(r, "compact Inbox lost its count")
    },
    overflow: r => {
      if (r.trigger?.label !== "More") say(r, "no More button")
      if (!r.links.length) say(r, "no link left in the row")
      if (r.links.some(link => link.id === "inbox")) say(r, "Inbox did not move into More")
      if (!r.trigger?.dot) say(r, "More has no dot for Inbox's count")
    },
    "current-hidden": (r, theme) => {
      if (r.trigger?.label !== "More") say(r, "no More button")
      if (r.links.some(link => link.id === "settings")) say(r, "Settings, the current page, is still in the row")
      const active = byCell.get(`current/${theme}`)?.links.find(link => link.current)?.background
      if (!active || r.trigger?.background !== active) say(r, `More is ${r.trigger?.background}, not the active ground ${active}`)
    },
    "menu-open": r => {
      if (r.links.length) say(r, "links left in the row")
      if (r.trigger?.label !== "Menu" || !r.trigger.expanded) say(r, "Menu is not open")
      if (r.panel?.links.join() !== ids.join()) say(r, `the panel holds ${r.panel?.links.join() ?? "nothing"}`)
      if (r.panel?.scrolls || !r.panel?.inside) say(r, "the panel scrolls or leaves its window")
    },
    rtl: r => {
      if (r.dir !== "rtl") say(r, "the row is not right to left")
      if (r.trigger?.label !== rtl.more) say(r, "no Arabic More button")
      if (!r.trigger || !near(r.trigger.left, r.row.left)) say(r, "More is not at the left end of the row")
      if (!r.links[0] || !near(r.links[0].right, r.row.right)) say(r, "the first link is not at the right end of the row")
    },
    "long-labels": r => {
      if (r.links.length) say(r, "links left in the row")
      if (r.trigger?.label !== "Menu" || !r.trigger.expanded) say(r, "Menu is not open")
      if (r.panel?.links.join() !== ids.join()) say(r, `the panel holds ${r.panel?.links.join() ?? "nothing"}`)
      if (!r.panel?.wrapped.includes("library")) say(r, "no long label wraps in the panel")
      if ((r.panel?.iconDelta ?? 99) >= 3) say(r, "an icon is not on its label's first line")
      if (r.panel?.scrolls || !r.panel?.inside) say(r, "the panel scrolls or leaves its window")
    },
  }
  for (const state of states) {
    for (const theme of themes) {
      const reading = byCell.get(`${state.id}/${theme.id}`)
      if (!reading) problems.push(`${state.id}/${theme.id}: no specimen`)
      else shows[state.id](reading, theme.id)
    }
  }
  return problems
}

test("each specimen shows the state its caption names", async ({ page }) => {
  await openStand(page)
  expect(captionProblems(await readAll(page))).toEqual([])

  // Plant: give one specimen room for every link. Its caption says the links overflow into More.
  const box = page.locator('[data-cell="overflow/shadcn-light"] .stand-box')
  const inlineSize = await box.evaluate(node => node.style.inlineSize)
  await box.evaluate(node => { node.style.inlineSize = "900px" })
  await expect.poll(async () => captionProblems(await readAll(page))).toContain("overflow/shadcn-light: no More button")
  await box.evaluate((node, size) => { node.style.inlineSize = size }, inlineSize)
  await expect.poll(async () => captionProblems(await readAll(page))).toEqual([])

  // Plant: squeeze a specimen whose caption keeps every link in the row.
  const current = page.locator('[data-cell="current/shadcn-light"] .stand-box')
  const currentSize = await current.evaluate(node => node.style.inlineSize)
  await current.evaluate(node => { node.style.inlineSize = "300px" })
  await expect.poll(async () => captionProblems(await readAll(page))).toContain("current/shadcn-light: not every link in the row")
  await current.evaluate((node, size) => { node.style.inlineSize = size }, currentSize)
  await expect.poll(async () => captionProblems(await readAll(page))).toEqual([])
})

// --- 2. A mirrored state paints exactly like the browser's own pseudo-class -------------------------------------

const pseudoOf = { hover: "hover", "focus-visible": "focus-visible", active: "active" } as const

function paintOf(element: Element) {
  const properties = ["background-color", "color", "border-top-color", "border-right-color", "border-bottom-color",
    "border-left-color", "border-top-width", "outline-style", "outline-color", "outline-width", "outline-offset",
    "box-shadow", "opacity", "transform"]
  return [element, ...element.querySelectorAll("*")].map(node => {
    const style = getComputedStyle(node)
    return [node.getAttribute("class") ?? node.tagName, ...properties.map(property => style.getPropertyValue(property)),
      Math.round(node.getBoundingClientRect().width * 100) / 100].join(" | ")
  })
}

async function stateProblems(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("DOM.enable")
  await cdp.send("CSS.enable")
  const problems: string[] = []
  try {
    for (const state of states.filter(({ force }) => force)) {
      for (const theme of themes) {
        const cell = `${state.id}/${theme.id}`
        const marked = page.locator(`[data-cell="${cell}"] [data-stand-force]`)
        if (await marked.count() !== 1) { problems.push(`${cell}: ${await marked.count()} marked controls`); continue }
        const mirrored = await marked.evaluate(paintOf)
        const forced = (await marked.getAttribute("data-stand-force")) as keyof typeof pseudoOf
        await marked.evaluate(node => { node.setAttribute("data-stand-held", node.getAttribute("data-stand-force")!); node.removeAttribute("data-stand-force") })
        const held = page.locator(`[data-cell="${cell}"] [data-stand-held]`)
        const settle = () => held.evaluate(node => Promise.all(node.getAnimations({ subtree: true }).map(motion => motion.finished)))
        await settle()
        const rest = await held.evaluate(paintOf)
        const { root } = await cdp.send("DOM.getDocument", { depth: 0 })
        const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-cell="${cell}"] [data-stand-held]` })
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [pseudoOf[forced]] })
        await settle()
        const native = await held.evaluate(paintOf)
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] })
        await held.evaluate(node => { node.setAttribute("data-stand-force", node.getAttribute("data-stand-held")!); node.removeAttribute("data-stand-held") })
        if (JSON.stringify(mirrored) !== JSON.stringify(native)) problems.push(`${cell}: the mirrored ${forced} differs from the browser's`)
        if (JSON.stringify(native) === JSON.stringify(rest)) problems.push(`${cell}: ${forced} looks the same as rest`)
      }
    }
  } finally {
    await cdp.detach()
  }
  return problems
}

test("each mirrored hover, focus and press paints like the browser's own", async ({ page, browserName }) => {
  // The oracle is Chromium's own forced pseudo-class (CDP), which Firefox and WebKit do not offer.
  test.skip(browserName !== "chromium", "CDP CSS.forcePseudoState is Chromium only")
  await openStand(page)
  expect(await stateProblems(page)).toEqual([])

  // Plant: the mirror drifts from the component's rule for one state.
  const plant = await page.addStyleTag({ content: '[data-stand-force~="hover"] { background-color: rgb(255, 0, 0) !important; }' })
  const planted = await stateProblems(page)
  expect(planted).toContain("hover/shadcn-light: the mirrored hover differs from the browser's")
  expect(planted.filter(problem => !problem.startsWith("hover/"))).toEqual([])
  await plant.evaluate(node => node.parentNode?.removeChild(node))
  expect(await stateProblems(page)).toEqual([])
})

// --- 3. A theme paints; it never moves the fit ------------------------------------------------------------------

function fitProblems(readings: Reading[]): string[] {
  const problems: string[] = []
  const shape = (r: Reading) => JSON.stringify({
    links: r.links.map(({ id, mode, width }) => [id, mode, width]),
    trigger: r.trigger && [r.trigger.label, r.trigger.width],
    panel: r.panel?.links ?? null,
  })
  for (const state of states) {
    const cells = themes.map(theme => readings.find(reading => reading.cell === `${state.id}/${theme.id}`)).filter(Boolean) as Reading[]
    const reference = cells[0] && shape(cells[0])
    for (const reading of cells.slice(1)) {
      if (shape(reading) !== reference) problems.push(`${reading.cell}: fits differently from ${cells[0].cell}`)
    }
    for (const reading of cells) {
      for (const link of reading.links) {
        if (!near(link.width, link.probe, 0.1)) problems.push(`${reading.cell}: ${link.id} is ${link.width} px, its probe ${link.probe} px`)
      }
      // The component measures More only: with no link in the row, Menu's width decides nothing. Its sameness across the
      // themes is in the shape above.
      if (reading.trigger && reading.links.length && !near(reading.trigger.width, reading.trigger.probe, 0.1)) {
        problems.push(`${reading.cell}: the menu button is ${reading.trigger.width} px, its probe ${reading.trigger.probe} px`)
      }
    }
  }
  return problems
}

test("a theme or a state changes paint, never the fit", async ({ page }) => {
  await openStand(page)
  expect(fitProblems(await readAll(page))).toEqual([])

  // Plant 1: one theme changes a fit input.
  const gap = await page.addStyleTag({ content: '[data-cell="overflow/shadcn-dark"] .pn-root { --pn-gap: 1.5rem; }' })
  await expect.poll(async () => fitProblems(await readAll(page))).toContain("overflow/shadcn-dark: fits differently from overflow/shadcn-light")
  await gap.evaluate(node => node.parentNode?.removeChild(node))

  // Plant 2: a state changes the box of the control it is shown on.
  const padding = await page.addStyleTag({ content: '[data-stand-force~="hover"] { padding-inline: 2em !important; }' })
  await expect.poll(async () => (await fitProblems(await readAll(page))).some(problem => /^hover\/.+: settings is .+ its probe/.test(problem))).toBe(true)
  await padding.evaluate(node => node.parentNode?.removeChild(node))
  await expect.poll(async () => fitProblems(await readAll(page))).toEqual([])

  // Plant 3: More beside links grows past its probe. The menu button is still held to the probe while links remain.
  const more = await page.addStyleTag({ content: '[data-cell="overflow/shadcn-light"] .pn-row .pn-trigger { padding-inline: 2em !important; }' })
  await expect.poll(async () => (await fitProblems(await readAll(page))).some(problem => /^overflow\/shadcn-light: the menu button is .+ its probe/.test(problem))).toBe(true)
  await more.evaluate(node => node.parentNode?.removeChild(node))
  await expect.poll(async () => fitProblems(await readAll(page))).toEqual([])
})

// --- 4. The shadcn theme reaches its specimens, and only those ---------------------------------------------------

async function themeVariables(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names = new Set<string>()
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (rule instanceof CSSStyleRule && rule.selectorText === ".stand-shadcn") {
          for (const name of rule.style) if (name.startsWith("--")) names.add(name)
        }
      }
    }
    return [...names]
  })
}

function readVariables(names: string[]) {
  return [...document.querySelectorAll<HTMLElement>("[data-cell]")].map(cell => {
    const nav = cell.querySelector(".pn-root") ?? cell
    const style = getComputedStyle(nav)
    return { cell: cell.dataset.cell!, defined: names.filter(name => style.getPropertyValue(name).trim() !== "") }
  })
}

async function themeProblems(page: Page, names: string[]): Promise<string[]> {
  const readings = await page.evaluate(readVariables, names)
  for (const frame of windows(page)) readings.push(...await frame.evaluate(readVariables, names))
  return readings.flatMap(({ cell, defined }) => {
    const shadcn = themes.find(theme => cell.endsWith("/" + theme.id))!.shadcn
    if (shadcn && defined.length !== names.length) return [`${cell}: misses ${names.filter(name => !defined.includes(name)).join(" ")}`]
    if (!shadcn && defined.length) return [`${cell}: sees ${defined.join(" ")}`]
    return []
  })
}

test("the shadcn theme reaches its specimens and no unthemed one", async ({ page }) => {
  await openStand(page)
  const names = await themeVariables(page)
  expect(names.length).toBeGreaterThan(10)
  expect(await themeProblems(page, names)).toEqual([])

  // Plant: the page defines a shadcn name on :root, as the main demo's stylesheet does with --accent.
  const leak = await page.addStyleTag({ content: ":root { --accent: rgb(61, 73, 204); }" })
  expect(await themeProblems(page, names)).toContain("current/none-light: sees --accent")
  await leak.evaluate(node => node.parentNode?.removeChild(node))
  expect(await themeProblems(page, names)).toEqual([])
})

// --- 5. Right to left: the panel opens from More at the left, and the keyboard round trip holds -----------------

async function rtlProblems(page: Page): Promise<string[]> {
  const problems: string[] = []
  for (const theme of themes) {
    const cell = page.locator(`[data-cell="rtl/${theme.id}"]`)
    const more = cell.getByRole("button", { name: rtl.more })
    await more.click()
    await expect(more).toHaveAttribute("aria-expanded", "true")
    const reading = (await page.evaluate(readSpecimens, ids)).find(({ cell: id }) => id === `rtl/${theme.id}`)!
    if (!reading.panel) problems.push(`rtl/${theme.id}: no panel`)
    else {
      if (!near(reading.panel.left, reading.trigger!.left, 1)) problems.push(`rtl/${theme.id}: the panel starts at ${reading.panel.left}, More at ${reading.trigger!.left}`)
      if (!reading.panel.inside) problems.push(`rtl/${theme.id}: the panel leaves the window`)
      if (reading.panel.direction !== "rtl") problems.push(`rtl/${theme.id}: the panel reads left to right`)
    }
    await page.keyboard.press("Tab")
    const first = cell.locator(".pn-panel a").first()
    if (!await first.evaluate(node => node === document.activeElement)) problems.push(`rtl/${theme.id}: Tab from More does not reach the panel`)
    await page.keyboard.press("Escape")
    if (!await more.evaluate(node => node === document.activeElement)) problems.push(`rtl/${theme.id}: Escape does not return to More`)
    await expect(more).toHaveAttribute("aria-expanded", "false")
  }
  return problems
}

test("right to left, the panel opens from More and the keyboard returns to it", async ({ page }) => {
  await openStand(page)
  expect(await rtlProblems(page)).toEqual([])

  // Plant: the open panel drifts away from its button.
  const drift = await page.addStyleTag({ content: '[data-cell^="rtl/"] .pn-panel[data-pn-top-layer] { translate: 48px 0 !important; }' })
  expect((await rtlProblems(page)).filter(problem => problem.includes("the panel starts at"))).toHaveLength(themes.length)
  await drift.evaluate(node => node.parentNode?.removeChild(node))
  expect(await rtlProblems(page)).toEqual([])
})
