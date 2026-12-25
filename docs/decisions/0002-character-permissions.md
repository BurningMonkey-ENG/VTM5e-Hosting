# 2. Who may change a character

2026-12-24

**Decision:** a character is a draft, waiting for approval, or approved.

- Players edit everything until the Storyteller approves the character.
- After approval, dots (attributes, skills, disciplines, merits, Blood Potency) and what gives them (clan, generation, age, predator type, skill build, XP from earlier play) change only through the Storyteller, and later through XP. Trackers and story text stay open to the player.
- Only approved characters roll. The server reads dots and Hunger from the saved sheet.
- A player can add bonus dice or Willpower to the character's latest roll only.
- Leaving a chronicle turns the character back into a draft.

**Where:** the database enforces this (`supabase/migrations`), and `src/db/schema.test.ts` tests it. The page only hides what is not allowed.
