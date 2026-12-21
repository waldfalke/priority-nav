import { useEffect, type RefObject } from "react"
import "./example-switch.css"

export function ExampleHeader() {
  return <>
    <header className="masthead">
      <a className="masthead-name" href="./">Priority Nav</a>
      <a href="https://github.com/waldfalke/priority-nav">GitHub <span aria-hidden="true">↗</span></a>
    </header>
    <h1>One row.<br />Room for all of it.</h1>
    <p className="intro">Adaptive navigation that keeps the most important links within reach.</p>
  </>
}

export function ExampleSwitch({ active, embed }: { active: "demo" | "states"; embed: boolean }) {
  const demo = embed ? "./?embed=combined" : "./"
  const states = embed ? "./?embed=combined&view=states" : "./?view=states"

  return <nav className="choice-button example-switch" aria-label="Priority Nav examples">
    <a className="label-switch" href={demo} aria-current={active === "demo" ? "page" : undefined}>Demo</a>
    <a className="label-switch" href={states} aria-current={active === "states" ? "page" : undefined}>States</a>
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
