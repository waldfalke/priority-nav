import type { ReactNode, RefObject } from "react"
import type { FitPolicy } from "./fit-navigation"

export type PriorityNavItem = {
  id: string
  href: string
  label: string
  icon?: ReactNode
  compact?: "icon"
  badge?: string | number
  current?: boolean
  group?: string
}

export type PriorityNavSlots = {
  itemIcon?: (item: PriorityNavItem) => ReactNode
  itemLabel?: (item: PriorityNavItem) => ReactNode
  itemBadge?: (badge: string | number, item: PriorityNavItem) => ReactNode
  overflowIcon?: (mode: "text" | "icon") => ReactNode
  overflowLabel?: (label: string) => ReactNode
  overflowBadge?: () => ReactNode
}

export type PriorityNavProps = {
  items: readonly PriorityNavItem[]
  label: string
  disclosure?: "text" | "icon"
  moreLabel?: string
  menuLabel?: string
  className?: string
  dir?: "ltr" | "rtl"
  slots?: PriorityNavSlots
  fitPolicy?: FitPolicy
  showCurrentInOverflow?: boolean
  keepOpenLayout?: boolean
  resizeControlRef?: RefObject<HTMLElement | null>
  showOverflowBadge?: boolean
}
