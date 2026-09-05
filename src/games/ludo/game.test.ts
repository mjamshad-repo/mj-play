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
  container
    .querySelector<HTMLButtonElement>(".ludo-start:not(.ludo-start-online)")!
    .click();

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

describe("online mode", () => {
  it("offers hosting and joining from the setup panel", () => {
    const { container, game } = mount();
    expect(container.querySelector('[data-testid="ludo-host"]')).not.toBeNull();
    expect(container.querySelector<HTMLInputElement>(".ludo-code")).not.toBeNull();
    game.destroy();
    container.remove();
  });

  it("rejects a malformed room code instead of joining", () => {
    const { container, game } = mount();
    const input = container.querySelector<HTMLInputElement>(".ludo-code")!;
    input.value = "AEIOU";
    const join = [...container.querySelectorAll<HTMLButtonElement>(".ludo-choice")].find(
      (b) => b.textContent === "Join",
    )!;
    join.click();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    // The setup panel must still be open: nothing was joined.
    expect(container.querySelector<HTMLElement>(".ludo-setup")!.hidden).toBe(false);
    game.destroy();
    container.remove();
  });

  it("hosting shows a shareable room code and the seat count", () => {
    const { container, game } = mount();
    container.querySelector<HTMLButtonElement>('[data-testid="ludo-host"]')!.click();
    const banner = container.querySelector<HTMLElement>(".ludo-code-banner")!;
    expect(banner.hidden).toBe(false);
    expect(banner.textContent).toMatch(
      /Room code [BCDFGHJKLMNPQRSTVWXYZ23456789]{6} — 1 of 4 here/,
    );
    game.destroy();
    container.remove();
  });

  it("hides the start control until a second player has joined", () => {
    const { container, game } = mount();
    container.querySelector<HTMLButtonElement>('[data-testid="ludo-host"]')!.click();
    const start = container.querySelector<HTMLElement>(
      '[data-testid="ludo-online-start"]',
    )!;
    // Starting alone is not a game; the rules refuse a single player anyway.
    expect(start.hidden).toBe(true);
    game.destroy();
    container.remove();
  });

  it("tells a guest they are waiting on the host", () => {
    const { container, game } = mount();
    const input = container.querySelector<HTMLInputElement>(".ludo-code")!;
    input.value = "BCDFGH";
    [...container.querySelectorAll<HTMLButtonElement>(".ludo-choice")]
      .find((b) => b.textContent === "Join")!
      .click();
    expect(
      container.querySelector<HTMLElement>('[data-testid="ludo-online-start"]')!.hidden,
    ).toBe(true);
    game.destroy();
    container.remove();
  });

  it("restarting leaves the online session and returns to setup", () => {
    const { container, game } = mount();
    container.querySelector<HTMLButtonElement>('[data-testid="ludo-host"]')!.click();
    game.restart(5);
    expect(container.querySelector<HTMLElement>(".ludo-setup")!.hidden).toBe(false);
    expect(container.querySelector<HTMLElement>(".ludo-code-banner")!.hidden).toBe(true);
    game.destroy();
    container.remove();
  });

  it("tears down its polling timer on destroy", () => {
    const { container, ctx, game } = mount();
    container.querySelector<HTMLButtonElement>('[data-testid="ludo-host"]')!.click();
    game.destroy();
    vi.advanceTimersByTime(30_000);
    // A surviving interval would keep dispatching into a closed room.
    expect(ctx.results).toHaveLength(0);
    container.remove();
  });
});
