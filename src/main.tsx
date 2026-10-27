import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

try {
  if (localStorage.getItem("theme") === "dark") {
    document.documentElement.classList.add("dark");
  }
} catch {}

createRoot(document.getElementById("root")!).render(<App />);
