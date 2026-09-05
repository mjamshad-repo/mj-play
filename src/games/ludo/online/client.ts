/**
 * A player's view of an online room.
 *
 * The host is authoritative: it applies actions through the reducer and
 * broadcasts the resulting state. Everyone else applies the same action locally
 * for an immediate response and is corrected by the next broadcast — which is
 * why the reducer has to be pure and why actions carry a ply.
 */
import { createRoom, reduce, type Action, type Room } from "./room";
import type { Envelope, Transport } from "./transport";

export type ClientOptions = {
  transport: Transport;
  playerId: string;
  displayName: string;
  code: string;
  isHost: boolean;
  now?: () => number;
};

export type RoomClient = {
  getRoom: () => Room | null;
  dispatch: (action: Action) => void;
  subscribe: (handler: (room: Room) => void) => () => void;
  close: () => void;
};

export function createRoomClient(options: ClientOptions): RoomClient {
  const now = options.now ?? (() => Date.now());
  let room: Room | null = options.isHost
    ? createRoom(options.code, options, now())
    : null;

  const listeners = new Set<(room: Room) => void>();
  const emit = () => {
    if (room) for (const listener of listeners) listener(room);
  };

  function applyLocally(action: Action) {
    if (!room) return;
    const result = reduce(room, action);
    // A rejection on a guest is expected: the host's broadcast is the truth.
    if (result.ok) {
      room = result.room;
      emit();
    }
  }

  const unsubscribe = options.transport.subscribe((envelope: Envelope) => {
    if (envelope.kind === "state") {
      // Never move backwards: an out-of-order delivery must not undo progress.
      if (!room || envelope.room.ply >= room.ply) {
        room = envelope.room;
        emit();
      }
      return;
    }

    if (envelope.kind === "sync-request") {
      if (options.isHost && room) {
        void options.transport.send({ kind: "state", room });
      }
      return;
    }

    if (options.isHost) {
      applyLocally(envelope.action);
      if (room) void options.transport.send({ kind: "state", room });
    } else {
      applyLocally(envelope.action);
    }
  });

  if (!options.isHost) {
    void options.transport.send({ kind: "sync-request", playerId: options.playerId });
  }

  return {
    getRoom: () => room,
    dispatch(action) {
      if (options.isHost) {
        applyLocally(action);
        if (room) void options.transport.send({ kind: "state", room });
      } else {
        applyLocally(action);
        void options.transport.send({ kind: "action", action });
      }
    },
    subscribe(handler) {
      listeners.add(handler);
      if (room) handler(room);
      return () => listeners.delete(handler);
    },
    close() {
      unsubscribe();
      listeners.clear();
      options.transport.close();
    },
  };
}
