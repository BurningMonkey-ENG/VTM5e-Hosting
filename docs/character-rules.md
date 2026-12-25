# Character creation

The official V5 creation rules, with two changes from our table: homebrew merits, and a third way to spread Discipline dots.

## Free dots

| Area | Free dots |
| --- | --- |
| Attributes | One at 4, three at 3, four at 2, one at 1 |
| Skills, Jack of all trades | One at 3, eight at 2, ten at 1 |
| Skills, Balanced | Three at 3, five at 2, seven at 1 |
| Skills, Specialist | One at 4, three at 3, three at 2, three at 1 |
| Disciplines | 2 dots in one clan Discipline and 1 in another, or 1 dot in each of three (homebrew). Caitiff pick any. Thin-bloods get 1 dot of Thin-Blood Alchemy, with its merit |
| Merits and backgrounds | 7 dots, homebrew merits included. Thin-bloods get 3 more for thin-blood merits |
| Flaws | 2 dots |

## Generation and age

| Age | Generation | Blood Potency | Starting XP | Other |
| --- | --- | --- | --- | --- |
| Childer | 14th to 16th | 0 | 0 | |
| Childer | 12th or 13th | 1 | 0 | |
| Neonate | 12th or 13th | 1 | 15 | |
| Ancilla | 10th or 11th | 2 | 35 | 2 more merit dots, 2 more flaw dots, 1 less Humanity |

Thin-bloods are childer of the 14th generation or later, with Blood Potency 0. Humanity starts at 7.

## Characters from before the app

A character that was already played gets its earned XP on top of the starting XP, from 0 to 500.

