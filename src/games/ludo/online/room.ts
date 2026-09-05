/**
 * The online Ludo room, as a pure reducer.
 *
 * Every rule that decides an outcome lives here so the same code runs on the
 * client (for an immediate, optimistic view) and inside the edge function (as
 * the authority). A client that disagrees with the server is simply wrong and
 * is corrected by the next broadcast.
 *
 * Nothing here reads the clock or generates randomness on its own: `now` and
 * dice values are passed in, which is what makes a whole match reproducible in
 * a test and verifiable on the server.
 */
import {
  applyMove,
  applyRoll,
  COLORS,
  legalMoves,
  newGame,
  type Color,
  type LudoState,
} from "../rules";
import { chooseMove, type Difficulty } from "../bot";

export const TURN_LIMIT_MS = 30_000;
/** How long a disconnected player keeps their seat before a bot takes over. */
export const RECONNECT_GRACE_MS = 60_000;
export const MAX_SEATS = 4;

export type Seat = {
  color: Color;
  playerId: string;
  displayName: string;
  connected: boolean;
  /** True once a bot has taken the seat over; the human can reclaim it. */
  botControlled: boolean;
  lastSeenAt: number;
};

export type RoomStatus = "waiting" | "playing" | "finished" | "abandoned";

export type Room = {
  code: string;
  hostId: string;
  seats: Seat[];
  status: RoomStatus;
  game: LudoState;
  /** Monotonic move counter; the server rejects anything out of order. */
  ply: number;
  turnStartedAt: number;
  difficulty: Difficulty;
};

export type Action =
  | { type: "join"; playerId: string; displayName: string; now: number }
  | { type: "leave"; playerId: string; now: number }
  | { type: "start"; playerId: string; now: number }
  | { type: "roll"; playerId: string; dice: number; ply: number; now: number }
  | { type: "move"; playerId: string; tokenId: string; ply: number; now: number }
  | { type: "heartbeat"; playerId: string; now: number }
  | { type: "tick"; now: number; dice: number };

export type Rejection =
  | "room-full"
  | "already-started"
  | "not-in-room"
  | "not-your-turn"
  | "stale-ply"
  | "not-host"
  | "not-enough-players"
  | "wrong-phase"
  | "illegal-move"
  | "game-over";

export type Result =
  { ok: true; room: Room } | { ok: false; reason: Rejection; room: Room };

const reject = (room: Room, reason: Rejection): Result => ({ ok: false, reason, room });

export function createRoom(
  code: string,
  host: { playerId: string; displayName: string },
  now: number,
  difficulty: Difficulty = "normal",
): Room {
  return {
    code,
    hostId: host.playerId,
    seats: [
      {
        color: COLORS[0]!,
        playerId: host.playerId,
        displayName: host.displayName,
        connected: true,
        botControlled: false,
        lastSeenAt: now,
      },
    ],
    status: "waiting",
    // Placeholder board. The rules refuse a one-player game, and a lobby has
    // nothing to render anyway; the real game is dealt on start.
    game: newGame(COLORS.slice(0, 2)),
    ply: 0,
    turnStartedAt: now,
    difficulty,
  };
}

export function seatFor(room: Room, playerId: string): Seat | undefined {
  return room.seats.find((s) => s.playerId === playerId);
}

export function currentSeat(room: Room): Seat | undefined {
  return room.seats.find((s) => s.color === room.game.turn);
}

/** A seat is played by a bot when it says so, or while nobody is sitting in it. */
export function isBotSeat(seat: Seat | undefined): boolean {
  return seat === undefined || seat.botControlled;
}

export function reduce(room: Room, action: Action): Result {
  switch (action.type) {
    case "join":
      return join(room, action);
    case "leave":
      return leave(room, action);
    case "start":
      return start(room, action);
    case "roll":
      return roll(room, action);
    case "move":
      return move(room, action);
    case "heartbeat":
      return heartbeat(room, action);
    case "tick":
      return tick(room, action);
  }
}

function join(room: Room, action: Extract<Action, { type: "join" }>): Result {
  const existing = seatFor(room, action.playerId);
  if (existing) {
    // Reconnect: reclaim the seat from the bot that was covering it.
    return {
      ok: true,
      room: withSeat(room, {
        ...existing,
        connected: true,
        botControlled: false,
        lastSeenAt: action.now,
      }),
    };
  }
  if (room.status !== "waiting") return reject(room, "already-started");
  if (room.seats.length >= MAX_SEATS) return reject(room, "room-full");

  const seat: Seat = {
    color: COLORS[room.seats.length]!,
    playerId: action.playerId,
    displayName: action.displayName,
    connected: true,
    botControlled: false,
    lastSeenAt: action.now,
  };
  const seats = [...room.seats, seat];
  return {
    ok: true,
    room: { ...room, seats, game: lobbyGame(seats) },
  };
}

