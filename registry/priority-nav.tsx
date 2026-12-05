"use client"

import { useId, useLayoutEffect, useRef, useState } from "react"
import { fitNavigation, type ItemWidth, type Presentation } from "./fit-navigation"
import { DisclosureContent, ItemContent, Overflow, OverflowBadge, PriorityNavLink, touchPressHandlers } from "./priority-nav-parts"
import type { PriorityNavProps } from "./priority-nav-types"
import { PriorityNavView } from "./priority-nav-view"
import "./priority-nav.css"

export type { PriorityNavItem, PriorityNavProps, PriorityNavSlots } from "./priority-nav-types"
export { touchPressHandlers } from "./priority-nav-parts"

const rowLinkSelector = ":scope > li > a[data-pn-item]"
const layoutMotion = { id: "priority-nav-layout", duration: 110, easing: "cubic-bezier(.2, .65, .35, 1)" }

function animateExit(link: HTMLAnchorElement, layer: HTMLElement, rtl: boolean) {
  const box = link.getBoundingClientRect()
  const bounds = layer.getBoundingClientRect()
  const copy = link.cloneNode(true) as HTMLAnchorElement
  copy.removeAttribute("href")
  copy.removeAttribute("data-pn-item")
  copy.removeAttribute("id")
  for (const child of copy.querySelectorAll("[id]")) child.removeAttribute("id")
  Object.assign(copy.style, {
    position: "absolute",
    left: `${box.left - bounds.left}px`,
    top: `${box.top - bounds.top}px`,
    inlineSize: `${box.width}px`,
  })
  layer.append(copy)
  const animation = copy.animate([
    { opacity: 1 },
    { opacity: 0, transform: rtl ? "translateX(-10px)" : "translateX(10px)" },
  ], layoutMotion)
  void animation.finished.then(() => copy.remove(), () => copy.remove())
}

