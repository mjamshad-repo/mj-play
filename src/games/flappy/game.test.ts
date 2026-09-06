import { beforeEach, describe, expect, it, vi } from "vitest";
import { assertGameContract, createTestContext } from "../host/contract";
import { createGame } from "./index";

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    setTransform: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    // The bird is drawn in its own transform: body, wing, beak and eye.
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    ellipse: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    quadraticCurveTo: vi.fn(),
    fillStyle: "",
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

describe("flappy module", () => {
  it("satisfies the game contract", async () => {
    await assertGameContract(createGame);
  });

  it("shows a start hint until the first input", () => {
    const { container, game } = mount();
    const hint = container.querySelector<HTMLElement>(".flappy-hint")!;
    expect(hint.style.display).not.toBe("none");
    container
      .querySelector("canvas")!
      .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(hint.style.display).toBe("none");
    game.destroy();
    container.remove();
  });

  it("responds to space as well as tapping", () => {
    const { container, ctx, game } = mount();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(ctx.sounds).toContain("tap");
    game.destroy();
    container.remove();
  });

  it("ignores input once paused", () => {
    const { container, ctx, game } = mount();
    game.pause();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(ctx.sounds).toHaveLength(0);
    game.destroy();
    container.remove();
  });

  it("stops listening after destroy", () => {
    const { container, ctx, game } = mount();
    game.destroy();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(ctx.sounds).toHaveLength(0);
    container.remove();
  });
});
