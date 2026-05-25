import { useState, useEffect, useCallback } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Square, X, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Custom Windows-style window control buttons (minimize, maximize/restore, close).
 * Only renders active buttons in Tauri mode — safe no-op in web mode.
 */
export function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  const [hoveredButton, setHoveredButton] = useState<string | null>(null);

  // Gate the entire component — static check so bundler can tree-shake
  const inTauri = isTauri();

  useEffect(() => {
    if (!inTauri) return;

    let cancelled = false;

    const check = async () => {
      try {
        const isMax = await getCurrentWindow().isMaximized();
        if (!cancelled) setMaximized(isMax);
      } catch { /* ignore */ }
    };

    check();
    const poll = setInterval(check, 500);

    // Also listen for resize on the window itself
    const onResize = () => { check(); };
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      clearInterval(poll);
      window.removeEventListener("resize", onResize);
    };
  }, [inTauri]);

  const handleMinimize = useCallback(async () => {
    try { await getCurrentWindow().minimize(); } catch { /* ignore */ }
  }, []);

  const handleToggleMaximize = useCallback(async () => {
    try {
      await getCurrentWindow().toggleMaximize();
      const isMax = await getCurrentWindow().isMaximized();
      setMaximized(isMax);
    } catch { /* ignore */ }
  }, []);

  const handleClose = useCallback(async () => {
    try { await getCurrentWindow().close(); } catch { /* ignore */ }
  }, []);

  if (!inTauri) {
    return (
      <div className="flex items-center gap-0.5 ml-2">
        <span className="text-[10px] text-muted-foreground/30 font-mono px-1">
          WEB
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center">
      {/* Minimize */}
      <button
        onClick={handleMinimize}
        onMouseEnter={() => setHoveredButton("minimize")}
        onMouseLeave={() => setHoveredButton(null)}
        className={cn(
          "p-2 transition-colors flex items-center justify-center w-[46px] h-[32px]",
          "hover:bg-muted text-muted-foreground hover:text-foreground rounded-none",
        )}
        title="Minimize"
        data-tauri-no-drag
      >
        <Minus size={14} />
      </button>

      {/* Maximize / Restore */}
      <button
        onClick={handleToggleMaximize}
        onMouseEnter={() => setHoveredButton("maximize")}
        onMouseLeave={() => setHoveredButton(null)}
        className={cn(
          "p-2 transition-colors flex items-center justify-center w-[46px] h-[32px]",
          "hover:bg-muted text-muted-foreground hover:text-foreground rounded-none",
        )}
        title={maximized ? "Restore" : "Maximize"}
        data-tauri-no-drag
      >
        {maximized ? (
          <Copy size={12} />
        ) : (
          <Square size={12} />
        )}
      </button>

      {/* Close */}
      <button
        onClick={handleClose}
        onMouseEnter={() => setHoveredButton("close")}
        onMouseLeave={() => setHoveredButton(null)}
        className={cn(
          "p-2 transition-colors flex items-center justify-center w-[46px] h-[32px]",
          "hover:bg-destructive text-muted-foreground hover:text-destructive-foreground rounded-none",
        )}
        title="Close"
        data-tauri-no-drag
      >
        <X
          size={14}
          className={cn(
            "transition-transform",
            hoveredButton === "close" && "scale-110",
          )}
        />
      </button>
    </div>
  );
}
