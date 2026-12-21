import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react"
import { createRoot } from "react-dom/client"
import { PriorityNav, type PriorityNavItem } from "../registry/priority-nav"
import { DisclosureContent, ItemContent } from "../registry/priority-nav-parts"
import "@fontsource-variable/dm-sans"
import "@fontsource/space-mono/latin-400.css"
import { destinations, icon } from "./destinations"
import { forceAttribute, forceTarget, mirrorStateRules } from "./force-state"
import { rtl, states, themes, type StandState, type Theme } from "./states-data"
import "./demo.css"
import "./shadcn-theme.css"
import "./states.css"
import { ExampleHeader, ExampleSwitch, useEmbedHeight } from "./example-switch"
import { StatePicker } from "./state-picker"

const compact = new Set(["overview", "projects", "inbox"])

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

function Specimen({ state, theme, fitWidth }: { state: StandState; theme: Theme; fitWidth?: number }) {
  const host = useRef<HTMLDivElement>(null)
  const items = useMemo(() => {
    const all = itemsFor(state)
    if (fitWidth && state.id === "icon-only") return all.filter(item => compact.has(item.id))
    return all
  }, [state, fitWidth])
  useForcedState(host, state.force)
  return <div ref={host} className="stand-box"
    style={fitWidth ? { inlineSize: fitWidth, maxInlineSize: "100%" } : { inlineSize: state.box }}
    lang={state.rtl ? "ar" : undefined}>
    <PriorityNav label={`${state.rtl ? rtl.label : "Workspace"}, ${state.title}, ${theme.title}`} items={items}
      dir={state.rtl ? "rtl" : undefined} moreLabel={state.rtl ? rtl.more : undefined} menuLabel={state.rtl ? rtl.menu : undefined} />
  </div>
}

function Cell({ state, theme, overflowHint }: { state: StandState; theme: Theme; overflowHint?: string }) {
  const width = state.window?.width ?? state.box
  const size = state.window ? `${width} × ${state.window.height} window` : `${width} px`

  return <figure className={`stand-cell ${themeClass(theme)}`} data-scheme={theme.scheme} data-cell={`${state.id}/${theme.id}`}>
    <figcaption className="stand-tag"><span>{theme.title}</span><span>{size}</span></figcaption>
    <div className="stand-viewport" data-overflow={overflowHint ? "" : undefined}
      tabIndex={overflowHint ? 0 : undefined} role={overflowHint ? "region" : undefined}
      aria-label={overflowHint ? `${state.title}, ${theme.title} preview` : undefined}
      aria-describedby={overflowHint}>
      {state.window
        ? <iframe className="stand-window" src={`./states.html?cell=${state.id}&theme=${theme.id}`} title={`${state.title}, ${theme.title}`}
            style={{ inlineSize: width, blockSize: state.window.height }} />
        : <Specimen state={state} theme={theme} />}
    </div>
  </figure>
}

