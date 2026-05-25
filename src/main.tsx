import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

const App = lazy(() => import("./App"));

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Suspense
      fallback={
        <div className="h-screen w-screen bg-app-bg flex flex-col items-center justify-center text-zinc-500 font-mono text-xs gap-3">
          <div className="w-4 h-4 border-2 border-zinc-800 border-t-zinc-400 rounded-full animate-spin" />
          <span>FORGE NOTES</span>
        </div>
      }
    >
      <App />
    </Suspense>
  </React.StrictMode>,
);
