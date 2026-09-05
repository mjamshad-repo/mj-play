import { Prose } from "@/components/Prose";

export const metadata = {
  title: "Terms of Service",
  description: "The terms for using MJPlayNow.",
};

export default function TermsPage() {
  return (
    <Prose>
      <h1>Terms of Service</h1>
      <p>
        <strong>Last updated 6 September 2026.</strong>
      </p>
      <h2>Using MJPlayNow</h2>
      <p>
        The games are free to play. You may use them for personal enjoyment. Please do not
        attempt to disrupt the service for other players.
      </p>
      <h2>Your account</h2>
      <p>
        You are responsible for the display name you choose. We may remove names that are
        abusive, impersonate someone else, or are chosen to harass another player.
      </p>
      <h2>Scores and leaderboards</h2>
      <p>
        Submitted scores are validated. Scores that could not have come from real play are
        rejected, and accounts that repeatedly submit fabricated scores may be removed
        from the leaderboards.
      </p>
      <h2>Availability</h2>
      <p>
        The service is provided as-is. We may change or discontinue games, and we do not
        guarantee uninterrupted availability.
      </p>
      <h2>Changes</h2>
      <p>
        We may update these terms. Continuing to use MJPlayNow after a change means you
        accept the updated terms.
      </p>
    </Prose>
  );
}
