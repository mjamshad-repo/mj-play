import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MJPlayNow",
  description: "Tap. Play. Done. Instant mini-games in your browser.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The app shell is a fixed, thumb-reachable layout (CR-03); pinch-zooming it
  // fights the bottom tab bar rather than helping.
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
