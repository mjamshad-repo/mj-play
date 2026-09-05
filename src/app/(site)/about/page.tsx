import { Prose } from "@/components/Prose";

export const metadata = {
  title: "About",
  description: "What MJPlayNow is and why it works the way it does.",
};

export default function AboutPage() {
  return (
    <Prose>
      <h1>About MJPlayNow</h1>
      <p>
        MJPlayNow is a small collection of games you can finish in a spare minute. Open a
        link, tap a game, and it starts. No download, no account, no waiting.
      </p>
      <h2>How it works</h2>
      <p>
        Everything runs in the browser. The Android app is the same code in a native
        shell, so a game plays identically whether you found it through a link or
        installed it.
      </p>
      <p>
        You never have to sign in. Play anonymously and your scores, streaks and progress
        stay on your device. Signing in is optional and only adds things that need other
        people: global leaderboards, friends, and online Ludo.
      </p>
      <h2>What&rsquo;s here</h2>
      <ul>
        <li>2048, Snake and a flappy-style arcade run</li>
        <li>Ludo for two to four players, against friends or bots</li>
        <li>A daily word puzzle — the same word for everyone, every day</li>
      </ul>
      <h2>Contact</h2>
      <p>
        Requests, bugs and game suggestions are welcome on the{" "}
        <a href="/contact">contact page</a>.
      </p>
    </Prose>
  );
}
