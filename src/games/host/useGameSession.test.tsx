import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createTapGame } from "../__fixtures__/tapGame";
import type { ScoreKind } from "../types";
import { useGameSession } from "./useGameSession";

const load = async () => ({ createGame: createTapGame });

function Harness({
  scoreKind = { type: "high" } as ScoreKind,
}: {
  scoreKind?: ScoreKind;
}) {
  const s = useGameSession({ gameId: "tap", scoreKind, load });
  return (
    <div>
      <span data-testid="status">{s.status}</span>
      <span data-testid="score">{s.score}</span>
      <span data-testid="best">{s.best ?? "none"}</span>
      <span data-testid="duration">{s.result?.durationMs ?? ""}</span>
      <button onClick={s.pause}>pause</button>
      <button onClick={s.resume}>resume</button>
      <button onClick={s.restart}>restart</button>
      <div ref={s.containerRef} data-testid="container" />
    </div>
  );
}

async function playing() {
  await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("playing"));
}

describe("useGameSession", () => {
  it("mounts the game and reaches the playing state", async () => {
    render(<Harness />);
    await playing();
    expect(screen.getByTestId("container").querySelector("button")).not.toBeNull();
  });

  it("mirrors the game's score into the HUD", async () => {
    render(<Harness />);
    await playing();
    const tap = screen.getByTestId("container").querySelector("button")!;
    await act(async () => {
      tap.click();
    });
    expect(Number(screen.getByTestId("score").textContent)).toBeGreaterThan(0);
  });

  it("pauses when the tab is backgrounded", async () => {
    render(<Harness />);
    await playing();
    await act(async () => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByTestId("status")).toHaveTextContent("paused");
    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      configurable: true,
    });
  });

  it("records a best score once the round ends", async () => {
    render(<Harness />);
    await playing();
    const tap = screen.getByTestId("container").querySelector("button")!;
    await act(async () => {
      for (let i = 0; i < 12; i++) tap.click();
    });
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("over"));
    expect(screen.getByTestId("best")).not.toHaveTextContent("none");
  });

  it("excludes paused time from the reported duration", async () => {
    render(<Harness />);
    await playing();
    const container = screen.getByTestId("container");

    await act(async () => {
      screen.getByText("pause").click();
    });
    // Paused wall-clock time must not be counted as play time.
    await new Promise((r) => setTimeout(r, 60));
    await act(async () => {
      screen.getByText("resume").click();
    });
    await act(async () => {
      const tap = container.querySelector("button")!;
      for (let i = 0; i < 12; i++) tap.click();
    });

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("over"));
    expect(Number(screen.getByTestId("duration").textContent)).toBeLessThan(60);
  });

  it("clears the score when restarted", async () => {
    render(<Harness />);
    await playing();
    const tap = screen.getByTestId("container").querySelector("button")!;
    await act(async () => {
      tap.click();
    });
    await act(async () => {
      screen.getByText("restart").click();
    });
    expect(screen.getByTestId("score")).toHaveTextContent("0");
    expect(screen.getByTestId("status")).toHaveTextContent("playing");
  });
});
