/**
 * CR-10 — serves the daily word puzzle without ever handing the client the word.
 *
 * The client posts a guess; this returns only the tile pattern. `reveal` is
 * gated on the player having already used all six guesses or solved it, so the
 * answer cannot be pulled early by calling the endpoint directly.
 *
 * daily_puzzles has no select policy for players, so this function (service
 * role) is the only reader.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
import { evaluateGuess, isSolved, MAX_GUESSES } from "../_shared/scoring.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);

  let body: { action?: string; puzzleDate?: string; guess?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "malformed-body" }, 400);
  }

  const puzzleDate = String(body.puzzleDate ?? todayUtc());

  // A future date must never be answerable, or tomorrow's word leaks today.
  if (puzzleDate > todayUtc()) return json({ error: "not-yet" }, 403);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: puzzle } = await admin
    .from("daily_puzzles")
    .select("answer")
    .eq("puzzle_date", puzzleDate)
    .maybeSingle();

  if (!puzzle) return json({ error: "no-puzzle" }, 404);
  const answer = String(puzzle.answer);

  if (body.action === "grade") {
    const guess = String(body.guess ?? "").toLowerCase();
    if (guess.length !== answer.length) return json({ error: "bad-guess" }, 400);
    return json({
      guess,
      tiles: evaluateGuess(answer, guess),
      solved: isSolved(guess, answer),
    });
  }

  if (body.action === "reveal") {
    const authorization = request.headers.get("Authorization");
    if (!authorization) return json({ error: "unauthenticated" }, 401);

    const asUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: userData } = await asUser.auth.getUser();
    if (!userData.user) return json({ error: "unauthenticated" }, 401);

    // Only reveal to someone whose round is genuinely finished.
    const { data: result } = await admin
      .from("daily_results")
      .select("guesses, solved")
      .eq("profile_id", userData.user.id)
      .eq("puzzle_date", puzzleDate)
      .maybeSingle();

    const finished = result && (result.solved || result.guesses >= MAX_GUESSES);
    if (!finished) return json({ error: "not-finished" }, 403);

    return json({ answer });
  }

  return json({ error: "unknown-action" }, 400);
});
