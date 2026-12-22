import { useEffect, useId, type MouseEvent, type RefObject } from "react"
import { copy, languages, linkWithLanguage, locale } from "./content"
import "./example-switch.css"

function languageUrl(code: string) {
  const url = new URL(location.href)
  if (code === "en") url.searchParams.delete("lang")
  else url.searchParams.set("lang", code)
  return url.href
}

function LanguagePicker() {
  const id = useId()
  const labelId = `${id}-label`
  const valueId = `${id}-value`
  const supported = typeof HTMLElement.prototype.showPopover === "function"
    && CSS.supports("position-area", "block-end span-inline-start")
  const triggerContent = <>
    <bdi id={valueId} lang={locale}>{languages[locale]}</bdi>
    <svg className="language-chevron" aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16" fill="none">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </>
  const options = Object.entries(languages).map(([code, name]) => <li key={code}>
    {code === locale && supported ? <button type="button" aria-current="true" popoverTarget={id} popoverTargetAction="hide">
      <bdi lang={code}>{name}</bdi><span aria-hidden="true">✓</span>
    </button> : <a href={languageUrl(code)} hrefLang={code} tabIndex={0} aria-current={code === locale || undefined}>
      <bdi lang={code}>{name}</bdi>
    </a>}
  </li>)

  return <div className="demo-language">
    <span id={labelId}>{copy.language}</span>
    {supported ? <>
      <button type="button" className="language-trigger" popoverTarget={id} aria-labelledby={`${labelId} ${valueId}`}>
        {triggerContent}
      </button>
      <ul id={id} className="language-menu" popover="auto" tabIndex={-1} aria-labelledby={labelId}>{options}</ul>
    </> : <details className="language-disclosure">
      <summary className="language-trigger" aria-labelledby={`${labelId} ${valueId}`}>{triggerContent}</summary>
      <ul className="language-menu" aria-labelledby={labelId}>{options}</ul>
    </details>}
  </div>
}

export function ExampleHeader() {
  return <>
    <header className="masthead">
      <a className="masthead-name" href={linkWithLanguage("./")}>Priority Nav</a>
      <div className="masthead-actions">
        <LanguagePicker />
        <a href="https://github.com/waldfalke/priority-nav">GitHub <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <h1>{copy.home}</h1>
    <p className="intro">{copy.intro}</p>
  </>
}

export type ExampleView = "demo" | "states"

export function ExampleSwitch({ active, embed, onNavigate }: {
  active: ExampleView
  embed: boolean
  onNavigate: (view: ExampleView, href: string) => void
}) {
  const demo = embed ? "./?embed=combined" : "./"
  const states = embed ? "./?embed=combined&view=states" : "./?view=states"
  const navigate = (event: MouseEvent<HTMLAnchorElement>, view: ExampleView) => {
    if (event.button !== 0 || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    onNavigate(view, event.currentTarget.href)
  }

  return <nav className="choice-button example-switch" aria-label={copy.views}>
    <a className="label-switch" href={linkWithLanguage(demo)} aria-current={active === "demo" ? "page" : undefined}
      onClick={event => navigate(event, "demo")}>{copy.demo}</a>
    <a className="label-switch" href={linkWithLanguage(states)} aria-current={active === "states" ? "page" : undefined}
      onClick={event => navigate(event, "states")}>{copy.states}</a>
  </nav>
}

export function useEmbedHeight(content: RefObject<HTMLElement | null>, embed: boolean) {
  useEffect(() => {
    const root = content.current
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
  }, [content, embed])
}
