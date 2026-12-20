import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { PriorityNav, touchPressHandlers, type FitPolicy, type PriorityNavItem } from "../registry/priority-nav"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import { badgeSlots } from "./design-system-slots"
import { destinations, icon } from "./destinations"
import { Workbench } from "./workbench"
import "./demo.css"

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
  const widthControls = useRef<HTMLDivElement>(null)
  const demo = useRef<HTMLElement>(null)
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

  useEffect(() => {
    const root = demo.current
    if (!embed || !root || window.parent === window) return

    const reportHeight = () => {
      // The embed can run on any origin. The message carries only its rendered height.
      window.parent.postMessage({
        type: "priority-nav:height",
        height: Math.ceil(root.getBoundingClientRect().height),
      }, "*")
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source === window.parent && event.data === "priority-nav:measure") reportHeight()
    }
    const observer = new ResizeObserver(reportHeight)
    window.addEventListener("message", onMessage)
    observer.observe(root, { box: "border-box" })
    return () => {
      window.removeEventListener("message", onMessage)
      observer.disconnect()
    }
  }, [embed])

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

  return <main ref={demo} className={embed ? "demo demo-embed" : "demo"}>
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
                resizeControlRef={widthControls} showOverflowBadge={showBadge} />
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
      <div className="instrument-controls" ref={widthControls}>
        <label htmlFor="demo-width">Navigation width <output htmlFor="demo-width">{width || "—"}{width ? " px" : ""}</output></label>
        {width > 0 && <input id="demo-width" type="range" aria-label="Navigation width" min={minimum} max={availableWidth} value={width}
          onChange={event => setRequestedWidth(event.currentTarget.valueAsNumber)} />}
      </div>
    </section>
    <section id="comparison" className="demo-settings" aria-label="Comparison settings">
      <h2>Comparison settings</h2>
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
      </div>
      <div className="demo-data">
        <button type="button" className="label-switch" onClick={toggleLibrary}>{libraryAccess ? "Remove Library" : "Restore Library"}</button>
      </div>
    </section>
    {!embed && <footer className="demo-footer">
      <p>Tab to a navigation link, then press ← to shrink the panel or → to expand it. The focus stays with the link as it moves.</p>
      <a href="?workspace">Try it with a live search</a>
      <a href={repo + "#install"}>Install and use <span aria-hidden="true">↗</span></a>
    </footer>}
  </main>
}

createRoot(document.getElementById("root")!).render(new URLSearchParams(location.search).has("workspace") ? <Workbench /> : <App />)
