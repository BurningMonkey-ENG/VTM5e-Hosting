# Homebrew dice rules: case-by-case specification

Each numbered case below is covered by a test with the same id in `src/dice/engine.test.ts`.

In every table, **N** is a normal die and **H** is a hunger die, so “N10 H1” means a normal 10 and a hunger 1.

## Dice faces

The app shows symbols instead of numbers, in the style of the physical V5 dice. Hunger dice are red. The icons are our own drawings, not official art.

| Roll | Normal die | Hunger die (red) |
| --- | --- | --- |
| 1 | Skull | Skull |
| 2 to 5 | Blank | Blank |
| 6 to 9 | Ankh | Ankh |
| 10 | Ankh crit | Ankh crit with fangs |

In default V5, a 1 on a normal die shows blank, because it has no effect there.

## Building a pool from the sheet

Each case is covered by a test with the same id in `src/character/sheet.test.ts`.

Merits, backgrounds and flaws differ: some add dice to certain pools, some take dice away, and some never touch a roll. The sheet therefore sets the effect of each one, from −5 to +5 dice, with a note on when it applies. It is separate from the entry's dots. The player ticks the ones that apply to a roll, and the skill's specialty when it fits.

The example character has Dexterity 3, Stealth 2 with the specialty Crowds, a merit set to +2 dice, a flaw set to −1 die and a background with no effect.

| Case | Picked | Dice | Rule |
| --- | --- | --- | --- |
| P1 | Dexterity and Stealth | 5 | An attribute plus an optional skill |
| P2 | P1 with the merit | 7 | A ticked entry adds the dice set for it |
| P3 | P2 with the flaw | 6 | An effect below 0 takes dice away |
| P4 | P1 with the background | 5 | An entry with no effect leaves the pool alone |
| P5 | P2 with a modifier of −2 | 5 | The modifier adds or takes away dice |
| P6 | P1 with the specialty | 6 | A ticked specialty adds 1 die, however many the skill has |
| P7 | Dexterity and Brawl, with the specialty ticked | 3 | A skill without a specialty adds nothing for it |
| P8 | Dexterity and Auspex 2, at Blood Potency 1 | 5 | A Discipline takes the place of the skill |
| P9 | P8 at Blood Potency 2 | 6 | Blood Potency adds its Discipline bonus |
| P10 | Haven 3, with and without Dexterity | 6 and 3 | A merit or background can take the place of the skill, or be rolled alone |
| P11 | Dexterity and the merit, which has 1 dot | 4 | The merit rolled for its dots does not add its effect as well |

A roll needs an attribute, or a merit or background. Flaws cannot be rolled.

A pool never drops below one die (E6).

## Scoring and skulls

Net score = dice showing 6 to 10, plus 2 for each pair of 10s, minus 1 for each skull. A skull is a 1 on any die, normal or hunger. Faces 2 to 5 count as nothing.

Above 0 is a success when no difficulty is set, 0 is a failure, and below 0 is a bestial failure.

| Case | Dice | Net | Result | What it checks |
| --- | --- | --- | --- | --- |
| S1 | N6 N9 | 2 | Success | 6 and 9 each count once |
| S2 | N2 N5 | 0 | Failure | 2 to 5 never subtract |
| S3 | N7 N8 N1 N1 | 0 | Failure | Skulls cancel successes |
| S4 | N7 N8 N1 N1 N1 | −1 | Bestial | Below 0 is bestial |
| S5 | N7 H1 | 0 | Failure | A hunger skull subtracts 1, like any other |
| S6 | N1 | −1 | Bestial | Bestial needs no hunger die |
| S7 | N10 N10 N1 | 3 | Clean crit | A skull lowers a crit’s score |

## The first pair of 10s

Only the first pair decides whether a crit is clean or messy. Normal 10s fill that pair before hunger 10s do, so two normal 10s always make it clean. Every later pair only adds points.

