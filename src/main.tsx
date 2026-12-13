import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/tailwind.css";
import "./styles/porcelain-tokens.css";
import "./styles/workbench-shell.css";
import "./styles/workspace-pages.css";
import "./styles/k-character.css";
import "./styles/liquid-glass.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
