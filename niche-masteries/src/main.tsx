import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { NICHE } from "./niche";
import "./styles.css";

document.documentElement.dataset.niche = NICHE.id;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={NICHE.basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
