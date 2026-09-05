# Android

The Android app is a Capacitor shell around the static export, so it ships the
same code the website serves.

## Build

```bash
npm run android:sync   # build:static + cap sync android
npm run android:open   # opens the project in Android Studio
```

`android:sync` regenerates `out/` and copies it into
`android/app/src/main/assets/public`. Run it after any web change — the native
project does not pick up edits on its own.

Regenerate launcher icons and the splash after changing the mark:

```bash
npm run android:assets
```

## What the shell adds

- **Hardware back button.** Capacitor's default is to exit the app, which
  mid-game costs the player their round. Back leaves a game for the catalogue,
  walks history elsewhere, and needs two presses to exit from a tab root. The
  decision itself lives in `src/components/nav/backRouting.ts` and is unit
  tested without Capacitor.
- **Status bar** follows the app theme, including the unstamped system default.
- **Splash** hides on a real interactive signal rather than a fixed delay.
- **Offline play** comes from the service worker plus the bundled assets, so a
  cached game starts with no connection.

## Requirements not available in this checkout

Building an APK or AAB needs the Android SDK and a configured
`ANDROID_HOME`/`local.properties`. Neither is present here, so the Gradle build
has not been run and no APK has been produced. Everything above is the project
configuration and the web-side integration.

## Native integrations (CR-17)

- **Haptics** use the taptic engine natively and fall back to the Vibration API
  on the web.
- **Share** goes through the Capacitor plugin on Android: inside a WebView the
  Web Share API is unreliable, and the native sheet is the one users recognise.
- **App state.** Android does not reliably fire `visibilitychange` in a WebView
  when the app is backgrounded, so the game host listens for the native
  `appStateChange` event as well. Backgrounding pauses the running game.
- **Push notifications** cover the daily puzzle reset and your turn in online
  Ludo. Permission is requested at the moment the player enables a topic, never
  on first launch — a prompt before there is any reason to want notifications is
  the fastest route to a permanent denial. Both topics default to off.

### Push setup still required

Push needs a Firebase project and `android/app/google-services.json`, plus the
Google Services Gradle plugin. Neither is present in this checkout, so the
registration path has not been exercised against a real device — on the web it
correctly reports `unsupported`.
