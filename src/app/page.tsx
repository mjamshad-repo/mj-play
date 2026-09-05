import { getBuildTarget } from "@/lib/build-target";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="text-3xl font-bold tracking-tight">MJPlayNow</h1>
      <p className="opacity-70">
        Scaffold only. The app shell and bottom tab bar land in CR-03.
      </p>
      <p className="font-mono text-xs opacity-50" data-testid="build-target">
        build target: {getBuildTarget()}
      </p>
    </main>
  );
}
