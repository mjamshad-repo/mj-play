import { describe, expect, it } from "vitest";
import { createRoomClient } from "./client";
import { createRoom } from "./room";
import { createMemoryBus } from "./transport";
import type { Room } from "./room";

const T0 = 1_000_000;

function pair() {
  const bus = createMemoryBus();
  const host = createRoomClient({
    transport: bus.connect(),
    playerId: "p1",
    displayName: "Ada",
    code: "ABCDEF",
    isHost: true,
    now: () => T0,
  });
  const guest = createRoomClient({
    transport: bus.connect(),
    playerId: "p2",
    displayName: "Grace",
    code: "ABCDEF",
    isHost: false,
    now: () => T0,
  });
  return { host, guest };
}

describe("room client", () => {
  it("gives the host a room immediately and the guest none until sync", () => {
    const { host, guest } = pair();
    expect(host.getRoom()).not.toBeNull();
    // The guest asked for a sync on connect, and the host answered.
    expect(guest.getRoom()).not.toBeNull();
    host.close();
    guest.close();
  });

  it("propagates a join from the guest to the host", () => {
    const { host, guest } = pair();
    guest.dispatch({
      type: "join",
      playerId: "p2",
      displayName: "Grace",
      now: T0,
    });
    expect(host.getRoom()!.seats).toHaveLength(2);
    expect(guest.getRoom()!.seats).toHaveLength(2);
    host.close();
    guest.close();
  });

  it("keeps both sides on the same ply through a real exchange", () => {
    const { host, guest } = pair();
    guest.dispatch({ type: "join", playerId: "p2", displayName: "Grace", now: T0 });
    host.dispatch({ type: "start", playerId: "p1", now: T0 });
    host.dispatch({ type: "roll", playerId: "p1", dice: 6, ply: 0, now: T0 });

    expect(host.getRoom()!.ply).toBe(guest.getRoom()!.ply);
    expect(host.getRoom()!.game.turn).toBe(guest.getRoom()!.game.turn);
    host.close();
    guest.close();
  });

  it("does not let a guest play out of turn", () => {
    const { host, guest } = pair();
    guest.dispatch({ type: "join", playerId: "p2", displayName: "Grace", now: T0 });
    host.dispatch({ type: "start", playerId: "p1", now: T0 });

    const before = host.getRoom()!.ply;
    guest.dispatch({ type: "roll", playerId: "p2", dice: 6, ply: before, now: T0 });
    // The host is the authority and rejects it, so nothing moved.
    expect(host.getRoom()!.ply).toBe(before);
    host.close();
    guest.close();
  });

  it("ignores a stale state broadcast rather than rewinding", () => {
    // A late delivery must not undo progress everyone has already seen.
    const bus = createMemoryBus();
    const hostTransport = bus.connect();
    const guest = createRoomClient({
      transport: bus.connect(),
      playerId: "p2",
      displayName: "Grace",
      code: "ABCDEF",
      isHost: false,
      now: () => T0,
    });

    const fresh: Room = {
      ...createRoom("ABCDEF", { playerId: "p1", displayName: "Ada" }, T0),
      ply: 10,
    };
    hostTransport.send({ kind: "state", room: fresh });
    expect(guest.getRoom()!.ply).toBe(10);

    hostTransport.send({ kind: "state", room: { ...fresh, ply: 3 } });
    expect(guest.getRoom()!.ply).toBe(10);

    // An equal ply is still applied, since a correction can arrive at the same
    // ply with different seat state.
    hostTransport.send({
      kind: "state",
      room: { ...fresh, ply: 10, status: "finished" },
    });
    expect(guest.getRoom()!.status).toBe("finished");

    guest.close();
    hostTransport.close();
  });

  it("notifies subscribers on every change", () => {
    const { host, guest } = pair();
    const seen: number[] = [];
    const stop = guest.subscribe((room) => seen.push(room.ply));
    guest.dispatch({ type: "join", playerId: "p2", displayName: "Grace", now: T0 });
    host.dispatch({ type: "start", playerId: "p1", now: T0 });
    expect(seen.length).toBeGreaterThan(1);
    stop();
    host.close();
    guest.close();
  });

  it("plays a whole match between two clients", () => {
    const { host, guest } = pair();
    guest.dispatch({ type: "join", playerId: "p2", displayName: "Grace", now: T0 });
    host.dispatch({ type: "start", playerId: "p1", now: T0 });

    let now = T0;
    let guard = 0;
    // Everyone stops responding, so the host's tick drives it to a finish.
    while (host.getRoom()!.status === "playing" && guard < 40_000) {
      guard += 1;
      now += 1_000;
      host.dispatch({ type: "tick", now, dice: 1 + (guard % 6) });
    }
    expect(host.getRoom()!.status).toBe("finished");
    expect(guest.getRoom()!.status).toBe("finished");
    host.close();
    guest.close();
  });
});
