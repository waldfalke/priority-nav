import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react"
import { createRoot } from "react-dom/client"
import { PriorityNav, type PriorityNavItem } from "../registry/priority-nav"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import { destinations, icon } from "./destinations"
import { forceAttribute, forceTarget, mirrorStateRules } from "./force-state"
import { rtl, states, themes, type StandState, type Theme } from "./states-data"
import "./demo.css"
import "./shadcn-theme.css"
import "./states.css"
import { ExampleSwitch, useEmbedHeight } from "./example-switch"
import { StatePicker } from "./state-picker"

const compact = new Set(["overview", "projects", "inbox"])
const repo = "https://github.com/waldfalke/priority-nav"

function itemsFor(state: StandState): PriorityNavItem[] {
  return destinations.map((destination, index): PriorityNavItem => ({
    id: destination.id,
    href: "#" + destination.id,
    label: state.rtl ? rtl.labels[destination.id] : state.long ? destination.long : destination.label,
    icon: icon(index),
    compact: compact.has(destination.id) ? "icon" : undefined,
    current: destination.id === (state.current ?? "overview"),
    badge: state.badges ? state.badges[destination.id] : destination.badge,
  }))
}

function themeClass(theme: Theme) {
  return ["stand-theme", theme.shadcn && "stand-shadcn", theme.shadcn && theme.scheme === "dark" && "dark"].filter(Boolean).join(" ")
}

