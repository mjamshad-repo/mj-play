/**
 * Joins class names, dropping falsy values. Intentionally not clsx+tailwind-merge:
 * the primitives below never take conflicting class inputs, so the extra
 * dependency and its runtime cost would buy nothing.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
