/**
 * Share and challenge links.
 *
 * Everything a link needs travels in the query string: the static export inside
 * the Android app has no server to resolve a short code, so a link has to be
 * self-describing to work in both targets.
 */

export type Challenge = {
  gameId: string;
  score: number;
  from: string;
};

const MAX_NAME = 24;

export function buildChallengeUrl(origin: string, challenge: Challenge): string {
  const url = new URL(`/play/${encodeURIComponent(challenge.gameId)}`, origin);
  url.searchParams.set("beat", String(Math.max(0, Math.trunc(challenge.score))));
  url.searchParams.set("from", challenge.from.slice(0, MAX_NAME));
  return url.toString();
}

export function parseChallenge(
  gameId: string,
  params: URLSearchParams,
): Challenge | null {
  const raw = params.get("beat");
  if (raw === null) return null;
  const score = Number(raw);
  // A malformed or hostile query string must not render a nonsense banner.
  if (!Number.isFinite(score) || !Number.isInteger(score) || score < 0) return null;
  const from = (params.get("from") ?? "A friend").slice(0, MAX_NAME).trim();
  return { gameId, score, from: from.length > 0 ? from : "A friend" };
}

export function buildInviteUrl(origin: string, friendCode: string): string {
  const url = new URL("/me", origin);
  url.searchParams.set("add", friendCode.toUpperCase().slice(0, 12));
  return url.toString();
}

export function parseInvite(params: URLSearchParams): string | null {
  const code = params.get("add");
  if (!code) return null;
  // Validate what was actually sent, then normalise. Stripping first and
  // validating after would quietly turn "<script>" into the valid code SCRIPT.
  if (!/^[A-Za-z0-9-]{6,16}$/.test(code)) return null;
  const clean = code.toUpperCase().replace(/-/g, "");
  return /^[A-Z0-9]{6,12}$/.test(clean) ? clean : null;
}

export function challengeText(challenge: Challenge, url: string): string {
  return `${challenge.from} scored ${challenge.score.toLocaleString()} on MJPlayNow. Beat it?\n${url}`;
}

/**
 * Share sheet where available, clipboard otherwise. Returns what happened so
 * the caller can decide whether to say anything — a cancelled share sheet
 * should be silent.
 *
 * Android goes through the Capacitor plugin rather than navigator.share: inside
 * a WebView the Web Share API is unreliable, and the native sheet is the one
 * users recognise.
 */
export async function shareOrCopy(
  text: string,
  url?: string,
): Promise<"shared" | "copied" | "failed"> {
  const { isNative } = await import("@/lib/platform/native");

  if (isNative()) {
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({ text, ...(url ? { url } : {}) });
      return "shared";
    } catch {
      return "failed";
    }
  }

  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share(url ? { text, url } : { text });
      return "shared";
    }
  } catch {
    return "failed";
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    return "copied";
  } catch {
    return "failed";
  }
}
