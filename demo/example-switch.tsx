import { useEffect, type RefObject } from "react"
import { copy, languages, linkWithLanguage, locale } from "./content"
import "./example-switch.css"

export function ExampleHeader() {
  return <>
    <header className="masthead">
      <a className="masthead-name" href={linkWithLanguage("./")}>Priority Nav</a>
      <div className="masthead-actions">
        <label className="demo-language">{copy.language}
          <select value={locale} onChange={event => {
            const url = new URL(location.href)
            if (event.currentTarget.value === "en") url.searchParams.delete("lang")
            else url.searchParams.set("lang", event.currentTarget.value)
            location.assign(url)
          }}>
            {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code} dir="auto">{name}</option>)}
          </select>
        </label>
        <a href="https://github.com/waldfalke/priority-nav">GitHub <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <h1>{copy.home}</h1>
    <p className="intro">{copy.intro}</p>
  </>
}

export function ExampleSwitch({ active, embed }: { active: "demo" | "states"; embed: boolean }) {
  const demo = embed ? "./?embed=combined" : "./"
  const states = embed ? "./?embed=combined&view=states" : "./?view=states"

  return <nav className="choice-button example-switch" aria-label={copy.views}>
    <a className="label-switch" href={linkWithLanguage(demo)} aria-current={active === "demo" ? "page" : undefined}>{copy.demo}</a>
    <a className="label-switch" href={linkWithLanguage(states)} aria-current={active === "states" ? "page" : undefined}>{copy.states}</a>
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
