import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react"
import { PriorityNav, type PriorityNavItem } from "../registry/priority-nav"
import { DisclosureContent, ItemContent } from "../registry/priority-nav-parts"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import { destinations, destinationsFor, icon } from "./destinations"
import { copy, direction, linkWithLanguage, locale } from "./content"
import { ar } from "./content/ar"
import { atlasText } from "./content/states"
import { forceAttribute, forceTarget, mirrorStateRules } from "./force-state"
import { states, themes, type StandState, type Theme } from "./states-data"
import "./demo.css"
import "./shadcn-theme.css"
import "./states.css"
import { ExampleHeader } from "./example-switch"
import { StatePicker } from "./state-picker"

const compact = new Set(["overview", "projects", "inbox"])

function itemsFor(state: StandState): PriorityNavItem[] {
  return destinationsFor(state.rtl ? "ar" : locale).map((destination, index): PriorityNavItem => ({
    id: destination.id,
    href: "#" + destination.id,
    label: state.long ? destination.long : destination.label,
    icon: icon(index),
    compact: compact.has(destination.id) ? "icon" : undefined,
    current: destination.id === (state.current ?? "overview"),
    badge: state.id === "badge" && destination.id === "library" ? copy.newBadge
      : state.badges ? state.badges[destination.id] : destination.badge,
  }))
}

const stateText = (state: StandState) => locale === "en"
  ? [state.title, state.caption] : atlasText(locale, state.id)
const themeText = (theme: Theme) => `${theme.shadcn ? "shadcn" : copy.unthemed} · ${copy[theme.scheme]}`
const sampleWidth = (state: StandState) => state.window?.width
  ?? (locale !== "en" && state.box >= 600 ? 720 : state.box)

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

function Specimen({ state, theme, fitWidth }: { state: StandState; theme: Theme; fitWidth?: number }) {
  const host = useRef<HTMLDivElement>(null)
  const items = useMemo(() => {
    const all = itemsFor(state)
    if (fitWidth && state.id === "icon-only") return all.filter(item => compact.has(item.id))
    return all
  }, [state, fitWidth])
  useForcedState(host, state.force)
  const labels = state.rtl ? ar : copy
  return <div ref={host} className="stand-box"
    style={fitWidth ? { inlineSize: fitWidth, maxInlineSize: "100%" } : { inlineSize: state.window ? state.box : sampleWidth(state) }}
    lang={state.rtl ? "ar" : undefined}>
    <PriorityNav label={`${labels.workspace}, ${stateText(state)[0]}, ${themeText(theme)}`} items={items}
      dir={state.rtl ? "rtl" : direction} moreLabel={labels.more} menuLabel={labels.menu} />
  </div>
}

function Cell({ state, theme, overflowHint }: { state: StandState; theme: Theme; overflowHint?: string }) {
  const width = sampleWidth(state)
  const size = state.window ? `${width} × ${state.window.height} px` : `${width} px`

  return <figure className={`stand-cell ${themeClass(theme)}`} data-scheme={theme.scheme} data-cell={`${state.id}/${theme.id}`}>
    <figcaption className="stand-tag"><span>{themeText(theme)}</span><bdi dir="ltr">{size}</bdi></figcaption>
    <div className="stand-viewport" data-overflow={overflowHint ? "" : undefined}
      tabIndex={overflowHint ? 0 : undefined} role={overflowHint ? "region" : undefined}
      aria-label={overflowHint ? `${stateText(state)[0]}, ${themeText(theme)} ${copy.preview}` : undefined}
      aria-describedby={overflowHint}>
      {state.window
        ? <iframe className="stand-window" src={linkWithLanguage(`./states.html?cell=${state.id}&theme=${theme.id}`)} title={`${stateText(state)[0]}, ${themeText(theme)}`}
            style={{ inlineSize: width, blockSize: state.window.height }} />
        : <Specimen state={state} theme={theme} />}
    </div>
  </figure>
}

