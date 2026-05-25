/**
 * Tauri environment detection utilities.
 * Allows forge-notes to run both as a Tauri desktop app and as a web app.
 */

let _isTauri: boolean | null = null;

/** Check if running inside a Tauri window */
export function isTauri(): boolean {
  if (_isTauri !== null) return _isTauri;
  _isTauri = typeof window !== "undefined" && "__TAURI__" in window;
  return _isTauri;
}

/** Dynamically invoke a Tauri command, falling back gracefully in web mode */
export async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri()) {
    throw new Error("Not running in Tauri environment");
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

/** Try to invoke a Tauri command, returning a default value if not in Tauri */
export async function tauriInvokeSafe<T>(cmd: string, args?: Record<string, unknown>, fallback?: T): Promise<T | undefined> {
  try {
    return await tauriInvoke<T>(cmd, args);
  } catch {
    return fallback;
  }
}

/** Listen for a Tauri event, returning an unlisten function */
export async function tauriListen<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  if (!isTauri()) {
    return () => {};
  }
  const { listen } = await import("@tauri-apps/api/event");
  return listen<T>(event, (e) => handler(e.payload));
}
