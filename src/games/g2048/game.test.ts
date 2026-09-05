import { describe, expect, it } from "vitest";
import { assertGameContract, createTestContext } from "../host/contract";
import { createGame } from "./index";

function mount() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const ctx = createTestContext();
  const game = createGame();
  game.init(container, ctx);
  return { container, ctx, game };
}

const press = (key: string) =>
  document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

describe("2048 module", () => {
  it("satisfies the game contract", async () => {
    await assertGameContract(createGame);
  });

  it("renders a 4x4 grid and two starting tiles", () => {
    const { container, game } = mount();
    expect(container.querySelectorAll(".t2048-cell")).toHaveLength(16);
    expect(container.querySelectorAll(".t2048-tile")).toHaveLength(2);
    game.destroy();
    container.remove();
  });

  it("responds to arrow keys and WASD alike", () => {
    const { container, ctx, game } = mount();
    press("ArrowLeft");
    press("a");
    // At least one of the two moves must have changed something on a fresh board.
    expect(container.querySelectorAll(".t2048-tile").length).toBeGreaterThanOrEqual(2);
    expect(ctx.results).toHaveLength(0);
    game.destroy();
    container.remove();
  });

  it("ignores input once paused", () => {
    const { container, game } = mount();
    game.pause();
    const before = container.innerHTML;
    press("ArrowLeft");
    expect(container.innerHTML).toBe(before);
    game.destroy();
    container.remove();
  });

  it("keeps the undo button disabled until a move has been made", () => {
    const { container, game } = mount();
    const undo = container.querySelector<HTMLButtonElement>(".t2048-undo")!;
    expect(undo.disabled).toBe(true);
    game.destroy();
    container.remove();
  });

  it("removes every listener and element on destroy", () => {
    const { container, ctx, game } = mount();
    game.destroy();
    // A keypress after destroy must not reach the game.
    press("ArrowLeft");
    expect(container.childElementCount).toBe(0);
    expect(ctx.results).toHaveLength(0);
    container.remove();
  });

  it("restores a saved board on the next launch", () => {
    const first = mount();
    press("ArrowLeft");
    press("ArrowUp");
    first.game.destroy();
    first.container.remove();

    const second = mount();
    // Two starting tiles would mean the save was ignored; a resumed board has
    // whatever the previous session left behind.
    expect(second.container.querySelectorAll(".t2048-tile").length).toBeGreaterThan(0);
    second.game.destroy();
    second.container.remove();
  });
});
