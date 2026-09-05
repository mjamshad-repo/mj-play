import type { Haptics } from "@/games/types";

/**
 * Vibration API on the web; CR-17 swaps in the Capacitor plugin for Android,
 * where the native taptic engine feels considerably better than a raw buzz.
 * Silently inert on iOS Safari and on desktop, which is the correct behaviour.
 */
function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Some browsers throw when the page is not visible.
  }
}

export const haptics: Haptics = {
  tap: () => vibrate(10),
  success: () => vibrate([12, 40, 18]),
  error: () => vibrate([28, 50, 28]),
};
