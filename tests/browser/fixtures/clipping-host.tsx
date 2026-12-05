import { createRoot } from "react-dom/client"
import { PriorityNav } from "../../../registry/priority-nav"

const items = Array.from({ length: 8 }, (_, index) => ({
  id: `section-${index + 1}`,
  label: `Section ${index + 1}`,
  href: `#section-${index + 1}`,
}))

const root = createRoot(document.getElementById("nav-column")!)
const keepOpenLayout = new URLSearchParams(location.search).has("hold")

function render(grouped: boolean) {
  const sections = grouped ? items.map((item, index) => index < 2 ? { ...item, group: "start" } : item) : items
  root.render(<PriorityNav items={sections} label="External host" keepOpenLayout={keepOpenLayout} />)
}

document.addEventListener("group-sections", () => render(true))
render(false)
