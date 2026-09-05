# Online Ludo (CR-12)

## Shape

`src/games/ludo/online/room.ts` is a pure reducer over the whole room: seats,
turn order, disconnection, timeouts and bot takeover. It reads no clock and
generates no randomness of its own — `now` and dice values are passed in — which
is what lets a whole match be replayed in a test and re-verified on the server.

The same reducer runs in three places:

- **The client**, for an immediate optimistic view.
- **The host**, which is authoritative for a room and broadcasts the result.
- **The edge function** (`supabase/functions/ludo-turn`), which is authoritative
  once a real backend is configured.

## Why an edge function at all

Realtime broadcasts are peer-to-peer: a client can send anything it likes on a
channel. Every board-changing action is therefore posted to the function,
validated against the stored room, and only then persisted and re-broadcast. The
channel carries the result; it never decides it. The die is rolled server-side
for the same reason — a client choosing its own numbers is not playing the same
game as everyone else.

The `unique (room_id, ply)` constraint on `ludo_moves` is the real race guard:
two clients acting on the same ply cannot both win.

## Transports

| Transport                 | Used for                                            |
| ------------------------- | --------------------------------------------------- |
| `createLocalTransport`    | BroadcastChannel — same-device play across two tabs |
| `createRealtimeTransport` | Supabase Realtime channels                          |
| `createMemoryBus`         | Tests, driving the protocol headlessly              |

The local transport is not a toy: it is how same-device play works, and it is
what made the whole protocol testable without a server.

## Disconnection

A player who leaves mid-game keeps their seat and a bot plays it — removing the
seat would rewrite the board underneath everyone else. They can reclaim it by
rejoining. A seat that stops sending heartbeats for the grace period is handed
to a bot on the next tick, so a vanished player cannot stall the room, while a
merely slow one is not steamrolled before their turn expires.

## Identity

The room player id is session-scoped rather than device-scoped. localStorage is
shared across tabs on one origin, so a second tab joining looked like the host
reconnecting and silently took no seat. On a real network transport this would
be the signed-in profile id instead.

## Not yet done

The Supabase Realtime path and the edge function have not run against a live
project — there is none in this checkout. The local transport is fully
exercised, including two real browser tabs playing a match.
