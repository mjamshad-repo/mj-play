"use client";

import { useEffect } from "react";
import { trackAppOpen } from "@/lib/analytics";
import { installGlobalErrorHandlers } from "@/lib/analytics/errors";
import { isNative } from "@/lib/platform/native";

/**
 * Installs the global error handlers and records the session opening.
 *
 * Both are inert until a sink is configured, so the app ships with nothing
 * being sent anywhere.
 */
export function Observability() {
  useEffect(() => {
    const remove = installGlobalErrorHandlers();
    trackAppOpen(isNative());
    return remove;
  }, []);

  return null;
}
