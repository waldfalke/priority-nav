// What the states stand shows: one section per state, each in four themes. The browser spec reads this list too,
// so a state added here is checked there.

export type ThemeId = "shadcn-light" | "shadcn-dark" | "none-light" | "none-dark"
export type Theme = { id: ThemeId; title: string; shadcn: boolean; scheme: "light" | "dark" }

// Two by two on the page: light on the left, dark on the right; a shadcn theme above, no theme below.
export const themes: readonly Theme[] = [
  { id: "shadcn-light", title: "shadcn · light", shadcn: true, scheme: "light" },
  { id: "shadcn-dark", title: "shadcn · dark", shadcn: true, scheme: "dark" },
  { id: "none-light", title: "No theme · light", shadcn: false, scheme: "light" },
  { id: "none-dark", title: "No theme · dark", shadcn: false, scheme: "dark" },
]

export type ForcedState = "hover" | "focus-visible" | "active"

export type StateId = "current" | "hover" | "focus" | "pressed" | "badge" | "icon-only" | "overflow"
  | "current-hidden" | "menu-open" | "rtl" | "long-labels"

export type StandState = {
  id: StateId
  title: string
  /** One or two sentences: what the reader should look at. */
  caption: string
  /** The navigation's inline size in CSS pixels. The component fits itself into it. */
  box: number
  /** A state with an open menu gets its own window, because a page keeps one menu open at a time. */
  window?: { width: number; height: number }
  current?: string
  long?: boolean
  rtl?: boolean
  badges?: Readonly<Record<string, string | number>>
  /** Show a pointer or keyboard state on one control: an item id, or "more" for the menu button. */
  force?: { target: string; state: ForcedState }
  /** Control to bring into view in the narrow portfolio gallery. */
  previewTarget?: string
}

export const rtl = {
  label: "مساحة العمل",
  more: "المزيد",
  menu: "القائمة",
  labels: {
    overview: "نظرة عامة",
    projects: "المشاريع",
    analytics: "التحليلات",
    library: "المكتبة",
    inbox: "البريد الوارد",
    settings: "الإعدادات",
  } as Readonly<Record<string, string>>,
}

// Box widths come from the bands the probes give (measured in Chrome 159 only, DM Sans, 21.12.2026), each set with
// margin on both sides, meant to hold for Firefox and WebKit text widths too; those engines are not run yet. Every link
// fits in the row from 466 px (527 px with the badge state's badges, 444 px right to left); from 466 px to 524 px
// exactly Overview, Projects and Inbox are icons only, the narrowest band; below the width of an icon, the gap and More
// (about 130 px, by arithmetic) every link is in Menu.
export const states: readonly StandState[] = [
  {
    id: "current", title: "Current page", box: 600,
    caption: "Overview is the page the reader is on. It sits on the active ground (--pn-active) and carries aria-current=\"page\".",
  },
  {
    id: "hover", title: "Hover", box: 600, force: { target: "settings", state: "hover" },
    caption: "Settings is under the pointer (--pn-hover). Only the paint changes; the control keeps its size.",
  },
  {
    id: "focus", title: "Keyboard focus", box: 600, force: { target: "projects", state: "focus-visible" },
    caption: "Projects was reached with Tab and shows the focus ring (--pn-focus). A pointer click leaves no ring.",
  },
  {
    id: "pressed", title: "Pressed", box: 300, force: { target: "more", state: "active" },
    caption: "More is held down, by pointer or touch. Links have no pressed paint of their own.",
  },
  {
    id: "badge", title: "Badge", box: 620, badges: { analytics: 128, library: "New", inbox: 3 }, previewTarget: "library",
    caption: "A count or a short word in the default badge (--pn-badge-bg, --pn-badge-fg). The badge is part of the item's width.",
  },
  {
    id: "icon-only", title: "Icon only", box: 495,
    caption: "Overview, Projects and Inbox give up their labels before anything moves to More. Each becomes a square control; its name stays for assistive technology, and Inbox keeps its count in the corner.",
  },
  {
    id: "overflow", title: "Overflow into More", box: 300, previewTarget: "more",
    caption: "The links that no longer fit move into More (outlined with --pn-line). Inbox has a count, so More carries a dot.",
  },
  {
    id: "current-hidden", title: "Current page inside More", box: 300, current: "settings", previewTarget: "more",
    caption: "Settings is the current page and has moved into More, so More takes the active ground: the reader still sees where they are.",
  },
  {
    id: "menu-open", title: "Menu, open", box: 110, window: { width: 320, height: 520 },
    caption: "The box is too narrow for any link, so Menu holds them all. The panel uses --pn-surface, --pn-line and --pn-radius; the current page keeps its active ground.",
  },
  {
    id: "rtl", title: "Right to left", box: 300, rtl: true, previewTarget: "more",
    caption: "Arabic labels with dir=\"rtl\": priority runs from the right, and More sits at the left end of the row.",
  },
  {
    id: "long-labels", title: "Long labels", box: 110, long: true, window: { width: 240, height: 600 },
    caption: "Long labels in a 240 px window: the row gives way to Menu, and in the panel each label wraps with its icon on the first line.",
  },
]
