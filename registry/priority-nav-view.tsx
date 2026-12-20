import type { ComponentPropsWithRef, ReactNode, Ref } from "react"

type PriorityNavViewProps = {
  root: ComponentPropsWithRef<"nav">
  rowRef: Ref<HTMLUListElement>
  rowItems: ReactNode
  overflow: ReactNode
  motionRef: Ref<HTMLDivElement>
  measurementRef: Ref<HTMLDivElement>
  measurements: ReactNode
  probeRef: Ref<HTMLSpanElement>
}

export function PriorityNavView({ root, rowRef, rowItems, overflow, motionRef, measurementRef, measurements, probeRef }: PriorityNavViewProps) {
  return <nav {...root} data-slot="priority-nav">
    <ul className="pn-row" ref={rowRef} data-slot="row">
      {rowItems}
      {overflow}
    </ul>
    <div ref={motionRef} className="pn-exit-layer" data-slot="motion" aria-hidden="true" inert />
    <div className="pn-ruler" data-slot="measurements" aria-hidden="true" inert>
      <div ref={measurementRef} className="pn-ruler-track">
        {measurements}
      </div>
      <span ref={probeRef} className="pn-token-probe" />
    </div>
  </nav>
}
