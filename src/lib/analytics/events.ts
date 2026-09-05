/**
 * The analytics vocabulary.
 *
 * Deliberately a closed set of named events with typed properties rather than
 * free-form strings: an event you cannot enumerate is one you cannot audit for
 * privacy, and the whole point here is that nothing personal is ever sent.
 */
export type AnalyticsEvent =
  | { name: "app_open"; props: { target: "web" | "static"; native: boolean } }
  | { name: "game_start"; props: { gameId: string } }
  | { name: "game_end"; props: { gameId: string; score: number; durationMs: number } }
  | { name: "daily_start"; props: Record<string, never> }
  | { name: "daily_complete"; props: { guesses: number; solved: boolean } }
  | { name: "share"; props: { kind: "challenge" | "invite" | "daily" } }
  | { name: "install_prompt"; props: { accepted: boolean } };

export type EventName = AnalyticsEvent["name"];

/**
 * Keys that must never appear in a payload. Enforced by a test rather than by
 * review, because the failure mode is silent and only discovered by a regulator
 * or a journalist.
 */
export const FORBIDDEN_KEYS = [
  "email",
  "name",
  "displayName",
  "userId",
  "profileId",
  "ip",
  "address",
  "phone",
  "token",
  "friendCode",
];

export function containsPersonalData(props: Record<string, unknown>): boolean {
  return Object.keys(props).some((key) =>
    FORBIDDEN_KEYS.some((forbidden) =>
      key.toLowerCase().includes(forbidden.toLowerCase()),
    ),
  );
}
