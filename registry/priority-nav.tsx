"use client"

import { useId, useLayoutEffect, useRef, useState } from "react"
import { fitNavigation, occupiedWidth, type ItemWidth, type Presentation } from "./fit-navigation"
import { DisclosureContent, ItemContent, Overflow, OverflowBadge, PriorityNavLink, touchPressHandlers } from "./priority-nav-parts"
import type { PriorityNavProps } from "./priority-nav-types"
import { lengthsFrom, motionFrom } from "./priority-nav-tokens"
import { PriorityNavView } from "./priority-nav-view"
import "./priority-nav.css"

export type { FitPolicy } from "./fit-navigation"
export type { PriorityNavItem, PriorityNavProps, PriorityNavSlots } from "./priority-nav-types"
export { touchPressHandlers } from "./priority-nav-parts"

const rowLinkSelector = ":scope > li > a[data-pn-item]"
const motionId = "priority-nav-layout"

/** The motion tokens as the element sees them when an animation starts. */
function motionOf(element: Element) {
  const isEasing = (value: string) => {
    try {
      // The Web Animations parser accepts a single easing, unlike the CSS transition property.
      new KeyframeEffect(null, null, { easing: value })
      return true
    } catch {
      return false
    }
  }
  const { duration, easing, enterOpacity } = motionFrom(element.ownerDocument.defaultView?.getComputedStyle(element), isEasing)
  return { timing: { id: motionId, duration, easing }, enterOpacity }
}

/** The length tokens in px, as the browser resolves them on the probe. */
function lengthsOf(probe: Element | null) {
  return lengthsFrom(probe ? probe.ownerDocument.defaultView?.getComputedStyle(probe) : undefined)
}

function animateExit(link: HTMLAnchorElement, layer: HTMLElement, rtl: boolean, shift: number) {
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
  const { timing } = motionOf(link)
  layer.append(copy)
  const animation = copy.animate([
    { opacity: 1 },
    { opacity: 0, transform: `translateX(${rtl ? -shift : shift}px)` },
  ], timing)
  void animation.finished.then(() => copy.remove(), () => copy.remove())
}

