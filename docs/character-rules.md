# Character creation limits

The official V5 creation rules, with two changes from our table: homebrew merits, and a third way to spread Discipline dots.

| Area | Limit |
| --- | --- |
| Attributes | One at 4, three at 3, four at 2, one at 1 |
| Skills, Jack of all trades | One at 3, eight at 2, ten at 1 |
| Skills, Balanced | Three at 3, five at 2, seven at 1 |
| Skills, Specialist | One at 4, three at 3, three at 2, three at 1 |
| Disciplines | 2 dots in one and 1 in another, or 1 dot in each of three (homebrew). The predator type adds 1 dot |
| Merits and backgrounds | 7 dots, homebrew merits included. The predator type can add up to 3 |
| Flaws | 2 dots, plus any from the predator type |
| Blood Potency | 1, or 0 for a thin-blood |

## How the limits work

- They apply when a player sends a character for approval, and to dots the player changes while it waits.
- A sheet with dots left can be sent. So can one with too few or extra flaws.
- The Storyteller has no limits, and can add dots for an older vampire or starting experience.
- A character that was already approved can return to the same chronicle with the dots it had.
- The Storyteller checks what the app cannot: clan Disciplines, specialties, the dice a merit adds to rolls, and what the predator type really gives.

[`src/character/creation.ts`](../src/character/creation.ts) shows the limits on the sheet, and the database enforces them. A test runs the same sheets through both.
