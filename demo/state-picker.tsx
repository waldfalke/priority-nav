import { useEffect, useId, useRef, useState } from "react"
import { touchPressHandlers } from "../registry/priority-nav"
import { copy, locale, direction } from "./content"
import { atlasText } from "./content/states"
import { states } from "./states-data"

export function StatePicker({ selected, onSelect }: { selected: number; onSelect: (index: number) => void }) {
  const title = useId()
  const menuId = useId()
  const row = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [edges, setEdges] = useState({ start: false, end: false })
  const [placement, setPlacement] = useState<{ above: boolean; room: number }>()

  useEffect(() => {
    const track = row.current!
    const readEdges = () => {
      const offset = Math.abs(track.scrollLeft)
      const start = offset > 1
      const end = track.scrollWidth - track.clientWidth - offset > 1
      setEdges(previous => previous.start === start && previous.end === end ? previous : { start, end })
    }
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
      const before = track.scrollLeft
      const units = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? track.clientWidth : 1
      track.scrollLeft += event.deltaY * units * (direction === "rtl" ? -1 : 1)
      if (track.scrollLeft !== before) event.preventDefault()
    }
    const resize = new ResizeObserver(readEdges)
    resize.observe(track)
    track.addEventListener("scroll", readEdges, { passive: true })
    track.addEventListener("wheel", wheel, { passive: false })
    readEdges()
    void document.fonts.ready.then(readEdges)
    return () => {
      resize.disconnect()
      track.removeEventListener("scroll", readEdges)
      track.removeEventListener("wheel", wheel)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target) && !toggle.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener("pointerdown", dismissOutside)
    document.addEventListener("focusin", dismissOutside)
    return () => {
      document.removeEventListener("pointerdown", dismissOutside)
      document.removeEventListener("focusin", dismissOutside)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const readViewport = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== "priority-nav:viewport") return
      const { top, bottom } = event.data
      if (!Number.isFinite(top) || !Number.isFinite(bottom) || bottom <= top) return
      const trigger = toggle.current!
      const bounds = trigger.getBoundingClientRect()
      const above = bounds.top - top
      const below = bottom - bounds.bottom
      const gap = 12
      const openAbove = below < menu.current!.scrollHeight + gap && above > below
      setPlacement({ above: openAbove, room: Math.max(trigger.offsetHeight, (openAbove ? above : below) - gap) })
    }
    window.addEventListener("message", readViewport)
    if (window.parent !== window) window.parent.postMessage("priority-nav:viewport", "*")
    return () => window.removeEventListener("message", readViewport)
  }, [open])

  function choose(index: number) {
    onSelect(index)
    const track = row.current!
    const pill = track.querySelector<HTMLButtonElement>(`[data-state-index="${index}"]`)!
    setOpen(false)
    pill.focus({ preventScroll: true })
    const bounds = track.getBoundingClientRect()
    const active = pill.getBoundingClientRect()
    track.scrollLeft += (active.left + active.right - bounds.left - bounds.right) / 2
  }

  return <section className="instrument-controls stand-controls" aria-labelledby={title} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      event.preventDefault()
      setOpen(false)
      toggle.current?.focus()
    }
  }}>
    <h2 id={title}>{copy.state}</h2>
    <div className="state-picker">
      <button ref={toggle} type="button" className="label-switch state-picker-toggle" aria-label={copy.allStates}
        aria-expanded={open} aria-controls={menuId} {...touchPressHandlers} onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          setPlacement(undefined)
          setOpen(previous => !previous)
        }}>
        {copy.all} <span aria-hidden="true">▾</span>
      </button>
      <div ref={menu} id={menuId} className="state-list" role="group" aria-label={copy.stateList} hidden={!open}
        data-placement={placement?.above ? "above" : undefined}
        style={placement ? { maxBlockSize: `min(31rem, ${placement.room}px)` } : undefined}>
        {states.map((state, index) => <button key={state.id} type="button" className="label-switch"
          aria-pressed={selected === index} {...touchPressHandlers}
          onClick={() => choose(index)}>
          <span>{locale === "en" ? state.title : atlasText(locale, state.id)[0]}</span>{selected === index && <span aria-hidden="true">✓</span>}
        </button>)}
      </div>
      <div className="state-pills" data-edge-start={edges.start} data-edge-end={edges.end}>
        <div className="state-pill-track" ref={row} role="group" aria-labelledby={title}>
          {states.map((state, index) => <button key={state.id} type="button" className="label-switch"
            data-state-index={index} aria-pressed={selected === index} {...touchPressHandlers}
            onClick={() => choose(index)}>{locale === "en" ? state.title : atlasText(locale, state.id)[0]}</button>)}
        </div>
      </div>
    </div>
  </section>
}
