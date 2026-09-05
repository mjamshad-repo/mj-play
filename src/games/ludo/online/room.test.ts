import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import {
  createRoom,
  currentSeat,
  generateRoomCode,
  isValidRoomCode,
  MAX_SEATS,
  RECONNECT_GRACE_MS,
  reduce,
  seatFor,
  TURN_LIMIT_MS,
  type Action,
  type Room,
} from "./room";

const T0 = 1_000_000;

function room(): Room {
  return createRoom("ABCDEF", { playerId: "p1", displayName: "Ada" }, T0);
}

function apply(r: Room, action: Action): Room {
  const result = reduce(r, action);
  if (!result.ok) throw new Error(`unexpected rejection: ${result.reason}`);
  return result.room;
}

function joined(count: number): Room {
  let r = room();
  for (let i = 2; i <= count; i++) {
    r = apply(r, {
      type: "join",
      playerId: `p${i}`,
      displayName: `Player ${i}`,
      now: T0,
    });
  }
  return r;
}

function started(count = 2): Room {
  return apply(joined(count), { type: "start", playerId: "p1", now: T0 });
}

describe("room codes", () => {
  it("generates six readable characters", () => {
    const code = generateRoomCode(createRng(1));
    expect(code).toHaveLength(6);
    expect(isValidRoomCode(code)).toBe(true);
  });

  it("excludes vowels and easily confused glyphs", () => {
    // No O/0, I/1, or accidental words.
    for (let seed = 0; seed < 200; seed++) {
      expect(generateRoomCode(createRng(seed))).not.toMatch(/[AEIOU01]/);
    }
  });

  it("rejects a malformed code", () => {
    expect(isValidRoomCode("ABC")).toBe(false);
    expect(isValidRoomCode("AEIOUY")).toBe(false);
  });
});

describe("joining", () => {
  it("seats the host on creation", () => {
    expect(room().seats).toHaveLength(1);
    expect(room().hostId).toBe("p1");
  });

  it("gives each player their own colour", () => {
    const r = joined(4);
    expect(new Set(r.seats.map((s) => s.color)).size).toBe(4);
  });

  it("refuses a fifth player", () => {
    const r = joined(MAX_SEATS);
    const result = reduce(r, {
      type: "join",
      playerId: "p5",
      displayName: "Five",
      now: T0,
    });
    expect(result).toMatchObject({ ok: false, reason: "room-full" });
  });

  it("refuses a new player once the game has started", () => {
    const result = reduce(started(2), {
      type: "join",
      playerId: "p9",
      displayName: "Late",
      now: T0,
    });
    expect(result).toMatchObject({ ok: false, reason: "already-started" });
  });

  it("reseats colours when someone leaves the lobby", () => {
    let r = joined(3);
    r = apply(r, { type: "leave", playerId: "p2", now: T0 });
    expect(r.seats.map((s) => s.color)).toEqual(["red", "green"]);
  });

  it("hands the lobby to someone else when the host leaves", () => {
    let r = joined(2);
    r = apply(r, { type: "leave", playerId: "p1", now: T0 });
    expect(r.hostId).toBe("p2");
  });
});

describe("starting", () => {
  it("only the host may start", () => {
    expect(reduce(joined(2), { type: "start", playerId: "p2", now: T0 })).toMatchObject({
      ok: false,
      reason: "not-host",
    });
  });

  it("needs at least two players", () => {
    expect(reduce(room(), { type: "start", playerId: "p1", now: T0 })).toMatchObject({
      ok: false,
      reason: "not-enough-players",
    });
  });

  it("deals a game for exactly the seated players", () => {
    const r = started(3);
    expect(r.status).toBe("playing");
    expect(r.game.players).toHaveLength(3);
    expect(r.game.tokens).toHaveLength(12);
  });
});

describe("turn authority", () => {
  it("rejects a move from a player whose turn it is not", () => {
    const r = started(2);
    expect(
      reduce(r, { type: "roll", playerId: "p2", dice: 6, ply: 0, now: T0 }),
    ).toMatchObject({ ok: false, reason: "not-your-turn" });
  });

  it("rejects an action from someone not in the room", () => {
    expect(
      reduce(started(2), {
        type: "roll",
        playerId: "stranger",
        dice: 6,
        ply: 0,
        now: T0,
      }),
    ).toMatchObject({ ok: false, reason: "not-in-room" });
  });

  it("rejects a replayed message by its ply", () => {
    // The guard that makes a duplicated or reordered delivery harmless.
    const r = apply(started(2), {
      type: "roll",
      playerId: "p1",
      dice: 6,
      ply: 0,
      now: T0,
    });
    expect(
      reduce(r, { type: "roll", playerId: "p1", dice: 6, ply: 0, now: T0 }),
    ).toMatchObject({ ok: false, reason: "stale-ply" });
  });

  it("advances the ply on every accepted action", () => {
    const r = apply(started(2), {
      type: "roll",
      playerId: "p1",
      dice: 6,
      ply: 0,
      now: T0,
    });
    expect(r.ply).toBe(1);
  });

  it("rejects a token the player is not allowed to move", () => {
    const rolled = apply(started(2), {
      type: "roll",
      playerId: "p1",
      dice: 3,
      ply: 0,
      now: T0,
    });
    // With everything in the yard a 3 is unplayable, so the turn has passed.
    expect(
      reduce(rolled, {
        type: "move",
        playerId: "p1",
        tokenId: "red-0",
        ply: rolled.ply,
        now: T0,
      }).ok,
    ).toBe(false);
  });

  it("rejects a move in the roll phase", () => {
    expect(
      reduce(started(2), {
        type: "move",
        playerId: "p1",
        tokenId: "red-0",
        ply: 0,
        now: T0,
      }),
    ).toMatchObject({ ok: false, reason: "wrong-phase" });
  });
});

