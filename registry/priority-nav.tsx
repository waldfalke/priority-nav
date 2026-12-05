"use client"

import { useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { fitNavigation, type ItemWidth, type Presentation } from "./fit-navigation"
import "./priority-nav.css"

export type PriorityNavItem = {
  id: string
  href: string
  label: string
  icon?: ReactNode
  compact?: "icon"
  badge?: string | number
  current?: boolean
}

export type PriorityNavProps = {
  items: readonly PriorityNavItem[]
  label: string
  disclosure?: "text" | "icon"
  moreLabel?: string
  menuLabel?: string
  className?: string
  dir?: "ltr" | "rtl"
}

function ItemContent({ item, mode }: { item: PriorityNavItem; mode: "full" | "compact" }) {
  return <>
    {item.icon != null && <span className="pn-icon" aria-hidden="true">{item.icon}</span>}
    {mode === "full" && <span className="pn-label">{item.label}</span>}
    {item.badge != null && <span className="pn-badge" aria-hidden="true">{item.badge}</span>}
  </>
}

function clearTouchPress(event: ReactPointerEvent<HTMLButtonElement>) {
  event.currentTarget.removeAttribute("data-pn-pressed")
}

export const touchPressHandlers = {
  onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.isPrimary && event.pointerType !== "mouse") {
      event.currentTarget.setAttribute("data-pn-pressed", "")
    }
  },
  onPointerUp: clearTouchPress,
  onPointerCancel: clearTouchPress,
  onPointerLeave: clearTouchPress,
  onLostPointerCapture: clearTouchPress,
}

function DisclosureContent({ label, iconOnly }: { label: string; iconOnly: boolean }) {
  if (iconOnly) {
    return <svg className="pn-menu-icon" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M3 4h10" /><path d="M3 8h10" /><path d="M3 12h10" />
    </svg>
  }
  return <>
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
      {[3, 8, 13].map(x => <circle key={x} cx={x} cy="8" r="1.25" />)}
    </svg>
    <span>{label}</span>
  </>
}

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

export function PriorityNav({ items, label, disclosure = "text", moreLabel = "More", menuLabel = "Menu", className, dir }: PriorityNavProps) {
  const panelId = useId()
  const root = useRef<HTMLElement>(null)
  const row = useRef<HTMLUListElement>(null)
  const exitLayer = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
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
  }, [items, moreLabel, menuLabel, iconOnly, className, dir])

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
    if (target && !target.closest("[hidden]")) target.focus({ preventScroll: true })
    else trigger.current?.focus({ preventScroll: true })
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

  if (!items.length) return null

  function link(item: PriorityNavItem, mode: "full" | "compact", inPanel = false) {
    return <a className="pn-control pn-link" href={item.href} data-pn-item={item.id} data-pn-mode={mode}
      aria-label={mode === "compact" ? item.label : undefined}
      aria-description={item.badge == null ? undefined : String(item.badge)}
      aria-current={item.current ? "page" : undefined}
      onClick={inPanel ? () => { trigger.current?.focus({ preventScroll: true }); setOpen(false) } : undefined}>
      {inPanel ? (
        <span className="pn-panel-content"><ItemContent item={item} mode={mode} /></span>
      ) : <ItemContent item={item} mode={mode} />}
    </a>
  }

  return <nav ref={root} aria-label={label} dir={dir} className={["pn-root", className].filter(Boolean).join(" ")}
    onKeyDown={event => {
      if (event.key === "Escape" && open) {
        event.preventDefault()
        trigger.current?.focus({ preventScroll: true })
        setOpen(false)
      }
    }}
    onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
    <ul className="pn-row" ref={row}>
      {items.map((item, index) => {
        const mode = presentations[index] ?? "hidden"
        return mode !== "hidden" && <li key={item.id}>{link(item, mode)}</li>
      })}
      {!!hidden.length && <li className="pn-disclosure">
        <button ref={trigger} type="button" className="pn-control pn-trigger" data-pn-icon-only={iconOnly || undefined}
          data-pn-hidden-badge={hiddenBadges.length > 0 || undefined}
          aria-description={hiddenBadges.join(", ") || undefined}
          aria-expanded={open} aria-controls={panelId} aria-label={iconOnly ? (visibleCount ? moreLabel : menuLabel) : undefined} {...touchPressHandlers}
          onClick={event => {
            event.currentTarget.focus({ preventScroll: true })
            setOpen(previous => !previous)
          }}>
          <DisclosureContent iconOnly={iconOnly} label={visibleCount ? moreLabel : menuLabel} />
        </button>
        <ul className="pn-panel" id={panelId} hidden={!open}>
          {hidden.map(item => <li key={item.id}>{link(item, "full", true)}</li>)}
        </ul>
      </li>}
    </ul>
    <div ref={exitLayer} className="pn-exit-layer" aria-hidden="true" inert />
    <div ref={ruler} className="pn-ruler" aria-hidden="true" inert>
      {items.map((item, index) => <div key={item.id} className="pn-probes">
        <span className="pn-control pn-link" data-pn-index={index} data-pn-measure="full"
          aria-current={item.current ? "page" : undefined}><ItemContent item={item} mode="full" /></span>
        {item.compact === "icon" && item.icon != null &&
          <span className="pn-control pn-link" data-pn-index={index} data-pn-measure="compact"
            aria-current={item.current ? "page" : undefined}><ItemContent item={item} mode="compact" /></span>}
      </div>)}
      <span className="pn-control pn-trigger" data-pn-icon-only={iconOnly || undefined} data-pn-more=""><DisclosureContent iconOnly={iconOnly} label={moreLabel} /></span>
    </div>
  </nav>
}
