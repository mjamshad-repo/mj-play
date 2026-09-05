/**
 * Push notifications for the two things worth interrupting someone about: the
 * daily puzzle resetting, and it becoming their turn in an online Ludo game.
 *
 * Permission is requested lazily — never on first launch. A prompt before the
 * player has any reason to want notifications is the fastest way to get a
 * permanent denial.
 */
import { isNative } from "./native";
import { readKey, writeKey } from "./storage";

export type PushTopic = "daily-reminder" | "ludo-turn";

const PREFS_KEY = "mjplay.push.prefs";
const TOKEN_KEY = "mjplay.push.token";

export type PushPrefs = Record<PushTopic, boolean>;

export const defaultPushPrefs: PushPrefs = {
  "daily-reminder": false,
  "ludo-turn": false,
};

export function getPushPrefs(): PushPrefs {
  return { ...defaultPushPrefs, ...(readKey<Partial<PushPrefs>>(PREFS_KEY) ?? {}) };
}

export function setPushPref(topic: PushTopic, enabled: boolean): PushPrefs {
  const next = { ...getPushPrefs(), [topic]: enabled };
  writeKey(PREFS_KEY, next);
  return next;
}

export function isPushSupported(): boolean {
  return isNative();
}

export type PushRegistration =
  | { status: "unsupported" }
  | { status: "denied" }
  | { status: "registered"; token: string }
  | { status: "failed" };

/**
 * Asks for permission and registers for a token. Resolves rather than throwing
 * on denial, because a denied prompt is an ordinary outcome, not an error.
 */
export async function registerForPush(): Promise<PushRegistration> {
  if (!isNative()) return { status: "unsupported" };

  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");

    const current = await PushNotifications.checkPermissions();
    const permission =
      current.receive === "granted"
        ? current
        : await PushNotifications.requestPermissions();

    if (permission.receive !== "granted") return { status: "denied" };

    const token = await new Promise<string | null>((resolve) => {
      // Registration is event-driven; give up rather than hang if it is silent.
      const timer = setTimeout(() => resolve(null), 10_000);
      void PushNotifications.addListener("registration", ({ value }) => {
        clearTimeout(timer);
        resolve(value);
      });
      void PushNotifications.addListener("registrationError", () => {
        clearTimeout(timer);
        resolve(null);
      });
      void PushNotifications.register();
    });

    if (!token) return { status: "failed" };
    writeKey(TOKEN_KEY, token);
    return { status: "registered", token };
  } catch {
    return { status: "failed" };
  }
}

export function getStoredPushToken(): string | null {
  return readKey<string>(TOKEN_KEY);
}
