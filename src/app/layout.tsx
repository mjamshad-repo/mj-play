import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { themeBootstrapScript } from "@/lib/theme/theme";
import { ToastProvider } from "@/components/ui/Toast";
import { ServiceWorker } from "@/components/nav/ServiceWorker";
import { NativeShell } from "@/components/nav/NativeShell";
import { Observability } from "@/components/nav/Observability";
import "./globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["600", "700", "800"],
  display: "swap",
});

const body = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-face",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "MJPlayNow", template: "%s · MJPlayNow" },
  description: "Tap. Play. Done. Instant mini-games — no download, no waiting.",
  applicationName: "MJPlayNow",
  appleWebApp: { capable: true, title: "MJPlayNow", statusBarStyle: "black-translucent" },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://mjplaynow.example"),
  openGraph: {
    type: "website",
    siteName: "MJPlayNow",
    images: [{ url: "/og/home.png", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["/og/home.png"] },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfafc" },
    { media: "(prefers-color-scheme: dark)", color: "#120e1e" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the stored theme before first paint to avoid a light flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
          <ServiceWorker />
          <NativeShell />
          <Observability />
        </ThemeProvider>
      </body>
    </html>
  );
}
