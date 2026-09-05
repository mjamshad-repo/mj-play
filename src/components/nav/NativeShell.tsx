"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  applyStatusBar,
  exitApp,
  hideSplash,
  onHardwareBack,
} from "@/lib/platform/native";
import { decideBack } from "./backRouting";

/**
 * Wires the Android hardware back button into in-app navigation.
 *
 * Capacitor's default is to exit the app, which mid-game costs the player their
 * round. Here, back leaves a game for the catalogue, walks the history on any
 * other screen, and only exits from a tab root — and even then only on a second
 * press, so a stray gesture cannot close the app.
 */
export function NativeShell() {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const pathRef = useRef(pathname);
  const exitArmedRef = useRef(false);

  pathRef.current = pathname;

  useEffect(() => {
    void hideSplash();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const attr = document.documentElement.getAttribute("data-theme");
      void applyStatusBar(attr === "dark" || (attr === null && media.matches));
    };
    sync();
    media.addEventListener("change", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      media.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    let cleanup = () => {};
    void (async () => {
      cleanup = await onHardwareBack((canGoBack) => {
        const action = decideBack({
          path: pathRef.current,
          canGoBack,
          exitArmed: exitArmedRef.current,
        });

        if (action === "leave-game") {
          router.push("/games");
        } else if (action === "history-back") {
          router.back();
        } else if (action === "exit") {
          void exitApp();
        } else {
          exitArmedRef.current = true;
          setTimeout(() => {
            exitArmedRef.current = false;
          }, 2000);
        }
      });
    })();
    return () => cleanup();
  }, [router]);

  return null;
}
