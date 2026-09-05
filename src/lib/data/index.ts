import type { DataAdapter } from "./adapter";
import { createLocalAdapter } from "./localAdapter";

export type { DataAdapter } from "./adapter";
export * from "./types";
export { todayKey } from "./streak";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function isBackendConfigured(): boolean {
  return Boolean(url && anonKey);
}

let cached: Promise<DataAdapter> | null = null;

/**
 * Picks the backend at runtime. With no Supabase credentials configured the app
 * runs entirely on-device — which is also exactly how the Android build behaves
 * offline, so this is not a development-only path.
 */
export function getDataAdapter(): Promise<DataAdapter> {
  if (cached) return cached;

  cached = (async (): Promise<DataAdapter> => {
    if (!url || !anonKey) return createLocalAdapter();
    try {
      const [{ createClient }, { createSupabaseAdapter }] = await Promise.all([
        import("@supabase/supabase-js"),
        import("./supabaseAdapter"),
      ]);
      return createSupabaseAdapter(createClient(url, anonKey));
    } catch {
      // A misconfigured or unreachable backend must not take the games down.
      return createLocalAdapter();
    }
  })();

  return cached;
}

/** Test seam. */
export function resetDataAdapter(): void {
  cached = null;
}