| Case | Dice | Net | Result | What it checks |
| --- | --- | --- | --- | --- |
| T1 | N10 | 1 | Success, no crit flag | One 10 is not a pair |
| T2 | N10 N10 | 4 | Clean crit | A pair is worth 4 |
| T3 | N10 H10 | 4 | Messy crit | The pair needs the hunger 10 |
| T4 | H10 H10 | 4 | Messy crit | An all-hunger pair |
| T5 | N10 N10 H10 | 5 | Clean crit | The third 10 is worth 1 |
| T6 | N10 N10 H10 H10 | 8 | Clean crit | The second pair adds points only |
| T7 | N10 H10 H10 | 5 | Messy crit | One normal 10 cannot make the pair clean |
| T8 | N10 N10 N1 N1 N1 N1 N1 | −1 | Clean crit and bestial | Both flags show when skulls take a crit below 0 |

## Bonus dice

Each 10 offers one bonus die of the same type as the die that rolled it. The player chooses whether to roll each one. Bonus dice follow every rule above, and a 10 on a bonus die offers another, with no limit.

| Case | Start | Bonus dice | Net | Result | What it checks |
| --- | --- | --- | --- | --- | --- |
| B1 | N10 N7 | Declined | 2 | Success | A bonus die is optional |
| B2 | N10 | N8 | 2 | Success | A bonus success counts |
| B3 | N10 | N1 | 0 | Failure | A bonus skull subtracts |
| B4 | H10 | H4 | 1 | Success | A hunger 10 gives a hunger bonus die |
| B5 | N10 | N10, then declined | 4 | Clean crit | A bonus 10 pairs with the first 10 |
| B6 | N10 | N10, N10, N1 | 4 | Clean crit | The chain continues, then a skull subtracts |
| B7 | N10 N10 N1 | N6, other declined | 4 | Clean crit | Two 10s make two separate offers |
| B8 | N10 H10 | N10, others declined | 5 | Clean crit | A messy crit becomes clean when the final dice hold two normal 10s |

## Willpower rerolls

After the bonus dice, the player may spend Willpower to reroll 1 to 3 normal dice. In homebrew they can spend it as many times as they like on the same roll. Bonus dice can be chosen if they are normal. Hunger dice never can. The new face replaces the old one, even if it is worse. A rerolled skull keeps its −1, and the new face counts as well.

Each Willpower spent on a reroll marks 1 superficial Willpower damage on the character's sheet. With no undamaged Willpower left, the player cannot reroll. This applies to rolls from an approved character’s sheet. Practice rolls, from a sheet that is not approved, stop at the same limit but mark nothing. The dice tray has no limit. `Roll.willpower` holds one entry per Willpower spent.

When a skull is rerolled, the count above the dice also shows, in square brackets, every skull the roll has had: the ones on the dice now plus each one rerolled away. A die that was a skull twice counts twice, so the bracket is always what skulls cost the roll.

| Case | Before | Reroll | Net | What it checks |
| --- | --- | --- | --- | --- |
| W1 | N10 N2 N2 H7, bonus N3 | N2 N2 N3 become N6 N7 N1 | 2, then 3 | Original and bonus dice reroll together |
| W2 | N7 N1 | N1 becomes N4 | 0, then 0 | A rerolled skull still subtracts 1 |
| W3 | N7 N3 | N3 becomes N1 | 1, then 0 | The new face stands even if worse |
| W4 | N10 N4 | N4 becomes N10 | 1, then 4 | A rerolled 10 makes a clean crit and offers a bonus die |
| W5 | N7 H2 | H2 chosen | Stays 1 | Refused: hunger die |
| W6 | H10, bonus H3 | H3 chosen | Stays 1 | Refused: hunger bonus die |
| W7 | N2 N3 N4 N5 | All four chosen | Stays 0 | Refused: more than 3 dice |
| W8 | N7 N1 | N1 becomes N8 | 0, then 1 | The new face of a rerolled skull also counts |
| W9 | N7 N1 | N1 becomes N1 | 0, then −1 | A second skull subtracts again |

