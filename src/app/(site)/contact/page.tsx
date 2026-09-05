import { Prose } from "@/components/Prose";

export const metadata = {
  title: "Contact",
  description: "How to reach MJPlayNow about a bug, a request or a privacy question.",
};

export default function ContactPage() {
  return (
    <Prose>
      <h1>Contact</h1>
      <p>
        For bugs, game requests, or anything about your data, email{" "}
        <a href="mailto:hello@mjplaynow.com">hello@mjplaynow.com</a>.
      </p>
      <h2>Reporting a bug</h2>
      <p>
        It helps enormously to know which game, what you did, and what happened instead.
        If it is a scoring or leaderboard problem, roughly when it happened is useful too.
      </p>
      <h2>Data requests</h2>
      <p>
        To get a copy of your data or have it deleted, email from the address on your
        account, or include your friend code if you play anonymously. Deletion removes
        your profile, scores and daily results.
      </p>
    </Prose>
  );
}
