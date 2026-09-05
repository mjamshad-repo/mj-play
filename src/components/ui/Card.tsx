import { cn } from "@/lib/cn";

export function Card({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "bg-surface border-line rounded-card border p-4 shadow-sm",
        interactive && "hover:border-line-strong transition hover:shadow-md",
        className,
      )}
      {...props}
    />
  );
}