describe("disconnection", () => {
  it("keeps a departed player's seat mid-game and gives it to a bot", () => {
    const r = apply(started(2), { type: "leave", playerId: "p2", now: T0 });
    const seat = seatFor(r, "p2")!;
    expect(seat.botControlled).toBe(true);
    expect(seat.connected).toBe(false);
    // The seat must survive: removing it would rewrite the board mid-game.
    expect(r.seats).toHaveLength(2);
  });

  it("lets a returning player reclaim their seat from the bot", () => {
    let r = apply(started(2), { type: "leave", playerId: "p2", now: T0 });
    r = apply(r, {
      type: "join",
      playerId: "p2",
      displayName: "Player 2",
      now: T0 + 5_000,
    });
    const seat = seatFor(r, "p2")!;
    expect(seat.botControlled).toBe(false);
    expect(seat.connected).toBe(true);
  });

  it("hands a silent seat to a bot once the grace period lapses", () => {
    const r = apply(started(2), {
      type: "tick",
      now: T0 + RECONNECT_GRACE_MS + 1,
      dice: 6,
    });
    expect(r.seats.every((s) => s.botControlled)).toBe(true);
  });

  it("keeps a seat that is still sending heartbeats", () => {
    let r = started(2);
    for (let i = 1; i <= 5; i++) {
      const now = T0 + i * 20_000;
      r = apply(r, { type: "heartbeat", playerId: "p1", now });
      r = apply(r, { type: "heartbeat", playerId: "p2", now });
      r = apply(r, { type: "tick", now, dice: 6 });
    }
    expect(seatFor(r, "p1")!.botControlled).toBe(false);
  });
});

describe("timeouts", () => {
  it("does not play for a human who is still within their turn", () => {
    const r = started(2);
    const after = apply(r, { type: "tick", now: T0 + 1_000, dice: 6 });
    expect(after.ply).toBe(r.ply);
  });

  it("plays the turn once it expires", () => {
    const r = started(2);
    const after = apply(r, { type: "tick", now: T0 + TURN_LIMIT_MS + 1, dice: 6 });
    expect(after.ply).toBeGreaterThan(r.ply);
  });
});

describe("a full online match", () => {
  it("finishes with every seat played by a bot", () => {
    let r = started(4);
    // Everyone vanishes; the room must still reach a conclusion rather than
    // sitting there forever holding a game nobody can finish.
    for (const id of ["p1", "p2", "p3", "p4"]) {
      r = apply(r, { type: "leave", playerId: id, now: T0 });
    }
    const rng = createRng(2026);
    let now = T0;
    for (let i = 0; i < 40_000 && r.status === "playing"; i++) {
      now += 1_000;
      r = apply(r, { type: "tick", now, dice: 1 + Math.floor(rng() * 6) });
    }
    expect(r.status).toBe("finished");
    expect(r.game.winners.length).toBeGreaterThan(0);
  });

  it("refuses further actions once the game is over", () => {
    let r = started(2);
    for (const id of ["p1", "p2"]) {
      r = apply(r, { type: "leave", playerId: id, now: T0 });
    }
    const rng = createRng(11);
    let now = T0;
    while (r.status === "playing") {
      now += 1_000;
      r = apply(r, { type: "tick", now, dice: 1 + Math.floor(rng() * 6) });
    }
    expect(
      reduce(r, { type: "roll", playerId: "p1", dice: 6, ply: r.ply, now }),
    ).toMatchObject({ ok: false });
  });
});

describe("currentSeat", () => {
  it("points at whoever the game says is to play", () => {
    const r = started(2);
    expect(currentSeat(r)!.color).toBe(r.game.turn);
  });
});

describe("seat descriptions", () => {
  it("distinguishes a bot-controlled seat from a live remote player", () => {
    const playing = started(2);
    const remote = seatFor(playing, "p2")!;
    expect(remote.botControlled).toBe(false);
    expect(remote.displayName).toBe("Player 2");

    const abandoned = apply(playing, { type: "leave", playerId: "p2", now: T0 });
    expect(seatFor(abandoned, "p2")!.botControlled).toBe(true);
  });
});
