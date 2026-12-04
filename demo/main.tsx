import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { createRoot } from "react-dom/client"
import { PriorityNav, type PriorityNavItem } from "../registry/priority-nav"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import "./demo.css"

const paths = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2",
  "M4 20v-6 M10 20V9 M16 20V4 M22 20H2",
  "M5 4h11l3 3v13H5z M15 4v4h4 M8 12h8 M8 16h6",
  "M3 5h18v13H8l-5 3V5z M7 9h10 M7 13h7",
  "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
]
const destinations = [
  { id: "overview", label: "Overview", long: "Workspace overview", description: "A quick view of everything happening in the workspace." },
  { id: "projects", label: "Projects", long: "Projects and workstreams", description: "Find the work your team is doing now." },
  { id: "analytics", label: "Analytics", long: "Reports and analytics", description: "See what changed and where to look next." },
  { id: "library", label: "Library", long: "Templates and documentation", description: "Browse the materials your team shares." },
  { id: "inbox", label: "Inbox", long: "Notifications and inbox", description: "Pick up the conversations that need your attention.", badge: 3 },
  { id: "settings", label: "Settings", long: "Workspace preferences", description: "Manage how the workspace works." },
]

function icon(index: number) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[index]} />
  </svg>
}

function App() {
  const embed = new URLSearchParams(location.search).has("embed")
  const [long, setLong] = useState(false)
  const [selected, setSelected] = useState(() => destinations.find(item => "#" + item.id === location.hash)?.id ?? "overview")
  const [width, setWidth] = useState(850)
  const [actualWidth, setActualWidth] = useState<number | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const readHash = () => setSelected(destinations.find(item => "#" + item.id === location.hash)?.id ?? "overview")
    window.addEventListener("hashchange", readHash)
    return () => window.removeEventListener("hashchange", readHash)
  }, [])
  useLayoutEffect(() => {
    const panel = frame.current
    if (!panel) return
    const readWidth = () => {
      const measured = Math.round(panel.getBoundingClientRect().width)
      if (measured > 0) setActualWidth(measured)
    }
    readWidth()
    const resize = new ResizeObserver(readWidth)
    resize.observe(panel, { box: "border-box" })
    return () => resize.disconnect()
  }, [])
  const items = useMemo<PriorityNavItem[]>(() => destinations.map((item, index) => ({
    id: item.id, href: "#" + item.id, label: long ? item.long : item.label, icon: icon(index),
    compact: ["overview", "projects", "inbox"].includes(item.id) ? "icon" : undefined, current: selected === item.id, badge: item.badge,
  })), [long, selected])
  const destination = destinations.find(item => item.id === selected)!
  const repo = "https://github.com/waldfalke/priority-nav"

  return <main className={embed ? "demo demo-embed" : "demo"}>
    {!embed && <>
      <header className="masthead">
        <a className="masthead-name" href="./">Priority Nav</a>
        <a href={repo}>GitHub <span aria-hidden="true">↗</span></a>
      </header>
      <h1>One row.<br />Room for all of it.</h1>
      <p className="intro">Adaptive navigation that keeps the most important links within reach.</p>
    </>}
    <section className="instrument" aria-label="Interactive example">
      <div className="instrument-controls">
        <label htmlFor="demo-width">Container width <output htmlFor="demo-width">{actualWidth === null ? "—" : actualWidth + " px"}</output></label>
        <button type="button" className="label-switch" aria-pressed={long} onClick={() => setLong(previous => !previous)}>Long labels</button>
        <input id="demo-width" type="range" aria-label="Panel width" min="110" max="850" value={width}
          onChange={event => setWidth(event.currentTarget.valueAsNumber)}
          style={{ "--progress": (width - 110) * 100 / 740 + "%" } as CSSProperties} />
      </div>
      <div className="ruler-track" aria-hidden="true" />
      <div className="test-bed">
        <div className="workspace-frame" ref={frame} style={{ inlineSize: width }}>
          <div className="workspace-header" onKeyDown={event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
            event.preventDefault()
            setWidth(event.key === "ArrowLeft" ? 110 : 850)
          }}>
            <PriorityNav label="Workspace" items={items} />
          </div>
          <div className="workspace-content" aria-live="polite">
            <span className="workspace-glyph" aria-hidden="true">{icon(destinations.indexOf(destination))}</span>
            <div>
              <p className="workspace-title">{long ? destination.long : destination.label}</p>
              <p className="workspace-description">{destination.description}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
    {!embed && <footer className="demo-footer">
      <p>Tab to a navigation link, then press ← to shrink the panel or → to expand it. The focus stays with the link as it moves.</p>
      <a href={repo + "#install"}>Install and use <span aria-hidden="true">↗</span></a>
    </footer>}
  </main>
}

createRoot(document.getElementById("root")!).render(<App />)
