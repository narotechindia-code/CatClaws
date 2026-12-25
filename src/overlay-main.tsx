import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/tokens.css";
import { OverlayApp } from "./app/OverlayApp";

ReactDOM.createRoot(document.getElementById("overlay-root")!).render(
  <React.StrictMode>
    <OverlayApp />
  </React.StrictMode>,
);
