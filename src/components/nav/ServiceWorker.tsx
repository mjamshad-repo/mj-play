"use client";

import { useEffect } from "react";

/**
 * Registers the service worker in production only — in dev it would serve a
 * stale bundle and make every change look like it did nothing.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration fails on unsupported or locked-down browsers. The app
        // works fine without it; there is nothing useful to tell the player.
      });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
