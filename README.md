# VTM5e-Hosting

ASE project for VTM5e online host service

A web app for a Vampire: The Masquerade 5th Edition table: character sheets, a dice roller for the table's homebrew rules, and a shared roll history. Players sign up, join a chronicle by invite link and roll from their sheet. XP spending, notes and more Storyteller tools come next.

## Run the app

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The free roller works without a database. For accounts and sheets, install Docker and run a local Supabase:

```sh
npx supabase start
```

It creates the tables and prints the values for `.env.local` (see `.env.example`). Emails sent locally show up in the mail page it links to.

## Live setup

Vercel hosts the app and fills in the database settings through its Supabase integration. Each production build first applies new files from `supabase/migrations`. Never edit a migration that is already merged: add a new one.

In the Supabase dashboard, under Authentication:

1. **URL Configuration:** set the Site URL to the live address.
2. **Emails, SMTP Settings:** add a mailbox to send from. Without one, only the project's own team gets emails.
3. **Emails, Templates:** paste `supabase/templates/confirmation.html` into "Confirm signup" and `recovery.html` into "Reset password".

## Run the tests

```sh
npm test
npm run typecheck
```

## Dice engine

- [`docs/dice-rules.md`](docs/dice-rules.md) lists the rules case by case.
- [`src/dice/engine.ts`](src/dice/engine.ts) applies them, with no UI or database code.
- [`src/dice/engine.test.ts`](src/dice/engine.test.ts) tests every case under its id, such as B8.

## Web roller

- [`src/roller/request.ts`](src/roller/request.ts) checks each request and passes it to the engine.
- [`src/app/api/roll/route.ts`](src/app/api/roll/route.ts) rolls on the server with a secure random source.
- [`src/components`](src/components) holds the roll screen and our own die drawings.

On the free roller the browser holds the roll between steps, so a result there is not proof of what the server rolled. Rolls from a character sheet are stored by the server and cannot be changed.

## Accounts, sheets and history

- [`supabase/migrations`](supabase/migrations) holds the tables and the rules for who may read or change what.
- [`src/db`](src/db) is the only code that talks to Supabase.
- [`src/character`](src/character) holds the sheet's fields and builds dice pools.
- [`docs/decisions`](docs/decisions) explains the main choices.

## Credits

This is an unofficial fan project, not official World of Darkness material. Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit [worldofdarkness.com](https://www.worldofdarkness.com).

The Dark Pack logo in `public/` is Paradox's official file. Their [Dark Pack terms](https://www.paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement) require it on the site. All other icons are our own drawings.
