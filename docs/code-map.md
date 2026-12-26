# Code map

Where everything is and what depends on what, written for the agents that work on this code. Read the first three sections before a task. For one file, search this page for its path instead of opening the file.

The map says what the code cannot: why a file is there, and what breaks when you change it. The code is right when the two differ. Then fix the map.

## How the app is built

A page in `src/app` reads through `src/db` and shows components. A form or button calls a server action in `src/actions`, which checks the input, applies the rules in `src/character` or `src/dice`, and saves through `src/db`. The database checks permissions and creation limits once more.

| Task | Path through the code |
| --- | --- |
| Save a sheet | `character-sheet.tsx` → `saveSheetAction` → `mergeChanges` → `saveCharacter` → trigger `guard_character` |
| Roll from an approved sheet | `sheet-roller.tsx` → `rollAction` → `rollForCharacter` (reads the saved sheet) → `buildPool` → `rollPool` → table `rolls` → `watchRolls` in every open log |
| Add a bonus die or Willpower | `sheet-roller.tsx` → `rollStepAction` → `addToRoll` → engine → `save_roll_step`, which also marks the Willpower damage |
| Roll in the dice tray, or for practice | `roller.tsx` or `practice-roll.ts` → `/api/roll` → `applyRollRequest` → engine. Nothing is stored |
| Send and approve a character | `submitAction` → `submit_to_table` → `guard_character` checks the limits. Then `approveAction` → `approve_character` |
| Import a sheet | `import-character.tsx` → `readSheetFile`, in the browser → `importCharacterAction` → the parsers in `sheet.ts` → a new draft |
| Spend XP | `xp-traits.tsx` picks → `xp-panel.tsx` → `spendXpAction` → `spend_xp`, where `private.xp_buy` checks the price and changes the dots → table `xp_log`. If the chronicle asks first, it waits until `settle_xp` |
| Award or undo XP | `award-form.tsx` → `awardXpAction` → `award_xp`. `xp-panel.tsx` → `undoXpAction` → `undo_xp`, which also takes the dots back |

## If you change this, change that too

