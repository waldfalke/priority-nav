const paths = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2",
  "M4 20v-6 M10 20V9 M16 20V4 M22 20H2",
  "M5 4h11l3 3v13H5z M15 4v4h4 M8 12h8 M8 16h6",
  "M3 5h18v13H8l-5 3V5z M7 9h10 M7 13h7",
  "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
]
export const destinations = [
  { id: "overview", label: "Overview", long: "Workspace overview", description: "A quick view of everything happening in the workspace." },
  { id: "projects", label: "Projects", long: "Projects and workstreams", description: "Find the work your team is doing now." },
  { id: "analytics", label: "Analytics", long: "Reports and analytics", description: "See what changed and where to look next." },
  { id: "library", label: "Library", long: "Templates and documentation", description: "Browse the materials your team shares." },
  { id: "inbox", label: "Inbox", long: "Notifications and inbox", description: "Pick up the conversations that need your attention.", badge: 3 },
  { id: "settings", label: "Settings", long: "Workspace preferences", description: "Manage how the workspace works." },
]

export function icon(index: number) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[index]} />
  </svg>
}
