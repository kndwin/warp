import { RegistryProvider } from "@effect/atom-react"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { IssueBoard } from "./feature/issue/issue-board.component.tsx"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RegistryProvider>
      <IssueBoard />
    </RegistryProvider>
  </StrictMode>
)
