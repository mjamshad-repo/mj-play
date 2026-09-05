import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  // The gradient is the app's one loud move; it lives on the primary CTA only,
  // and only the text-safe two-stop gradient is allowed under a label.
  primary:
    "text-cta-ink shadow-md [background-image:var(--gradient-cta)] hover:brightness-110 active:brightness-95",
  secondary:
    "bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-sunken",
  ghost: "text-ink-soft hover:bg-surface-sunken hover:text-ink",
  danger: "bg-danger text-white hover:brightness-110",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm rounded-lg gap-1.5",
  // 44px minimum on md/lg: the tap-target floor for a thumb-driven app.
  md: "h-11 px-5 text-[0.95rem] rounded-xl gap-2",
  lg: "h-14 px-7 text-base rounded-2xl gap-2.5",
};

/**
 * Deliberately kept out of the "use client" Button module so server components
 * can style a Link as a button. Nesting an <a> inside a <button> is invalid and
 * breaks keyboard activation, so sharing classes is the only correct route.
 */
export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    "inline-flex items-center justify-center font-semibold transition",
    "disabled:pointer-events-none disabled:opacity-45",
    VARIANTS[variant],
    SIZES[size],
    fullWidth && "w-full",
    className,
  );
}