| Change | Also needed |
| --- | --- |
| A dice rule | `docs/dice-rules.md`, `src/dice/engine.ts` and a test with the case id. If skulls or crits look different, `src/roller/symbols.ts` too |
| A creation limit, price, clan, age or predator type | `docs/character-rules.md`, `creation.ts` or `origins.ts`, a new migration with the same sum, and the shared cases in `src/db/schema.test.ts` |
| What XP buys after approval, or its price | `docs/character-rules.md`, `src/character/xp.ts`, and `private.xp_buy` in a new migration, with a case under "XP" in `src/db/schema.test.ts`. Something new to buy also needs `private.xp_unbuy`, or it cannot be undone |
| A field on the sheet | Type and parser in `src/character/sheet.ts`, both directions in `export/sheet-rows.ts`, and the sheet component. A tracker also needs `mergeTrackers` in `changes.ts`. A story field that gives dots also needs `private.origin`, which locks it after approval |
| A limit on text or lists | The same number in SQL, where there is one: names, notes, 500 earlier XP, 40 list entries |
| A new text field | `cleanText` or `cleanName` in the server action, `private.is_plain` in a migration, and `dir="auto"` on the input. Details are in [development.md](development.md#typed-text) |
| Which characters people may type | `src/text/plain-text.ts` and `private.is_plain` together. A test in `src/db/schema.test.ts` compares them |
| A button, field, colour or sticky bar | The rules in [development.md](development.md#accessibility), and the accessibility page if something on it stops being true |
| A field on a stored roll | `RollRow` and `SavedRoll` in `saved-roll.ts`, and `practice-roll.ts`, which builds one by hand |
| A new refusal in the database | A line in `MESSAGES` in `src/db/server.ts` |
| A new table | Row-level security, grants for each role, and a case in `src/db/schema.test.ts` |
| New personal data | The privacy policy, `policy-changes.ts`, `export_my_data`, account deletion, and the list in `account-zip.ts` if it is left out. Details are in [development.md](development.md#personal-data) |
| A new cookie, host or email service | The privacy policy, `policy-changes.ts`, and `cookie-notice.tsx` for a cookie |
| A new page | A folder in `src/app/(app)` that calls `requireUser`, unless visitors may see it. For a new section, `SECTIONS` in `site-menu.tsx` too |
| A new server action | `requireUser`, then `attempt` around the work. Throw `UserError` for what the person can fix |

## Which documents to read

| Document | Read it |
| --- | --- |
| [dice-rules.md](dice-rules.md), [character-rules.md](character-rules.md) | Before any change to those rules. The second also has XP after approval and the Blood Potency table |
| [decisions](decisions) | Before a change to permissions or to Supabase |
| [development.md](development.md) | For setup, deploying, accessibility, typed text, personal data and the devlog format |
| [devlog.md](devlog.md), [CHANGELOG.md](../CHANGELOG.md) | Only the top, to add an entry. Search them for the history of a feature |

## Files

One line for every source file, apart from tests. Tests sit in the same folder as what they test, and end in `.test.ts`.

### Pages and routes

`src/app` and `src/proxy.ts`. Folder names are the web addresses. `(app)` only groups the pages that share a header.

| File | What it does | Watch out |
| --- | --- | --- |
| `src/app/layout.tsx` | Root layout: fonts, page title template, global styles and the cookie notice, which sits above every page. | |
| `src/app/globals.css` | Colour tokens (night, panel, line, edge, bone, ash, blood), fonts, animations, the `dice-box`/`dice-rows` grid that fits 5 to 8 dice in a row, and room around sticky bars so they do not cover what has the focus. | `contrast.test.ts` reads the colours from here. A sticky bar needs `data-bar`. |
| `src/app/error.tsx` | What shows when a page crashes, with a button to try again. | |
| `src/app/not-found.tsx` | The 404 page. Also shown for a character or chronicle the person may not see, so it does not reveal that one exists. | |
| `src/app/roller/page.tsx` | The public dice tray page at `/roller`. Works without a login or a database. | Outside `(app)`, so it brings its own header and footer. The Dark Pack credits have to stay on it. |
| `src/app/api/roll/route.ts` | `POST /api/roll`: rolls or changes a roll for the dice tray and practice rolls, and stores nothing. | The browser sends the whole roll back each step, so a result here proves nothing. |
| `src/app/api/keep-alive/route.ts` | Reads four tables so that Supabase does not pause the free database, and removes characters whose Storyteller did not answer a request in 30 days, and emails the answers to former players. `vercel.json` calls it three times a day. | Anyone can open it, so it may only do what is due anyway. |
| `src/app/(app)/layout.tsx` | Shell of every page with a header: policy notice, menu, credits. | Does not check the login. Each page that needs one calls `requireUser` itself. |
| `src/app/(app)/page.tsx` | `/`: the login form, or a redirect to `/characters` when logged in. | |
| `src/app/(app)/login/page.tsx` | The login page. `?next=` says where to go afterwards. | |
| `src/app/(app)/signup/page.tsx` | The sign-up page, also with `?next=`, so an invite link survives making an account. | |
| `src/app/(app)/forgot/page.tsx` | Asks for the email address of a password reset. | |
| `src/app/(app)/reset/page.tsx` | Sets a new password, after the reset link has logged the person in. | |
| `src/app/(app)/auth/confirm/page.tsx` | Where the sign-up and reset emails lead. Shows a button instead of confirming at once, because mail programs open links and would use up the one-time code. | |
| `src/app/(app)/dashboard/page.tsx` | Redirect from an old address to `/characters`. | |
| `src/app/(app)/account/page.tsx` | Account page: data download and the start of account deletion, with what will be deleted. | |
| `src/app/(app)/account/data/route.ts` | Sends the .zip with everything stored about the signed-in person. Answers 401 instead of redirecting, because the browser would save the login page as the file. | |
| `src/app/(app)/account/delete/page.tsx` | Last step of deletion, opened from the email. Works without being logged in. | |
| `src/app/(app)/account/deleted/page.tsx` | Says that the account is gone. | |
| `src/app/(app)/characters/page.tsx` | List of my characters, with the forms to create and import one. | |
| `src/app/(app)/characters/[id]/page.tsx` | One character: status, buttons to send, approve, take back or delete, the sheet with its XP, and the Storyteller's notes. `?mode=xp` opens it on spending XP. Works out `dotsLocked` and `limited` for the sheet. | These two only shape the page. The database enforces the same rules. |
| `src/app/(app)/characters/[id]/spreadsheet/route.ts` | Sends the saved sheet as .xlsx, to its player only. | |
| `src/app/(app)/chronicles/page.tsx` | Chronicles I run or play in, with the form to create one. | |
| `src/app/(app)/chronicles/[id]/page.tsx` | One chronicle at one table (`?table=`): invite, characters, awarding XP, players, table management and the live roll log. On phones the log comes before the lists. | Notices and the counts of what waits (approvals and XP spends) come from every table, the rest from the open one. |
| `src/app/(app)/join/[code]/page.tsx` | What an invite link opens. Shows the chronicle and table before joining. | |
| `src/app/(app)/contact/page.tsx` | The contact form, or a message that it does not work while no mailbox is set up. | |
| `src/app/(app)/privacy/page.tsx` | The privacy policy. | Has to match what the app really stores. The steps are in `docs/development.md`, under personal data. |
| `src/app/(app)/terms/page.tsx` | The terms of use. | |
| `src/app/(app)/accessibility/page.tsx` | The accessibility statement: the aim (WCAG 2.2 AA), what works and what is known to be missing. | A promise to players. Update it when something on it stops being true. |
| `src/proxy.ts` | Runs before pages and refreshes the Supabase login cookies, because pages cannot write cookies. Next.js calls this file by its name. | Does not decide who may see a page. Skips `/api/`. |

### Components: character

| File | What it does | Watch out |
| --- | --- | --- |
| `src/components/character/character-sheet.tsx` | The whole sheet: reading, editing, step-by-step creation, picking a pool, the switch between playing and spending XP, and the queue that saves changes one after another. Holds the state that its child components show. | The largest component. `saved` and `draft` are separate, and trackers save at once while other edits wait for Save. Merits and Disciplines are picked by position, so the pick is cleared when a list changes. The dice panel stays mounted but hidden while spending XP, so the last roll is kept. |
| `src/components/character/sheet-roller.tsx` | The dice panel and the bar with the Roll button. Rolls on the server for an approved character, or as practice for any other. On small screens the panel folds away above the bar. | Waits for `settled` first, so the server reads the Hunger that was just set. |
| `src/components/character/practice-roll.ts` | Rolls through `/api/roll` for a character that is not approved, and shapes the answer like a stored roll. | Builds a `SavedRoll` by hand, so a new field there is needed here too. Always uses the homebrew rules. |
| `src/components/character/trackers.tsx` | Health, Willpower, Hunger and Humanity boxes, with Heal and Remorse. | Only the counts are saved. Which boxes were pressed lives in the browser. |
| `src/components/character/dots.tsx` | A row of dots, to read or to click. `limit` disables dots that the player cannot pay for, and `preview` half-fills a raise that is picked but not paid. | |
| `src/components/character/trait-row.tsx` | `TraitRow`, one trait that can be a button, and `SectionTitle`. Used by the sheet and by spending XP. | |
| `src/components/character/xp-traits.tsx` | The sheet while spending XP: the price of each next dot, and forms for what the sheet does not have yet. Only picks, and pays nothing. | Offers what `src/character/xp.ts` allows. The database can still refuse it. |
| `src/components/character/xp-panel.tsx` | XP left, the picked item with its power or free specialty, Spend or Ask, and the log with Accept, Decline, Take back and Undo. | Takes the place of the dice panel. Sends the price on screen, so a spend is refused when the sheet changed since. |
| `src/components/character/award-form.tsx` | Awards XP to one character from its sheet, or to the ticked ones on a chronicle's page. | |
| `src/components/character/origin-fields.tsx` | Clan, generation, age, predator type and earlier XP: the choices that decide the free dots. | |
| `src/components/character/advantage-fields.tsx` | Edits one merit, background or flaw: picked from the list or typed, with its effect on rolls. | |
| `src/components/character/discipline-picker.tsx` | The Disciplines step for a player: what the clan and predator type offer, plus others already on the sheet, which can only be removed. | |
| `src/components/character/power-picker.tsx` | Picks a Discipline's powers, one per dot, with a text box for rituals and homebrew. | Powers are stored as plain text, one per line. |
| `src/components/character/creation-steps.tsx` | The six creation steps, their order, and the limits each one shows. | |
| `src/components/character/creation-limits.tsx` | The small box with one limit, and the summary of what blocks approval. | |
| `src/components/character/ratings-left.tsx` | The sticky bar with ratings left to place at each level, and Clear dots. | |
| `src/components/character/skill-build-picker.tsx` | Picks Jack of all trades, Balanced or Specialist. | |
| `src/components/character/specialty-picker.tsx` | Explains which skills give a specialty, and picks the skill for the free one. | |
| `src/components/character/removal-request.tsx` | The player asks a Storyteller to remove a character that stayed behind, and the Storyteller keeps or removes it. | The 30 days are also in `remove_unanswered`, the policy and the deletion page. |
| `src/components/character/storyteller-notes.tsx` | The Storyteller's private notes on a character. | |
| `src/components/character/import-character.tsx` | Reads a file in the browser, shows what was found, and saves it as a draft. | Loads `read-file.ts` only when needed, because the PDF and spreadsheet readers are large. |
| `src/components/character/new-character-form.tsx` | The form that creates an empty character from a name. | |
| `src/components/character/use-unsaved-warning.ts` | Asks before a link, form, the back button or closing the tab drops unsaved changes. | Also catches submits of other forms on the page, such as Approve. |

### Components: chronicle, dice, auth, legal

| File | What it does | Watch out |
| --- | --- | --- |
| `src/components/auth/auth-forms.tsx` | All account forms: sign up, log in, forgot, confirm, reset, ask for deletion, delete. | The 8-character minimum and the username length are also in `src/actions/auth.ts`. |
| `src/components/auth/welcome.tsx` | Tabs (log in, create account, dice tray) around the forms for visitors, with what the app is. Passes `next` along. | |
| `src/components/chronicle/roll-log.tsx` | The live log of a table's rolls, newest first, with the difficulty form for the Storyteller. Phones show the last 5 until asked for all. | Live updates never carry a hidden difficulty. `newestRoll` keeps the one already known. |
| `src/components/chronicle/difficulty-form.tsx` | Sets, hides, reveals or removes a difficulty after the roll. | |
| `src/components/chronicle/table-tabs.tsx` | Tabs between the tables of a chronicle. Also exports `tablePath`, the address of a table. | |
| `src/components/chronicle/manage-tables.tsx` | Renames, archives, adds and deletes tables. Delete only shows for a table that was never used. | |
| `src/components/chronicle/archive-chronicle.tsx` | Archives or restores a chronicle or table, and deletes a chronicle after the Storyteller types its name. Players keep their own characters. | The database refuses play in an archived table. The pages only hide the forms. |
| `src/components/chronicle/invite-link.tsx` | Shows an invite link and copies its full address. | |
| `src/components/chronicle/new-chronicle-form.tsx` | Creates a chronicle with a name and a ruleset. | |
| `src/components/dice/roll-view.tsx` | Parts shared by the dice tray and the sheet: outcome panel, dice, counts, and the buttons for bonus dice and Willpower. `outcomeText` words a result. | `MAX_REROLLS` repeats `MAX_REROLLED_DICE` in the engine. |
| `src/components/dice/roller.tsx` | The dice tray: pool, Hunger, difficulty and ruleset by hand. | |
| `src/components/dice/die-icon.tsx` | Draws a d10 with its symbol, and names it for screen readers. The drawings are our own. | |
| `src/components/dice/pool-breakdown.tsx` | Lists what made up a roll's pool. | |
| `src/components/legal/policy-changes.ts` | The list of policy changes. Its length is the policy version, and the last entry sets the date on the page. | Only add at the end. Never remove or reorder: the database remembers a count per person. |
| `src/components/legal/policy-notice.tsx` | Shows policy changes that this account has not closed yet. | |
| `src/components/legal/cookie-notice.tsx` | Tells about cookies until closed. It informs and asks nothing, because only necessary cookies are set. | A cookie the app can work without needs a real choice here first. |
| `src/components/legal/contact-form.tsx` | The contact form, with a hidden field that only bots fill in. | |
| `src/components/legal/legal-page.tsx` | Layout of the privacy policy and terms. | |

### Components: shared

| File | What it does | Watch out |
| --- | --- | --- |
| `src/components/ui/forms.tsx` | `ActionForm` (a form for a server action: error, kept values, done message, confirm question), `Field`, `ErrorNote`. | A client file. It passes on the class names of `classes.ts`, but server code has to import them from there. While sending, the button is `aria-disabled` and not `disabled`, which would drop the focus. |
| `src/components/ui/classes.ts` | `buttonClass`, `primaryClass` and `inputClass`, for server and client files. | |
| `src/components/ui/stepper.tsx` | A number to raise, lower or type over. | |
| `src/components/ui/site-header.tsx` | The top bar: the menu on wide screens, a button for the side menu on phones. | |
| `src/components/ui/message-page.tsx` | A page with only a message, for "not found" and crashes. Has the legal links but no menu. | |
| `src/components/ui/site-menu.tsx` | Menu links (`SECTIONS`), privacy link, account link, logout and the phone side menu. | |
| `src/components/ui/credits.tsx` | The Dark Pack credit line, logo and legal links. | Required on every page by the Dark Pack terms. |
| `src/components/ui/form-page.tsx` | Narrow page for one form, and `queryValue`, which reads one value from the address. | |
| `src/components/ui/section-page.tsx` | List page with a form beside it. Used by characters and chronicles. | |
| `src/components/ui/status-badge.tsx` | Draft, waiting for approval, or approved. | |
| `src/components/ui/local-time.tsx` | A time in the reader's own time zone, which only the browser knows. | Shows "…" until the page runs in the browser. |
| `src/components/ui/skip-link.tsx` | The first stop for the keyboard: past the menu, to the element with the id `content`. | A page with its own `main` has to give it that id. |
| `src/components/ui/use-keep-focus.ts` | Moves the keyboard focus to what replaces a button that made itself disappear. | The element with the ref needs `tabIndex={-1}`. |

### Server actions

What forms and buttons run on the server.

| File | What it does | Watch out |
| --- | --- | --- |
| `src/actions/result.ts` | `attempt` turns a `UserError` or `DiceRuleError` into a message and lets real faults crash. `field` reads a form value. | Every action goes through these. |
| `src/actions/auth.ts` | Sign up, log in, log out, reset, confirm, ask for deletion, delete. Also defines `FormState`, the answer of every form action. | |
| `src/actions/characters.ts` | Create, import, save, heal, Remorse, send, approve, release, delete, notes. | A save that meets a newer version merges and tries again, up to 4 times. Heal and Remorse keep the same dice across those tries. |
| `src/actions/chronicles.ts` | Create and join a chronicle, manage tables, reset invites, remove players. | |
| `src/actions/xp.ts` | Spend, accept or decline, undo and award XP, and the setting that makes spends wait. | Checks only the shape. The database decides on price, room and rights, and the answer is the sheet as it is afterwards. |
| `src/actions/rolls.ts` | Roll from a sheet, bonus die, Willpower, set difficulty. | Checks every argument, because browsers can send anything. |
| `src/actions/contact.ts` | Checks and sends a contact message. Tells a bot that all went well. | |
| `src/actions/policies.ts` | Remembers which policy version someone closed: the one on their screen, not the newest. | |
| `src/actions/safe-path.ts` | Allows only paths on this site for `?next=`. | A security check. Links with dots or a query fall back to `/characters`. |

### Character rules

Pure code, with no database or page in it.

| File | What it does | Watch out |
| --- | --- | --- |
| `src/character/sheet.ts` | The sheet: types, limits, defaults, the parsers, and what Blood Potency sets (`bloodValues`). The file most others depend on. | Pure. Everything read from the database or browser goes through `parseTraits`, `parseTrackers` or `parseStory`, which drop fields they do not know and clean the text. The Blood Potency values follow the owner's rulebook, not the table online. Parse trackers after traits. |
| `src/character/changes.ts` | Merges an edit onto the current sheet, so the player and Storyteller can both have it open. Null when both changed the same part. | A new tracker needs a line in `mergeTrackers`, or its changes are dropped. |
| `src/character/origins.ts` | What clan, generation, age and predator type give. | The same tables are in SQL. `src/db/schema.test.ts` compares them. |
| `src/character/creation.ts` | Creation limits and XP costs, and `highestDots`, which stops the dots on the sheet. | The same sums are in SQL (`private.creation_cost`, `private.within_creation_limits`). |
| `src/character/xp.ts` | What XP buys after approval: prices, the next dot, the Blood Potency cap of a generation, and the names in the log. | Only shows prices. `private.xp_buy` checks and applies them, so change both. |
| `src/character/pool.ts` | Builds a dice pool from the sheet and the player's pick, and checks a pick sent by the browser. | The browser sends which traits, never how many dots. Case ids P1 and up are in `docs/dice-rules.md`. |
| `src/character/specialties.ts` | Which skills give a new character a specialty. Shown on the sheet only: the database does not check it. | |
| `src/character/discipline-choices.ts` | Which Disciplines the picker offers a new character. | |
| `src/character/discipline-powers.ts` | Names and levels of the official powers, and functions to read and write them as text. | Mostly a long list: search it, do not read it all. Names only, never rules text. |
| `src/character/advantage-list.ts` | Names and dots of the official merits, backgrounds and flaws, some for one clan only. | Mostly a long list: search it, do not read it all. Names only, never rules text. |
| `src/character/damage-boxes.ts` | What a press on a Health or Willpower box does. | |
| `src/character/healing.ts` | Healing, clearing stains, and when healing is not possible. The dice come from the engine. | |
| `src/character/player-left.ts` | Tells the Storyteller why a character has no player. | |

### Import and export

| File | What it does | Watch out |
| --- | --- | --- |
| `src/character/import/read-file.ts` | Entry point of the import. Refuses by extension, size and first bytes, then picks the reader. | Runs in the browser. The file is never uploaded. |
| `src/character/import/match-sheet.ts` | Knows the labels of a V5 sheet, collects what a reader found (`Findings`) and builds the sheet, or refuses it. | Needs all 9 attributes and 20 of 27 skills. |
| `src/character/import/pdf.ts` | Reads form fields of a PDF, and ticks drawn on the page. | Never runs scripts in a PDF. Refuses attachments. |
| `src/character/import/known-sheets.ts` | Field names of the two PDF sheets that name fields their own way: a fan-made one and the official one. | |
| `src/character/import/pdf-field.ts` | The shape of a PDF field, and how a row of boxes becomes dots. | |
| `src/character/import/spreadsheet.ts` | Reads .xlsx and .csv into rows of text. | Refuses macros, links to other files and any DOCTYPE. Formulas are never run. |
| `src/character/import/read-grid.ts` | Finds traits and dots in rows of cells: right of the label, then below, then left. | |
| `src/character/import/template.ts` | The empty .csv to fill in. `read-grid.ts` has to find every row of it. | |
| `src/character/import/file-error.ts` | `ImportError`, a refusal with a message for the player. | |
| `src/character/export/sheet-rows.ts` | A sheet as rows, and back again (`readOwnRows`). | The import knows our own files by the first cell. A field missing here is lost on export. |
| `src/character/export/workbook.ts` | Writes a plain .xlsx by hand. Text stays text, so a name like `=1+1` never becomes a formula. | |
| `src/character/export/account-zip.ts` | Packs the account download, and lists in it what is left out and why. | |
| `src/character/export/download.ts` | Safe file names, and the response that sends a file. | |

### Typed text

| File | What it does | Watch out |
| --- | --- | --- |
| `src/text/plain-text.ts` | What people may type: every language, but no letters that imitate a font, piled-up accents or hidden characters. `cleanText`, `cleanName`, and `isolate`, which keeps a right-to-left name from turning the sentence around it. | Pure. The same characters are in SQL (`private.is_plain`). Never use it on a password. |

### Dice and rolls

| File | What it does | Watch out |
| --- | --- | --- |
| `src/dice/engine.ts` | Both rulesets: roll, bonus die, Willpower, score, Rouse check, Remorse. | Pure: the caller passes in the d10. `scoreForPlayer` for players, `scoreRoll` for the Storyteller only. |
| `src/dice/secure-d10.ts` | The server's d10. | Uses `node:crypto`, so never import it in a client component. |
| `src/roller/request.ts` | Checks and applies a request to `/api/roll`. Also has `MAX_POOL` (30) and `rollAllBonusDice`, which stored rolls use too. | |
| `src/roller/saved-roll.ts` | A stored roll as the app sees it, its score for this person, and how updates that arrive in any order are merged. | `version` counts dice changes and `difficultyVersion` counts difficulty changes. Keep them apart. |
| `src/roller/symbols.ts` | Which symbol a face shows, and the counts of successes, fails, skulls and crits. | For display. Scoring is in the engine. |

### Database access, email and scripts

| File | What it does | Watch out |
| --- | --- | --- |
| `src/db/server.ts` | `userDb` (access rules apply), `adminDb` (they do not), `check`, `UserError`, and `MESSAGES`, the words for each refusal of the database. | A new `raise exception 'code'` needs a line in `MESSAGES`, or the person gets a crash instead of a message. |
| `src/db/env.ts` | Supabase address and public key, and `hasDatabase`. | |
| `src/db/auth.ts` | `currentUser`, `requireUser`, and everything about logins and account deletion. | The login link of Supabase is used only for deletion, so its email template is about deletion. |
| `src/db/characters.ts` | Reads and saves characters, sends, approves, releases, and the Storyteller's notes. | `saveCharacter` returns false when the version changed. Do not ignore that. |
| `src/db/chronicles.ts` | Chronicles, tables, members, invites, notices, the setting for XP spends, and `isId`. | An id from the address goes through `isId` first, or Postgres throws. |
| `src/db/rolls.ts` | Makes and stores rolls from the saved sheet, adds steps to them, lists them, and sets difficulty. | Writes with `adminDb`, because players may not write rolls. It checks owner, status and Willpower before. |
| `src/db/xp.ts` | XP left, the log, and the calls that spend, award, settle and undo. Counts the spends that wait for the Storyteller. | Shows the last 200 entries. The sum comes from the database, so never add up the log. |
| `src/db/live-rolls.ts` | Browser code that listens for new rolls of a table. | The only file here that runs in the browser. Has to keep cookies the way `login-cookies.ts` says. |
| `src/db/login-cookies.ts` | Decides if a login ends with the browser or stays. Used by the server, the proxy and the browser. | |
| `src/db/policies.ts` | Which policy version a person has seen. | |
| `src/db/export.ts` | Asks the database for everything stored about the signed-in person. | |
| `src/db/contact.ts` | Counts contact messages, at most 10 an hour. | |
| `src/contact/message.ts` | Checks a contact message and writes the email. | Allows one address only, so nobody can add others to the reply. |
| `src/contact/removal-email.ts` | Writes the email that tells a former player whether a character was removed. | |
| `src/contact/send.ts` | Sends both through Gmail, and deletes the address of a former player afterwards. | The mailbox address is a secret: never on a page, in the code or in a log. |
| `scripts/migrate.mjs` | Applies new migrations during a production build, all or none, before the site is built. | The old site runs on the new database until the build ends, so a migration must not break it. |

## Database

The migrations in `supabase/migrations` build on each other, and a later file often replaces a function from an earlier one. So never trust the first match. This finds the newest version of one:

```sh
grep -l "function private.guard_character" supabase/migrations/*.sql | tail -1
```

### Tables

| Table | Holds |
| --- | --- |
| `profiles` | Usernames. One for each login |
| `chronicles` | Name, Storyteller, ruleset, and whether XP spends wait for the Storyteller (`approve_spends`), and when it was archived |
| `chronicle_tables` | The groups that play in a chronicle. Every chronicle has at least one. Can be archived too |
| `chronicle_members` | Who plays at which table |
| `chronicle_invites` | The invite code of a table. Apart, because only the Storyteller may read it |
| `characters` | The sheet (`traits`, `trackers`, `story` as JSON), status, version, what it was last approved with, the XP left at approval (`xp_saved`), and the player's request to remove it (`removal`) |
| `rolls` | The roll log. Only the server writes here |
| `xp_log` | Every award and spend: applied, pending, declined or undone. Only database functions write here |
| `hidden_difficulties` | A hidden difficulty. Apart, because everyone at the table can read `rolls` |
| `removal_notices` | Says that the app removed a character after 30 days without an answer. Deleted once read |
| `removal_contacts` | The email of someone who deleted their account and asked to remove a character, until the answer is sent. Only the server may read it |
| `storyteller_notes` | Private notes of a Storyteller on a character |
| `policy_reads` | Which policy version a person has seen |
| `private.deletion_requests`, `private.contact_messages` | Requests to delete an account, and the times of recent contact messages |
| `private.migrations` | Which files were applied. Made by `scripts/migrate.mjs` |

A character is `draft`, `pending` or `approved`. It has a chronicle and a table exactly when it is not a draft. Without an `owner_id` its player is gone, and the Storyteller keeps it.

### Triggers

| Function | What it does |
| --- | --- |
| `private.create_profile` | Makes the profile at sign-up |
| `private.create_first_table`, `private.create_invite` | Give a new chronicle its first table, and a new table its invite |
| `private.guard_character` | Locks dots after approval, checks creation limits, sets `xp_saved`, and raises `version` on every update. Buying with XP gets past the lock through the setting `private.xp_change` |
| `private.keep_copy` | Leaves the Storyteller a copy when a player takes back an approved character, and removes it once that character is approved there again |
| `private.copy_xp` | Gives that copy the XP and log of the original |
| `private.original_deleted`, `private.leave_characters` | Keep characters with the Storyteller when the player deletes the character or the account |
| `private.contact_removed` | Notes the answer for a former player when the Storyteller removes their character |
| `private.refuse_archived` | Refuses joining, sending, approving, rolling and XP in an archived chronicle or table |
| `private.release_characters` | Turns characters into drafts when their chronicle is deleted |
| `private.place_character`, `private.place_roll` | Fill in the table when none is given |
| `private.check_name`, `private.check_character_text` | Refuse text that is not plain in names and sheets. Text from before the rule may stay |

### Functions the app calls

| Function | Called from |
| --- | --- |
| `submit_to_table`, `approve_character`, `release_character`, `dismiss_notice`, `save_storyteller_note`, `removal_request`, `ask_removal`, `keep_character`, and for the server only `remove_unanswered`, `take_removal_contacts` | `src/db/characters.ts` |
| `invite_info`, `join_chronicle`, `reset_table_invite`, `leave_table`, `delete_table` | `src/db/chronicles.ts` |
| `set_roll_difficulty`, `save_roll_step` (server only) | `src/db/rolls.ts` |
| `xp_balance`, `award_xp`, `spend_xp`, `settle_xp`, `undo_xp` | `src/db/xp.ts` |
| `username_available`, `request_deletion`, and for the server only `email_for_username`, `take_deletion_request`, `forget_login_records` | `src/db/auth.ts` |
| `read_policies`, `export_my_data`, `take_contact_slot` (server only) | `src/db/policies.ts`, `export.ts` and `contact.ts` |

The access rules use `private.is_storyteller`, `private.is_member`, `private.at_table` and `private.shares_chronicle`. The creation limits are in `private.within_creation_limits`, which uses `private.creation_cost` and the helpers around it.

## Known leftovers

- The app no longer calls `submit_character`, `remove_member` and `reset_invite`. The migration for tables kept them for the site that was live at the time. Use `submit_to_table`, `leave_table` and `reset_table_invite`.
- `roller.tsx` and `practice-roll.ts` each have their own code to call `/api/roll`. A change to its answer has to be made in both.

## Keeping this map right

A pull request that adds, renames or removes a source file changes its line here. `docs/code-map.test.ts` fails when a file has no line, or a line has no file. It cannot see that a description is out of date, so check the lines of the files you changed. The same goes for tables and database functions. Read a file before you describe it, and leave out what its name already says.
