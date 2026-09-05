import { Prose } from "@/components/Prose";

export const metadata = {
  title: "Privacy Policy",
  description: "What MJPlayNow collects, what it does not, and how to remove it.",
};

export default function PrivacyPage() {
  return (
    <Prose>
      <h1>Privacy Policy</h1>
      <p>
        <strong>Last updated 6 September 2026.</strong>
      </p>
      <h2>The short version</h2>
      <p>
        If you never sign in, nothing you do leaves your device. Scores, streaks and
        settings are stored locally in your browser or app and are never sent anywhere.
      </p>
      <h2>If you sign in</h2>
      <p>Signing in is optional. When you do, we store:</p>
      <ul>
        <li>A display name you choose, and a generated friend code</li>
        <li>Your scores, the games they belong to, and how long each round lasted</li>
        <li>Your daily puzzle results and streak</li>
        <li>Your email address or Google account identifier, used only to sign you in</li>
      </ul>
      <p>
        We do not collect your contacts, location, advertising identifier, or anything
        about you outside this app.
      </p>
      <h2>Analytics and errors</h2>
      <p>
        Where product analytics or error reporting are enabled, events carry only gameplay
        facts such as which game was played and for how long. Personal fields are rejected
        before sending, and error reports have query strings stripped so shared links
        cannot leak through them.
      </p>
      <h2>Sharing</h2>
      <p>
        We do not sell your data and do not share it with third parties for advertising.
        Leaderboards show your display name and score to other players, which is the point
        of a leaderboard.
      </p>
      <h2>Deleting your data</h2>
      <p>
        Email <a href="mailto:hello@mjplaynow.com">hello@mjplaynow.com</a> and we will
        delete your profile, scores and daily results. Clearing site data or uninstalling
        the app removes anything stored locally.
      </p>
      <h2>Children</h2>
      <p>
        The games are suitable for all ages. We do not knowingly collect data from
        children under 13 beyond a display name they choose themselves.
      </p>
    </Prose>
  );
}