export function PriorityNav({
  items, label, disclosure = "text", moreLabel = "More", menuLabel = "Menu", className, dir, slots,
  fitPolicy = "maximize-items", showCurrentInOverflow = false, keepOpenLayout = false, resizeControlRef, showOverflowBadge = true,
}: PriorityNavProps) {
  const panelId = useId()
  const root = useRef<HTMLElement>(null)
  const row = useRef<HTMLUListElement>(null)
  const exitLayer = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  const tokenProbe = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLUListElement>(null)
  const focusAfterResize = useRef<string | null>(null)
  const latest = useRef<Presentation[]>([])
  const latestIds = useRef<string[]>([])
  const pressedLink = useRef<{ node: HTMLAnchorElement; href: string } | null>(null)
  const refreshLayout = useRef<(() => void) | null>(null)
  const previousPositions = useRef<Map<string, number> | null>(null)
  const rowAnimations = useRef(new WeakMap<HTMLAnchorElement, Animation>())
  const [presentations, setPresentations] = useState<Presentation[]>([])
  const [currentLabelFits, setCurrentLabelFits] = useState(false)
  const [open, setOpen] = useState(false)
  const retainOpen = keepOpenLayout && open
  const hidden = items.filter((_, i) => (presentations[i] ?? "hidden") === "hidden")
  const iconOnly = disclosure === "icon"
  const visibleCount = items.length - hidden.length
  const hasHiddenItems = hidden.length > 0
  const currentIndex = showCurrentInOverflow ? items.findIndex(item => item.current) : -1
  const currentLabel = items[currentIndex]?.label
  const showCurrentLabel = currentLabelFits && currentIndex >= 0
    && (presentations[currentIndex] ?? "hidden") === "hidden"
  const hiddenBadges = (showOverflowBadge ? hidden : [])
    .filter(({ badge }) => typeof badge === "number" ? badge > 0 : Boolean(badge?.trim() && badge.trim() !== "0"))
    .map(({ label, badge }) => `${label}: ${badge}`)

  useLayoutEffect(() => {
    const nav = root.current
    const list = row.current
    const measure = ruler.current
    if (!nav || !list || !measure || !items.length) return

    const probes = Array.from(measure.querySelectorAll<HTMLElement>("[data-pn-measure]"))
    const more = measure.querySelector<HTMLElement>("[data-pn-more]")!
    const currentProbe = measure.querySelector<HTMLElement>("[data-pn-current-probe]")
    const widths: ItemWidth[] = items.map(({ group }) => ({ full: 0, group }))
    let disclosureWidth = 0
    let currentDisclosureWidth = 0
    const itemIds = items.map(({ id }) => id)
    let sameItems = latestIds.current.length === itemIds.length && itemIds.every((id, index) => id === latestIds.current[index])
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
      currentDisclosureWidth = Math.max(disclosureWidth, currentProbe?.getBoundingClientRect().width ?? 0)
    }

    function updateLayout() {
      const current = latest.current
      const gap = Number.parseFloat(getComputedStyle(list!).columnGap) || 0
      const available = list!.getBoundingClientRect().width
      const currentFits = currentProbe !== null && currentDisclosureWidth <= available
      setCurrentLabelFits(currentFits)
      const currentReserve = currentFits && current[currentIndex] === "hidden" ? currentDisclosureWidth : disclosureWidth
      if (retainOpen && sameItems) {
        const firstHidden = current.indexOf("hidden")
        const lastVisibleGroup = widths[firstHidden - 1]?.group
        const splitsGroup = lastVisibleGroup && lastVisibleGroup === widths[firstHidden]?.group
        if (!splitsGroup && occupiedWidth(widths, current, gap, currentReserve) <= available) return
      }

      let next = fitNavigation(widths, available, gap, disclosureWidth, fitPolicy)
      if (currentFits && next[currentIndex] === "hidden") {
        next = fitNavigation(widths, available, gap, currentDisclosureWidth, fitPolicy)
      }
      latestIds.current = itemIds
      sameItems = true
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
          const { exitShift } = lengthsOf(tokenProbe.current)
          for (const link of links) {
            if (hiddenIds.has(link.dataset.pnItem!)) animateExit(link, layer, rtl, exitShift)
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
    // The intrinsic track also resizes when spacing changes without resizing any control.
    observer.observe(measure, { box: "border-box" })
    observer.observe(more, { box: "border-box" })
    if (currentProbe) observer.observe(currentProbe, { box: "border-box" })
    for (const probe of probes) observer.observe(probe, { box: "border-box" })
    reducedMotion?.addEventListener("change", onMotionPreferenceChange)
    return () => {
      refreshLayout.current = null
      reducedMotion?.removeEventListener("change", onMotionPreferenceChange)
      observer.disconnect()
    }
  }, [items, moreLabel, menuLabel, iconOnly, className, dir, slots, currentIndex, fitPolicy, retainOpen])

  useLayoutEffect(() => {
    const menu = panel.current
    if (!open || !hasHiddenItems || !menu || typeof menu.showPopover !== "function") return

    menu.setAttribute("data-pn-top-layer", "")
    menu.showPopover()
    return () => {
      menu.hidePopover()
      menu.removeAttribute("data-pn-top-layer")
    }
  }, [open, hasHiddenItems])

  useLayoutEffect(() => {
    const menu = panel.current
    const list = row.current
    const document = menu?.ownerDocument
    const view = document?.defaultView
    if (!open || !menu || !list || !document || !view) return

    const topLayer = menu.matches("[data-pn-top-layer]")
    const resizeControl = retainOpen ? resizeControlRef?.current : null
    let shift = 0
    let room = -1
    const fitPanelToViewport = (event?: Event) => {
      const button = trigger.current
      if (event?.target === menu || !button) return
      const anchor = button.getBoundingClientRect()
      const viewportBottom = document.documentElement.clientHeight
      const controlTop = resizeControl?.getBoundingClientRect().top ?? viewportBottom
      const limitBelow = controlTop >= anchor.bottom ? Math.min(controlTop, viewportBottom) : viewportBottom
      const below = Math.max(0, limitBelow - anchor.bottom)
      const above = Math.max(0, anchor.top)
      const gap = lengthsOf(tokenProbe.current).panelOffset
      const showAbove = menu.scrollHeight + menu.offsetHeight - menu.clientHeight + gap > below && above > below
      const availableRoom = showAbove ? above : below
      if (availableRoom !== room) {
        room = availableRoom
        menu.style.setProperty("--pn-panel-room", `${room}px`)
      }
      menu.toggleAttribute("data-pn-above", showAbove)
      const { left, right, width, height } = menu.getBoundingClientRect()
      if (topLayer) {
        const rtl = view.getComputedStyle(list).direction === "rtl"
        const alignLeft = (visibleCount === 0) !== rtl
        const anchoredLeft = alignLeft ? anchor.left : anchor.right - width
        const x = Math.max(0, Math.min(anchoredLeft, document.documentElement.clientWidth - width))
        const y = showAbove ? anchor.top - gap - height : anchor.bottom + gap
        menu.style.left = `${x}px`
        menu.style.top = `${Math.max(0, y)}px`
        return
      }
      const minShift = shift - left
      const maxShift = shift + document.documentElement.clientWidth - right
      const next = Math.max(minShift, Math.min(0, maxShift))
      if (next === shift) return
      shift = next
      menu.style.translate = next ? `${next}px` : ""
    }

    fitPanelToViewport()
    let positionFrame: number | undefined
    const observer = new ResizeObserver(() => {
      if (positionFrame !== undefined) return
      positionFrame = view.requestAnimationFrame(() => {
        positionFrame = undefined
        fitPanelToViewport()
      })
    })
    observer.observe(list)
    observer.observe(menu)
    if (trigger.current) observer.observe(trigger.current)
    view.addEventListener("resize", fitPanelToViewport)
    view.addEventListener("scroll", fitPanelToViewport, { capture: true, passive: true })
    return () => {
      observer.disconnect()
      if (positionFrame !== undefined) view.cancelAnimationFrame(positionFrame)
      view.removeEventListener("resize", fitPanelToViewport)
      view.removeEventListener("scroll", fitPanelToViewport, true)
      menu.style.translate = ""
      menu.style.left = ""
      menu.style.top = ""
      menu.style.removeProperty("--pn-panel-room")
      menu.removeAttribute("data-pn-above")
    }
  }, [open, dir, iconOnly, visibleCount, retainOpen, resizeControlRef])

  useLayoutEffect(() => {
    const positions = previousPositions.current
    previousPositions.current = null
    if (positions && row.current) {
      const links = Array.from(row.current.querySelectorAll<HTMLAnchorElement>(rowLinkSelector))
      const animations = rowAnimations.current
      for (const link of links) animations.get(link)?.cancel()
      const bounds = row.current.getBoundingClientRect()
      const { timing, enterOpacity } = motionOf(row.current)
      const moves = links.map(link => {
        const previousLeft = positions.get(link.dataset.pnItem!)
        const { left, right } = link.getBoundingClientRect()
        const offset = previousLeft === undefined ? null
          : Math.max(bounds.left - left, Math.min(bounds.right - right, previousLeft - left))
        return { link, offset }
      })

      for (const { link, offset } of moves) {
        if (offset === null) {
          animations.set(link, link.animate([{ opacity: enterOpacity }, { opacity: 1 }], timing))
        } else if (Math.abs(offset) >= .5) {
          animations.set(link, link.animate([{ transform: `translateX(${offset}px)` }, { transform: "none" }], timing))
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
    const resizeControl = retainOpen ? resizeControlRef?.current : null
    const closeOutside = (event: Event) => {
      const target = event.target as Node
      if (!nav.contains(target) && !resizeControl?.contains(target)) setOpen(false)
    }
    const closeFromResizeControl = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      trigger.current?.focus({ preventScroll: true })
      setOpen(false)
    }

    nav.ownerDocument.addEventListener("pointerdown", closeOutside)
    nav.ownerDocument.addEventListener("focusin", closeOutside)
    resizeControl?.addEventListener("keydown", closeFromResizeControl)
    return () => {
      nav.ownerDocument.removeEventListener("pointerdown", closeOutside)
      nav.ownerDocument.removeEventListener("focusin", closeOutside)
      resizeControl?.removeEventListener("keydown", closeFromResizeControl)
    }
  }, [open, retainOpen, resizeControlRef])


  if (!items.length) return null

  const menuName = visibleCount ? moreLabel : menuLabel
  const overflowLabel = showCurrentLabel ? currentLabel! : menuName
  const overflowIconOnly = iconOnly && !showCurrentLabel
  const rowItems = items.map((item, index) => {
    const mode = presentations[index] ?? "hidden"
    return mode !== "hidden" && <li key={item.id}><PriorityNavLink item={item} mode={mode} slots={slots} /></li>
  })
  const overflow = hidden.length > 0 && <Overflow
    trigger={
      <button ref={trigger} type="button" className="pn-control pn-trigger" data-slot="overflow-trigger"
        data-pn-icon-only={overflowIconOnly || undefined}
        data-pn-current-label={showCurrentLabel || undefined}
        data-pn-hidden-badge={hiddenBadges.length > 0 || undefined}
        aria-description={hiddenBadges.join(", ") || undefined}
        aria-expanded={open} aria-controls={panelId} aria-label={showCurrentLabel ? `${overflowLabel}, ${menuName}` : overflowLabel} {...touchPressHandlers}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          setOpen(previous => !previous)
        }}>
        <DisclosureContent iconOnly={overflowIconOnly} label={overflowLabel} slots={slots} />
        {hiddenBadges.length > 0 && <OverflowBadge render={slots?.overflowBadge} />}
      </button>
    }
    panel={
      <ul ref={panel} className="pn-panel" id={panelId} popover="manual" hidden={!open} data-slot="overflow-panel">
        {hidden.map(item => <li key={item.id}>
          {/* Keep disclosure links in the tab order in WebKit. */}
          <PriorityNavLink item={item} mode="full" inPanel slots={slots} tabIndex={0} onClick={() => {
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
    {currentLabel && <span className="pn-control pn-trigger" data-pn-current-probe="" data-pn-current-label="">
      <DisclosureContent iconOnly={false} label={currentLabel} slots={slots} />
    </span>}
  </>

  return <PriorityNavView
    root={{
      ref: root, "aria-label": label, dir, className: ["pn-root", className].filter(Boolean).join(" "),
      onKeyDown: event => {
        if (!open) return
        if (event.key === "Escape") {
          event.preventDefault()
          trigger.current?.focus({ preventScroll: true })
          setOpen(false)
        } else if (event.key === "Tab") {
          // A programmatic popover has no invoker in the browser's focus order.
          const firstLink = panel.current?.querySelector<HTMLAnchorElement>("a[href]")
          const fromTrigger = event.target === trigger.current && !event.shiftKey
          const toTrigger = event.target === firstLink && event.shiftKey
          const target = fromTrigger ? firstLink : toTrigger ? trigger.current : null
          if (target) {
            event.preventDefault()
            target.focus()
          }
        }
      },
      onPointerDownCapture: event => {
        if (!event.isPrimary || event.button !== 0) return
        const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-pn-item]")
        pressedLink.current = link ? { node: link, href: link.href } : null
      },
      onClickCapture: event => {
        const press = pressedLink.current
        pressedLink.current = null
        if (!press || event.detail === 0) return
        const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-pn-item]")
        if (link === press.node && link.href === press.href && !(link.closest("[hidden]"))) return
        event.preventDefault()
        event.stopPropagation()
      },
    }}
    rowRef={row} rowItems={rowItems} overflow={overflow} motionRef={exitLayer}
    measurementRef={ruler} measurements={measurements} probeRef={tokenProbe}
  />
}
