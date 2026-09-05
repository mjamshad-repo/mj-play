import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

// jsdom implements neither of these, and the host queries both on mount.
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

afterEach(() => {
  cleanup();
  // Node 25 exposes its own experimental localStorage that shadows jsdom's and
  // has no clear(); fall back to removing the app's namespaced keys.
  try {
    if (typeof localStorage.clear === "function") {
      localStorage.clear();
    } else {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key) localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage unavailable in this environment; nothing to reset.
  }
});
