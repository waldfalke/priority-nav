import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { PriorityNav, touchPressHandlers, type FitPolicy, type PriorityNavItem } from "../registry/priority-nav"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import { badgeSlots } from "./design-system-slots"
import { destinationsFor, icon } from "./destinations"
import { applyDocumentLanguage, copy, direction, linkWithLanguage, locale } from "./content"
import { Workbench } from "./workbench"
import "./demo.css"
import { ExampleHeader, ExampleSwitch, useEmbedHeight, type ExampleView } from "./example-switch"
import { StateComparison, StateGallery, prepareStates } from "./states"

const destinations = destinationsFor(locale)

const minWidth = 110
const maxWidth = 850

const query = new URLSearchParams(location.search)
const embed = query.has("embed")
const combined = query.get("embed") === "combined"
const gallery = query.get("embed") === "states"
const sharedLayout = !embed || combined || query.get("embed") === "demo"

function requestedView(): ExampleView {
  if (gallery || ((!embed || combined) && new URLSearchParams(location.search).get("view") === "states")) return "states"
  return "demo"
}

function Demo({ active }: { active: boolean }) {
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
  const navigationSlot = useRef<HTMLDivElement>(null)
  const widthControls = useRef<HTMLDivElement>(null)
  const minimum = Math.min(minWidth, availableWidth)
  const width = Math.min(requestedWidth, availableWidth)
  const iconOnly = disclosure === "icon"
  const showCurrentInOverflow = !iconOnly && currentInMenu

  useEffect(() => {
    const readHash = () => {
      if (requestedView() !== "demo") return
      const match = destinations.find(item => "#" + item.id === location.hash)?.id
      setSelected(match ?? "overview")
    }
    window.addEventListener("hashchange", readHash)
    return () => window.removeEventListener("hashchange", readHash)
  }, [])

  useLayoutEffect(() => {
    const container = navigationSlot.current
    if (!active || !container) return
    function updateAvailableWidth(contentWidth: number) {
      if (contentWidth > 0) setAvailableWidth(Math.min(maxWidth, Math.floor(contentWidth)))
    }

    updateAvailableWidth(container.getBoundingClientRect().width)
    const resize = new ResizeObserver(([entry]) => updateAvailableWidth(entry.contentRect.width))
    resize.observe(container)
    return () => resize.disconnect()
  }, [active])

  const items = useMemo<PriorityNavItem[]>(() => destinations.map((item, index): PriorityNavItem => ({
    id: item.id, href: "#" + item.id, label: long ? item.long : item.label, icon: icon(index),
    compact: ["overview", "projects", "inbox"].includes(item.id) ? "icon" : undefined,
    current: selected === item.id, badge: item.badge,
    group: groupLinks && ["projects", "analytics"].includes(item.id) ? "workstreams" : undefined,
  })), [long, selected, groupLinks])

  const destination = destinations.find(item => item.id === selected)!

  const widthControl = (
    <div className="instrument-controls" ref={widthControls}>
      <label htmlFor="demo-width">{copy.width} <output dir="ltr" htmlFor="demo-width">{width || "—"}{width ? " px" : ""}</output></label>
      {width > 0 && <input id="demo-width" type="range" aria-label={copy.width} min={minimum} max={availableWidth} value={width}
        onChange={event => setRequestedWidth(event.currentTarget.valueAsNumber)} />}
    </div>
  )
  const settings = (
    <section id="comparison" className="demo-settings" aria-label={copy.settings}>
      <h2>{copy.settings}</h2>
      <div className="demo-settings-grid">
        <div className="demo-setting">
          <span id="appearance-label">{copy.appearance}</span>
          <div className="demo-options" role="group" aria-labelledby="appearance-label">
            <button type="button" className="label-switch" aria-pressed={long} {...touchPressHandlers}
              onClick={() => setLong(previous => !previous)}>{copy.long}</button>
            <button type="button" className="label-switch" aria-pressed={iconOnly}
              {...touchPressHandlers} onClick={() => setDisclosure(previous => previous === "icon" ? "text" : "icon")}>{copy.icon}</button>
          </div>
        </div>
        <div className="demo-setting">
          <span id="fit-policy-label">{copy.fit}</span>
          <div className="choice-button fit-policy" role="group" aria-labelledby="fit-policy-label">
            <button type="button" className="label-switch" aria-pressed={policy === "maximize-items"}
              onClick={() => setPolicy("maximize-items")}><span>{copy.items}</span></button>{" "}
            <button type="button" className="label-switch" aria-pressed={policy === "preserve-labels"}
              onClick={() => setPolicy("preserve-labels")}><span>{copy.labels}</span></button>
          </div>
        </div>
        <label className="demo-option"><input type="checkbox" checked={showCurrentInOverflow} disabled={iconOnly}
          onChange={event => setCurrentInMenu(event.currentTarget.checked)} />
          <span>{copy.current}<small>{copy.currentHint}</small></span></label>
        <label className="demo-option"><input type="checkbox" checked={holdMenu} onChange={event => setHoldMenu(event.currentTarget.checked)} />
          <span>{copy.stable}<small>{copy.stableHint}</small></span></label>
        <label className="demo-option"><input type="checkbox" checked={showBadge} onChange={event => setShowBadge(event.currentTarget.checked)} />
          <span>{copy.dot}<small>{copy.dotHint}</small></span></label>
        <label className="demo-option"><input type="checkbox" checked={groupLinks} onChange={event => setGroupLinks(event.currentTarget.checked)} />
          <span>{copy.group}<small>{copy.groupHint}</small></span></label>
      </div>
    </section>
  )

  return <div hidden={!active}>
    <section className="instrument" aria-label={copy.example}>
      {sharedLayout ? widthControl : <div className="ruler-track" aria-hidden="true" />}
      {(!embed || combined) && <p className="demo-instruction">{copy.tryThis}</p>}
      <div className="test-bed">
        <div className="workspace-frame">
          <div className="workspace-main" ref={navigationSlot}>
            <div className="workspace-header" style={{ inlineSize: width || undefined }} onKeyDown={event => {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
              event.preventDefault()
              setRequestedWidth(event.key === "ArrowLeft" ? minimum : availableWidth)
            }}>
              {active && <PriorityNav label={copy.workspace} items={items} slots={badgeSlots} disclosure={disclosure}
                dir={direction} moreLabel={copy.more} menuLabel={copy.menu}
                fitPolicy={policy} showCurrentInOverflow={showCurrentInOverflow} keepOpenLayout={holdMenu}
                resizeControlRef={widthControls} showOverflowBadge={showBadge} />}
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
      {!sharedLayout && widthControl}
      {sharedLayout && settings}
    </section>
    {!sharedLayout && settings}
  </div>
}

