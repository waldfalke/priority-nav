import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { PriorityNav, type PriorityNavItem } from "../registry/priority-nav"
import { badgeSlots } from "./design-system-slots"
import { destinations, icon } from "./destinations"
import "./workbench.css"

const parts = {
  "priority-nav": PriorityNav,
  "file-search": FileSearch,
}

type WorkbarConfig = {
  slots: { navigation: "priority-nav"; search?: "file-search" }
  allocation: "navigation" | "search" | "section"
}

const assemblies = {
  alone: { slots: { navigation: "priority-nav" }, allocation: "navigation" },
  search: { slots: { navigation: "priority-nav", search: "file-search" }, allocation: "search" },
  section: { slots: { navigation: "priority-nav", search: "file-search" }, allocation: "section" },
} satisfies Record<string, WorkbarConfig>

const choices = { alone: "Navigation alone", search: "Keep search", section: "Keep current section" }
const policyNotes = {
  alone: "Navigation takes the whole row. The search slot is empty.",
  search: "Search stays in the row. If Projects leaves the row, look for its name on the menu button or open the menu.",
  section: "Navigation gets the row first. Search moves underneath if needed; sections that still cannot fit stay in the menu.",
}

const files = [
  { title: "Stock reconciliation", kind: "Spreadsheet", description: "Warehouse counts, adjustments and open discrepancies for the month-end review." },
  { title: "Supplier handover", kind: "Document", description: "Contacts and outstanding actions for the next delivery window." },
  { title: "Dispatch checklist", kind: "Checklist", description: "Final checks before a shipment leaves the warehouse." },
]
type File = typeof files[number]

function FileSearch({ query, onQuery }: { query: string; onQuery: (value: string) => void }) {
  return <label className="workbar-search">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" />
    </svg>
    <input type="search" aria-label="Find a file" placeholder="Find a file" value={query} onChange={event => onQuery(event.target.value)} />
  </label>
}

function Workbar({ config, items, query, onQuery }: {
  config: WorkbarConfig
  items: readonly PriorityNavItem[]
  query: string
  onQuery: (value: string) => void
}) {
  const Navigation = parts[config.slots.navigation]
  const Search = config.slots.search && parts[config.slots.search]
  return <div className="workspace-header workbar" data-allocation={config.allocation} role="group" aria-label="Workspace toolbar">
    <div className="workbar-navigation">
      <Navigation label="Workspace" items={items} slots={badgeSlots} disclosure="icon"
        fitPolicy="preserve-labels" showCurrentInOverflow />
    </div>
    {Search && <Search query={query} onQuery={onQuery} />}
  </div>
}

export function Workbench() {
  const [assembly, setAssembly] = useState<keyof typeof assemblies>("search")
  const [query, setQuery] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [selected, setSelected] = useState(readSection)
  const closeButton = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const filesHeading = useRef<HTMLHeadingElement>(null)

  function readSection() {
    return destinations.find(item => "#" + item.id === location.hash)?.id ?? "projects"
  }

  useEffect(() => {
    const readHash = () => setSelected(readSection())
    window.addEventListener("hashchange", readHash)
    return () => window.removeEventListener("hashchange", readHash)
  }, [])

  useLayoutEffect(() => {
    if (file) closeButton.current?.focus()
  }, [file])

  const items = useMemo<PriorityNavItem[]>(() => destinations.map((item, index) => ({
    id: item.id, href: "#" + item.id, label: item.label, icon: icon(index), current: selected === item.id,
    compact: ["overview", "projects", "inbox"].includes(item.id) ? "icon" : undefined, badge: item.badge,
  })), [selected])
  const filtered = assembly === "alone" ? files : files.filter(item => item.title.toLowerCase().includes(query.trim().toLowerCase()))

  function closeFile() {
    setFile(null)
    const target = opener.current?.isConnected ? opener.current : filesHeading.current
    target?.focus()
  }

  return <main className="demo workbench">
    <header className="masthead">
      <a className="masthead-name" href="./">Priority Nav</a>
      <a href="./">Width demo</a>
    </header>
    <h1>One row, two priorities.</h1>
    <p className="intro">Find <strong>Stock reconciliation</strong> and open it. With the file open, switch what the toolbar keeps in its row.</p>
    <section className="instrument" aria-label="Adaptive workspace">
      <div className="workbench-controls">
        <div className="workbench-choices" role="group" aria-label="Toolbar priority">
          {(Object.keys(choices) as (keyof typeof choices)[]).map(choice =>
            <button type="button" className="label-switch" aria-pressed={assembly === choice} key={choice}
              onClick={() => setAssembly(choice)}>{choices[choice]}</button>)}
        </div>
        <p className="workbench-note" role="status">{policyNotes[assembly]}</p>
      </div>
      <div className="ruler-track" aria-hidden="true" />
      <div className="test-bed">
        <div className="workspace-frame workbench-frame" data-file-open={file ? "" : undefined}>
          <div className="workbench-main">
            <Workbar config={assemblies[assembly]} items={items} query={query} onQuery={setQuery} />
            <section className="workbench-files" aria-labelledby="workspace-files">
              <h2 id="workspace-files" ref={filesHeading} tabIndex={-1}>Project files</h2>
              {filtered.length ? <ul>
                {filtered.map(item => <li key={item.title}>
                  <button type="button" className="workbench-file" aria-expanded={file === item}
                    onClick={event => {
                      opener.current = event.currentTarget
                      setSelected("projects")
                      location.hash = "projects"
                      if (file === item) closeButton.current?.focus({ preventScroll: true })
                      else setFile(item)
                    }}>
                    <span><strong>{item.title}</strong><small>{item.kind}</small></span><span aria-hidden="true">→</span>
                  </button>
                </li>)}
              </ul> : <p className="workbench-note">No matching files.</p>}
            </section>
          </div>
          {file && <aside className="workbench-detail" aria-labelledby="file-title" onKeyDown={event => {
            if (event.key === "Escape") closeFile()
          }}>
            <div className="workbench-detail-head">
              <p>{file.kind}</p>
              <button ref={closeButton} className="label-switch" type="button" onClick={closeFile}>Close file</button>
            </div>
            <h2 id="file-title">{file.title}</h2>
            <p>{file.description}</p>
          </aside>}
        </div>
      </div>
    </section>
  </main>
}
