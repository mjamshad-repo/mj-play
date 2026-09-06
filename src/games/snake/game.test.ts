import { beforeEach, describe, expect, it, vi } from "vitest";
import { assertGameContract, createTestContext } from "../host/contract";
import { createGame } from "./index";

/**
 * jsdom has no canvas backend, so the 2d context is stubbed. The module must
 * still mount, size itself and tear down cleanly — which is what this covers.
 */
beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    setTransform: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    // The grid is drawn with paths, so the stub needs the stroke API too.
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    // The head is drawn in its own transform, with eyes and a tongue.
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    arc: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

  Object.defineProperty(HTMLCanvasElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 340,
  });
});

function mount() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const ctx = createTestContext();
  const game = createGame();
  game.init(container, ctx);
  return { container, ctx, game };
}

describe("snake module", () => {
  it("satisfies the game contract", async () => {
    await assertGameContract(createGame);
  });

  it("renders a canvas sized to the container", () => {
    const { container, game } = mount();
    const canvas = container.querySelector("canvas")!;
    expect(canvas.width).toBeGreaterThan(0);
    expect(canvas.height).toBeGreaterThan(0);
    game.destroy();
    container.remove();
  });

  it("remembers the wall mode across sessions", () => {
    const first = mount();
    first.container.querySelector<HTMLButtonElement>(".snake-mode")!.click();
    const chosen = first.container.querySelector(".snake-mode")!.textContent;
    first.game.destroy();
    first.container.remove();

    const second = mount();
    expect(second.container.querySelector(".snake-mode")!.textContent).toBe(chosen);
    second.game.destroy();
    second.container.remove();
  });

  it("exposes the wall mode as a pressed state for assistive tech", () => {
    const { container, game } = mount();
    const button = container.querySelector(".snake-mode")!;
    expect(button.getAttribute("aria-pressed")).toMatch(/true|false/);
    game.destroy();
    container.remove();
  });

  it("cancels its animation frame on destroy", () => {
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    const { container, game } = mount();
    game.destroy();
    expect(cancel).toHaveBeenCalled();
    container.remove();
    cancel.mockRestore();
  });
});
