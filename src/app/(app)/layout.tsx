import { BottomTabBar } from "@/components/nav/BottomTabBar";

/**
 * The tabbed shell. Games render outside this group so a running game gets the
 * full screen with no navigation chrome competing for thumb space.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* pb-16 clears the fixed tab bar; the safe-area inset is on the bar itself. */}
      <div className="mx-auto min-h-dvh max-w-lg pb-16">{children}</div>
      <BottomTabBar />
    </>
  );
}
