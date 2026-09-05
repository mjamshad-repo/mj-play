import type { CapacitorConfig } from "@capacitor/cli";

/**
 * CR-16 — the Android shell.
 *
 * webDir points at the static export from `npm run build:static`, so the app
 * ships the same bundle the website serves. Run `npm run android:sync` after a
 * build to copy it into the native project.
 */
const config: CapacitorConfig = {
  appId: "com.mjplaynow.app",
  appName: "MJPlayNow",
  webDir: "out",
  android: {
    // Games are rendered with canvas and CSS transforms; the default mixed
    // content and debugging settings are left off for release safety.
    allowMixedContent: false,
    captureInput: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: "#120e1e",
      androidSplashResourceName: "splash",
      showSpinner: false,
      // The promise is "play in under two seconds", so the splash must never
      // become the reason the app feels slow.
      launchAutoHide: true,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#120e1e",
    },
  },
};

export default config;
