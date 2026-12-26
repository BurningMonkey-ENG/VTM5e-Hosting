import type { Metadata } from "next";
import Link from "next/link";

import { Contact, LegalItem, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { lastChange } from "@/components/legal/policy-changes";

export const metadata: Metadata = { title: "Privacy policy" };

/**
 * Says what the app really stores. A change to the stored data, the cookies or the hosts changes this page too,
 * and adds a line to policy-changes.ts, which tells everyone with an account.
 */
export default function Page() {
  return (
    <LegalPage title="Privacy policy" updated={lastChange("privacy").date}>
      <LegalSection title="In short">
        <p>
          V5 table is a free, non-commercial fan project. “We” on this page means V5 table, which decides how your data
          is used. This page goes through each kind of data: why we need it, who sees it, how long it stays, and what
          you risk by giving it.
        </p>
        <ul>
          <li>We ask for a username, an email and a password. Nothing else about you.</li>
          <li>There are no ads, no tracking and no analytics, and we never sell data.</li>
          <li>
            You can <a href="#download">download your data</a> and delete your account yourself.
          </li>
        </ul>
        <p>
          <strong>Last change:</strong> {lastChange("privacy").text}
        </p>
      </LegalSection>

      <LegalSection title="Contact info">
        <LegalItem title="Email">
          <p>
            You need one for an account. We use it to verify the account, log you in, reset your password and confirm
            that you want to delete the account. Other users never see it. It stays until you delete your account.
          </p>
          <p>
            <strong>The risk:</strong> an email address can lead back to you. An alias works just as well here, as long
            as its mail reaches you.
          </p>
        </LegalItem>
        <LegalItem title="Messages to us">
          <p>
            The contact form sends us what you write, your email address and, if you are logged in, your username. We
            use them to answer you, and keep them for as long as we need them to deal with your question.
          </p>
          <p>
            <strong>The risk:</strong> your message ends up in a Gmail mailbox, so leave out anything we don’t need to
            know.
          </p>
        </LegalItem>
      </LegalSection>

      <LegalSection title="Identifiers">
        <LegalItem title="Username">
          <p>
            Everyone at your tables sees it, so they know who you are. It stays until you delete your account.
          </p>
          <p>
            <strong>The risk:</strong> people can recognise a name you also use elsewhere. Pick a new one if you mind
            that.
          </p>
        </LegalItem>
        <LegalItem title="Password">
          <p>
            We store it only as a scrambled code (a hash) that cannot be read back. Nobody can see it, and that includes
            us.
          </p>
          <p>
            <strong>The risk:</strong> if you use the same password on another site and that site leaks it, someone can
            log in here too. Use one that you use nowhere else.
          </p>
        </LegalItem>
        <LegalItem title="IP address, browser and login times">
          <p>
            We store when you signed up and logged in, and the IP address and browser of each open login. They keep you
            logged in and help stop abuse. The IP address and browser go when that login ends. The companies that run
            the app also keep technical logs of visits, with IP addresses, for about a day.
          </p>
          <p>
            <strong>The risk:</strong> an IP address shows roughly where you are. A VPN hides yours.
          </p>
        </LegalItem>
      </LegalSection>

      <LegalSection title="What you make">
        <LegalItem title="Characters">
          <p>
            A draft is yours alone. Once you send a character to a chronicle, its Storyteller sees the full sheet,
            including the story, the log of its XP and every later change. They can write notes on that sheet, which only
            they can read in the app.
          </p>
          <p>
            When you import a sheet, your browser reads the file. We get only the character in it, not the file.
          </p>
          <p>
            When you take an approved character back to draft or leave its table, the Storyteller keeps a copy of
            the sheet as it was at that moment, also if you delete your own. Nothing you write later is in that copy. You
            can ask for the copy to be removed, on the page of your own character. The Storyteller decides, and after 30
            days without an answer the app removes it.
          </p>
          <p>
            <strong>The risk:</strong> you cannot take back what your Storyteller has already seen. Keep real names,
            health details and other private facts about real people out of your characters. The app does not need them.
          </p>
        </LegalItem>
        <LegalItem title="Chronicles and rolls">
          <p>
            We store the chronicles and tables you run or join, and the rolls from approved characters. Everyone at the table
            sees those rolls, with the character’s name and the traits used. Rolls in the{" "}
            <Link href="/roller">dice tray</Link> are not stored, and it works without an account.
          </p>
        </LegalItem>
        <p>
          All of this stays until you delete it, or until the Storyteller removes the character or the chronicle. We
          don’t delete accounts for being unused. We can open the database to fix problems or answer your request.
        </p>
      </LegalSection>

      <LegalSection title="Browsing" id="cookies">
        <p>
          We don’t follow what you do, here or on other sites. The app only sets cookies for logging in and signing up, so the
          cookie notice informs you and does not ask you to choose:
        </p>
        <ul>
          <li>
            Login cookies keep you logged in. They go when you log out or close your browser. If you tick “Keep me logged
            in”, they stay for up to 400 days, and one more cookie remembers that choice.
          </li>
          <li>After you sign up, one cookie remembers for a day which page to open once your email is verified.</li>
          <li>
            When you close the cookie notice, your browser remembers that in its own storage. It is not sent to us.
          </li>
        </ul>
        <p>
          You can clear all of this in your browser at any time. That logs you out and brings the notice back.
        </p>
      </LegalSection>

      <LegalSection title="Downloading your data" id="download">
        <p>
          The <Link href="/account">account page</Link> gives you a .zip file with your account, logins, characters with
          their XP log, rolls, the tables you joined, and the chronicles you run with your notes. Other programs can
          read it, and each character is also in it as a spreadsheet. You can download one character from its own page,
          and import it here again.
        </p>
        <p>
          <strong>What is not in it:</strong>
        </p>
        <ul>
          <li>Your password, because we only have a code of it.</li>
          <li>What others at your tables made, such as their usernames, characters and rolls.</li>
          <li>
            The text of notes a Storyteller wrote about your characters, and difficulties they hid. They are private to
            that Storyteller. The file does say which of your characters have notes.
          </li>
          <li>The sheet and XP log in a copy that a Storyteller kept. The file only says that there is a copy.</li>
          <li>Your messages to us, and the technical logs of the companies that run the app.</li>
        </ul>
        <p>You can still ask us about any of these. We then weigh your request against the privacy of the others.</p>
        <p>
          <strong>The risk:</strong> the file has your email and IP addresses in it. We don’t keep a copy of it, so
          store it somewhere safe.
        </p>
      </LegalSection>

      <LegalSection title="What a deleted account leaves behind">
        <p>
          <strong>What goes, right away:</strong> your email (with one exception below), username, password, logins and drafts, and the chronicles
          you run with all their rolls. Nobody can bring them back.
        </p>
        <p>
          <strong>What stays:</strong> your characters in someone else’s chronicle, and the copies a Storyteller kept,
          because they are part of that table’s game. We remove the link to you, so a sheet and its rolls are only about
          the character, and the app can no longer tell whose it was. They are deleted with the chronicle, or earlier if the
          Storyteller removes the character. You can ask for that when you delete your account. The Storyteller decides,
          and after 30 days without an answer the app removes the character.
        </p>
        <p>
          <strong>If you ask for that,</strong> we keep your email address, with the characters it is about, until we
          have told you the answer, and for 31 days at most. The Storyteller cannot see it. Until then we could still
          tell that those characters were yours. The email goes out through Gmail, where a copy stays in our sent mail
          until we clear it. If you don’t ask, we keep no address.
        </p>
        <p>
          <strong>The risk:</strong> we cannot see whether you wrote something about yourself in a character’s name or
          story. If you did, ask your Storyteller to send the character back to you before you delete your account, or
          write to us with its name and chronicle.
        </p>
      </LegalSection>

      <LegalSection title="Services we use">
        <p>These companies run parts of the app for us, and handle the data for that:</p>
        <ul>
          <li>
            <a href="https://supabase.com/privacy">Supabase</a>: accounts and database, stored in Frankfurt, Germany.
          </li>
          <li>
            <a href="https://vercel.com/legal/privacy-policy">Vercel</a>: the website.
          </li>
          <li>
            <a href="https://policies.google.com/privacy">Google</a>: the Gmail mailbox that gets contact messages, and sends the answer about a character after you delete your
            account.
          </li>
          <li>An email service: sends our account emails.</li>
        </ul>
        <p>
          They also work from other countries, such as the United States, so some data can be handled there. We share
          data with nobody else, unless the law makes us.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can see and change your characters in the app at any time, and{" "}
          <a href="#download">download your data</a>. Under privacy laws such as the GDPR, you can
          also ask us which data we hold about you, get a copy of it, have it corrected or deleted, or object to how we
          use it. Write to us and we will answer within a month. If you are not happy with our answer, you can complain
          to the privacy authority of your country.
        </p>
        <p>
          Nobody has to give us data, but without an email, username and password there is no account. Where the GDPR
          applies, we use the data because we need it to give you the app you signed up for, and for our legitimate
          interest in keeping the app safe.
        </p>
        <p>
          You need to be 16 or older to have an account. If we learn that someone is younger, we delete the account.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <Contact />
        <p>
          When this policy changes in a way that matters to you, the app shows a notice with what is new after you log
          in. To do that, we store which version you have seen.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
