import Link from "next/link";

/**
 * Content pages sit outside the tabbed shell: they are read, linked to and
 * indexed, not navigated between with a thumb.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5">
      <header className="py-6">
        <Link href="/" className="font-display text-lg font-extrabold tracking-tight">
          MJPlayNow
        </Link>
      </header>
      <main className="flex-1 pb-10">{children}</main>
      <footer className="border-line text-ink-faint flex flex-wrap gap-x-4 gap-y-2 border-t py-6 text-sm">
        <Link href="/about">About</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <span className="ml-auto">© 2026 MJPlayNow</span>
      </footer>
    </div>
  );
}
