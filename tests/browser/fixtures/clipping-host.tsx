import { createRoot } from "react-dom/client"
import { PriorityNav } from "../../../registry/priority-nav"

const items = Array.from({ length: 8 }, (_, index) => ({
  id: `section-${index + 1}`,
  label: `Section ${index + 1}`,
  href: `#section-${index + 1}`,
}))

const root = createRoot(document.getElementById("nav-column")!)
const keepOpenLayout = new URLSearchParams(location.search).has("hold")

let sections = items

function render() {
  root.render(<PriorityNav items={sections} label="External host" keepOpenLayout={keepOpenLayout} />)
}

document.addEventListener("group-sections", () => {
  sections = sections.map((item, index) => index < 2 ? { ...item, group: "start" } : item)
  render()
})
document.addEventListener("revoke-section", event => {
  if (!(event instanceof CustomEvent)) return
  sections = sections.filter(item => item.id !== event.detail)
  render()
})
render()
