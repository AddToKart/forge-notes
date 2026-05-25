import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import type { ForgeRef } from "@/types";
import {
  Database,
  FolderOpen,
  Terminal,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Server,
  FileJson,
  Play,
  X,
} from "lucide-react";

// ─── Widget Detail Displays ──────────────────────────────────────────

function VaultWidgetDetail({ ref: forgeRef }: { ref: ForgeRef }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(() => {
    // In a real app, this would look up the actual credential from forge-vault
    navigator.clipboard.writeText(`vault:${forgeRef.value}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [forgeRef]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-accent">
        <Shield size={16} />
        <span className="text-sm font-medium">Vault Credential</span>
      </div>
      <div className="rounded-lg border border-accent/20 bg-accent/5 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Reference</span>
          <code className="text-[11px] font-mono text-accent">
            @vault:{forgeRef.value}
          </code>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Status</span>
          <span className="text-[11px] text-status-ok flex items-center gap-1">
            <Server size={10} />
            Available
          </span>
        </div>
      </div>
      <button
        onClick={handleCopy}
        className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-md bg-accent/10 text-accent text-xs font-medium hover:bg-accent/20 transition-colors"
      >
        {copied ? (
          <>
            <Check size={12} /> Copied
          </>
        ) : (
          <>
            <Copy size={12} /> Copy Reference
          </>
        )}
      </button>
    </div>
  );
}

function QueryWidgetDetail({ ref: forgeRef }: { ref: ForgeRef }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-accent">
        <Database size={16} />
        <span className="text-sm font-medium">Saved Query</span>
      </div>
      <div className="rounded-lg border border-app-border bg-muted/30 p-3">
        <code className="text-[11px] font-mono text-foreground break-all">
          {forgeRef.value}
        </code>
      </div>
      <div className="rounded-lg border border-app-border bg-app-panel p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">
          Results Preview
        </div>
        <div className="space-y-1 text-xs text-muted-foreground">
          <p className="italic">Run query to see results</p>
        </div>
      </div>
    </div>
  );
}

function DriveWidgetDetail({ ref: forgeRef }: { ref: ForgeRef }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-accent">
        <FolderOpen size={16} />
        <span className="text-sm font-medium">Drive File</span>
      </div>
      <div className="rounded-lg border border-app-border bg-muted/30 p-3">
        <div className="flex items-center gap-2">
          <FileJson size={14} className="text-muted-foreground" />
          <code className="text-[11px] font-mono text-foreground">
            {forgeRef.value}
          </code>
        </div>
      </div>
      <button className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-md bg-accent/10 text-accent text-xs font-medium hover:bg-accent/20 transition-colors">
        <ExternalLink size={12} /> Open in Drive
      </button>
    </div>
  );
}

function TerminalWidgetDetail({ ref: forgeRef }: { ref: ForgeRef }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-accent">
        <Terminal size={16} />
        <span className="text-sm font-medium">Terminal Command</span>
      </div>
      <div className="rounded-lg bg-black/80 border border-zinc-800 p-3 font-mono">
        <div className="flex items-start gap-2">
          <span className="text-green-400 text-[11px] shrink-0">$</span>
          <code className="text-[11px] text-green-300 break-all">
            {forgeRef.value}
          </code>
        </div>
      </div>
      <div className="rounded-lg border border-app-border bg-app-panel p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">
          Last Output
        </div>
        <pre className="text-[10px] text-muted-foreground/60 font-mono leading-relaxed">
          {/* Mock output */}
          <span className="text-muted-foreground/40">
            [Execute to see output]
          </span>
        </pre>
      </div>
      <button className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-md bg-accent text-accent-foreground text-xs font-medium hover:bg-accent/90 transition-colors">
        <Play size={12} /> Run Command
      </button>
    </div>
  );
}

// ─── Popover ─────────────────────────────────────────────────────────

function ForgeWidgetPopover({
  forgeRef,
  position,
  onClose,
}: {
  forgeRef: ForgeRef;
  position: { x: number; y: number };
  onClose: () => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={popoverRef}
      className="fixed z-50 w-72 rounded-lg border border-app-border bg-app-panel shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in duration-150"
      style={{
        left: Math.min(position.x, window.innerWidth - 300),
        top: Math.min(position.y, window.innerHeight - 350),
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-app-border">
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
          {forgeRef.type} Reference
        </span>
        <button
          onClick={onClose}
          className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <X size={12} />
        </button>
      </div>

      {/* Detail */}
      <div className="p-3">
        {forgeRef.type === "vault" && <VaultWidgetDetail ref={forgeRef} />}
        {forgeRef.type === "query" && <QueryWidgetDetail ref={forgeRef} />}
        {forgeRef.type === "drive" && <DriveWidgetDetail ref={forgeRef} />}
        {forgeRef.type === "terminal" && <TerminalWidgetDetail ref={forgeRef} />}
      </div>
    </div>,
    document.body,
  );
}

// ─── Global Widget Handler ───────────────────────────────────────────

/**
 * Global click handler that intercepts clicks on forge-ref widget elements
 * rendered inside dangerouslySetInnerHTML and shows interactive popovers.
 */
export function ForgeWidgetHandler() {
  const [popover, setPopover] = useState<{
    ref: ForgeRef;
    position: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const widget = target.closest("[data-forge-ref]");
      if (!widget) return;

      const refAttribute = widget.getAttribute("data-forge-ref");
      if (!refAttribute) return;

      const colonIdx = refAttribute.indexOf(":");
      if (colonIdx === -1) return;

      const type = refAttribute.slice(0, colonIdx) as ForgeRef["type"];
      const value = refAttribute.slice(colonIdx + 1);

      if (!["vault", "query", "drive", "terminal"].includes(type)) return;

      // For terminal refs, also extract backticks if present
      const cleanValue = value.startsWith("`") && value.endsWith("`")
        ? value.slice(1, -1)
        : value;

      setPopover({
        ref: { type, value: cleanValue, label: refAttribute },
        position: { x: e.clientX, y: e.clientY },
      });
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return (
    <>
      {popover && (
        <ForgeWidgetPopover
          forgeRef={popover.ref}
          position={popover.position}
          onClose={() => setPopover(null)}
        />
      )}
    </>
  );
}
