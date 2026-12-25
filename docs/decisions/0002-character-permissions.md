# 2. Who may change a character

2026-12-24

**Decision:** a character is a draft, waiting for approval, or approved.

- Players edit everything until the Storyteller approves the character.
- After approval, dots (attributes, skills, disciplines, merits, Blood Potency) and what gives them (clan, generation, age, predator type, skill build, XP from earlier play) change only through the Storyteller, or when the player spends XP. Trackers and story text stay open to the player.
- Only the Storyteller awards XP, and only they undo a spend. A chronicle can make players' spends wait for the Storyteller. The log cannot be edited.
- Only approved characters roll. The server reads dots and Hunger from the saved sheet.
- A player can add bonus dice or Willpower to the character's latest roll only.
- Leaving a table of a chronicle turns the character back into a draft.
- When a player deletes their account, their characters in other people's chronicles stay there without a player. When a player takes an approved character back or leaves the chronicle, the Storyteller keeps a copy of the sheet as it was at that moment, until the original is approved there again. The Storyteller gets a notice. Only they see and edit such a character, and they can remove it.
- The Storyteller's notes on a sheet are for that Storyteller only. The player and a later Storyteller do not see them. The player's data download says which of their characters have notes, but not what they say.
- Player notes, once they exist, are visible to others only when shared. They are never part of a character that stays behind.

**Where:** the database enforces this (`supabase/migrations`), and `src/db/schema.test.ts` tests it. The page only hides what is not allowed.
