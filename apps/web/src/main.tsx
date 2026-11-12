import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import ErrorBoundary from "./ErrorBoundary";
import "./index.css";

// B3-N28 P0 fix: ErrorBoundary cấp App — crash 1 component không unmount
// toàn app (B3-N26 regression: XrayPage throw khi 401 → màn hình đen).
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
