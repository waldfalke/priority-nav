/**
 * The CSS tokens the component reads as numbers: the motion it hands to the Web Animations API,
 * and the lengths it places the panel and moves a leaving item by. priority-nav.css declares every
 * one of them, so the values live there only.
 *
 * Lengths come from .pn-token-probe, where the browser resolves them to px, calc() included.
 * Times, the easing and the opacity are parsed. A token the component cannot read gives still
 * motion and no offset instead of a second copy of the default.
 */
export const unreadToken = {
  duration: 0,
  easing: "linear",
  enterOpacity: 1,
  exitShift: 0,
  panelOffset: 0,
} as const

type MotionStyle = Pick<CSSStyleDeclaration, "getPropertyValue">
type ProbeStyle = Pick<CSSStyleDeclaration, "marginBlockStart" | "marginInlineStart">

const number = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`
const time = new RegExp(`^(${number})(ms|s)$`, "i")
const pixels = new RegExp(`^(${number})px$`, "i")
const share = new RegExp(`^(${number})(%)?$`)
const msPerSecond = 1000
const percent = 100

/** One CSS time ("110ms", ".11s") in milliseconds; the fallback for anything else or a negative time. */
export function timeInMs(text: string, fallback: number): number {
  const match = time.exec(text.trim())
  if (!match) return fallback
  const value = Number(match[1]) * (match[2].toLowerCase() === "s" ? msPerSecond : 1)
  return Number.isFinite(value) && value >= 0 ? value : fallback
}

/** A resolved length ("6.4px") as a number; the fallback for anything else. */
export function pxOf(text: string, fallback: number): number {
  const match = pixels.exec(text.trim())
  const value = match ? Number(match[1]) : Number.NaN
  return Number.isFinite(value) ? value : fallback
}

/** One CSS opacity (".48" or "48%") from 0 to 1; the fallback for anything else. */
export function opacityOf(text: string, fallback: number): number {
  const match = share.exec(text.trim())
  if (!match) return fallback
  const value = Number(match[1]) / (match[2] ? percent : 1)
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback
}

/** The motion tokens as an element's computed style gives them. */
export function motionFrom(style: MotionStyle | undefined, isEasing: (value: string) => boolean) {
  const read = (name: string) => style?.getPropertyValue(name) ?? ""
  const easing = read("--pn-motion-easing").trim()
  return {
    duration: timeInMs(read("--pn-motion-duration"), unreadToken.duration),
    easing: easing && isEasing(easing) ? easing : unreadToken.easing,
    enterOpacity: opacityOf(read("--pn-enter-opacity"), unreadToken.enterOpacity),
  }
}

/** The length tokens as the probe's computed style gives them, in px. */
export function lengthsFrom(style: ProbeStyle | undefined) {
  return {
    panelOffset: pxOf(style?.marginBlockStart ?? "", unreadToken.panelOffset),
    exitShift: pxOf(style?.marginInlineStart ?? "", unreadToken.exitShift),
  }
}
