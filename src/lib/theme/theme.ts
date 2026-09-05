export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "mjplay.theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Applies the preference to <html>. "system" removes the attribute entirely so
 * the prefers-color-scheme rules in globals.css take over — that unstamped state
 * is what most viewers actually see.
 */
export function applyTheme(preference: ThemePreference): void {
  const root = document.documentElement;
  if (preference === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", preference);
  }
}

/**
 * Runs before first paint to stop a light-then-dark flash. Stringified into a
 * blocking inline script, so it must stay dependency-free and self-contained.
 */
export const themeBootstrapScript = `
(function(){
  try {
    var t = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    if (t === "light" || t === "dark") {
      document.documentElement.setAttribute("data-theme", t);
    }
  } catch (e) {}
})();
`.trim();
