# Development guide

## Run the app locally

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The app starts at `http://localhost:3000`. The dice tray, at `/roller`, works without a database. For accounts and sheets, install Docker and run a local Supabase:

```sh
npx supabase start
```

It creates the tables and prints the values for `.env.local` (see [`.env.example`](../.env.example)). Emails sent locally show up in the mail page it links to.

## Test

```sh
npm test
npm run typecheck
```

The database tests run the real migrations in an in-memory Postgres, so they need no setup.

## Deploy

Vercel hosts the app and fills in the database settings through its Supabase integration. Each production build first applies new files from `supabase/migrations`. Never edit a migration that is already merged: add a new one.

In the Supabase dashboard, under Authentication:

1. **URL Configuration:** set the Site URL to the live address.
2. **Emails, SMTP Settings:** add a mailbox to send from. Without one, only the project's own team gets emails.
3. **Emails, Templates:** paste `supabase/templates/confirmation.html` into "Confirm signup", `recovery.html` into "Reset password", and `delete-account.html` into "Magic link", with the subject "Delete your account". The app uses login links only to confirm deleting an account.

## Contact form

Messages go to a Gmail mailbox, and its address must not appear on the site or in this public repository.

1. In that Google account, turn on 2-Step Verification and create an [app password](https://support.google.com/accounts/answer/185833).
2. In Vercel, under Settings, Environment Variables, add `CONTACT_EMAIL` (the address) and `CONTACT_EMAIL_PASSWORD` (the app password, not the normal one) for Production. Mark both as sensitive.
3. Redeploy. Until then `/contact` says that the form does not work.

The form sends at most 10 messages an hour. Answering from Gmail shows the address to that person.

## Accessibility

The app aims for WCAG 2.2 level AA. The [accessibility page](<../src/app/(app)/accessibility/page.tsx>) says so to the players, so update it when something there stops being true.

- Use `border-edge` around fields and buttons, and `border-line` only between rows. `contrast.test.ts` checks the colours.
- When a button makes itself disappear, move the keyboard focus with `useKeepFocus`.
- For a button that is off for a moment or at a limit, use `aria-disabled` and ignore the press. `disabled` drops the focus.
- A bar that stays in view needs `data-bar="top"` or `data-bar="bottom"`, so it does not cover what has the focus.

## Personal data

The privacy policy ([`src/app/(app)/privacy`](<../src/app/(app)/privacy/page.tsx>)) lists what the app stores, who can see it and how long it stays. Update it in the same pull request as a new kind of data, cookie, host or email service. The cookie notice only informs. A cookie that the app can work without, such as one for statistics, needs a real choice in that notice before it is set. Add a line to [`policy-changes.ts`](../src/components/legal/policy-changes.ts) for every change that matters to people. That sets the date on the page, and shows a notice to everyone with an account until they close it. A new table or column with personal data also has to be added to the account download, which is `export_my_data` in the newest migration that has it, unless someone else keeps it private. Then the policy and `src/character/export/account-zip.ts` say that it is left out. It also has to be emptied by account deletion. The tests are under "deleting an account" in `src/db/schema.test.ts`.

What stays after a deletion is the sheet and the rolls of a character in someone else's chronicle, without the player. When the person asked the Storyteller to remove it, their email also stays until they are told the answer, for 31 days at most. Notes, once they exist, are not character data and have to go with the account.

## Typed text

People may type in any language. [`plain-text.ts`](../src/text/plain-text.ts) turns letters that imitate a font into plain ones, and takes out piled-up accents and hidden characters. A new field for text needs three things:

1. The server action passes it through `cleanText`, or `cleanName` for a name. The sheet's parsers already do this for everything on a sheet. Never do it to a password.
2. A migration checks it with `private.is_plain`, for people who write to the database without the app. A change to the characters goes in both places, and a test in `src/db/schema.test.ts` compares them.
3. The input has `dir="auto"`. Where the text shows, use `dir="auto"` on its own block, `<bdi>` inside a sentence, or `isolate` in a plain string. Then Arabic and Hebrew read the right way and leave the words around them alone.

## Devlog entries

Every pull request adds an entry at the top of the [devlog](devlog.md), in the same pull request as the work. Keep it short, and write only what happened.

```md
## YYYY-MM-DD: What the work achieved

- **Goal:** what the owner wanted, and why.
- **What the agent did:** the result, not every step.
- **Instructions that mattered:** what the owner said that changed the outcome, in your own words.
- **What went wrong:** mistakes, wrong guesses and failed attempts, and how each was fixed. Write "Nothing recorded" if that is the case.
- **Decisions:** what the owner decided. Mark choices the agent made alone.
- **Pull requests:** links.
```

The repository is public. Leave out names, email addresses, locations, links to Claude sessions and anything else private.

## Code layout

The folders are below. The [code map](code-map.md) has a line for every file, how a task runs through them, and what has to change together. `docs/code-map.test.ts` fails when a file is missing there.

| Path | Contents |
| --- | --- |
| [`src/app`](../src/app) | Pages and API routes. Folder names are the web addresses, apart from `(app)`, which only groups the pages that share a header |
| [`src/components`](../src/components) | What pages are built from, grouped by feature (see below) |
| [`src/actions`](../src/actions) | What forms and buttons run on the server |
| [`src/character`](../src/character) | The sheet's fields and limits, XP prices, and how it builds a dice pool |
| [`src/character/import`](../src/character/import) | Reads a sheet from a PDF or spreadsheet, in the browser |
| [`src/character/export`](../src/character/export) | Writes a sheet as a spreadsheet, reads it back, and packs the account download |
| [`src/dice`](../src/dice) | The dice engine: rules only, no UI or database code |
| [`src/contact`](../src/contact) | Checks and sends the messages of the contact form |
| [`src/roller`](../src/roller) | Checks on roll requests, dice symbols and the roll log |
| [`src/text`](../src/text) | What typed text may contain |
| [`src/db`](../src/db) | The code that talks to Supabase, apart from the login refresh in `src/proxy.ts` |
| [`supabase`](../supabase) | Database migrations (tables, and the rules for who may read or change what), email templates and local settings |
| [`scripts`](../scripts) | Applies new migrations during a production build |
| [`docs`](.) | Rules, decisions, the [devlog](devlog.md) and this guide |

Components go in the folder of the feature they belong to:

| Folder in `src/components` | Contents |
| --- | --- |
| `auth` | Login, sign-up, password and account deletion forms |
| `character` | The character sheet, its creation steps, its dice panel, and spending and awarding XP |
| `chronicle` | Tables, invite link, roll log and the Storyteller's difficulty form |
| `dice` | Dice, roll results and the dice tray |
| `legal` | The layout of the privacy policy and terms, the contact form, and the notices about cookies and policy changes |
| `ui` | Parts that several features share: the site menu, buttons, form fields, badges |

A test sits next to the file it tests. Imports from another folder start with `@/`, which stands for `src/`. Imports from the same folder start with `./`.

The settings files at the top level (`package.json`, `tsconfig.json`, `vercel.json` and so on) have to stay there, because the tools look for them there.

On the dice tray and in practice rolls the browser holds the roll between steps, so a result there is not proof of what the server rolled. Rolls from an approved character’s sheet are stored by the server.
