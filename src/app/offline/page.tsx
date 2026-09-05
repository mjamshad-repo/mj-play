import Link from "next/link";
import { buttonClasses } from "@/components/ui/buttonStyles";

export const metadata = { title: "Offline" };

/** Served by the service worker when a navigation fails with no cached copy. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <div
        aria-hidden="true"
        className="h-16 w-16 rounded-2xl opacity-90 [background-image:var(--gradient-candy)]"
      />
      <h1 className="font-display text-2xl font-extrabold tracking-tight">
        You&rsquo;re offline
      </h1>
      <p className="text-ink-soft">
        Games you have already opened still work. Everything else needs a connection.
      </p>
      <Link href="/" className={buttonClasses({ size: "lg", className: "mt-2" })}>
        Back to games
      </Link>
    </main>
  );
}
