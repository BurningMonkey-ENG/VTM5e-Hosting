# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- A Storyteller can archive a chronicle or a table, and restore it. Everyone can still read it, but nobody can join, send characters, roll or use XP there. Archived chronicles have their own list.
- A Storyteller can delete a chronicle from its page, after typing its name. Players keep their own characters as drafts. The rolls, notes and characters without a player are deleted with it.
- Players can ask a Storyteller to remove a character that stayed with them, from the character's page or while deleting their account. The Storyteller sees the request until they keep or remove the character. After 30 days without an answer, the app removes it and tells both. Someone who deleted their account gets the answer by email, and their address is deleted after that.
- The privacy policy is in the menu, and the "not found" page links to it too. When a page crashes, a page of our own with the same links offers to try again.
- An approved character has two modes, Play and Spend XP. Play has the trackers and rolls. Spend XP shows what the next dot of each trait costs, and buys it, or a specialty, Discipline, ritual, merit or background.
- The Storyteller awards XP with a reason, to one character or to a whole table. A log on the sheet keeps every award and spend, and the Storyteller can undo each.
- A chronicle can make players' XP spends wait until the Storyteller accepts them.
- The front page says what the app is, next to the login form.
- An icon for the browser tab, and a preview picture for shared links.
- An accessibility statement, linked at the bottom of every page. It says what works, what we know is missing and how to report a problem.
- A "Skip to content" link for the keyboard, past the menu.
- Download a character as an .xlsx spreadsheet from its sheet. It opens in any spreadsheet app, and importing it gives the same sheet as a new draft.
- Download everything the app stores about you from the account page, as one .zip file. It leaves out what others keep private, such as the text of a Storyteller's notes. The privacy policy lists what is in it.
- A notice after login when the privacy policy or terms changed. It says what is new, and stays until closed.
- A chronicle can have several tables, for groups that play in the same world. Each table has its own invite link, players, characters and roll log. Players see only their own table, and the Storyteller switches between all of them. Existing chronicles have one table with everything they had, and their invite links still work.
- Import a character from a fillable PDF, an .xlsx or a .csv file. The browser reads the file, refuses macros and anything that is not a V5 sheet, and shows what it found before saving a draft. An empty spreadsheet to fill in can be downloaded. PDFs of the official fillable sheet and of a common fan-made sheet are read in full, with Disciplines, powers, merits, flaws, Humanity and convictions. Spreadsheets can write their dots in many ways, and beside, below or in the same cell as the trait. The app says which ratings it could not read.
- "XP from earlier play" for characters that were played before the app. The player fills in what the character earned, it pays for dots like starting XP, and the Storyteller sees it before approving. It also opens Disciplines out of clan and more specialties.
- Roll a Discipline, merit or background from the sheet in place of a skill. Discipline rolls add the bonus from Blood Potency.
- Tick a skill's specialty next to the Roll button to add 1 die.
- The Storyteller can write notes on every sheet in their chronicle. Only they see them.
- Delete your account from the account page, which opens from your username in the menu. You confirm it through a link sent to your email, with your username or email, and your password. That removes your login, the chronicles you run and your other characters. A character in someone else's chronicle stays there with its sheet and rolls, but without your name, until the Storyteller removes it.
- When a player takes an approved character back, or leaves the chronicle, the Storyteller keeps a copy of its latest sheet. The chronicle shows a notice. The copy goes once the character is approved there again.
- A contact form that sends messages to the project's mailbox without showing its address.
- A cookie notice on the first visit. It says what the app uses cookies for, and stays away once closed.
- A "Keep me logged in" box on the login form. Without it, the login ends when the browser closes.
- A privacy policy and terms, linked at the bottom of every page and from sign-up. The policy goes through each kind of data and says what it risks and how to lower that.
- A devlog, `docs/devlog.md`, with entries back to the start of the project. Every pull request now adds one.
- A menu with Characters, Chronicles and Dice tray: a bar at the top on wide screens, and a side menu behind a button on phones. The dice tray shows it too when you are logged in.
- While placing attributes and skills, a bar shows how many dots of each level are left. It stays in view while scrolling, and a button clears the dots to start over.
- Players create a character in steps: origin, attributes, skills, Disciplines, merits and story. Each step saves the sheet, and the last one shows all of it.
- Players pick a skill build: Jack of all trades, Balanced or Specialist. While a player edits a new character, the dots stop at what the build, the free dots and the starting XP allow. The Storyteller has no limit.
- Creation limits: players can only send a character for approval within the V5 starting dots, or with 1 dot in each of three Disciplines. A small window next to each part of the sheet counts what is left there. The rules are in `docs/character-rules.md`.
- Clan, generation, age and predator type decide a new character's Blood Potency, free dots and starting XP. The XP can be spent on dots, Blood Potency included, or saved.
- Type a number over the dice pool, Hunger, difficulty or modifier, as well as using the plus and minus buttons.
- The Storyteller can set, change or remove the difficulty of a roll in the chronicle's log, and hide it from the players until they choose to reveal it.
- Each roll from a sheet lists what made up its pool: attribute, skill, merits, backgrounds, flaws and modifier.
- Each merit, background and flaw on a sheet has its own effect on rolls, from −5 to +5 dice, and a note on when it applies. Merits on older sheets keep adding their dots until changed.
- Accounts with a username, password and verified email, and password reset by email.
- Chronicles with invite links. The Storyteller approves characters and can remove players.
- V5 character sheet with Health, Willpower, Hunger and Humanity trackers. Dots lock once the Storyteller approves the character.
- Rolls from the sheet, with Hunger taken from it. A Willpower reroll marks 1 superficial damage, and rerolls stop when no undamaged Willpower is left.
- A live roll log for each chronicle that nobody can edit.
- Database updates on every production build, and a daily check that keeps the free database awake.
- A button that rolls all the bonus dice on offer at once.
- A count of successes, fails, skulls and crits above the dice. Square brackets show the total with rerolled skulls, which still cost 1 each.
- The official Dark Pack logo, next to the legal notice.
- Web dice roller with symbol dice, bonus dice, Willpower rerolls, an optional difficulty and both rulesets. Dice are rolled on the server.
- Dice engine for the homebrew and default V5 rules, with a case-by-case specification and tests.
- Dice face symbols for normal and hunger dice in the dice specification.

