import type { PriorityNavSlots } from "../registry/priority-nav"
import { Badge } from "./design-system/Badge"
import "./design-system/badge.css"

export const badgeSlots: PriorityNavSlots = {
  itemBadge: value => <Badge tone="accent" size="sm" data-demo-badge="count">{value}</Badge>,
  overflowBadge: () => <Badge tone="accent" size="sm" data-demo-badge="dot" />,
}
