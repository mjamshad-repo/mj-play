import type { GameAudio } from "@/games/types";
import { readKey, storageKeys, writeKey } from "./storage";

/**
 * Tones are synthesised with the Web Audio API rather than shipped as files:
 * the whole sound palette costs zero bytes of download, which matters for a
 * product whose promise is that a game starts in under two seconds.
 *
 * The context is created lazily on first play because browsers refuse to start
 * one before a user gesture.
 */
type ToneSpec = { freq: number; ms: number; type: OscillatorType; gain: number };

const TONES: Record<string, ToneSpec> = {
  tap: { freq: 330, ms: 60, type: "triangle", gain: 0.05 },
  merge: { freq: 520, ms: 90, type: "sine", gain: 0.07 },
  score: { freq: 660, ms: 120, type: "sine", gain: 0.07 },
  win: { freq: 880, ms: 220, type: "sine", gain: 0.09 },
  lose: { freq: 160, ms: 260, type: "sawtooth", gain: 0.06 },
};

let ctx: AudioContext | null = null;
let muted = readKey<boolean>(storageKeys.muted) ?? false;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

export const gameAudio: GameAudio = {
  play(name: string) {
    if (muted) return;
    const spec = TONES[name];
    if (!spec) return;
    const audio = context();
    if (!audio) return;
    // Suspended after backgrounding; resuming is a no-op when already running.
    void audio.resume().catch(() => {});

    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = spec.type;
    osc.frequency.value = spec.freq;
    const end = audio.currentTime + spec.ms / 1000;
    gain.gain.setValueAtTime(spec.gain, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(end);
  },
  get muted() {
    return muted;
  },
  setMuted(next: boolean) {
    muted = next;
    writeKey(storageKeys.muted, next);
  },
};
