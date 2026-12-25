import type { Metadata } from "next";
import Link from "next/link";

import { Contact, LegalPage, LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

/** Says what the app really stores. A change to the stored data, the cookies or the hosts changes this page too. */
export default function Page() {
  return (
    <LegalPage title="Privacy policy" updated="25 December 2026">
      <LegalSection title="In short">
        <ul>
          <li>We ask for a username, an email and a password. Nothing else about you.</li>
          <li>There are no ads, no tracking and no analytics, and we never sell data.</li>
          <li>
            You can delete your account yourself on the <Link href="/account">account page</Link>.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Who runs this">
        <p>
          V5 table is a free, non-commercial fan project. “We” on this page means V5 table, which decides how your data
          is used. How to reach us is at the end of this page.
        </p>
      </LegalSection>

      <LegalSection title="What we store, and why">
        <ul>
          <li>
            <strong>Email:</strong> to verify your account, log you in and reset your password. Other users never see
            it.
          </li>
          <li>
            <strong>Password:</strong> only as a scrambled code (a hash) that cannot be read back.
          </li>
          <li>
            <strong>Username:</strong> so the people in your chronicles know who you are.
          </li>
          <li>
            <strong>Logins:</strong> when you signed up and logged in, and the IP address and browser of each open
            login. They keep you logged in and help stop abuse.
          </li>
          <li>
            <strong>What you make:</strong> your characters, the chronicles you run or join, and the rolls from approved
            characters. This is the app itself. When you import a sheet, your browser reads the file. We get
            only the character in it, not the file.
          </li>
          <li>
            <strong>Messages to us:</strong> what you write in the contact form, your email address and, if you are
            logged in, your username. We use them to answer you.
          </li>
        </ul>
        <p>
          Nobody has to give us this data, but without an email, username and password there is no account. The{" "}
          <Link href="/roller">dice tray</Link> works without one, and its rolls are not stored.
        </p>
        <p>
          Please keep real names, health details and other private facts about real people out of your characters. The
          app does not need them.
        </p>
        <p>
          Where the GDPR applies, we use this data because we need it to give you the app you signed up for, and for our
          legitimate interest in keeping the app safe.
        </p>
      </LegalSection>

      <LegalSection title="Who can see it">
        <ul>
          <li>
            <strong>Everyone in your chronicle:</strong> your username, and the rolls made there with the character’s
            name and the traits used.
          </li>
          <li>
            <strong>Your Storyteller:</strong> also the full sheet of every character you send to their chronicle,
            including its story. They can write notes on that sheet, which only they can see in the app.
          </li>
          <li>
            <strong>Us:</strong> we can open the database to fix problems or answer your request. We cannot see
            passwords.
          </li>
          <li>
            <strong>Companies that run the app for us:</strong> <a href="https://supabase.com/privacy">Supabase</a>{" "}
            (accounts and database, stored in Frankfurt, Germany),{" "}
            <a href="https://vercel.com/legal/privacy-policy">Vercel</a> (the website),{" "}
            <a href="https://policies.google.com/privacy">Google</a> (the Gmail mailbox that gets contact messages), and
            the email service that sends our account emails. They also work from other countries, such as the United States, so some data can be
            handled there.
          </li>
        </ul>
        <p>We share data with nobody else, unless the law makes us.</p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <ul>
          <li>Your account and what you make: until you delete it. We don’t delete accounts for being unused.</li>
          <li>The IP address and browser of a login: until that login ends.</li>
          <li>Characters left in someone else’s chronicle: until its Storyteller removes them or the chronicle.</li>
          <li>Contact messages: for as long as we need them to deal with your question.</li>
          <li>Technical logs at Supabase and Vercel, which can hold IP addresses: about a day.</li>
        </ul>
      </LegalSection>

      <LegalSection title="When you delete your account">
        <p>
          Ask for it on the <Link href="/account">account page</Link>. We email you a link, and you confirm with your
          username and password. Then it happens right away and cannot be undone. It removes your email, username,
          password, logins and drafts, and the chronicles you run with all their rolls.
        </p>
        <p>
          A character in someone else’s chronicle stays there, because it is part of that table’s game. Its sheet, with
          its story, and its rolls stay with the Storyteller, but no longer say who the player was. The same goes when
          you take an approved character back to draft or leave the chronicle: the Storyteller keeps a copy of the sheet
          as it was at that moment, also if you delete your own. Nothing you write later is in that copy.
        </p>
        <p>
          The Storyteller can remove these characters. If a sheet holds something personal that has to go, write to us.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>We only use cookies that the app needs, so there is no cookie banner:</p>
        <ul>
          <li>Login cookies keep you logged in. They go when you log out.</li>
          <li>After you sign up, one cookie remembers for a day which page to open once your email is verified.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can see and change your characters in the app at any time. Under privacy laws such as the GDPR, you can also
          ask us which data we hold about you, get a copy of it, have it corrected or deleted, or object to how we use
          it. Write to us and we will answer within a month.
        </p>
        <p>
          If you are not happy with our answer, you can complain to the privacy authority of your country.
        </p>
      </LegalSection>

      <LegalSection title="Age">
        <p>You need to be 16 or older to have an account. If we learn that someone is younger, we delete the account.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          When this policy changes, the date at the top changes too.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <Contact />
      </LegalSection>
    </LegalPage>
  );
}