- The player fills in "XP from earlier play" in the origin step: everything it earned, spent or not. The Storyteller sees the amount and accepts it by approving the character. After that only the Storyteller changes it.
- It pays the same prices as [starting XP](#spending-starting-xp). The rules for clan, generation, age and predator type still apply.
- It opens every Discipline and a specialty in every skill with dots. Thin-Blood Alchemy stays with thin-bloods, who get no others this way.
- The app does not count XP spent on specialties, rituals or ceremonies. The Storyteller checks those.

### Importing a sheet

A player can import a sheet from a fillable PDF, an .xlsx or a .csv file. It becomes a draft like any other, so the limits and the Storyteller's approval still apply.

- The browser reads the file. Only the dots and text that it found are sent to the server, which checks them again.
- A file counts as a V5 sheet when all 9 attributes have dots and at least 20 of the 27 skills are named. Anything else is refused.
- What a file is comes from its contents, not from its name. Refused: macros (also in a renamed file), ActiveX, embedded files, links to other files, passwords, and files over 10 MB. Formulas and scripts inside a PDF are never run.
- In a spreadsheet, the dots stand to the right of the trait's name: a number, `3/5`, marks such as ●●○, ★★☆ or ***, or one ticked cell for each dot. They can also be in the same cell, as in `Strength: 3`. When that does not give all 9 attributes, the app tries the cells below the names, and then the cells to the left.
- A specialty can stand after the dots, or in brackets after the skill, as in `Brawl (Knives)`.
- A sheet without a single dot above the first in its attributes counts as empty and is refused.
- In a PDF, the form fields have to be named after the traits, such as `Strength` or `Strength1` to `Strength5`. Something may stand in front, as in `Page1.Strength1`. The last ticked dot counts, so ticking only the fourth is 4 dots.
- A common fan-made sheet, with fields such as `AniKen-3`, is read in full. Its merits, backgrounds and flaws share one list, so the app's own lists tell them apart, and unknown ones come in as merits. Summaries after a name are left out. Health, Willpower damage, notes and the description are not imported.
- The official fillable sheet is read in full too. Touchstones and convictions share one box there, so all of it comes in as convictions. Its Humanity boxes only work in Adobe Acrobat; when they are empty, the player is told to set Humanity.
- The player sees what was found and what was not before importing.

### Exporting a sheet

A player can download each of their characters as an .xlsx. Importing it gives the same sheet, with damage, Hunger, stains, convictions and the dice of each merit, and it can be changed in a spreadsheet app in between. The first cell tells the app that the file is its own, so keep that cell and the bold headings. The import is a new draft: its chronicle, approval and rolls do not come along.

## Predator types

Each type gives one free dot in one of its Disciplines, a specialty and the dots below. The free dots count on top of the ones above.

| Type | Discipline | Merits and backgrounds | Flaws | Other |
| --- | --- | --- | --- | --- |
| Alleycat | Celerity or Potence | 3 | | Humanity −1 |
| Bagger | Blood Sorcery, Oblivion or Obfuscate | 3 | 2 | |
| Blood Leech | Celerity or Protean | | 4 | Humanity −1, Blood Potency +1 |
| Cleaver | Animalism or Dominate | 2 | 1 | |
| Consensualist | Auspex or Fortitude | | 2 | Humanity +1 |
| Extortionist | Dominate or Potence | 3 | 2 | |
| Farmer | Animalism or Protean | | 2 | Humanity +1 |
| Graverobber | Fortitude or Oblivion | 4 | 2 | |
| Grim Reaper | Auspex or Oblivion | 1 | 1 | Humanity +1 |
| Osiris | Blood Sorcery or Presence | 3 | 2 | |
| Sandman | Auspex or Obfuscate | 1 | | |
| Scene Queen | Dominate or Potence | 2 | 1 | |
| Siren | Fortitude or Presence | 2 | 1 | |
| Trapdoor | Obfuscate or Protean | 2 | 1 | |

The specialty goes to one of these skills:

| Type | Skills |
| --- | --- |
| Alleycat | Intimidation or Brawl |
| Bagger | Larceny or Streetwise |
| Blood Leech | Brawl or Stealth |
| Cleaver | Persuasion or Subterfuge |
| Consensualist | Medicine or Persuasion |
| Extortionist | Intimidation or Larceny |
| Farmer | Animal Ken or Survival |
| Graverobber | Occult or Medicine |
| Grim Reaper | Awareness or Larceny |
| Osiris | Occult or Performance |
| Sandman | Medicine or Stealth |
| Scene Queen | Etiquette, Leadership or Streetwise |
| Siren | Persuasion or Subterfuge |
| Trapdoor | Persuasion or Stealth |

Only Banu Haqim and Tremere can take Blood Sorcery this way, and only Hecata can take Oblivion as a Bagger. Ventrue cannot be Baggers or Farmers. Thin-bloods can have a predator type.

## Specialties

A skill needs at least 1 dot to have a specialty. A new character gets:

- one in each of Academics, Craft, Performance and Science that has dots
- one from the predator type
- one in any skill

The skills step only offers these, unless the character has XP from earlier play. The Storyteller can write one in any skill.

## Spending starting XP

| Trait | Cost |
| --- | --- |
| Attribute | 5 × the new level |
| Skill | 3 × the new level |
| Clan Discipline | 5 × the new level |
| Other Discipline | 7 × the new level |
| Discipline of a Caitiff | 6 × the new level |
| Merit or background | 3 per dot |
| Blood Potency | 10 × the new level |

- The app finds the cheapest way to reach the dots on the sheet, so players only set the dots they want.
- A Discipline can be listed only once.
- While creating a character, players are only offered the Disciplines of their clan and predator type, unless they have XP from earlier play. The Storyteller can add others.
- Merits, backgrounds, flaws and Discipline powers are picked by name. The lists hold only names, dots and the second Discipline a power needs, from the [official wiki](https://vtm.paradoxwikis.com). Homebrew ones, rituals and ceremonies are typed.
- Each Discipline dot gives one power of its level or lower.
- Nobody has to spend it. What is left stays saved on the character.
- With these starting amounts, only an ancilla can afford more Blood Potency: from 2 to 3, for 30 XP. Farmers stay below 3.

## How the limits work

- The player picks one of the three skill builds before setting skills. An older sheet without a build is held to the one that fits it best.
- The sheet stops dots at what the free dots and starting XP pay for. A rating that is already higher stays until the player lowers it.
- They also apply when a player sends a character for approval, and to dots the player changes while it waits.
- A sheet with dots left can be sent. So can one with too few or extra flaws.
- After approval, only the Storyteller changes clan, generation, age, predator type, skill build and XP from earlier play.
- The Storyteller has no limits.
- A character that was already approved can return to the same chronicle with the dots it had. If its clan, generation, age, predator type, skill build or XP from earlier play changed, the limits apply again.
- The Storyteller checks what the app cannot: specialties, Humanity, the dice a merit adds to rolls, and that predator type dots went to the right merits.

[`src/character/creation.ts`](../src/character/creation.ts) shows the limits on the sheet, and the database enforces them. A test runs the same sheets through both.

## XP after approval

An approved character opens in play mode, with the trackers and rolls. The "Spend XP" mode shows the price of the next dot of every trait, and a log.

| Bought | Cost |
| --- | --- |
| Attribute, skill, Discipline, merit, background, Blood Potency | As [above](#spending-starting-xp) |
| Specialty | 3 |
| Ritual, ceremony or thin-blood formula | 3 × its level |

- **Earning:** the Storyteller awards 1 to 500 XP with a reason, to one character or to several at a table. What was left of the starting XP at approval is there too.
- **Spending:** the player picks, sees the price and confirms. Attributes, skills, Disciplines and Blood Potency go up 1 dot at a time.
- **Asking first:** the Storyteller can make players' spends in a chronicle wait until they accept them. The XP is held meanwhile. A player can take back a spend that waits.
- **Undo:** only the Storyteller undoes a spend or an award. What was bought on top has to be undone first, and an award has to be unspent. Undone entries stay in the log.
- **Disciplines:** a new dot comes with a power, picked right away or later with the Storyteller. A character can learn any Discipline out of clan, and the Storyteller judges whether that fits the story. Thin-bloods learn only their alchemy, and only Caitiff can learn it besides them.
- **Rituals:** the level is at most the dots in the Discipline.
- **Specialties:** the first dot in Academics, Craft, Performance or Science gives one for free.
- **Blood Potency:** XP raises it to 4 at most for the 10th and 11th generation, and to 3 for the 12th and 13th. It stays at 0 from the 14th. The app only offers the 10th to 16th generation, but it knows the limits of older ones too: 10, 9, 8, 7, 6 and 5 for the 4th to 9th. Farmers stay below 3.
- **By hand:** dots that the Storyteller changes with Edit sheet cost no XP. When they change the age or the XP from earlier play, the XP left changes with it.
- **Leaving and coming back:** a character that returns to the same chronicle with the same dots and origin keeps its XP and log. With changes, or in another chronicle, it starts over within the creation limits, so its awards go into "XP from earlier play".

[`src/character/xp.ts`](../src/character/xp.ts) shows the prices, and the database checks and applies every spend.

## Blood Potency

The sheet shows what the current Blood Potency does. The values follow the owner's rulebook (pages 214 to 216). The table on the publisher's website has 1 more for every Blood Surge, and for bane severity from Blood Potency 1.

| Blood Potency | Blood Surge | Mending | Discipline bonus | Rouse re-roll up to level | Bane severity | Animal and bagged blood | Less Hunger per human | Kill needed below Hunger |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | – | 0 | Full | 0 | – |
| 1 | 1 | 1 | 0 | 1 | 1 | Full | 0 | – |
| 2 | 1 | 2 | 1 | 1 | 1 | Half | 0 | – |
| 3 | 2 | 2 | 1 | 2 | 2 | Nothing | 0 | – |
| 4 | 2 | 3 | 2 | 2 | 2 | Nothing | 1 | – |
| 5 | 3 | 3 | 2 | 3 | 3 | Nothing | 1 | 2 |
| 6 | 3 | 3 | 3 | 3 | 3 | Nothing | 2 | 2 |
| 7 | 4 | 3 | 3 | 4 | 4 | Nothing | 2 | 2 |
| 8 | 4 | 4 | 4 | 4 | 4 | Nothing | 2 | 3 |
| 9 | 5 | 4 | 4 | 5 | 5 | Nothing | 2 | 3 |
| 10 | 5 | 5 | 5 | 5 | 5 | Nothing | 3 | 3 |

The app adds the Discipline bonus to rolls and uses the mending value for Heal. The others are for the table to apply: Blood Surge dice go in as a modifier.

## Trackers

- Clicking a Health or Willpower box marks superficial damage in it and in every empty box before it. A second click makes that one box aggravated, and a third clears it.
- Clicking a Hunger box sets Hunger to that number, up to 5. Clicking the current number takes 1 off.
- After a day's sleep, the player or the Storyteller resets Willpower. This clears all superficial damage and leaves aggravated damage (homebrew).
- Heal rolls a Rouse check, which can raise Hunger by 1. Either way it clears superficial Health damage by [Blood Potency](#blood-potency). At Hunger 5 a vampire cannot heal this way. Aggravated damage is changed by hand.
- Stains fill the empty Humanity boxes from the right.
- Remorse, at the end of a session, rolls to keep Humanity: see [dice-rules.md](dice-rules.md#remorse-rolls). The stains go either way.
- Accept the loss gives up 1 Humanity and clears the stains without a roll. Official V5 allows this when there are more stains than empty boxes. The app leaves it to the table, so it works with any stain.
- Stains beyond the empty boxes are not counted. Their aggravated Willpower damage and the 2 dice off every pool are marked by hand.
