import type { ComponentPropsWithRef, PointerEvent as ReactPointerEvent, ReactNode } from "react"
import type { PriorityNavItem, PriorityNavSlots } from "./priority-nav-types"

function Badge({ children }: { children?: ReactNode }) {
  return <span className="pn-default-badge">{children}</span>
}

export function ItemContent({ item, mode, slots, inPanel = false }: {
  item: PriorityNavItem
  mode: "full" | "compact"
  slots?: PriorityNavSlots
  inPanel?: boolean
}) {
  const { itemIcon, itemLabel, itemBadge } = slots ?? {}
  const icon = item.icon != null && <span className="pn-icon" data-slot="item-icon" aria-hidden="true">{itemIcon ? itemIcon(item) : item.icon}</span>
  const label = mode === "full" && <span className="pn-label" data-slot="item-label">{itemLabel ? itemLabel(item) : item.label}</span>
  const badge = item.badge != null && <span className="pn-badge" data-slot="item-badge" aria-hidden="true">
    {itemBadge ? itemBadge(item.badge, item) : <Badge>{item.badge}</Badge>}
  </span>
  return inPanel ? <span className="pn-panel-content">{icon}<span className="pn-panel-text">{badge}{label}</span></span>
    : <>{icon}{label}{badge}</>
}

export function PriorityNavLink({ item, mode, inPanel = false, slots, ...link }: ComponentPropsWithRef<"a"> & {
  item: PriorityNavItem
  mode: "full" | "compact"
  inPanel?: boolean
  slots?: PriorityNavSlots
}) {
  return <a {...link} className="pn-control pn-link" data-slot="item" href={item.href} data-pn-item={item.id} data-pn-mode={mode}
    aria-label={mode === "compact" ? item.label : undefined}
    aria-description={item.badge == null ? undefined : String(item.badge)}
    aria-current={item.current ? "page" : undefined}>
    <ItemContent item={item} mode={mode} slots={slots} inPanel={inPanel} />
  </a>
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

function DefaultDisclosureIcon({ iconOnly }: { iconOnly: boolean }) {
  if (iconOnly) {
    return <svg className="pn-menu-icon" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M3 4h10" /><path d="M3 8h10" /><path d="M3 12h10" />
    </svg>
  }
  return <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
      {[3, 8, 13].map(x => <circle key={x} cx={x} cy="8" r="1.25" />)}
  </svg>
}

export function DisclosureContent({ label, iconOnly, slots }: {
  label: string
  iconOnly: boolean
  slots?: PriorityNavSlots
}) {
  return <>
    <span className="pn-disclosure-icon" data-slot="overflow-icon" aria-hidden="true">
      {slots?.overflowIcon ? slots.overflowIcon(iconOnly ? "icon" : "text") : <DefaultDisclosureIcon iconOnly={iconOnly} />}
    </span>
    {!iconOnly && <span data-slot="overflow-label">{slots?.overflowLabel ? slots.overflowLabel(label) : label}</span>}
  </>
}

export function OverflowBadge({ render }: { render?: PriorityNavSlots["overflowBadge"] }) {
  return <span className="pn-overflow-badge" data-slot="overflow-badge" aria-hidden="true">
    {render ? render() : <Badge />}
  </span>
}

export function Overflow({ trigger, panel }: { trigger: ReactNode; panel: ReactNode }) {
  return <li className="pn-disclosure" data-slot="overflow">{trigger}{panel}</li>
}
