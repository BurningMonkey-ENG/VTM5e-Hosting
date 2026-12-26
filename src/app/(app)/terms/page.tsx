import type { Metadata } from "next";
import Link from "next/link";

import { Contact, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { lastChange } from "@/components/legal/policy-changes";

export const metadata: Metadata = { title: "Terms" };

export default function Page() {
  return (
    <LegalPage title="Terms" updated={lastChange("terms").date}>
      <LegalSection title="What this is">
        <p>
          V5 table is a free, non-commercial fan app for playing Vampire: The Masquerade 5th Edition. “We”
          on this page means V5 table. By creating an account you accept these terms. The{" "}
          <Link href="/privacy">privacy policy</Link> says what we store about you.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <ul>
          <li>You need to be 16 or older.</li>
          <li>Use an email address that is yours, and keep your password to yourself.</li>
          <li>
            You can delete your account at any time on the <Link href="/account">account page</Link>.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="What you write">
        <p>
          Your characters and chronicles stay yours. You only allow us to store them and show them to the people in your
          chronicles, for as long as they are in the app.
        </p>
        <p>Please don’t use the app to:</p>
        <ul>
          <li>harass, threaten or impersonate anyone, or share anything illegal;</li>
          <li>post private facts about real people;</li>
          <li>copy in text from the rulebooks, or other work you have no right to share;</li>
          <li>break in, get around the access rules, or overload the app.</li>
        </ul>
        <p>We can remove content or accounts that do this.</p>
      </LegalSection>

      <LegalSection title="At the table">
        <p>
          The Storyteller decides who is in a chronicle, approves its characters and can delete it at any
          time, with its rolls. Your own characters then become drafts. They can also archive it, which keeps it readable. You can leave a chronicle at any time. Rolls from approved characters are saved, and nobody can edit
          them.
        </p>
      </LegalSection>

      <LegalSection title="No guarantees">
        <p>
          This is a hobby project on free hosting. It can have bugs, go offline, lose data, change or stop. Keep your own
          copy of anything you would hate to lose. As far as the law allows, we offer the app as it is and are not liable
          for damage from using it. Rights that the law gives you and that cannot be waived stay as they are.
        </p>
      </LegalSection>

      <LegalSection title="Vampire: The Masquerade">
        <p>
          The game belongs to Paradox Interactive. This app is not official. It follows the{" "}
          <a href="https://www.paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement">
            Dark Pack terms
          </a>{" "}
          for fan content.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          When these terms change, the app shows a notice with what is new after you log in. If you don’t agree with a
          change, you can delete your account.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <Contact />
      </LegalSection>
    </LegalPage>
  );
}
