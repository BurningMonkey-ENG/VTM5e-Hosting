# Project rules

- Dice rules live in `docs/dice-rules.md`. A rule change updates that file, the engine and a test with the matching case id in the same pull request.
- If a dice case is not in `docs/dice-rules.md`, ask the user. Do not pick a rule silently.
- `src/dice/engine.ts` stays pure: no UI, database or random source inside. Callers pass in a d10; the server uses `secureD10`.
- Players only ever receive `scoreForPlayer`, never `scoreRoll`, so a hidden difficulty stays hidden.
- Before pushing, run `npm run typecheck` and `npm test`.
- Update `CHANGELOG.md` in every pull request.
- The repository is public: never commit secrets, real player data or rulebook text.
