import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertGameContract, createTestContext } from "../host/contract";
import { createGame } from "./index";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function mount() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const ctx = createTestContext();
  const game = createGame();
  game.init(container, ctx);
  return { container, ctx, game };
}

const start = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>(".ludo-start")!.click();

describe("ludo module", () => {
  it("satisfies the game contract", async () => {
    await assertGameContract(createGame);
  });

  it("renders the full board: ring, home lanes, quadrants and centre", () => {
    const { container, game } = mount();
    expect(container.querySelectorAll(".ludo-quadrant")).toHaveLength(4);
    expect(container.querySelectorAll(".ludo-centre")).toHaveLength(1);
    // 52 ring cells + 24 home-lane cells + 8 safe overlays.
    expect(container.querySelectorAll(".ludo-cell").length).toBe(52 + 24 + 8);
    game.destroy();
    container.remove();
  });

  it("shows a setup panel before the first game", () => {
    const { container, game } = mount();
    const setup = container.querySelector<HTMLElement>(".ludo-setup")!;
    expect(setup.hidden).toBe(false);
    expect(container.querySelector(".ludo-dice")).toHaveProperty("disabled", true);
    game.destroy();
    container.remove();
  });

  it("creates sixteen tokens for a four-player game", () => {
    const { container, game } = mount();
    start(container);
    expect(container.querySelectorAll(".ludo-token")).toHaveLength(16);
    game.destroy();
    container.remove();
  });

  it("creates eight tokens for a two-player game", () => {
    const { container, game } = mount();
    const players = container.querySelectorAll(".ludo-choices")[0]!;
    players.querySelectorAll("button")[0]!.click(); // "2"
    start(container);
    expect(container.querySelectorAll(".ludo-token")).toHaveLength(8);
    game.destroy();
    container.remove();
  });

  it("enables the dice for the human on their turn", () => {
    const { container, game } = mount();
    start(container);
    const dice = container.querySelector<HTMLButtonElement>(".ludo-dice")!;
    expect(dice.disabled).toBe(false);
    game.destroy();
    container.remove();
  });

  it("labels every token for assistive technology", () => {
    const { container, game } = mount();
    start(container);
    for (const el of container.querySelectorAll(".ludo-token")) {
      expect(el.getAttribute("aria-label")).toMatch(/token \d/);
    }
    game.destroy();
    container.remove();
  });

  it("lets the bots take their turns on a timer", () => {
    const { container, game } = mount();
    start(container);
    const status = container.querySelector(".ludo-status")!.textContent;
    // Roll for the human, then let the bots run.
    container.querySelector<HTMLButtonElement>(".ludo-dice")!.click();
    vi.advanceTimersByTime(5000);
    expect(container.querySelector(".ludo-status")!.textContent).not.toBe(status);
    game.destroy();
    container.remove();
  });

  it("stops the bot timer when paused", () => {
    const { container, game } = mount();
    start(container);
    container.querySelector<HTMLButtonElement>(".ludo-dice")!.click();
    game.pause();
    const before = container.querySelector(".ludo-status")!.textContent;
    vi.advanceTimersByTime(10000);
    expect(container.querySelector(".ludo-status")!.textContent).toBe(before);
    game.destroy();
    container.remove();
  });

  it("remembers the chosen settings", () => {
    const first = mount();
    first.container
      .querySelectorAll(".ludo-choices")[0]!
      .querySelectorAll("button")[0]!
      .click();
    first.game.destroy();
    first.container.remove();

    const second = mount();
    start(second.container);
    expect(second.container.querySelectorAll(".ludo-token")).toHaveLength(8);
    second.game.destroy();
    second.container.remove();
  });

  it("returns to setup on restart", () => {
    const { container, game } = mount();
    start(container);
    expect(container.querySelector<HTMLElement>(".ludo-setup")!.hidden).toBe(true);
    game.restart(7);
    expect(container.querySelector<HTMLElement>(".ludo-setup")!.hidden).toBe(false);
    game.destroy();
    container.remove();
  });

  it("clears its bot timer on destroy", () => {
    const { container, ctx, game } = mount();
    start(container);
    container.querySelector<HTMLButtonElement>(".ludo-dice")!.click();
    game.destroy();
    vi.advanceTimersByTime(10000);
    // A surviving timer would keep emitting into a torn-down game.
    expect(ctx.results).toHaveLength(0);
    container.remove();
  });
});
