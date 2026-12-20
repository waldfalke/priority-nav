// Shows hover, keyboard focus and press without a pointer or a keyboard. Each rule of the component's own stylesheet
// that names one of those pseudo-classes gets a twin, keyed on a data attribute, inserted right after it: the paint
// is the component's, and the cascade order is the original's. Nothing here repeats a colour or a selector.
import type { ForcedState } from "./states-data"

const pseudo = /:(hover|focus-visible|active)(?![\w-])/
const pseudoAll = new RegExp(pseudo.source, "g")
export const forceAttribute = "data-stand-force"

// `inside` is true below a component rule, where a nested selector such as `&:hover` no longer names `.pn-`.
function twinRules(parent: CSSStyleSheet | CSSGroupingRule, inside = false): number {
  let count = 0
  // Backwards, so an inserted twin never shifts a rule not yet visited.
  for (let index = parent.cssRules.length - 1; index >= 0; index--) {
    const rule = parent.cssRules[index]
    if (rule instanceof CSSStyleRule) {
      const selector = rule.selectorText
      const component = inside || selector.includes(".pn-")
      if (component && !selector.includes(forceAttribute) && pseudo.test(selector)) {
        const twin = selector.replace(pseudoAll, (_, state: ForcedState) => `[${forceAttribute}~="${state}"]`)
        parent.insertRule(`${twin} { ${rule.style.cssText} }`, index + 1)
        count++
      }
      if (rule.cssRules.length) count += twinRules(rule, component)
    } else if (rule instanceof CSSGroupingRule) {
      count += twinRules(rule, inside)
    }
  }
  return count
}

async function stylesheetsLoaded(doc: Document) {
  const pending = [...doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].filter(link => !link.sheet)
  await Promise.all(pending.map(link => new Promise(resolve => link.addEventListener("load", resolve, { once: true }))))
}

/** Twins every state rule once; returns how many rules were twinned. */
export async function mirrorStateRules(doc: Document = document): Promise<number> {
  await stylesheetsLoaded(doc)
  let count = 0
  for (const sheet of doc.styleSheets) {
    let rules: CSSRuleList
    try { rules = sheet.cssRules } catch { continue }
    if (rules.length) count += twinRules(sheet)
  }
  return count
}

/** The control a state is shown on: an item in the row, or the menu button. */
export function forceTarget(host: Element, target: string): Element | null {
  return target === "more"
    ? host.querySelector(".pn-row .pn-trigger")
    : host.querySelector(`.pn-row [data-pn-item="${CSS.escape(target)}"]`)
}
