import type { GameContext, GameModule } from "../types";
import { createRng } from "@/lib/rng";

/**
 * A deliberately minimal game used to prove the CR-05 contract holds without
 * pulling a real game into the test. It exercises every lifecycle method,
 * draws all randomness from the seed, and persists across restarts.
 */
export function createTapGame(): GameModule {
  let ctx: GameContext | null = null;
  let button: HTMLButtonElement | null = null;
  let score = 0;
  let running = false;
  let rng = createRng(1);

  const onClick = () => {
    if (!running || !ctx) return;
    score += 1 + Math.floor(rng() * 3);
    ctx.setScore(score);
    ctx.audio.play("tap");
    ctx.haptics.tap();
    if (score >= 10) {
      running = false;
      ctx.gameOver({ score, reason: "finished", detail: { taps: score } });
    }
  };

  return {
    init(container, context) {
      ctx = context;
      rng = createRng(context.seed);
      button = container.ownerDocument.createElement("button");
      button.textContent = "Tap";
      button.dataset.testid = "tap";
      button.addEventListener("click", onClick);
      container.appendChild(button);
      running = true;
      context.storage.set("launches", (context.storage.get<number>("launches") ?? 0) + 1);
    },
    pause() {
      running = false;
    },
    resume() {
      running = true;
    },
    restart(seed) {
      score = 0;
      rng = createRng(seed);
      running = true;
      ctx?.setScore(0);
    },
    destroy() {
      button?.removeEventListener("click", onClick);
      button?.remove();
      button = null;
      ctx = null;
      running = false;
    },
  };
}