function leave(room: Room, action: Extract<Action, { type: "leave" }>): Result {
  const seat = seatFor(room, action.playerId);
  if (!seat) return reject(room, "not-in-room");

  if (room.status === "waiting") {
    const seats = room.seats
      .filter((s) => s.playerId !== action.playerId)
      // Colours are positional, so reseat everyone after a departure.
      .map((s, index) => ({ ...s, color: COLORS[index]! }));
    if (seats.length === 0)
      return { ok: true, room: { ...room, seats, status: "abandoned" } };
    return {
      ok: true,
      room: {
        ...room,
        seats,
        hostId: seats.some((s) => s.playerId === room.hostId)
          ? room.hostId
          : seats[0]!.playerId,
        game: lobbyGame(seats),
      },
    };
  }

  // Mid-game, the seat stays and a bot plays it — removing it would rewrite the
  // board underneath everyone else.
  return {
    ok: true,
    room: withSeat(room, {
      ...seat,
      connected: false,
      botControlled: true,
      lastSeenAt: action.now,
    }),
  };
}

function start(room: Room, action: Extract<Action, { type: "start" }>): Result {
  if (action.playerId !== room.hostId) return reject(room, "not-host");
  if (room.status !== "waiting") return reject(room, "already-started");
  if (room.seats.length < 2) return reject(room, "not-enough-players");
  return {
    ok: true,
    room: {
      ...room,
      status: "playing",
      game: newGame(room.seats.map((s) => s.color)),
      ply: 0,
      turnStartedAt: action.now,
    },
  };
}

function roll(room: Room, action: Extract<Action, { type: "roll" }>): Result {
  const guard = guardTurn(room, action.playerId, action.ply);
  if (guard) return guard;
  if (room.game.phase !== "roll") return reject(room, "wrong-phase");

  return {
    ok: true,
    room: advance(room, applyRoll(room.game, action.dice), action.now),
  };
}

function move(room: Room, action: Extract<Action, { type: "move" }>): Result {
  const guard = guardTurn(room, action.playerId, action.ply);
  if (guard) return guard;
  if (room.game.phase !== "move") return reject(room, "wrong-phase");

  // The authoritative check: a client cannot move a token it is not allowed to.
  if (!legalMoves(room.game).some((t) => t.id === action.tokenId)) {
    return reject(room, "illegal-move");
  }
  return {
    ok: true,
    room: advance(room, applyMove(room.game, action.tokenId).state, action.now),
  };
}

function guardTurn(room: Room, playerId: string, ply: number): Result | null {
  if (room.status !== "playing") return reject(room, "wrong-phase");
  if (room.game.phase === "over") return reject(room, "game-over");
  const seat = seatFor(room, playerId);
  if (!seat) return reject(room, "not-in-room");
  if (seat.color !== room.game.turn) return reject(room, "not-your-turn");
  // Rejecting a stale ply is what makes a replayed or duplicated message safe.
  if (ply !== room.ply) return reject(room, "stale-ply");
  return null;
}

function advance(room: Room, game: LudoState, now: number): Room {
  return {
    ...room,
    game,
    ply: room.ply + 1,
    turnStartedAt: now,
    status: game.phase === "over" ? "finished" : room.status,
  };
}

function heartbeat(room: Room, action: Extract<Action, { type: "heartbeat" }>): Result {
  const seat = seatFor(room, action.playerId);
  if (!seat) return reject(room, "not-in-room");
  return {
    ok: true,
    room: withSeat(room, { ...seat, connected: true, lastSeenAt: action.now }),
  };
}

/**
 * The housekeeping pass: hand silent seats to a bot, and play the bot's turn
 * when it is due. Called on a timer by whoever holds the room.
 */
function tick(room: Room, action: Extract<Action, { type: "tick" }>): Result {
  if (room.status !== "playing") return { ok: true, room };

  let next = room;

  for (const seat of next.seats) {
    if (
      seat.connected &&
      !seat.botControlled &&
      action.now - seat.lastSeenAt > RECONNECT_GRACE_MS
    ) {
      next = withSeat(next, { ...seat, connected: false, botControlled: true });
    }
  }

  const seat = currentSeat(next);
  const timedOut = action.now - next.turnStartedAt > TURN_LIMIT_MS;

  // A bot seat plays immediately; a human seat only after their turn expires,
  // so a slow player is not steamrolled but a vanished one cannot stall the game.
  if (!isBotSeat(seat) && !timedOut) return { ok: true, room: next };

  if (next.game.phase === "roll") {
    return {
      ok: true,
      room: advance(next, applyRoll(next.game, action.dice), action.now),
    };
  }

  const choice = chooseMove(next.game, next.difficulty, () => 0.5);
  if (!choice) return { ok: true, room: next };
  return {
    ok: true,
    room: advance(next, applyMove(next.game, choice).state, action.now),
  };
}

/** Keeps the placeholder while fewer than two players are seated. */
function lobbyGame(seats: Seat[]): LudoState {
  return newGame(seats.length >= 2 ? seats.map((s) => s.color) : COLORS.slice(0, 2));
}

function withSeat(room: Room, seat: Seat): Room {
  return {
    ...room,
    seats: room.seats.map((s) => (s.playerId === seat.playerId ? seat : s)),
  };
}

/** Six characters, no vowels and no easily confused glyphs. */
const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789";

export function generateRoomCode(rng: () => number): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
  }
  return code;
}

export function isValidRoomCode(code: string): boolean {
  return /^[BCDFGHJKLMNPQRSTVWXYZ23456789]{6}$/.test(code.toUpperCase());
}
