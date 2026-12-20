import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { lengthsFrom, motionFrom } from "../registry/priority-nav-tokens.ts"

// The token layer of priority-nav.css, read without a browser: what every token resolves to on a
// page with no theme, which tokens read the host's variables, and that the box the fit measures
// never does.

type Rule = { selector: string, at: string[], declarations: [string, string][] }

const registry = (file: string) => readFileSync(new URL(`../registry/${file}`, import.meta.url), "utf8")
const css = registry("priority-nav.css").replace(/\/\*[\s\S]*?\*\//g, "")

function declarationsOf(body: string) {
  const out: [string, string][] = []
  let depth = 0
  let start = 0
  for (let index = 0; index <= body.length; index++) {
    const char = body[index]
    if (char === "(") depth++
    else if (char === ")") depth--
    else if ((char === ";" || index === body.length) && depth === 0) {
      const part = body.slice(start, index).trim()
      start = index + 1
      if (!part) continue
      const colon = part.indexOf(":")
      out.push([part.slice(0, colon).trim(), part.slice(colon + 1).trim()])
    }
  }
  return out
}

function rulesOf(text: string, at: string[] = []): Rule[] {
  const rules: Rule[] = []
  let index = 0
  while (index < text.length) {
    const open = text.indexOf("{", index)
    if (open < 0) break
    const prelude = text.slice(index, open).trim()
    let depth = 1
    let end = open + 1
    while (depth && end < text.length) {
      if (text[end] === "{") depth++
      else if (text[end] === "}") depth--
      end++
    }
    const body = text.slice(open + 1, end - 1)
    if (prelude.startsWith("@")) rules.push(...rulesOf(body, [...at, prelude]))
    else rules.push({ selector: prelude, at, declarations: declarationsOf(body) })
    index = end
  }
  return rules
}

const rules = rulesOf(css)
const tokens = new Map<string, string>()
for (const rule of rules) {
  if (rule.at.length || ![".pn-root", ".pn-panel"].includes(rule.selector)) continue
  for (const [name, value] of rule.declarations) if (name.startsWith("--")) tokens.set(name, value)
}

/** Substitutes var() as a page with no host theme would; null is a value that is invalid there. */
function resolve(value: string, seen = new Set<string>()): string | null {
  let out = ""
  let index = 0
  for (;;) {
    const at = value.indexOf("var(", index)
    if (at < 0) return out + value.slice(index)
    out += value.slice(index, at)
    let depth = 0
    let end = at + 3
    let comma = -1
    for (; end < value.length; end++) {
      if (value[end] === "(") depth++
      else if (value[end] === ")" && --depth === 0) break
      else if (value[end] === "," && depth === 1 && comma < 0) comma = end
    }
    const name = value.slice(at + 4, comma < 0 ? end : comma).trim()
    const fallback = comma < 0 ? undefined : value.slice(comma + 1, end).trim()
    let substitute: string | null = null
    if (tokens.has(name) && !seen.has(name)) substitute = resolve(tokens.get(name)!, new Set([...seen, name]))
    if (substitute === null && fallback !== undefined) substitute = resolve(fallback, seen)
    if (substitute === null) return null
    out += substitute
    index = end + 1
  }
}

/** The host variables a value reads, through any token, fallbacks included. */
function hostReads(value: string, seen = new Set<string>()): string[] {
  const out = new Set<string>()
  for (const [, name] of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (!tokens.has(name)) out.add(name)
    else if (!seen.has(name)) {
      seen.add(name)
      for (const host of hostReads(tokens.get(name)!, seen)) out.add(host)
    }
  }
  return [...out].sort()
}

// What each token paints on a page with no theme: the values the component had before it read
// a host theme.
const noTheme: Record<string, string> = {
  "--pn-radius": ".55rem",
  "--pn-ink": "CanvasText",
  "--pn-surface": "Canvas",
  "--pn-panel-ink": "currentColor",
  "--pn-active": "color-mix(in srgb, currentColor 12%, transparent)",
  "--pn-active-ink": "currentColor",
  "--pn-hover": "color-mix(in srgb, currentColor 7%, transparent)",
  "--pn-hover-ink": "currentColor",
  "--pn-pressed": "color-mix(in srgb, CanvasText 12%, color-mix(in srgb, currentColor 12%, transparent))",
  "--pn-line": "color-mix(in srgb, currentColor 22%, transparent)",
  "--pn-focus": "CanvasText",
  "--pn-focus-width": "2px",
  "--pn-focus-offset": "calc(-1 * 2px)",
  "--pn-badge-bg": "CanvasText",
  "--pn-badge-fg": "Canvas",
  "--pn-badge-radius": "100px",
  "--pn-compact-badge-inset": ".12rem",
  "--pn-compact-badge-max": "55%",
  "--pn-gap": ".35rem",
  "--pn-control-size": "2.75rem",
  "--pn-control-gap": ".42em",
  "--pn-control-padding-block": ".38em",
  "--pn-control-padding-inline": ".72em",
  "--pn-border-width": "1px",
  "--pn-font-size": ".9em",
  "--pn-font-weight": "590",
  "--pn-line-height": "1.25",
  "--pn-icon-size": "1.12em",
  "--pn-badge-inset": ".2em",
  "--pn-badge-dot-size": ".55em",
  "--pn-badge-dot-gap": ".25em",
  "--pn-badge-size": "1.25em",
  "--pn-badge-padding": ".22em",
  "--pn-badge-font-size": ".76em",
  "--pn-panel-offset": ".4rem",
  "--pn-panel-gap": ".16rem",
  "--pn-panel-padding": ".32rem",
  "--pn-panel-min-inline-size": "min(12rem, 88vw)",
  "--pn-panel-max-inline-size": "min(21rem, 88vw)",
  "--pn-panel-max-block-size": "min(28rem, 60vh)",
  "--pn-panel-shadow": "0 8px 26px #0002",
  "--pn-motion-duration": "110ms",
  "--pn-motion-easing": "cubic-bezier(.2, .65, .35, 1)",
  "--pn-enter-opacity": ".48",
  "--pn-exit-shift": "10px",
  "--pn-menu-icon-duration": "150ms",
  "--pn-menu-icon-fade-duration": "100ms",
  "--pn-menu-icon-shift": "4px",
  "--pn-panel-room": "100vh",
}

// Which shadcn variables each token reads. Every other token reads none: the fit inputs, the
// geometry and the motion. The focus ring follows the ink, not the host's ring, which would fall
// under 3:1 on the current item.
const hostMap: Record<string, string[]> = {
  "--pn-host-active": ["--accent", "--foreground"],
  "--pn-host-radius": ["--radius"],
  "--pn-radius": ["--radius"],
  "--pn-ink": ["--foreground"],
  "--pn-surface": ["--popover"],
  "--pn-panel-ink": ["--popover-foreground"],
  "--pn-active": ["--accent", "--foreground"],
  "--pn-active-ink": ["--accent-foreground"],
  "--pn-hover": ["--accent"],
  "--pn-hover-ink": ["--accent-foreground"],
  "--pn-pressed": ["--accent", "--foreground"],
  "--pn-line": ["--border"],
  "--pn-focus": ["--foreground"],
  "--pn-badge-bg": ["--foreground", "--primary"],
  "--pn-badge-fg": ["--popover", "--primary-foreground"],
}

// Properties that change the box the fit measures.
const fitProperties = new Set([
  "gap", "column-gap", "padding", "padding-inline", "padding-inline-start", "padding-inline-end", "padding-block",
  "font", "font-size", "font-weight", "font-family", "letter-spacing", "line-height",
  "inline-size", "block-size", "min-inline-size", "min-block-size", "max-inline-size", "border-width",
])

test("every token resolves on a page with no theme to the value it painted before", () => {
  const resolved = Object.fromEntries([...tokens.keys()]
    .filter(name => !name.startsWith("--pn-host-"))
    .map(name => [name, resolve(tokens.get(name)!)]))
  assert.deepEqual(resolved, noTheme)
})

test("a private host read is invalid without its host variables, so its token falls back whole", () => {
  const hostOnly = [...tokens.keys()].filter(name => name.startsWith("--pn-host-"))
  assert.deepEqual(hostOnly.sort(), ["--pn-host-active", "--pn-host-radius"])
  for (const name of hostOnly) assert.equal(resolve(tokens.get(name)!), null, name)
})

test("only paint reads the host, and each token reads the variables the map names", () => {
  const reads = Object.fromEntries([...tokens.keys()]
    .map(name => [name, hostReads(tokens.get(name)!)] as const)
    .filter(([, hosts]) => hosts.length))
  assert.deepEqual(reads, hostMap)
})

test("nothing the fit measures reads the host", () => {
  const offenders: string[] = []
  for (const rule of rules) {
    if (rule.selector.includes(".pn-panel")) continue
    for (const [property, value] of rule.declarations) {
      if (property.startsWith("--")) continue
      const measured = property === "border" ? value.split(/\s+/)[0] : fitProperties.has(property) ? value : null
      if (measured !== null && hostReads(measured).length) offenders.push(`${rule.selector} { ${property}: ${value} }`)
    }
  }
  assert.deepEqual(offenders, [])
})

test("every token the CSS or the component uses is declared", () => {
  const used = new Set<string>()
  for (const [, name] of css.matchAll(/var\(\s*(--pn-[\w-]+)/g)) used.add(name)
  for (const file of ["priority-nav.tsx", "priority-nav-tokens.ts", "priority-nav-parts.tsx", "priority-nav-view.tsx"]) {
    for (const [, name] of registry(file).matchAll(/["'`](--pn-[\w-]+)["'`]/g)) used.add(name)
  }
  assert.deepEqual([...used].filter(name => !tokens.has(name)), [])
})

test("the component reads the motion the CSS declares", () => {
  const style = { getPropertyValue: (name: string) => (tokens.has(name) ? resolve(tokens.get(name)!) : null) ?? "" }
  assert.deepEqual(motionFrom(style, () => true), {
    duration: 110,
    easing: "cubic-bezier(.2, .65, .35, 1)",
    enterOpacity: .48,
  })
})

test("the component reads the length tokens where the browser resolves them", () => {
  const probe = rules.filter(rule => rule.selector === ".pn-token-probe" && !rule.at.length)
  assert.equal(probe.length, 1)
  const margins = Object.fromEntries(probe[0].declarations.filter(([property]) => property.startsWith("margin")))
  assert.deepEqual(margins, {
    "margin-block-start": "var(--pn-panel-offset)",
    "margin-inline-start": "var(--pn-exit-shift)",
  })
  assert.deepEqual(lengthsFrom({ marginBlockStart: "6.4px", marginInlineStart: "10px" }), { panelOffset: 6.4, exitShift: 10 })
})
