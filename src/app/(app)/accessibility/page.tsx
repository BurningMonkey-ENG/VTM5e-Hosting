import type { Metadata } from "next";

import { Contact, LegalPage, LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Accessibility" };

export default function Page() {
  return (
    <LegalPage title="Accessibility" updated="25 December 2026">
      <LegalSection title="Our aim">
        <p>
          Everyone at the table should be able to use V5 table. We aim for level AA of the{" "}
          <a href="https://www.w3.org/TR/WCAG22/">Web Content Accessibility Guidelines (WCAG) 2.2</a>, and we check new
          work against it.
        </p>
      </LegalSection>

      <LegalSection title="What works">
        <ul>
          <li>You can do everything with a keyboard, and you can see where you are.</li>
          <li>Dice, dots and damage boxes have names for screen readers, and new results are announced.</li>
          <li>Text and controls stand out from the background, and no meaning depends on colour alone.</li>
          <li>Pages fit narrow screens and strong zoom without scrolling sideways.</li>
          <li>The dice do not move when your device asks for less motion.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What we know is missing">
        <ul>
          <li>
            We tested with automatic checks, a keyboard and narrow screens, but not yet with a screen reader. Some parts may
            read awkwardly.
          </li>
          <li>The character sheet is long. On a phone with a keyboard or screen reader it takes many steps to cross.</li>
          <li>PDF sheets that you import are made by others, and may not be accessible themselves.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Tell us what gets in your way">
        <p>Say which page it was and what you use, such as a screen reader or a keyboard. We will try to fix it.</p>
        <Contact />
      </LegalSection>

      <LegalSection title="How we checked">
        <p>We checked every page ourselves on 25 December 2026, in Chromium, on phone and computer screen sizes.</p>
      </LegalSection>
    </LegalPage>
  );
}
