import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/tokens.css";
import { EditorApp } from "./app/EditorApp";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <EditorApp />
  </React.StrictMode>,
);
