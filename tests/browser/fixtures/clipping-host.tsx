import { createRoot } from "react-dom/client"
import { PriorityNav } from "../../../registry/priority-nav"

const items = Array.from({ length: 8 }, (_, index) => ({
  id: `section-${index + 1}`,
  label: `Section ${index + 1}`,
  href: `#section-${index + 1}`,
}))

createRoot(document.getElementById("nav-column")!).render(<PriorityNav items={items} label="External host" />)
