/**
 * Capacitor bridge.
 *
 * Every plugin is imported dynamically and behind a capability check, so the
 * same bundle runs unchanged on the web — which matters because the web build
 * and the Android asset bundle are the same code.
 */

export type NativePlatform = "web" | "android" | "ios";

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
};

function capacitor(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor ?? null;
}

export function isNative(): boolean {
  return capacitor()?.isNativePlatform?.() === true;
}

export function nativePlatform(): NativePlatform {
  const platform = capacitor()?.getPlatform?.();
  return platform === "android" || platform === "ios" ? platform : "web";
}

/**
 * Hides the splash once the shell is interactive. Left to a real signal rather
 * than a fixed delay, because the product's promise is that a game starts fast.
 */
export async function hideSplash(): Promise<void> {
  if (!isNative()) return;
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch {
    // Plugin missing in a stripped build; the splash times out on its own.
  }
}

export async function applyStatusBar(dark: boolean): Promise<void> {
  if (!isNative()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: dark ? "#120e1e" : "#fbfafc" });
  } catch {
    // Not fatal: the bar keeps whatever the theme set.
  }
}

export type BackHandler = (canGoBack: boolean) => void;

/**
 * Registers the Android hardware back button. Returns a cleanup function.
 *
 * The default Capacitor behaviour is to exit the app, which is exactly wrong
 * mid-game: the player loses their round to a gesture they use for navigation
 * everywhere else.
 */
export async function onHardwareBack(handler: BackHandler): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const { App } = await import("@capacitor/app");
    const listener = await App.addListener("backButton", ({ canGoBack }) => {
      handler(canGoBack);
    });
    return () => void listener.remove();
  } catch {
    return () => {};
  }
}

export async function exitApp(): Promise<void> {
  if (!isNative()) return;
  try {
    const { App } = await import("@capacitor/app");
    await App.exitApp();
  } catch {
    // Nothing sensible to do; leaving the app open is the safe failure.
  }
}

/** Fires when the app is backgrounded or brought forward. */
export async function onAppStateChange(
  handler: (active: boolean) => void,
): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const { App } = await import("@capacitor/app");
    const listener = await App.addListener("appStateChange", ({ isActive }) => {
      handler(isActive);
    });
    return () => void listener.remove();
  } catch {
    return () => {};
  }
}