// Marks the control a forced state is shown on, and marks it again if the component re-creates it.
function useForcedState(host: RefObject<HTMLElement | null>, force: StandState["force"]) {
  useLayoutEffect(() => {
    const node = host.current
    if (!node || !force) return
    const apply = () => {
      const target = forceTarget(node, force.target)
      for (const marked of node.querySelectorAll(`[${forceAttribute}]`)) if (marked !== target) marked.removeAttribute(forceAttribute)
      if (target && target.getAttribute(forceAttribute) !== force.state) target.setAttribute(forceAttribute, force.state)
    }
    apply()
    // Children only: the attribute writes above do not wake the observer again.
    const observer = new MutationObserver(apply)
    observer.observe(node, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [host, force])
}

function Specimen({ state, theme }: { state: StandState; theme: Theme }) {
  const host = useRef<HTMLDivElement>(null)
  const items = useMemo(() => itemsFor(state), [state])
  useForcedState(host, state.force)
  return <div ref={host} className="stand-box" style={{ inlineSize: state.box }} lang={state.rtl ? "ar" : undefined}>
    <PriorityNav label={`${state.rtl ? rtl.label : "Workspace"}, ${state.title}, ${theme.title}`} items={items}
      dir={state.rtl ? "rtl" : undefined} moreLabel={state.rtl ? rtl.more : undefined} menuLabel={state.rtl ? rtl.menu : undefined} />
  </div>
}

function Cell({ state, theme }: { state: StandState; theme: Theme }) {
  const width = state.window?.width ?? state.box
  const size = state.window ? `${width} × ${state.window.height} window` : `${width} px`
  const viewport = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const hint = useId()
  useLayoutEffect(() => {
    const node = viewport.current!
    const measure = () => setOverflow(width > node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [width])

  return <figure className={`stand-cell ${themeClass(theme)}`} data-scheme={theme.scheme} data-cell={`${state.id}/${theme.id}`}>
    <figcaption className="stand-tag"><span>{theme.title}</span><span>{size}</span></figcaption>
    <div ref={viewport} className="stand-viewport" data-overflow={overflow ? "" : undefined}
      tabIndex={overflow ? 0 : undefined} role={overflow ? "region" : undefined}
      aria-label={overflow ? `${state.title}, ${theme.title} preview` : undefined}
      aria-describedby={overflow ? hint : undefined}>
      {state.window
        ? <iframe className="stand-window" src={`./states.html?cell=${state.id}&theme=${theme.id}`} title={`${state.title}, ${theme.title}`}
            style={{ inlineSize: width, blockSize: state.window.height }} />
        : <Specimen state={state} theme={theme} />}
    </div>
    {overflow && <p className="stand-overflow-hint" id={hint}>Scroll sideways to see the full preview <span aria-hidden="true">↔</span></p>}
  </figure>
}

function Sheet() {
  const embed = new URLSearchParams(location.search).get("embed") === "combined"
  const stand = useRef<HTMLElement>(null)
  useEmbedHeight(stand, embed)
  const [selected, setSelected] = useState(0)
  const [mirrored, setMirrored] = useState<number | null>(null)
  useEffect(() => {
    void mirrorStateRules().then(count => {
      document.documentElement.dataset.standMirrored = String(count)
      setMirrored(count)
    })
  }, [])
  return <main ref={stand} className={embed ? "stand stand-embed" : "stand"}>
    {!embed && <>
    <header className="stand-masthead">
      <a className="stand-name" href="./">Priority Nav</a>
      <a href={repo}>GitHub <span aria-hidden="true">↗</span></a>
    </header>
    <h1>Every state,<br />every theme.</h1>
    <p className="stand-intro">Each specimen is a box of fixed width, and the navigation fits itself into it. Light is on the
      left, dark on the right. The upper pair wears a shadcn theme (v4, neutral); the lower pair wears none, so the
      component falls back to the system colours of the page.</p>
    </>}
    <ExampleSwitch active="states" embed={embed} />
    {embed && <StatePicker selected={selected} onSelect={setSelected} />}
    {states.map((state, index) => {
      if (embed && selected !== index) return null
      const token = 'aria-current="page"'
      const [before, after] = state.caption.split(token)
      return <section key={state.id} className={embed ? "stand-state instrument test-bed" : "stand-state"}
        id={state.id} aria-labelledby={`${state.id}-title`}>
        <header>
          {!embed && <span className="stand-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>}
          <h2 id={`${state.id}-title`}>{state.title}</h2>
          <p>{before}{after !== undefined && <><code>{token}</code>{after}</>}</p>
        </header>
        <div className="stand-plate" style={embed ? {
          "--stand-specimen-width": `${state.window?.width ?? state.box}px`,
        } as CSSProperties : undefined}>
          {themes.map(theme => <Cell key={theme.id} state={state} theme={theme} />)}
        </div>
      </section>
    })}
    {!embed && <footer className="stand-footer">
      <p>Hover, keyboard focus and press are shown by mirroring the component's own state rules onto the marked
        control{mirrored === null ? "" : ` (${mirrored} rules mirrored)`}; every control still answers the pointer and
        the keyboard. Each open menu has a small window of its own, because opening one menu closes any other on the
        same page.</p>
    </footer>}
  </main>
}

// One specimen alone in its window, with its menu opened as a pointer would open it.
function Solo({ state, theme }: { state: StandState; theme: Theme }) {
  useLayoutEffect(() => {
    const root = document.documentElement
    root.className = `stand-solo ${themeClass(theme)}`
    root.dataset.scheme = theme.scheme
  }, [theme])
  useEffect(() => {
    let cancelled = false
    void document.fonts.ready.then(async () => {
      for (let frame = 0; frame < 120 && !cancelled; frame++) {
        const trigger = document.querySelector<HTMLButtonElement>(".pn-row .pn-trigger")
        if (trigger) {
          if (trigger.getAttribute("aria-expanded") !== "true") {
            // Open the specimen without taking focus away from the picker in the parent frame.
            const specimen = trigger.closest("main")!
            specimen.inert = true
            try {
              trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
            } finally {
              specimen.inert = false
            }
          }
          await new Promise(resolve => requestAnimationFrame(resolve))
          document.documentElement.dataset.standReady = ""
          return
        }
        await new Promise(resolve => requestAnimationFrame(resolve))
      }
    })
    return () => { cancelled = true }
  }, [])
  return <main className="stand-solo-main" data-cell={`${state.id}/${theme.id}`}>
    <Specimen state={state} theme={theme} />
  </main>
}

// The browser spec reads the priority order from here rather than importing destinations.tsx.
document.documentElement.dataset.standItems = destinations.map(({ id }) => id).join()

const query = new URLSearchParams(location.search)
const soloState = states.find(state => state.id === query.get("cell"))
const soloTheme = themes.find(theme => theme.id === query.get("theme"))

createRoot(document.getElementById("root")!).render(soloState && soloTheme ? <Solo state={soloState} theme={soloTheme} /> : <Sheet />)