function StateExamples({ state }: { state: StandState }) {
  const plate = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const hint = useId()
  const width = state.window?.width ?? state.box
  useLayoutEffect(() => {
    const node = plate.current!
    const viewports = Array.from(node.querySelectorAll(".stand-viewport"))
    const measure = () => setOverflow(viewports.some(viewport => viewport.clientWidth < width))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [width])
  const caption = state.caption.split(/(--pn-[\w-]+|(?:aria-current|dir)="[^"]+")/g)
  return <section className="stand-state" id={state.id} aria-labelledby={`${state.id}-title`}>
    <header>
      <h2 id={`${state.id}-title`}>{state.title}</h2>
      <p>{caption.map((part, index) => index % 2 ? <code key={index}>{part}</code> : part)}</p>
      {overflow && <p className="stand-overflow-hint" id={hint}>Scroll sideways to see the full preview <span aria-hidden="true">↔</span></p>}
    </header>
    <div className="stand-plate" ref={plate} style={{ "--stand-specimen-width": `${width}px` } as CSSProperties}>
      {themes.map(theme => <Cell key={theme.id} state={state} theme={theme}
        overflowHint={overflow ? hint : undefined} />)}
    </div>
  </section>
}

const controlExamples = [
  { id: "default", title: "Default", ru: "Обычное" },
  { id: "current", title: "Current page", ru: "Текущий раздел" },
  { id: "hover", title: "Hover", ru: "Наведение", force: "hover" },
  { id: "focus", title: "Keyboard focus", ru: "Фокус", force: "focus-visible" },
  { id: "badge", title: "Badge", ru: "Счётчик" },
  { id: "pressed", title: "Pressed", ru: "Нажатие" },
] as const

const rowExamples = [
  { id: "icon-only", title: "Только иконки", caption: "Подписи уступают место иконкам. Счётчик остаётся виден.", width: 172 },
  { id: "overflow", title: "Пункты в More", caption: "То, что не поместилось, доступно в More. Точка отмечает уведомления.", width: 240 },
  { id: "current-hidden", title: "Текущий раздел в More", caption: "Заливка More показывает, что текущий раздел находится в меню.", width: 240 },
  { id: "rtl", title: "Справа налево", caption: "Первые пункты справа, More — у левого края.", width: 240 },
  { id: "menu-open", title: "Весь список в Menu", caption: "На самой узкой панели Menu открывает все разделы.", height: 356 },
  { id: "long-labels", title: "Длинные подписи", caption: "В меню подписи переносятся, а иконки стоят у первой строки.", height: 384 },
] as const

function StateAtlas({ russian }: { russian: boolean }) {
  const theme = themes[0]
  const inbox = itemsFor(states[0]).find(item => item.id === "inbox")!
  const themeClasses = themeClass(theme)
  return <div className="test-bed stand-atlas">
    <section className="atlas-group" aria-labelledby="atlas-controls">
      <h2 id="atlas-controls">{russian ? "Элементы навигации" : "Navigation controls"}</h2>
      <div className={`atlas-controls ${themeClasses}`}>
        {controlExamples.map(example => <figure key={example.id} data-atlas-example={example.id}>
          <figcaption>{russian ? example.ru : example.title}</figcaption>
          <div className="pn-root" aria-hidden="true">
            {example.id === "pressed" ? <div className="pn-row"><div className="pn-disclosure">
              <span className="pn-control pn-trigger" data-pn-pressed=""><DisclosureContent label="More" iconOnly={false} /></span>
            </div></div> : <span className="pn-control pn-link" aria-current={example.id === "current" ? "page" : undefined}
              data-stand-force={"force" in example ? example.force : undefined}>
              <ItemContent item={example.id === "badge" ? inbox : { ...inbox, badge: undefined }} mode="full" />
            </span>}
          </div>
        </figure>)}
      </div>
    </section>
    <section className="atlas-group" aria-labelledby="atlas-rows">
      <h2 id="atlas-rows">{russian ? "Панель и меню" : "Rows and menus"}</h2>
      <div className="atlas-rows">
        {rowExamples.map(example => {
          const state = states.find(item => item.id === example.id)!
          const title = russian ? example.title : state.title
          return <section className="atlas-example" key={example.id} data-atlas-example={example.id}>
            <header><h3>{title}</h3><p>{russian ? example.caption : state.caption}</p></header>
            <div className={`atlas-panel ${themeClasses}`}
              style={"width" in example ? { "--atlas-row-width": `${example.width}px` } as CSSProperties : undefined}>
              {"height" in example
                ? <iframe className="stand-window atlas-window" title={title} height={example.height}
                    src={`./states.html?cell=${state.id}&theme=${theme.id}&atlas`} />
                : <Specimen state={state} theme={theme} fitWidth={example.width} />}
            </div>
          </section>
        })}
      </div>
    </section>
  </div>
}

function Sheet() {
  const query = new URLSearchParams(location.search)
  const mode = query.get("embed")
  const gallery = mode === "states"
  const combined = mode === "combined"
  const embed = combined || gallery
  const russianTitle = query.get("lang") === "ru"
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
  return <main ref={stand} className={embed ? "demo demo-embed stand stand-embed example-layout" : "demo stand example-layout"}>
    {!embed && <ExampleHeader />}
    {!gallery && <ExampleSwitch active="states" embed={embed} />}
    <section className="instrument" aria-label={gallery ? undefined : "State examples"}
      aria-labelledby={gallery ? "stand-gallery-title" : undefined}>
      {gallery && <header className="instrument-controls">
        <h1 className="stand-gallery-title" id="stand-gallery-title" lang={russianTitle ? "ru" : undefined}>
          {russianTitle ? "Атлас состояний" : "Navigation states"}
        </h1>
      </header>}
      {combined && <StatePicker selected={selected} onSelect={setSelected} />}
      {gallery ? <StateAtlas russian={russianTitle} /> : <div className="test-bed stand-examples">
        {!embed && <header className="stand-guide">
          <h2>Every state, every theme</h2>
          <p>Each navigation fits a box of fixed width. Every state is shown in light and dark, with and without the shadcn theme.</p>
        </header>}
        {states.map((state, index) => (!combined || selected === index) && <StateExamples key={state.id} state={state} />)}
      </div>}
    </section>
    {!embed && <footer className="stand-footer">
      <p>Hover, keyboard focus and press are shown by mirroring the component's own state rules onto the marked
        control{mirrored === null ? "" : ` (${mirrored} rules mirrored)`}; every control still answers the pointer and
        the keyboard. Each open menu has a small window of its own, because opening one menu closes any other on the
        same page.</p>
    </footer>}
  </main>
}

// One specimen alone in its window, with its menu opened as a pointer would open it.
function Solo({ state, theme, atlas }: { state: StandState; theme: Theme; atlas: boolean }) {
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

// The browser spec reads the priority order from here rather than importing destinations.tsx.
document.documentElement.dataset.standItems = destinations.map(({ id }) => id).join()

const query = new URLSearchParams(location.search)
const soloState = states.find(state => state.id === query.get("cell"))
const soloTheme = themes.find(theme => theme.id === query.get("theme"))

createRoot(document.getElementById("root")!).render(
  soloState && soloTheme ? <Solo state={soloState} theme={soloTheme} atlas={query.has("atlas")} /> : <Sheet />,
)
