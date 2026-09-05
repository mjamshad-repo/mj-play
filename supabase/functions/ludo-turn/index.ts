/**
 * CR-12 — the authority for an online Ludo turn.
 *
 * Realtime broadcasts are peer-to-peer and therefore not trustworthy: a client
 * can send whatever it likes on a channel. Every action that changes the board
 * is posted here, validated against the stored room, and only then persisted
 * and re-broadcast. The channel carries the result; it never decides it.
 *
 * ludo_moves and ludo_rooms.state have no client write policy for exactly this
 * reason.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
import { applyMove, applyRoll, legalMoves } from "../_shared/ludo-rules.ts";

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

const TURN_LIMIT_MS = 30_000;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "unauthenticated" }, 401);

  const asUser = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authorization } } },
  );
  const { data: userData } = await asUser.auth.getUser();
  if (!userData.user) return json({ error: "unauthenticated" }, 401);
  const playerId = userData.user.id;

  let body: {
    roomId?: string;
    ply?: number;
    action?: string;
    dice?: number;
    tokenId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "malformed-body" }, 400);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: room } = await admin
    .from("ludo_rooms")
    .select("id, status, seats, state, turn_deadline")
    .eq("id", body.roomId ?? "")
    .maybeSingle();

  if (!room) return json({ error: "no-room" }, 404);
  if (room.status !== "playing") return json({ error: "wrong-phase" }, 409);

  const stored = room.state as { game: unknown; ply: number };
  // Reject a replayed or reordered message outright rather than guessing.
  if (typeof body.ply !== "number" || body.ply !== stored.ply) {
    return json({ error: "stale-ply", ply: stored.ply }, 409);
  }

  const seats = room.seats as Array<{ color: string; playerId: string }>;
  const seat = seats.find((s) => s.playerId === playerId);
  if (!seat) return json({ error: "not-in-room" }, 403);

  // deno-lint-ignore no-explicit-any
  const game = stored.game as any;
  if (seat.color !== game.turn) return json({ error: "not-your-turn" }, 403);

  let next = game;
  if (body.action === "roll") {
    // The die is rolled here, not by the client: a client that picks its own
    // numbers is not playing the same game as everyone else.
    const dice = 1 + Math.floor(Math.random() * 6);
    next = applyRoll(game, dice);
  } else if (body.action === "move") {
    const tokenId = String(body.tokenId ?? "");
    if (!legalMoves(game).some((t: { id: string }) => t.id === tokenId)) {
      return json({ error: "illegal-move" }, 422);
    }
    next = applyMove(game, tokenId).state;
  } else {
    return json({ error: "unknown-action" }, 400);
  }

  const ply = stored.ply + 1;
  const deadline = new Date(Date.now() + TURN_LIMIT_MS).toISOString();

  const { error: moveError } = await admin.from("ludo_moves").insert({
    room_id: room.id,
    profile_id: playerId,
    ply,
    payload: { action: body.action, tokenId: body.tokenId ?? null },
  });
  // The unique (room_id, ply) constraint is the real race guard: two clients
  // acting on the same ply cannot both win.
  if (moveError) return json({ error: "stale-ply", ply: stored.ply }, 409);

  await admin
    .from("ludo_rooms")
    .update({
      state: { game: next, ply },
      status: next.phase === "over" ? "finished" : "playing",
      turn_deadline: deadline,
    })
    .eq("id", room.id);

  return json({ ok: true, ply, game: next });
});
