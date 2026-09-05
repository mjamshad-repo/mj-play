/**
 * Error capture.
 *
 * Like analytics, the reporter is pluggable and off by default. Messages are
 * scrubbed before they leave: a stack trace from a game can easily contain a
 * display name or a URL with a friend code in the query string.
 */
export type ErrorReporter = (error: Error, context: Record<string, string>) => void;

let reporter: ErrorReporter | null = null;

export function configureErrorReporter(next: ErrorReporter | null): void {
  reporter = next;
}

const URL_PATTERN = /https?:\/\/[^\s)]+/g;
const QUERY_PATTERN = /\?[^\s)]*/g;

/** Strips query strings, which is where invite and challenge codes live. */
export function scrubMessage(message: string): string {
  return message
    .replace(URL_PATTERN, (url) => url.replace(QUERY_PATTERN, "?[redacted]"))
    .slice(0, 500);
}

export function reportError(error: unknown, context: Record<string, string> = {}): void {
  if (!reporter) return;
  const real = error instanceof Error ? error : new Error(String(error));
  const scrubbed = new Error(scrubMessage(real.message));
  scrubbed.stack = real.stack ? scrubMessage(real.stack) : undefined;
  try {
    reporter(scrubbed, context);
  } catch {
    // Reporting a failure must not itself fail loudly.
  }
}

/** Installs global handlers. Returns a cleanup function. */
export function installGlobalErrorHandlers(): () => void {
  const onError = (event: ErrorEvent) => reportError(event.error ?? event.message);
  const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason);

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
