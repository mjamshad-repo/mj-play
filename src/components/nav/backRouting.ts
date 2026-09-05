/**
 * The back-button decision, extracted so it can be tested without Capacitor.
 */
export type BackAction = "leave-game" | "history-back" | "arm-exit" | "exit";

export const TAB_ROOTS = new Set(["/", "/games", "/daily", "/ranks", "/me"]);

export function normalisePath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

export function decideBack({
  path,
  canGoBack,
  exitArmed,
}: {
  path: string;
  canGoBack: boolean;
  exitArmed: boolean;
}): BackAction {
  const clean = normalisePath(path);
  // Back out of a running game to the catalogue rather than exiting the app.
  if (clean.startsWith("/play/")) return "leave-game";
  if (!TAB_ROOTS.has(clean) && canGoBack) return "history-back";
  return exitArmed ? "exit" : "arm-exit";
}