function App() {
  const [view, setView] = useState(requestedView)
  const shell = useRef<HTMLElement>(null)
  const demoHash = useRef(view === "demo" ? location.hash : "")
  useEmbedHeight(shell, embed)

  useEffect(() => {
    const syncView = () => setView(requestedView())
    window.addEventListener("popstate", syncView)
    return () => window.removeEventListener("popstate", syncView)
  }, [])

  function navigate(next: ExampleView, href: string) {
    if (next === view) return
    const url = new URL(href)
    if (view === "demo") demoHash.current = location.hash
    if (next === "demo") url.hash = demoHash.current
    history.pushState(null, "", url)
    setView(next)
  }

  return <main ref={shell} className={["demo", embed && "demo-embed", view === "states" && "stand",
    embed && view === "states" && "stand-embed", (sharedLayout || gallery) && "example-layout"].filter(Boolean).join(" ")}>
    {!embed && <ExampleHeader />}
    {(!embed || combined) && <ExampleSwitch active={view} embed={embed} onNavigate={navigate} />}
    {!gallery && <Demo active={view === "demo"} />}
    {view === "states" && (combined ? <StateComparison picker /> : <StateGallery embedded={gallery} />)}
    {!embed && <footer className="demo-footer">
      {view === "demo" ? <>
        <p>{copy.keyboard}</p>
        <a href="?workspace">{copy.search}</a>
      </> : <a href={linkWithLanguage("./states.html")}>{copy.allThemes}</a>}
      <a href="https://github.com/waldfalke/priority-nav#install">{copy.install} <span aria-hidden="true">↗</span></a>
    </footer>}
  </main>
}

const workbench = new URLSearchParams(location.search).has("workspace")
if (!workbench) {
  applyDocumentLanguage()
  prepareStates()
}
createRoot(document.getElementById("root")!).render(workbench ? <Workbench /> : <App />)