function StateExamples({ state }: { state: StandState }) {
  const plate = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const hint = useId()
  const width = sampleWidth(state)
  useLayoutEffect(() => {
    const node = plate.current!
    const viewports = Array.from(node.querySelectorAll(".stand-viewport"))
    const measure = () => setOverflow(viewports.some(viewport => viewport.clientWidth < width))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [width])
  const [title, body] = stateText(state)
  const caption = body.split(/(--pn-[\w-]+|(?:aria-current|dir)="[^"]+")/g)
  return <section className="stand-state" id={state.id} aria-labelledby={`${state.id}-title`}>
    <header>
      <h2 id={`${state.id}-title`}>{title}</h2>
      <p>{caption.map((part, index) => index % 2 ? <code key={index}>{part}</code> : part)}</p>
      {overflow && <p className="stand-overflow-hint" id={hint}>{copy.scrollHint} <span aria-hidden="true">↔</span></p>}
    </header>
    <div className="stand-plate" ref={plate} style={{ "--stand-specimen-width": `${width}px` } as CSSProperties}>
      {themes.map(theme => <Cell key={theme.id} state={state} theme={theme}
        overflowHint={overflow ? hint : undefined} />)}
    </div>
  </section>
}

const controlExamples = [
  { id: "default" },
  { id: "current" },
  { id: "hover", force: "hover" },
  { id: "focus", force: "focus-visible" },
  { id: "badge" },
  { id: "pressed" },
] as const

const rowExamples = [
  { id: "icon-only", width: 144 },
  { id: "overflow", width: 240 },
  { id: "current-hidden", width: 240 },
  { id: "rtl", width: 240 },
  { id: "menu-open", height: 360 },
  { id: "long-labels", height: 420 },
] as const

function StateAtlas() {
  const theme = themes[0]
  const items = itemsFor(states[0])
  const project = items.find(item => item.id === "projects")!
  const badge = items.find(item => item.id === "inbox")!.badge
  const themeClasses = themeClass(theme)
  return <div className="test-bed stand-atlas">
    <section className="atlas-group" aria-labelledby="atlas-controls">
      <h2 id="atlas-controls">{copy.controls}</h2>
      <div className={`atlas-controls ${themeClasses}`}>
        {controlExamples.map(example => <figure id={example.id} key={example.id} data-atlas-example={example.id}>
          <figcaption>{example.id === "default" ? copy.default : atlasText(locale, example.id)[0]}</figcaption>
          <div className="pn-root" aria-hidden="true">
            {example.id === "pressed" ? <div className="pn-row"><div className="pn-disclosure">
              <span className="pn-control pn-trigger" data-pn-pressed=""><DisclosureContent label={copy.more} iconOnly={false} /></span>
            </div></div> : <span className="pn-control pn-link" aria-current={example.id === "current" ? "page" : undefined}
              data-stand-force={"force" in example ? example.force : undefined}>
              <ItemContent item={example.id === "badge" ? { ...project, badge } : project} mode="full" />
            </span>}
          </div>
        </figure>)}
      </div>
    </section>
    <section className="atlas-group" aria-labelledby="atlas-rows">
      <h2 id="atlas-rows">{copy.rows}</h2>
      <div className="atlas-rows">
        {rowExamples.map(example => {
          const state = states.find(item => item.id === example.id)!
          const [title, caption] = atlasText(locale, example.id)
          return <section className="atlas-example" id={example.id} key={example.id} data-atlas-example={example.id}>
            <header><h3>{title}</h3><p>{caption}</p></header>
            <div className={`atlas-panel ${themeClasses}`}
              style={"width" in example ? { "--atlas-row-width": `${example.width}px` } as CSSProperties : undefined}>
              {"height" in example
                ? <iframe className="stand-window atlas-window" title={title} height={example.height}
                    src={linkWithLanguage(`./states.html?cell=${state.id}&theme=${theme.id}&atlas`)} />
                : <Specimen state={state} theme={theme} fitWidth={example.width} />}
            </div>
          </section>
        })}
      </div>
    </section>
  </div>
}

export function StateGallery({ embedded }: { embedded: boolean }) {
  useEffect(() => {
    const anchor = [...controlExamples, ...rowExamples].find(example => `#${example.id}` === location.hash)
    if (anchor) document.getElementById(anchor.id)?.scrollIntoView()
  }, [])

  const Heading = embedded ? "h1" : "h2"
  return <section className="instrument" aria-labelledby="stand-gallery-title">
    <header className="instrument-controls">
      <Heading className="stand-gallery-title" id="stand-gallery-title">{copy.atlas}</Heading>
    </header>
    <StateAtlas />
    {!embedded && <div className="stand-atlas-links">
      <a href={linkWithLanguage("./states.html")}>{copy.allThemes}</a>
    </div>}
  </section>
}

export function StateComparison({ picker = false }: { picker?: boolean }) {
  const [selected, setSelected] = useState(0)
  return <section className="instrument" aria-label={copy.stateExamples}>
    {picker && <StatePicker selected={selected} onSelect={setSelected} />}
    <div className="test-bed stand-examples">
      {!picker && <header className="stand-guide">
        <h2>{copy.allThemes}</h2>
        <p>{copy.themesHint}</p>
      </header>}
      {states.map((state, index) => (!picker || selected === index) && <StateExamples key={state.id} state={state} />)}
    </div>
  </section>
}

export function StateMatrix() {
  return <main className="demo stand example-layout">
    <ExampleHeader />
    <div className="stand-matrix-back"><a href={linkWithLanguage("./?view=states")}>{copy.atlas}</a></div>
    <StateComparison />
    <footer className="stand-footer"><p>{copy.stateFooter}</p></footer>
  </main>
}

// One specimen alone in its window, with its menu opened as a pointer would open it.
export function Solo({ state, theme, atlas }: { state: StandState; theme: Theme; atlas: boolean }) {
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
  return <main className={atlas ? "stand-solo-main atlas-solo" : "stand-solo-main"} data-cell={`${state.id}/${theme.id}`}>
    <Specimen state={state} theme={theme} />
  </main>
}

export function prepareStates() {
  document.documentElement.dataset.standItems = destinations.map(({ id }) => id).join()
  void mirrorStateRules().then(count => {
    document.documentElement.dataset.standMirrored = String(count)
  })
}
