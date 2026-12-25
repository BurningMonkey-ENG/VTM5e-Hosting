# Project rules

## Start here

- Read the first three sections of `docs/code-map.md` before you search the code. They show how a task runs through the app, and what has to change together. Then search the map for the files you need.
- A file that is new, renamed or removed changes its line in `docs/code-map.md`, in the same pull request.

## Rules of the game

- Dice rules live in `docs/dice-rules.md`. A rule change updates that file, the engine and a test with the matching case id in the same pull request.
- If a dice case is not in `docs/dice-rules.md`, ask the user. Do not pick a rule silently.
- Creation limits live in `docs/character-rules.md`. A change updates that file, `src/character/creation.ts` or `origins.ts`, a new migration and the shared cases in `src/db/schema.test.ts`.

## Code

- `src/dice/engine.ts` stays pure: no UI, database or random source inside. Callers pass in a d10; the server uses `secureD10`.
- Players only ever receive `scoreForPlayer`, never `scoreRoll`, so a hidden difficulty stays hidden.
- Code that knows about Supabase stays in `src/db`, `src/proxy.ts` and `supabase/`, so the database can be replaced later.
- New components go in the feature folder they belong to under `src/components`; `ui` is only for shared parts. Folders are listed in `docs/development.md`.

## Database and permissions

- Permissions are enforced in `supabase/migrations`, never only in a page. A permission change adds a new migration and a case in `src/db/schema.test.ts`.
- Never edit a merged migration. Production builds apply each file once.
- `adminDb` skips the access rules. Check who is asking before using it.

## Every pull request

- Before pushing, run `npm run typecheck` and `npm test`.
- Update `CHANGELOG.md`.
- Add an entry at the top of `docs/devlog.md`, in the format given in `docs/development.md`. Write it as part of the work, not later. If the work changes before the merge, update the entry.
- The repository is public: never commit secrets, real player data or rulebook text.
