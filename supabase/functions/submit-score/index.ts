/**
 * CR-06 — the only path by which a score reaches the database.
 *
 * The `scores` table has no client insert policy, so this function is the sole
 * writer. It runs with the service role, which is exactly why it must validate
 * everything it is handed and must never echo the service key back.
 *
 * Deployed with: supabase functions deploy submit-score
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
import { checkRateLimit, validateSubmission } from "../_shared/validate.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "unauthenticated" }, 401);

  // Identify the caller with their own token, so the score is attributed to
  // them and not to whoever they claim to be in the body.
  const asUser = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authorization } } },
  );

  const { data: userData, error: userError } = await asUser.auth.getUser();
  if (userError || !userData.user) return json({ error: "unauthenticated" }, 401);
  const profileId = userData.user.id;

  let body: { gameId?: string; score?: number; durationMs?: number; replay?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "malformed-body" }, 400);
  }

  const submission = {
    gameId: String(body.gameId ?? ""),
    score: Number(body.score),
    durationMs: Number(body.durationMs),
  };

  const verdict = validateSubmission(submission);
  if (!verdict.ok) return json({ error: "rejected", reason: verdict.reason }, 422);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Sliding-window rate limit, read straight from what this player has already
  // stored rather than from anything the client sends.
  const since = new Date(Date.now() - 60_000).toISOString();
  const { data: recent } = await admin
    .from("scores")
    .select("created_at")
    .eq("profile_id", profileId)
    .gte("created_at", since);

  const timestamps = (recent ?? []).map((r) => Date.parse(r.created_at as string));
  if (!checkRateLimit(timestamps, Date.now()).allowed) {
    return json({ error: "rate-limited" }, 429);
  }

  const { error } = await admin.from("scores").insert({
    profile_id: profileId,
    game_id: submission.gameId,
    score: submission.score,
    duration_ms: submission.durationMs,
    replay: body.replay ?? null,
  });

  if (error) return json({ error: "insert-failed" }, 500);
  return json({ ok: true });
});
