import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { PriorityNav, touchPressHandlers, type FitPolicy, type PriorityNavItem } from "../registry/priority-nav"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import { badgeSlots } from "./design-system-slots"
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

const minWidth = 110
const maxWidth = 850

function App() {
  const embed = new URLSearchParams(location.search).has("embed")
  const [disclosure, setDisclosure] = useState<"text" | "icon">("text")
  const [long, setLong] = useState(false)
  const [selected, setSelected] = useState(() => destinations.find(item => "#" + item.id === location.hash)?.id ?? "overview")
  const [requestedWidth, setRequestedWidth] = useState(maxWidth)
  const [availableWidth, setAvailableWidth] = useState(0)
  const [policy, setPolicy] = useState<FitPolicy>("maximize-items")
  const [currentInMenu, setCurrentInMenu] = useState(!embed)
  const [holdMenu, setHoldMenu] = useState(false)
  const [showBadge, setShowBadge] = useState(true)
  const [groupLinks, setGroupLinks] = useState(false)
  const [libraryAccess, setLibraryAccess] = useState(true)
  const navigationSlot = useRef<HTMLDivElement>(null)
  const widthSlider = useRef<HTMLInputElement>(null)
  const minimum = Math.min(minWidth, availableWidth)
  const width = Math.min(requestedWidth, availableWidth)

  useEffect(() => {
    const readHash = () => {
      const match = destinations.find(item => "#" + item.id === location.hash)?.id
      setSelected(match && (libraryAccess || match !== "library") ? match : "overview")
    }
    window.addEventListener("hashchange", readHash)
    return () => window.removeEventListener("hashchange", readHash)
  }, [libraryAccess])

  useLayoutEffect(() => {
    const container = navigationSlot.current
    if (!container) return
    function updateAvailableWidth(contentWidth: number) {
      if (contentWidth > 0) setAvailableWidth(Math.min(maxWidth, Math.floor(contentWidth)))
    }

    updateAvailableWidth(container.getBoundingClientRect().width)
    const resize = new ResizeObserver(([entry]) => updateAvailableWidth(entry.contentRect.width))
    resize.observe(container)
    return () => resize.disconnect()
  }, [])

  const items = useMemo<PriorityNavItem[]>(() => destinations.map((item, index): PriorityNavItem => ({
    id: item.id, href: "#" + item.id, label: long ? item.long : item.label, icon: icon(index),
    compact: ["overview", "projects", "inbox"].includes(item.id) ? "icon" : undefined,
    current: selected === item.id, badge: item.badge,
    group: groupLinks && ["projects", "analytics"].includes(item.id) ? "workstreams" : undefined,
  })).filter(item => libraryAccess || item.id !== "library"), [long, selected, groupLinks, libraryAccess])

  const destination = destinations.find(item => item.id === selected)!
  const repo = "https://github.com/waldfalke/priority-nav"

  function toggleLibrary() {
    if (libraryAccess && selected === "library") {
      setSelected("overview")
      location.hash = "overview"
    }
    setLibraryAccess(!libraryAccess)
  }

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
      <div className="ruler-track" aria-hidden="true" />
      <div className="test-bed">
        <div className="workspace-frame">
          <div className="workspace-main" ref={navigationSlot}>
            <div className="workspace-header" style={{ inlineSize: width || undefined }} onKeyDown={event => {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
              event.preventDefault()
              setRequestedWidth(event.key === "ArrowLeft" ? minimum : availableWidth)
            }}>
              <PriorityNav label="Workspace" items={items} slots={badgeSlots} disclosure={disclosure}
                fitPolicy={policy} showCurrentInOverflow={currentInMenu} keepOpenLayout={holdMenu}
                resizeControlRef={widthSlider} showOverflowBadge={showBadge} />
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
      </div>
      <div className="instrument-controls">
        <label htmlFor="demo-width">Navigation width <output htmlFor="demo-width">{width || "—"}{width ? " px" : ""}</output></label>
        {width > 0 && <input ref={widthSlider} id="demo-width" type="range" aria-label="Navigation width" min={minimum} max={availableWidth} value={width}
          onChange={event => setRequestedWidth(event.currentTarget.valueAsNumber)} />}
      </div>
    </section>
    <section id="comparison" className="demo-settings" aria-label="Comparison settings">
      <h2>{embed ? "Display options" : "Comparison settings"}</h2>
      <div className="demo-settings-grid">
        <div className="demo-setting">
          <span id="appearance-label">Labels and menu button</span>
          <div className="demo-options" role="group" aria-labelledby="appearance-label">
            <button type="button" className="label-switch" aria-pressed={long} {...touchPressHandlers}
              onClick={() => setLong(previous => !previous)}>Long labels</button>
            <button type="button" className="label-switch" aria-label="Icon trigger" aria-pressed={disclosure === "icon"}
              {...touchPressHandlers} onClick={() => setDisclosure(previous => previous === "icon" ? "text" : "icon")}>Icon trigger</button>
          </div>
        </div>
        {!embed && <>
        <div className="demo-setting">
          <span id="fit-policy-label">What fits in the row</span>
          <div className="choice-button" role="group" aria-labelledby="fit-policy-label">
            <button type="button" className="label-switch" aria-pressed={policy === "maximize-items"}
              onClick={() => setPolicy("maximize-items")}>More items</button>
            <button type="button" className="label-switch" aria-pressed={policy === "preserve-labels"}
              onClick={() => setPolicy("preserve-labels")}>Keep labels</button>
          </div>
        </div>
        <label className="demo-option"><input type="checkbox" checked={currentInMenu} onChange={event => setCurrentInMenu(event.currentTarget.checked)} />
          <span>Show the current section on the menu button<small>When its link moves off the row, the name takes the place of the menu icon.</small></span></label>
        <label className="demo-option"><input type="checkbox" checked={holdMenu} onChange={event => setHoldMenu(event.currentTarget.checked)} />
          <span>Keep the open menu stable<small>Open the menu, then drag the width slider.</small></span></label>
        <label className="demo-option"><input type="checkbox" checked={showBadge} onChange={event => setShowBadge(event.currentTarget.checked)} />
          <span>Show a dot for hidden notifications<small>Watch the menu button when Inbox moves out of the row.</small></span></label>
        <label className="demo-option"><input type="checkbox" checked={groupLinks} onChange={event => setGroupLinks(event.currentTarget.checked)} />
          <span>Group Projects and Analytics<small>Both links move into the menu together.</small></span></label>
        </>}
      </div>
      {!embed && <div className="demo-data">
        <button type="button" className="label-switch" onClick={toggleLibrary}>{libraryAccess ? "Remove Library" : "Restore Library"}</button>
      </div>}
    </section>
    {!embed && <footer className="demo-footer">
      <p>Tab to a navigation link, then press ← to shrink the panel or → to expand it. The focus stays with the link as it moves.</p>
      <a href={repo + "#install"}>Install and use <span aria-hidden="true">↗</span></a>
    </footer>}
  </main>
}

createRoot(document.getElementById("root")!).render(<App />)
