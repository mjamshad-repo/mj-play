/**
 * How room actions travel between players.
 *
 * Two implementations behind one interface. The local one uses BroadcastChannel,
 * which makes same-device play across tabs work and — more usefully — lets the
 * whole protocol be exercised in tests without a server. The Supabase one uses
 * Realtime channels.
 *
 * Either way the reducer in room.ts is the authority; a transport only moves
 * messages.
 */
import type { Action, Room } from "./room";

export type Envelope =
  | { kind: "action"; action: Action }
  | { kind: "state"; room: Room }
  /** Asks whoever holds the room to broadcast it, for a late or reconnecting peer. */
  | { kind: "sync-request"; playerId: string };

export type Transport = {
  readonly kind: "local" | "supabase";
  send(envelope: Envelope): void | Promise<void>;
  subscribe(handler: (envelope: Envelope) => void): () => void;
  close(): void;
};

/**
 * BroadcastChannel between tabs on one device. Messages do not echo back to the
 * sender, which matches how a real network transport behaves and stops a room
 * applying its own action twice.
 */
export function createLocalTransport(code: string): Transport {
  const channel =
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(`mjplay.ludo.${code}`)
      : null;
  const handlers = new Set<(envelope: Envelope) => void>();

  const onMessage = (event: MessageEvent<Envelope>) => {
    for (const handler of handlers) handler(event.data);
  };
  channel?.addEventListener("message", onMessage);

  return {
    kind: "local",
    send(envelope) {
      channel?.postMessage(envelope);
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      channel?.removeEventListener("message", onMessage);
      channel?.close();
      handlers.clear();
    },
  };
}

type RealtimeChannelLike = {
  send: (payload: { type: string; event: string; payload: Envelope }) => Promise<unknown>;
  on: (
    type: string,
    filter: { event: string },
    handler: (message: { payload: Envelope }) => void,
  ) => RealtimeChannelLike;
  subscribe: () => RealtimeChannelLike;
  unsubscribe: () => Promise<unknown>;
};

type RealtimeClientLike = {
  channel: (name: string, options?: Record<string, unknown>) => RealtimeChannelLike;
};

export function createRealtimeTransport(
  client: RealtimeClientLike,
  code: string,
): Transport {
  const handlers = new Set<(envelope: Envelope) => void>();
  const channel = client.channel(`ludo:${code}`, {
    config: { broadcast: { self: false } },
  });

  channel
    .on("broadcast", { event: "envelope" }, ({ payload }) => {
      for (const handler of handlers) handler(payload);
    })
    .subscribe();

  return {
    kind: "supabase",
    async send(envelope) {
      await channel.send({ type: "broadcast", event: "envelope", payload: envelope });
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      handlers.clear();
      void channel.unsubscribe();
    },
  };
}

/** In-memory transport pair, for tests and for driving the protocol headlessly. */
export function createMemoryBus(): { connect: () => Transport } {
  const peers = new Set<(envelope: Envelope) => void>();

  return {
    connect() {
      const handlers = new Set<(envelope: Envelope) => void>();
      const receive = (envelope: Envelope) => {
        for (const handler of handlers) handler(envelope);
      };
      peers.add(receive);

      return {
        kind: "local",
        send(envelope) {
          // Everyone except the sender, like a real broadcast.
          for (const peer of peers) {
            if (peer !== receive) peer(envelope);
          }
        },
        subscribe(handler) {
          handlers.add(handler);
          return () => handlers.delete(handler);
        },
        close() {
          peers.delete(receive);
          handlers.clear();
        },
      };
    },
  };
}
