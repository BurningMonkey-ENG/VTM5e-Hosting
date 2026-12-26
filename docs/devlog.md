# Devlog

How this project was built, one entry per piece of work, newest first. The code is written by Claude agents. The project owner sets the goals, makes the rule decisions, and reviews and merges every pull request.

The entries up to 25 December 2026 were written afterwards, from the pull requests, the git log and the project's conversations. From then on, each pull request adds its own entry.

## 2026-12-26: A current picture in the README

- **Goal:** show the app in the README as it is now.
- **What the agent did:** took the picture again from the current code, with a made-up player and character in a local database. It now has the menu, the switch between Play and Spend XP, and the Roll button. The agent also checked the preview picture for shared links and the icons, which were still right.
- **Instructions that mattered:** the owner saw that the picture still had the old "Free roller" link, and an account called Storyteller next to the logout button.
- **What went wrong:** nothing updates the picture when the app changes, so it had been out of date since the new menu.
- **Decisions:** the agent named the account like a player, because the picture shows a player's own sheet.
- **Pull requests:** [#39](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/39)

## 2026-12-26: Deleting and archiving a chronicle

- **Goal:** let a Storyteller delete a chronicle without deleting their account, or archive one that is not played.
- **What the agent did:** added a form at the bottom of the chronicle's page. The database already allowed this and turned the players' characters into drafts. A chronicle or a table can also be archived and restored. It stays readable, and the database refuses joining, sending characters, rolls and XP there. The terms now say that a chronicle can be deleted at any time.
- **Instructions that mattered:** deleting a chronicle does not delete a player's character sheet. Copies without a player go with the chronicle, as the owner had said before. An archive keeps all the information.
- **What went wrong:** the policy had promised that sheets go with their chronicle while nothing in the app could delete one. The agent noticed while checking that promise.
- **Decisions:** the agent asks for the chronicle's name before deleting, because every table's rolls go too. It also chose that an archive is read-only.
- **Pull requests:** [#38](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/38)

## 2026-12-26: Asking a Storyteller to remove a character

- **Goal:** give players a say about a character that stays with a Storyteller, without taking the choice from the Storyteller.
- **What the agent did:** added a request to the character's page and to the last step of deleting an account. The Storyteller sees it with two buttons, Keep and Remove, until they answer. The request says when the app will remove the character without an answer. A daily job does that after 30 days, and both the Storyteller and the player get a notice. Someone who deletes their account gets the answer by email. Their address is kept apart from the sheet for that, for 31 days at most. The policy and the data download include the request.
- **Instructions that mattered:** the Storyteller decides, and nothing is removed by force. The request stays visible until it is answered, and after a month without an answer the app acts.
- **What went wrong:** nothing recorded.
- **Decisions:** the owner chose the month and that the Storyteller decides. Without an answer, the character is removed, with a notice before and after. The owner also chose to keep the email for that time. The agent limited that to people who ask, and chose that an answer stands, so nobody can ask for the same copy twice, and that a player can take a request back.
- **Pull requests:** [#37](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/37)

## 2026-12-26: Privacy policy within reach on every page

- **Goal:** let people open the privacy policy from any page.
- **What the agent did:** checked every page. All had the link at the bottom, apart from "not found" and the page after a crash. Those two now have it, and the menu links to the policy as well. The page that confirms a deletion now opens only from the emailed link, and otherwise leads to the account page. The policy only says what a deletion removes and what stays, without links or steps. It now also says that a character left in a chronicle has no link to its player, and is deleted with the chronicle.
- **Instructions that mattered:** the privacy policy should be reachable from any page, but account deletion only from the account page. Keep the two apart. A character sheet is not personal data once the player is removed from it.
- **What went wrong:** nothing in the app. A browser test of the "Try again" button clicked the sentence above it, so the button looked broken until the test was fixed.
- **Decisions:** the agent added the link to the menu, because the bottom of a long character sheet is far away. It kept a warning in the policy, because a player can write about themselves in a character's story.
- **Pull requests:** [#37](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/37)

## 2026-12-25: Email works for deleting an account too

- **Goal:** let people confirm the deletion of their account the same way as they log in.
- **What the agent did:** the page behind the emailed link now takes the username or the email, with the password. It shares that code with the login.
- **Instructions that mattered:** the owner deleted a real account on the live site, which worked, and wanted to use the email address there as well.
- **What went wrong:** nothing.
- **Decisions:** the agent kept the username as an option and added the email, because login takes both.
- **Pull requests:** [#37](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/37)

## 2026-12-25: A map of the code for agents

- **Goal:** order the repository so that agents can find their way in it more easily.
- **What the agent did:** read all source files and migrations, and wrote a [code map](code-map.md): how a task runs through the app, what has to change together, a line for every file, and the database as it is after all migrations. `CLAUDE.md` starts with it and now has its rules under headings. A test fails when a file is missing from the map.
- **Instructions that mattered:** make it readable for agents, with a code graph. The graph took its links from the code itself, and every description comes from reading the file.
- **What went wrong:** nothing recorded.
- **Decisions:** the agent chose not to move or rename any code, because three other pull requests were open on the same files. Those were merged first, and the map covers them.
- **Pull requests:** [#36](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/36)

## 2026-12-25: Play mode and spending XP

- **Goal:** give the sheet one mode for playing and one for spending XP, like another character app that the owner knows.
- **What the agent did:** added a switch to approved sheets. Play keeps the trackers and rolls. Spend XP shows prices next to each trait, and has the log. The Storyteller awards XP, undoes spends, and can ask to accept each spend first. The database checks the price and the XP left, and changes the dots and the log together. The log is also in the download of account data. The sheet also lists what Blood Potency sets.
- **Instructions that mattered:** two separate modes. The specification from the start of the project already had the prices, awards with a reason, the log, the undo and the optional approval. The owner sent the Blood Potency tables of their rulebook.
- **What went wrong:** the Blood Surge dice on the sheet matched the publisher's online table and were 1 higher than in the owner's book. They now follow the book.
- **Decisions:** the agent made its own design instead of copying the other app. It also chose that only the Storyteller undoes spends, that dots they change by hand cost no XP, that generation limits how much Blood Potency XP can buy, and that a character that comes back with other dots starts a new log. The specification also wants house prices for each chronicle. Those are not built yet.
- **Pull requests:** [#33](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/33)

## 2026-12-25: Fixing what the design review found

- **Goal:** fix the seven design problems from the review that were not about accessibility.
- **What the agent did:** on phones, a roll opens above the Roll button and the sheet stays where it was. On laptops, the Roll button stays on screen. The front page says what the app is. Rolls come first on a chronicle's page on phones. The invite link shows its full address. The buttons that take back or delete a character moved below the sheet. The app has an icon and a preview picture.
- **Instructions that mattered:** fix all of the findings on the list.
- **What went wrong:** the page still jumped when the panel opened. The space kept free for the Roll bar was set on the whole page, so the browser also scrolled for buttons inside the bar. It is now set on the other controls.
- **Decisions:** the agent chose the sentence on the front page, the icon and the preview picture, all from the app's own die drawings. It also chose to show only the last 5 rolls at first on phones, so that the characters stay in reach.
- **Pull requests:** [#34](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/34)

## 2026-12-25: Every language, but no fancy fonts

- **Goal:** keep strange letters out of names and sheets, without limiting anyone to English.
- **What the agent did:** typed and imported text now goes through one rule. Letters that imitate a font become plain letters, piled-up accents are cut to three, and hidden characters are taken out. The database refuses the same characters from anyone who writes to it without the app. Arabic and Hebrew now read from right to left, also inside an English sentence.
- **Instructions that mattered:** do not limit text to English, avoid oddly fonted English, and accept scripts that are written backwards.
- **What went wrong:** nothing recorded.
- **Decisions:** the agent chose to change fancy letters into plain ones instead of showing an error, and to leave text from before this rule alone until someone edits it. Letters that only look alike in another alphabet, such as a Cyrillic "а", stay, because real languages use them. Usernames keep their own, stricter rule.
- **Pull requests:** [#35](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/35)

## 2026-12-25: Downloading characters and account data

- **Goal:** let players take their characters and their data out of the app.
- **What the agent did:** every character has a "Download spreadsheet" button, and importing that file gives the same sheet again. The account page has "Download my data": one .zip with everything stored about that person, and a spreadsheet for each character. The privacy policy says what is in it and what is not.
- **Instructions that mattered:** the spreadsheet has to import back cleanly. Do not hand out what others keep private without asking the owner first.
- **What went wrong:** nothing recorded.
- **Decisions:** the owner decided that the download says which characters have Storyteller notes, but not what the notes say. The agent left out hidden difficulties and the sheets in copies that a Storyteller kept. It also chose that only a character's player can download it, not the Storyteller.
- **Pull requests:** [#32](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/32)

## 2026-12-25: Notice when the policies change

- **Goal:** tell everyone with an account when the privacy policy or terms change.
- **What the agent did:** added a list of policy changes. A new line in it sets the date on the page and shows a notice in the app to every account, until that person closes it. The database remembers who saw which version. People who sign up start with the current one.
- **Instructions that mattered:** notify registered users of updates to policies.
- **What went wrong:** nothing.
- **Decisions:** the agent chose a notice in the app over email, because the app has no service for sending email to everyone. People who had an account before the policy existed get a first notice about it.
- **Pull requests:** [#31](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/31)

## 2026-12-25: Jumping to any Health damage or Hunger

- **Goal:** set damage and Hunger in one press during play, not one step at a time.
- **What the agent did:** a press on an empty Health box now fills every empty box up to it with superficial damage. The Hunger boxes can be pressed too, and set Hunger to that number.
- **Instructions that mattered:** jump straight to any number of superficial damage, and to any Hunger up to 5. A second press must only make that one box aggravated, never the whole run.
- **What went wrong:** nothing recorded.
- **Decisions:** the agent gave Willpower the same jump, because it uses the same boxes. A press on the current Hunger takes 1 off, as the dots on the sheet do.
- **Pull requests:** [#30](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/30)

## 2026-12-25: Importing the PDF sheet that tables really use

- **Goal:** make PDF import work with a real sheet, not only with test files.
- **What the agent did:** the owner sent the sheet that their table uses. The import now reads all of its dots, specialties, Disciplines, powers, merits, flaws, Humanity and convictions. The result was compared with the PDF by eye, and its dots cost exactly the XP that the sheet names. Then the agent tried made-up files with the layouts that other sheets use, and fixed the ones that failed. The owner then sent the official fillable sheet, and the import learned its Disciplines, advantages, specialties, Blood Potency and Humanity.
- **Instructions that mattered:** the owner's sheet itself, and to leave out the names of other tools.
- **What went wrong:** the first version would have refused this sheet, because its fields have short names such as "AniKen-3". Humanity is not stored in the form at all: the ticks are drawn on the page, so the import looks at where those pictures are. The test with other layouts showed that spreadsheets were read too strictly: dots written as `3/5`, ⚫⚪ or `Strength: 3`, dots below their label, and any workbook with tick boxes were all refused. A specialty in brackets after a skill lost that skill's dots. On the official sheet, only the attributes and skills were found at first, and a trait with just its fourth dot ticked counted as 1.
- **Decisions:** the agent chose to leave out the summaries after merit and power names, and to let the player fill in earlier XP, because the sheet only has a total. The owner's sheet is not in this repository. The tests use a made-up one with the same fields.
- **Pull requests:** [#29](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/29)

## 2026-12-25: Design review and accessibility

- **Goal:** review the design again, and make the app accessible even where no law asks for it.
- **What the agent did:** went through every page on three screen sizes with an automatic checker, a keyboard and a narrow screen, against WCAG 2.2 level AA. Fixed what that found, added an accessibility statement and a test for the colours. The other design findings went to the owner as a list, and were fixed afterwards.
- **Instructions that mattered:** meet the guidelines even if they are not required, and add a short statement.
- **What went wrong:**
  - The list for choosing a chronicle had no styling at all, because the page read the style from a file that only works in the browser. The automatic checker did not notice. It came up while looking at the screenshots.
  - The first fix for the focus after "Edit sheet" did nothing. React reused that button as the save button, which starts switched off.
- **Decisions:** the agent chose level AA of version 2.2, and to say in the statement that nobody has tested the app with a screen reader yet.
- **Pull requests:** [#34](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/34)

## 2026-12-25: Several tables in one chronicle

- **Goal:** let a Storyteller run a living world, with more than one group causing havoc in the same chronicle.
- **What the agent did:** gave a chronicle tables. Each has its own invite, players, characters and roll log, and players see only their own. The Storyteller switches between tables, and adds, renames or deletes them. Every existing chronicle became one table with everything it had.
- **Instructions that mattered:** the groups play separately, but in one chronicle.
- **What went wrong:** nothing recorded.
- **Decisions:** the owner wanted several tables. The agent chose to hide the names of other tables and their players, to let one person play at more than one table, and to delete only tables that were never used. NPCs and notes about the world do not exist yet, so there is nothing of that kind to share between tables. Notes on characters already work across them.
- **Pull requests:** [#28](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/28)

## 2026-12-25: Characters from before the app

- **Goal:** let tables that already played bring their characters in, with the XP they earned.
- **What the agent did:** added "XP from earlier play" to the origin step, which the Storyteller accepts by approving the character. Added an import from fillable PDFs and spreadsheets that ends in a normal draft. Tried both in a browser against a local Supabase.
- **Instructions that mattered:** check that an imported file really is a character sheet. Support PDF and spreadsheets, and block Excel files that could run code.
- **What went wrong:** the first template had example text next to the empty cells, which the import would have read as answers. It was removed before the first test.
- **Decisions:** the owner chose the file types. The agent chose to read files in the browser and never upload them, a maximum of 500 XP, to open out-of-clan Disciplines and extra specialties for these characters, and to ignore scripts in PDFs instead of refusing them, because fillable sheets often use them for sums. PDF import has only been tried with a test PDF, not with a sheet that a table uses.
- **Pull requests:** [#26](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/26)

## 2026-12-25: Picking a roll from the sheet

- **Goal:** stop the sheet from starting every roll with Strength, and let players roll with specialties, Disciplines, merits and backgrounds.
- **What the agent did:** a roll now starts empty and asks for an attribute. Roll stays off until one is picked. When the picked skill has a specialty, a tick box next to Roll adds its die. A Discipline, merit or background can be picked in place of a skill.
- **Instructions that mattered:** nothing should be selected by default, a specialty can be ticked on and off, and powers and some merits need their own pools.
- **What went wrong:** the sheet stored specialties but never used them in a roll. That came up when the owner asked what the modifier was for.
- **Decisions:** a specialty adds 1 die, as in V5. The agent let a second press on an attribute leave it out again, as skills already did.
- **Pull requests:** [#24](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/24)

## 2026-12-25: Privacy policy sorted by kind of data, and a cookie notice

- **Goal:** make the privacy policy easier to read and more open about risks.
- **What the agent did:** rebuilt the page around each kind of data. Every part says why the app needs it, who sees it, how long it stays, what the player risks and how to lower that risk. Added a cookie notice that shows until it is closed, and a "Keep me logged in" box at login.
- **Instructions that mattered:** build it like the policy of another site that the owner liked. Add a cookie banner.
- **What went wrong:** the agent first thought that all cookies of the app were exempt from consent. Reading the EU guidance showed that a login that outlasts the browser session is not, and Supabase keeps logins for 400 days.
- **Decisions:** the agent took over the order and the openness of the example, but wrote its own text. It kept the parts on rights, legal grounds and age, which the example does not have, because the GDPR asks for most of them. The notice has no accept or reject button: login cookies for one browser session are exempt from consent, and the box at login asks for the longer ones.
- **Pull requests:** [#27](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/27)

## 2026-12-25: Characters stay after their player leaves, and Storyteller notes

- **Goal:** let a table keep playing with a character whose player is gone.
- **What the agent did:** a character in someone else's chronicle now keeps its sheet and loses its player when that player deletes their account. If the player takes the character back or leaves, the Storyteller keeps a copy of the latest sheet. The chronicle shows a notice, and the Storyteller can edit or remove the character. Storytellers also got private notes on every sheet they can see. The privacy policy and the account pages say all this.
- **Instructions that mattered:** keep the sheet if the character is part of a chronicle, tell the Storyteller, keep their version up to date from the approval on, and never pass on player notes unless they were shared. Take the mentions of one country's law out of the policy and follow the GDPR, the stricter law.
- **What went wrong:** the version that went live earlier that day deleted every character with the account. The next version made the copy only when the player deleted the character, so the Storyteller lost sight of it before that.
- **Decisions:** the owner decided what stays. The app has no player notes yet, so the agent wrote the rule down for when they come. The agent chose to keep the Storyteller's notes hidden from the player, to show the notice in the app and not by email, to keep characters that still wait for approval too, to count the story fields as part of the sheet, and to leave no copy when the Storyteller had sent the character back.
- **Pull requests:** [#25](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/25)

## 2026-12-25: Privacy policy, terms and account deletion

- **Goal:** tell players what the app stores, and let them delete their account themselves.
- **What the agent did:** wrote a privacy policy and terms from what the database, cookies and hosts really keep, and linked them on every page. Added an account page that deletes the account through a link sent by email, and a contact form for privacy requests. Tried it all in a browser against a real local Supabase.
- **Instructions that mattered:** leave data export for later, so the policy does not promise it. Hide the contact address. Confirm deletion through the account's email, and then again with username and password. Name the site in the policy, not its owner.
- **What went wrong:**
  - The first version confirmed deletion with only the password, and took character names off the rolls that stay. The owner changed both.
  - Deleting the login was not enough. Supabase keeps its own list of logins with the email in it, so deletion now clears that person's entries too.
- **Decisions:** the owner chose a contact form over showing the address, and to keep a deleted player's rolls with the character's name. The agent chose to delete a chronicle together with its Storyteller's account, and to limit the form to 10 messages an hour.
- **Pull requests:** [#23](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/23)

## 2026-12-25: Devlog written back to the start

- **Goal:** keep the devlog as the work happens, instead of writing it at the end of the course.
- **What the agent did:** wrote the entries below from the project's records, and made a devlog entry part of every pull request through `CLAUDE.md`.
- **Instructions that mattered:** work backwards through what was already done, and make it clearer.
- **What went wrong:** the spec had asked for an entry after every session since 13 December, but the rule never reached `CLAUDE.md`, so no agent followed it. It is there now.
- **Decisions:** the devlog is written during the work. The agent chose one entry per piece of work, because one entry for each day would have mixed many topics.
- **Pull requests:** the one that adds this file.

## 2026-12-25: Picking by name, healing and rolling from any sheet

- **Goal:** make the sheet follow the rules more closely, both while creating a character and in play.
- **What the agent did:**
  - Specialties and Disciplines are offered only where the rules give them. Merits, backgrounds, flaws and powers are picked by name, without rules text.
  - Health and Willpower boxes can be clicked. The sheet got buttons for Heal, Reset after a day's sleep, Roll Remorse and Accept the loss.
  - Any saved sheet can roll. Rolls before approval are practice and are not stored.
- **Instructions that mattered:** a day's sleep clears superficial Willpower but never aggravated. Rolling belongs on saved sheets, not in character creation.
- **What went wrong:**
  - Stains moved onto filled Humanity boxes at the owner's request, then moved back when the owner saw that the rulebook does it differently.
  - The owner could not find how to roll from a sheet. Rolling only appeared after approval, and nothing on the page said so. A note came first, then rolling on every sheet.
  - The agent also put the roll panel into character creation. The owner had it removed.
  - A slow database test passed its 5 second limit on a busy machine, so the two slowest tests got more time.
- **Decisions:** one free specialty besides the fixed ones, after the owner asked for the reasons on both sides. Heal rolls the Rouse check itself. The free roller is now called the dice tray.
- **Pull requests:** [#21](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/21)

## 2026-12-25: A menu with separate Characters and Chronicles pages

- **Goal:** stop characters and chronicles from sharing one page.
- **What the agent did:** gave each its own page, with a top bar on wide screens and a side menu on phones. Old links to the shared page still work.
- **Instructions that mattered:** a side menu on phones, a top bar on desktop.
- **What went wrong:** #21 was merged first and changed two of the same files, so this pull request had conflicts. The agent merged `main` into it and ran the tests again.
- **Decisions:** the agent chose to open Characters after login, and to show the menu on the dice tray for people who are logged in.
- **Pull requests:** [#20](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/20)

## 2026-12-25: Dots left and a clear button

- **Goal:** fix two gaps the owner found while making a character on a phone.
- **What the agent did:** the attributes and skills steps now show how many dots of each level are left, in a bar that stays in view. A button clears the step.
- **Instructions that mattered:** keep the part that worked, where used-up levels can no longer be picked.
- **What went wrong:** nothing recorded.
- **Decisions:** the agent chose to clear specialties together with the skill dots, and to keep the skill build.
- **Pull requests:** [#19](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/19)

## 2026-12-24: Repository tidied up

- **Goal:** make the repository easier to find your way in. To the owner it looked as if everything had been thrown in one place.
- **What the agent did:** sorted 23 loose component files into folders by feature, shortened the import paths and added a map to `docs/development.md`. The README picture was updated to the current sheet.
- **Instructions that mattered:** organize the repository so it looks less cluttered.
- **What went wrong:** nothing recorded. Pages behind the login were not opened in this check, because no database was connected.
- **Decisions:** the agent left the migrations, and the folders that merged migrations refer to, where they were.
- **Pull requests:** [#17](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/17), [#18](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/18)

## 2026-12-24: Storyteller difficulty and returning characters

- **Goal:** settle the last two findings from the edge-case testing below.
- **What the agent did:** the Storyteller can set, change, hide and reveal the difficulty of a roll already made. A character that goes back to draft is checked against the creation limits again if its origin changed.
- **Instructions that mattered:** the owner's rule from the spec that a difficulty can be hidden and is the Storyteller's to set.
- **What went wrong:** the agent read a short message from the owner as dropping both questions, withdrew them and closed the work. The owner pointed out that they were still unanswered, so the agent asked again and then built both.
- **Decisions:** the owner chose to check again and to build the hidden difficulty. The agent kept hidden numbers in a separate table that only the Storyteller can read, because everyone at the table can read the rolls.
- **Pull requests:** [#16](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/16)

## 2026-12-24: Character creation in steps

- **Goal:** make character creation less overwhelming, and stop dots from being maxed out while editing.
- **What the agent did:** split creation into six steps that each save. Players pick a skill build, and dots stop at what the build, free dots and starting XP allow. Limits show next to the part they are about.
- **Instructions that mattered:** choose a build such as Jack of all trades or Specialist, but do not show it on the finished sheet. Split the one big limits panel.
- **What went wrong:** the first version of the limits (#11) refused a sheet only when it was sent for approval, so players could still fill in every dot first. Supabase's Performance Advisor also found a missing index on the rolls. The agent added it, with a test that catches the next one.
- **Decisions:** the owner asked for the steps and the builds. The Storyteller has no limits.
- **Pull requests:** [#15](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/15)

## 2026-12-24: Edge-case testing and fixes

- **Goal:** have a separate agent try to break the app before players are invited.
- **What the agent did:** compared 50,000 random rolls with a second scorer written from the rules, compared 3,000 random characters between the sheet and the database, and tried logins, permissions and pages in a browser. It reported nine problems before changing any code. Seven were then fixed.
- **Instructions that mattered:** run edge cases separately from the agents that build features.
- **What went wrong:** the dice rules and permissions held up, but the testing found real bugs in earlier work:
  - A login link could send people to another website.
  - Unsaved sheet edits disappeared without a warning.
  - The same Discipline listed twice gave free dots. This was fixed in #11 before it was merged.
  - The player and the Storyteller blocked each other when both had the same sheet open.
  - Sign-up errors hid the real reason, and entries past the 40th vanished.
- **Decisions:** the last two findings needed a rule from the owner. They became the Storyteller difficulty entry above.
- **Pull requests:** [#14](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/14), [#11](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/11)

## 2026-12-24: Creation limits, starting XP and a login main page

- **Goal:** stop players from starting with maxed-out characters.
- **What the agent did:** wrote the limits in `docs/character-rules.md` and enforced them on the sheet and in the database. Generation, age and predator type set Blood Potency, free dots and starting XP. The site now opens on login, with a tab to the free roller.
- **Instructions that mattered:** the table uses the official rules, plus homebrew merits and the option of 1 dot in each of three Disciplines. Starting XP may be saved.
- **What went wrong:**
  - The first version left out starting XP and predator types, which the owner then asked for.
  - Some numbers came from fan pages or from the agent's memory. The agent said so, then checked the clans and predator types against the official wiki. That turned up two missing limits, for Baggers and Farmers.
  - The agent had blocked raising Blood Potency with starting XP without saying it was its own choice. The owner's table allows it, so it was changed.
- **Decisions:** thin-bloods may pick a predator type, Grim Reaper and Trapdoor were added, there is no field for sect, and Blood Potency does not rise just from gaining XP.
- **Pull requests:** [#11](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/11)

## 2026-12-24: Typed numbers, pool details and the skull count

- **Goal:** make the roller faster to use, and use the empty space on wide screens.
- **What the agent did:** pool numbers can be typed. Each roll from a sheet lists what made its pool. Each merit and flaw has its own effect on rolls. After a reroll, brackets show the skulls that still count.
- **Instructions that mattered:** some flaws remove dice, and some merits add dice only to certain pools.
- **What went wrong:**
  - The agent suggested that a flaw always takes away its dots. The owner's answer was that it depends on the flaw, so each one got its own setting.
  - The brackets counted a die that was a skull twice only once. The score was right, but the number shown was not. The owner spotted it on a real roll, and a test now covers it.
  - Rows of 12 dice were wider than the table needs, and were cut to 8.
- **Decisions:** at most 8 dice in a row. The player ticks the merits and flaws that apply, and nothing is added automatically.
- **Pull requests:** [#10](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/10), [#12](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/12), [#13](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/13)

## 2026-12-24: Accounts, chronicles, sheets and saved rolls

- **Goal:** build the core app on a real database.
- **What the agent did:** added sign-up with a verified email, chronicles with invite links, the V5 sheet, rolls stored by the server and a live roll log. Access rules are enforced and tested in the database. The README was rewritten around the live site.
- **Instructions that mattered:** keep as little as possible about users: a username, a password and an email for verification and password resets.
- **What went wrong:**
  - The first sign-up on the live site failed. The agent could not see the logs and guessed that the mailbox password was missing in Supabase. Sign-up worked once a new one was set, though the first email landed in spam.
  - The new dice drawings clashed with this work and had to be merged in.
  - The README still sent readers to a local address, and the credits said twice that the app is unofficial. The owner caught both.
  - Live updates of the roll log could not be tested before the merge. The records do not show a check with two real accounts since.
- **Decisions:** Supabase over Neon ([decision 1](decisions/0001-supabase.md)), with a regular check to keep the free database awake. Dots lock once the Storyteller approves a character ([decision 2](decisions/0002-character-permissions.md)).
- **Pull requests:** [#8](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/8)

## 2026-12-24: Dice redrawn as D10s

- **Goal:** make the dice look like real D10s, with symbols that sit in the middle.
- **What the agent did:** drew three options for the dice and three more for the crits, and put the chosen one on the page. Added a button that rolls all bonus dice at once.
- **Instructions that mattered:** a sharper diamond shape, curved fangs on the hunger crit, and something extra on the normal crit.
- **What went wrong:** centring took several rounds, because what measured as centred did not look centred. The agent even moved the skull down when it had to go up, which needed a second pull request. Larger dice were tried and undone.
- **Decisions:** the owner picked the bold edge for crits over the agent's recommendation, and a thinner edge over larger dice.
- **Pull requests:** [#7](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/7), [#9](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/9)

## 2026-12-24: New look for the roller

- **Goal:** give the roller a design of its own.
- **What the agent did:** drew three directions on desktop and phone before changing the page, then built the chosen mix: black, white and red, with a large result panel. Added the official Dark Pack logo that Paradox's fan terms require.
- **Instructions that mattered:** the lettering of the first design with the colors of the third, more compact on phones, numbered rows that scroll, and a count of successes, fails, skulls and crits.
- **What went wrong:** the first drawings took too much room on a phone. The chosen one was redrawn so that a roll of up to 10 dice fits on one screen.
- **Decisions:** the look is the owner's mix of two designs. The Dark Pack logo is an exception to the rule against official art.
- **Pull requests:** [#6](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/6)

## 2026-12-24: More than one Willpower per roll

- **Goal:** match how the table plays: Willpower is not limited to once per roll.
- **What the agent did:** changed the rules, the engine, the tests and the roller together. Default V5 still allows one.
- **Instructions that mattered:** Willpower spent on rerolls must come off the character sheet once there is one.
- **What went wrong:** once per roll had been the agent's suggestion for a case the rules left open. The owner accepted it earlier that day and changed it after using the roller.
- **Decisions:** the same die can be rerolled again, and every skull along the way costs 1. Each reroll marks 1 superficial Willpower damage and stops when none is left.
- **Pull requests:** [#5](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/5)

## 2026-12-24: First playable roller, online

- **Goal:** something the table can open and roll with.
- **What the agent did:** built the web roller on top of the engine, with the server rolling the dice. The owner put it online with Vercel, and later merges go live by themselves.
- **Instructions that mattered:** dice show a blank, an ankh, a skull or a crit like the physical V5 dice, with fangs on the red ones.
- **What went wrong:**
  - The rules said that rerolling a skull removes its −1. At the owner's table the −1 stays, so the rule, engine and tests were changed.
  - The score then followed the new rule, but the screen did not explain it. A small follow-up added the text.
  - The agent's network settings blocked the live site at first. It tested a live roll after the owner allowed the address.
- **Decisions:** a skull rerolled into another skull costs 2. All icons are the project's own drawings.
- **Pull requests:** [#2](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/2), [#3](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/3), [#4](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/4)

## 2026-12-24: Dice engine and its tests

- **Goal:** follow the teacher's advice after approving the proposal: write the homebrew rules case by case first, then build the engine with tests.
- **What the agent did:** wrote the rules as numbered cases in `docs/dice-rules.md`, then an engine without any screen or database code, with 62 tests named after the cases. It also broke seven rules on purpose to check the tests.
- **Instructions that mattered:** start with the part that is easy to get subtly wrong: skulls, the first pair of 10s and Willpower rerolls.
- **What went wrong:**
  - Writing the cases down showed nine situations the rules did not cover, and the owner had to settle them.
  - The tests caught only six of the seven broken rules, so one more test was added.
  - The agent could read the repository but not push to it, until the owner installed the Claude GitHub App.
- **Decisions:** the final dice decide whether a crit is clean or messy. A crit that falls below 0 shows both flags. The owner accepted the agent's suggestions for the seven smaller cases.
- **Pull requests:** [#1](https://github.com/burningmonkey-eng/vtm5e-hosting/pull/1)

## 2026-12-15: Project proposal

- **Goal:** a short document that explains the project to the teacher.
- **What the agent did:** wrote the proposal from the spec. The teacher approved it on 24 December.
- **Instructions that mattered:** explain who the users are.
- **What went wrong:** the first version had too much detail for its reader. The owner had the dice rules cut to two sentences and the timeline removed.
- **Decisions:** the proposal describes goals, users, features and scope, not the rules.
- **Pull requests:** none, this was before the repository.

## 2026-12-13: Project spec

- **Goal:** turn an idea into a plan: an online V5 character sheet and a roller for the table's homebrew rules.
- **What the agent did:** asked about the rules, the users and the course, then wrote the spec and updated it with each answer.
- **Instructions that mattered:** any die can be a skull. Bonus dice and Willpower are the player's choice. Flags inform the table and never act by themselves. The app must work on phones, tablets and computers.
- **What went wrong:**
  - The agent first called every crit with a hunger 10 messy, and later asked whether a second pair could make a roll messy. The owner corrected this: only the first pair counts, and normal 10s form it first.
  - The dice section grew too long, and the owner had it trimmed twice.
- **Decisions:** a public repository with a changelog and `CLAUDE.md`, online hosting, a switch between homebrew and default V5, and a devlog and final report as the course write-up.
- **Pull requests:** none, this was before the repository.