### Changed

- The picture in the README shows the current menu and character sheet. Nothing changes in the app.
- The repository has a code map for the AI agents that work on it, and its project rules are grouped by subject. Nothing changes in the app.
- The sheet lists everything that Blood Potency sets: also bane severity, feeding and which Rouse checks can be rolled again. Blood Surge follows the rulebook, which is 1 die less than the sheet said before.
- The XP left on an approved character no longer goes down when the Storyteller changes dots by hand.
- On phones, a roll from the sheet opens right above the Roll button. The page no longer jumps to the bottom, and the result folds away to one line.
- On laptops, the Roll button on the sheet stays on screen after a roll.
- On phones, the rolls come first on a chronicle's page: the last 5, with a button for the rest. The invite link moves below the players once someone has joined, and shows its full address.
- "Take back to draft", "Delete" and "Download spreadsheet" moved from above the character's name to below the sheet.
- Names, sheets, notes and messages take every language, also ones written from right to left, such as Arabic and Hebrew. Letters that imitate a font, such as 𝕸𝖆𝖗𝖆 or Ｍａｒａ, become plain letters on saving and importing. Piled-up accents and hidden characters are taken out. The database refuses them too.
- One press on a Health or Willpower box marks superficial damage up to that box, and one press on a Hunger box sets Hunger to that number.
- A sheet starts with nothing picked for a roll. Pick an attribute to roll, or pick it again to leave it out.
- Characters and chronicles have their own pages, `/characters` and `/chronicles`. Logging in opens the characters, and the old `/dashboard` address leads there.
- The free roller is now called the dice tray. Its address stays the same.
- Any saved sheet can roll, also without a chronicle or approval. A saved draft opens for reading and rolling, with Edit sheet to go on. Rolls before approval are practice: nothing is saved or marked on the sheet.
- Merits, backgrounds, flaws and Discipline powers are picked by name from a list, which shows no rules text. Homebrew ones can still be typed.
- Health and Willpower boxes can be clicked: once for superficial damage, twice for aggravated, three times to clear.
- A Heal button on the sheet rolls a Rouse check and clears superficial Health damage by Blood Potency.
- A button on the sheet clears superficial Willpower damage after a day's sleep.
- A Remorse button rolls to keep Humanity and clears the stains. Accept the loss gives up 1 Humanity without a roll.
- The Disciplines step lists the ones from the character's clan and predator type, instead of a name to type.
- While creating a character, players write specialties only where the rules give one: Academics, Craft, Performance, Science, the predator type and one free pick.
- Components are grouped in folders by feature, and imports from other folders start with `@/`. The development guide has a map of the code. The app itself works as before.
- Deleting an account no longer has to read every saved roll.
- Clan, generation and predator type lock after approval, because they decide the free dots.
- The site opens on login and sign-up, with a tab to the dice tray. The roller moved to `/roller`.
- On wide screens the dice use the full width, up to 12 in a row, and the character sheet page is wider.
- The credits say only once that the app is not official.
- The README picture shows the current character sheet and roll panel.
- The README introduces the live app. Steps for developers moved to `docs/development.md`.
- Dice are drawn as a sharper D10, with the ankh and skull centred by eye on the front face. A crit gives that face a white edge, with stars on a normal die and curved fangs on a hunger die.
- New look for the roller: black, white and red, with a large result panel that turns red on a messy critical or a bestial result. On phones a roll fits on one screen and the controls stay at the bottom. Past two rows of dice, the rows are numbered and scroll.
- Homebrew: a skull keeps its −1 after a Willpower reroll.
- The roller explains the rerolled skull penalty when you spend Willpower.
- Homebrew: Willpower can be spent more than once on the same roll. Default V5 still allows one.
- Rows of dice stop at 8, down from 12, because rolls rarely reach 10 dice.

### Fixed

- The list for choosing where to send a character looked like plain text. It is a normal field again.
- Fields, small plus and minus buttons and table tabs have a border that is easier to see.
- With a keyboard, the bar with the Roll button no longer covers what has the focus, and the focus no longer gets lost after editing, rolling, changing step or sending a form.
- On very narrow screens and at strong zoom, sheets no longer scroll sideways and the dice tray shows its numbers in full.
- Screen readers hear new rolls in the log one at a time, tell the "Remove" buttons of players apart, and find a title and headings on every sheet. Browser tabs show the name of the character or chronicle.
- A login link could send people to another website after they logged in.
- Leaving a sheet, sending it for approval or approving it asks first when there are unsaved changes.
- The player and the Storyteller can change different parts of the same sheet at the same time. Before, one of them had to reload, and a Hunger click just after approval was lost.
- Sign-up says when the password is too long or the email already has an account.
- Lists on a sheet stop at 40 entries. Before, extra ones seemed to save and then disappeared.
- An approved character taken back to draft is checked against the creation limits again if its clan, generation, age or predator type changed.
