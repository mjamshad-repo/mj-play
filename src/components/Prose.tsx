import { cn } from "@/lib/cn";

/** Shared typography for the content pages. Kept near 65 characters wide. */
export function Prose({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex max-w-[65ch] flex-col gap-4",
        "[&_h1]:font-display [&_h1]:text-3xl [&_h1]:font-extrabold [&_h1]:tracking-tight",
        "[&_h2]:font-display [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight",
        "[&_p]:text-ink-soft [&_p]:leading-relaxed",
        "[&_li]:text-ink-soft [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5",
        "[&_a]:text-brand [&_a]:font-semibold [&_a]:underline",
        "[&_strong]:text-ink",
        className,
      )}
    >
      {children}
    </div>
  );
}
