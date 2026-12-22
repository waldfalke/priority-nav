import { createRoot } from "react-dom/client"
import { applyDocumentLanguage } from "./content"
import { prepareStates, Solo, StateMatrix } from "./states"
import { states, themes } from "./states-data"

applyDocumentLanguage()
prepareStates()
const query = new URLSearchParams(location.search)
const state = states.find(item => item.id === query.get("cell"))
const theme = themes.find(item => item.id === query.get("theme"))

createRoot(document.getElementById("root")!).render(
  state && theme ? <Solo state={state} theme={theme} atlas={query.has("atlas")} /> : <StateMatrix />,
)