export function PriorityNav({ items, label, disclosure = "text", moreLabel = "More", menuLabel = "Menu", className, dir, slots }: PriorityNavProps) {
  const panelId = useId()
  const root = useRef<HTMLElement>(null)
  const row = useRef<HTMLUListElement>(null)
  const exitLayer = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLUListElement>(null)
  const focusAfterResize = useRef<string | null>(null)
  const latest = useRef<Presentation[]>([])
  const refreshLayout = useRef<(() => void) | null>(null)
  const previousPositions = useRef<Map<string, number> | null>(null)
  const rowAnimations = useRef(new WeakMap<HTMLAnchorElement, Animation>())
  const [presentations, setPresentations] = useState<Presentation[]>([])
  const [open, setOpen] = useState(false)
  const hidden = items.filter((_, i) => (presentations[i] ?? "hidden") === "hidden")
  const iconOnly = disclosure === "icon"
  const visibleCount = items.length - hidden.length
  const hiddenBadges = hidden
    .filter(({ badge }) => typeof badge === "number" ? badge > 0 : Boolean(badge?.trim() && badge.trim() !== "0"))
    .map(({ label, badge }) => `${label}: ${badge}`)

  useLayoutEffect(() => {
    const nav = root.current
    const list = row.current
    const measure = ruler.current
    if (!nav || !list || !measure || !items.length) return

    const probes = Array.from(measure.querySelectorAll<HTMLElement>("[data-pn-measure]"))
    const more = measure.querySelector<HTMLElement>("[data-pn-more]")!
    const widths: ItemWidth[] = items.map(() => ({ full: 0 }))
    let disclosureWidth = 0
    const reducedMotion = nav.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)")

    function cancelRowMotion() {
      previousPositions.current = null
      exitLayer.current?.replaceChildren()
      for (const link of list!.querySelectorAll<HTMLAnchorElement>(rowLinkSelector)) {
        rowAnimations.current.get(link)?.cancel()
      }
    }

    function onMotionPreferenceChange() {
      if (reducedMotion?.matches) cancelRowMotion()
    }

    function readIntrinsicWidths() {
      for (const probe of probes) {
        const { pnIndex, pnMeasure } = probe.dataset
        widths[Number(pnIndex)][pnMeasure as "full" | "compact"] = probe.getBoundingClientRect().width
      }
      disclosureWidth = more.getBoundingClientRect().width
    }

    function updateLayout() {
      const current = latest.current
      const gap = Number.parseFloat(getComputedStyle(list!).columnGap) || 0
      const next = fitNavigation(widths, list!.getBoundingClientRect().width, gap, disclosureWidth)
      if (next.length === current.length && next.every((mode, index) => mode === current[index])) return

      const layer = exitLayer.current
      layer?.replaceChildren()
      if (reducedMotion?.matches) cancelRowMotion()
      previousPositions.current = null
      if (current.length && reducedMotion && !reducedMotion.matches && typeof list!.animate === "function") {
        const links = Array.from(list!.querySelectorAll<HTMLAnchorElement>(rowLinkSelector))
        previousPositions.current = new Map(links.map(link => [link.dataset.pnItem!, link.getBoundingClientRect().left]))
        if (layer && next.includes("hidden")) {
          const hiddenIds = new Set(items.filter((_, index) => next[index] === "hidden").map(item => item.id))
          const rtl = getComputedStyle(list!).direction === "rtl"
          for (const link of links) {
            if (hiddenIds.has(link.dataset.pnItem!)) animateExit(link, layer, rtl)
          }
        }
      }

      const active = nav!.ownerDocument.activeElement
      const activeLink = active?.closest<HTMLElement>("[data-pn-item]")
      const activeId = activeLink?.dataset.pnItem
      const index = items.findIndex(item => item.id === activeId)
      if (activeId && activeLink && nav!.contains(activeLink) && index >= 0) {
        const wasHidden = (current[index] ?? "hidden") === "hidden"
        const willHide = next[index] === "hidden"
        if (wasHidden !== willHide) {
          focusAfterResize.current = activeId
          if (willHide) setOpen(true)
        }
      } else if (active === trigger.current && next.every(mode => mode !== "hidden")) {
        const firstPreviouslyHidden = Math.max(0, current.findIndex(mode => mode === "hidden"))
        focusAfterResize.current = items[firstPreviouslyHidden].id
      }

      if (next.every(mode => mode !== "hidden")) setOpen(false)
      latest.current = next
      setPresentations(next)
    }

    readIntrinsicWidths()
    refreshLayout.current = updateLayout
    const observer = new ResizeObserver(entries => {
      if (entries.some(({ target }) => target !== list)) readIntrinsicWidths()
      updateLayout()
    })
    observer.observe(list)
    observer.observe(more, { box: "border-box" })
    for (const probe of probes) observer.observe(probe, { box: "border-box" })
    reducedMotion?.addEventListener("change", onMotionPreferenceChange)
    return () => {
      refreshLayout.current = null
      reducedMotion?.removeEventListener("change", onMotionPreferenceChange)
      observer.disconnect()
    }
  }, [items, moreLabel, menuLabel, iconOnly, className, dir, slots])

  useLayoutEffect(() => {
    const positions = previousPositions.current
    previousPositions.current = null
    if (positions && row.current) {
      const links = Array.from(row.current.querySelectorAll<HTMLAnchorElement>(rowLinkSelector))
      const animations = rowAnimations.current
      for (const link of links) animations.get(link)?.cancel()
      const bounds = row.current.getBoundingClientRect()
      const moves = links.map(link => {
        const previousLeft = positions.get(link.dataset.pnItem!)
        const { left, right } = link.getBoundingClientRect()
        const offset = previousLeft === undefined ? null
          : Math.max(bounds.left - left, Math.min(bounds.right - right, previousLeft - left))
        return { link, offset }
      })

      for (const { link, offset } of moves) {
        if (offset === null) {
          animations.set(link, link.animate([{ opacity: .48 }, { opacity: 1 }], layoutMotion))
        } else if (Math.abs(offset) >= .5) {
          animations.set(link, link.animate([{ transform: `translateX(${offset}px)` }, { transform: "none" }], layoutMotion))
        }
      }
    }

    const id = focusAfterResize.current
    if (!id) return
    const links = Array.from(root.current?.querySelectorAll<HTMLAnchorElement>("[data-pn-item]") ?? [])
    const target = links.find(link => link.dataset.pnItem === id)
    if (target && !target.closest("[hidden]")) {
      target.focus({ preventScroll: true })
      const menu = panel.current
      if (menu?.contains(target)) {
        const { top, bottom } = target.getBoundingClientRect()
        const visibleTop = menu.getBoundingClientRect().top + menu.clientTop
        const visibleBottom = visibleTop + menu.clientHeight
        if (top < visibleTop) menu.scrollTop += top - visibleTop
        else if (bottom > visibleBottom) menu.scrollTop += bottom - visibleBottom
      }
    } else {
      trigger.current?.focus({ preventScroll: true })
    }
    focusAfterResize.current = null
  }, [presentations, open])

  // Parent renders can change the width before an observer callback reaches the iframe.
  useLayoutEffect(() => {
    refreshLayout.current?.()
  })

  useLayoutEffect(() => {
    const nav = root.current
    if (!open || !nav) return
    const closeOutside = (event: PointerEvent) => {
      if (!nav.contains(event.target as Node)) setOpen(false)
    }
    nav.ownerDocument.addEventListener("pointerdown", closeOutside)
    return () => nav.ownerDocument.removeEventListener("pointerdown", closeOutside)
  }, [open])

  useLayoutEffect(() => {
    const menu = panel.current
    const list = row.current
    const document = menu?.ownerDocument
    const view = document?.defaultView
    if (!open || !menu || !list || !document || !view) return

    let shift = 0
    const fitPanelToViewport = (event?: Event) => {
      if (event?.target === menu) return
      const { left, right } = menu.getBoundingClientRect()
      const minShift = shift - left
      const maxShift = shift + document.documentElement.clientWidth - right
      const next = Math.max(minShift, Math.min(0, maxShift))
      if (next === shift) return
      shift = next
      menu.style.translate = next ? `${next}px` : ""
    }

    fitPanelToViewport()
    const observer = new ResizeObserver(() => fitPanelToViewport())
    observer.observe(list)
    observer.observe(menu)
    view.addEventListener("resize", fitPanelToViewport)
    view.addEventListener("scroll", fitPanelToViewport, { capture: true, passive: true })
    return () => {
      observer.disconnect()
      view.removeEventListener("resize", fitPanelToViewport)
      view.removeEventListener("scroll", fitPanelToViewport, true)
      menu.style.translate = ""
    }
  }, [open, dir, iconOnly, visibleCount])

  if (!items.length) return null

  const overflowLabel = visibleCount ? moreLabel : menuLabel
  const rowItems = items.map((item, index) => {
    const mode = presentations[index] ?? "hidden"
    return mode !== "hidden" && <li key={item.id}><PriorityNavLink item={item} mode={mode} slots={slots} /></li>
  })
  const overflow = hidden.length > 0 && <Overflow
    trigger={
      <button ref={trigger} type="button" className="pn-control pn-trigger" data-slot="overflow-trigger"
        data-pn-icon-only={iconOnly || undefined}
        data-pn-hidden-badge={hiddenBadges.length > 0 || undefined}
        aria-description={hiddenBadges.join(", ") || undefined}
        aria-expanded={open} aria-controls={panelId} aria-label={overflowLabel} {...touchPressHandlers}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          setOpen(previous => !previous)
        }}>
        <DisclosureContent iconOnly={iconOnly} label={overflowLabel} slots={slots} />
        {hiddenBadges.length > 0 && <OverflowBadge render={slots?.overflowBadge} />}
      </button>
    }
    panel={
      <ul ref={panel} className="pn-panel" id={panelId} hidden={!open} data-slot="overflow-panel">
        {hidden.map(item => <li key={item.id}>
          <PriorityNavLink item={item} mode="full" inPanel slots={slots} onClick={() => {
            trigger.current?.focus({ preventScroll: true })
            setOpen(false)
          }} />
        </li>)}
      </ul>
    }
  />

  const measurements = <>
    {items.map((item, index) => <div key={item.id} className="pn-probes">
      <span className="pn-control pn-link" data-pn-index={index} data-pn-measure="full"
        aria-current={item.current ? "page" : undefined}><ItemContent item={item} mode="full" slots={slots} /></span>
      {item.compact === "icon" && item.icon != null &&
        <span className="pn-control pn-link" data-pn-index={index} data-pn-measure="compact"
          aria-current={item.current ? "page" : undefined}><ItemContent item={item} mode="compact" slots={slots} /></span>}
    </div>)}
    <span className="pn-control pn-trigger" data-pn-icon-only={iconOnly || undefined} data-pn-more="">
      <DisclosureContent iconOnly={iconOnly} label={moreLabel} slots={slots} />
    </span>
  </>

  return <PriorityNavView
    root={{
      ref: root, "aria-label": label, dir, className: ["pn-root", className].filter(Boolean).join(" "),
      onKeyDown: event => {
        if (event.key === "Escape" && open) {
          event.preventDefault()
          trigger.current?.focus({ preventScroll: true })
          setOpen(false)
        }
      },
      onBlur: event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      },
    }}
    rowRef={row} rowItems={rowItems} overflow={overflow} motionRef={exitLayer}
    measurementRef={ruler} measurements={measurements}
  />
}