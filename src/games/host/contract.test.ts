import { describe, expect, it } from "vitest";
import { createTapGame } from "../__fixtures__/tapGame";
import { assertGameContract, createTestContext } from "./contract";

describe("game contract", () => {
  it("a sample game satisfies it with no host changes", async () => {
    await assertGameContract(createTapGame);
  });

  it("reports score and a result through the context only", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const ctx = createTestContext();
    const game = createTapGame();
    await game.init(container, ctx);

    const button = container.querySelector("button")!;
    for (let i = 0; i < 10; i++) button.click();

    expect(ctx.scores.length).toBeGreaterThan(0);
    expect(ctx.results).toHaveLength(1);
    expect(ctx.results[0]!.reason).toBe("finished");
    expect(ctx.sounds).toContain("tap");
    game.destroy();
    container.remove();
  });

  it("ignores input while paused", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const ctx = createTestContext();
    const game = createTapGame();
    await game.init(container, ctx);
    game.pause();

    container.querySelector("button")!.click();
    expect(ctx.scores).toHaveLength(0);

    game.resume();
    container.querySelector("button")!.click();
    expect(ctx.scores).toHaveLength(1);
    game.destroy();
    container.remove();
  });

  it("produces identical play from identical seeds", async () => {
    const run = async () => {
      const container = document.createElement("div");
      document.body.appendChild(container);
      const ctx = createTestContext({ seed: 4242 });
      const game = createTapGame();
      await game.init(container, ctx);
      for (let i = 0; i < 4; i++) container.querySelector("button")!.click();
      game.destroy();
      container.remove();
      return ctx.scores;
    };
    expect(await run()).toEqual(await run());
  });
});
