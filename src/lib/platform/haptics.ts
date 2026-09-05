import type { Haptics } from "@/games/types";
import { isNative } from "./native";

/**
 * Vibration API on the web, the native taptic engine on Android.
 *
 * The native path is loaded lazily and only when running natively, so the same
 * bundle still works in a browser. Web vibration is silently inert on iOS
 * Safari and on desktop, which is the correct behaviour rather than a bug.
 */
function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Some browsers throw when the page is not visible.
  }
}

type NativeStyle = "light" | "medium" | "heavy";

function native(style: NativeStyle, fallback: number | number[]): void {
  if (!isNative()) {
    vibrate(fallback);
    return;
  }
  void (async () => {
    try {
      const { Haptics: Native, ImpactStyle } = await import("@capacitor/haptics");
      const map = {
        light: ImpactStyle.Light,
        medium: ImpactStyle.Medium,
        heavy: ImpactStyle.Heavy,
      } as const;
      await Native.impact({ style: map[style] });
    } catch {
      vibrate(fallback);
    }
  })();
}

export const haptics: Haptics = {
  tap: () => native("light", 10),
  success: () => native("medium", [12, 40, 18]),
  error: () => native("heavy", [28, 50, 28]),
};