## Rouse checks

A Rouse check is one die, rolled when a vampire uses the Blood. It is not part of a pool, so skulls, crits and rerolls do not apply.

| Case | Die | Hunger | What it checks |
| --- | --- | --- | --- |
| R1 | 1 | +1 | A skull does nothing more than any other low face |
| R2 | 5 | +1 | 5 is the highest face that raises Hunger |
| R3 | 6 | Same | 6 is a success |
| R4 | 10 | Same | A 10 does nothing more than any other high face |

The Heal button on a sheet rolls one: see [character-rules.md](character-rules.md#trackers).

## Remorse rolls

A character with stains rolls Remorse at the end of the session, as in official V5. The pool is one die for each empty Humanity box without a stain, and at least one. Any 6 or higher keeps the Humanity. Otherwise it drops by 1. Either way the stains go. Skulls, crits, Hunger dice and rerolls do not apply.

| Case | Empty boxes left | Dice | Humanity | What it checks |
| --- | --- | --- | --- | --- |
| M1 | 2 | 2, 6 | Same | One success is enough |
| M2 | 2 | 5, 5 | −1 | 5 is not a success |
| M3 | 0 | 7 | Same | There is always one die |
| M4 | 3 | 1, 1, 8 | Same | Skulls do not cancel the success |

## Difficulty and flags

The Storyteller may set a difficulty before or after the roll. It never changes the net score. While it is hidden, a player sees that there is one, but not its number or whether the roll passed. The crit, messy crit and bestial flags go to both the player and the Storyteller, and nothing happens automatically.

| Case | Net | Difficulty | Player sees | Storyteller sees |
| --- | --- | --- | --- | --- |
| D1 | 4 | None | 4 | 4 |
| D2 | 4 | 2, visible | 4, passed by 2 | 4, passed by 2 |
| D3 | 1 | 3, visible | 1, failed by 2, not bestial | The same |
| D4 | 4 | 2, hidden | 4 only | 4, passed by 2 |
| D5 | 4 | 2, set after the roll | The same as D2 | The same as D2 |

## Default V5 option

When the chronicle uses default V5, there are no bonus dice and 1s do not subtract. Bestial means a failed roll with a hunger 1, and any hunger 10 in a crit makes it messy.

| Case | Dice | Difficulty | Net | Result |
| --- | --- | --- | --- | --- |
| V1 | N10 | None | 1 | Success, no bonus die offered |
| V2 | N7 N8 N1 | None | 2 | Success, the 1 does not subtract |
| V3 | N3 H1 | None | 0 | Bestial |
| V4 | N7 H1 | 3 | 1 | Failed and bestial |
| V5 | N7 N8 H1 | 1 | 2 | Passed, not bestial |
| V6 | N10 N10 H10 | None | 5 | Messy crit (clean in homebrew, see T5) |
| V7 | N7 N1, then N1 rerolled to N8 | None | 1, then 2 | Success, the 1 never subtracts |

## Edge cases

These rules apply to both rulesets unless the case names one.

| Case | Situation | Rule |
| --- | --- | --- |
| E1 | Willpower on the same roll more than once | Homebrew: no limit, and each Willpower rerolls up to 3 normal dice. Default V5: once per roll |
| E2 | A 10 is rerolled after its bonus die was rolled | The bonus die stays |
| E3 | A bonus die is still unrolled when Willpower is spent | It can still be rolled afterwards, unless its 10 was rerolled |
| E4 | Hunger is higher than the pool, such as Hunger 4 with 3 dice | All 3 dice are hunger dice |
| E5 | Net score equals the difficulty | The roll passes |
| E6 | Modifiers take the pool to 0 or below | Roll one die |
| E7 | Default V5: a hidden difficulty makes a roll bestial, so the flag would reveal the failure | Only the Storyteller sees that flag until the difficulty is revealed |
| E8 | Homebrew: a die that was already rerolled is chosen again | It can be rerolled again, and every skull it showed still costs 1 |
