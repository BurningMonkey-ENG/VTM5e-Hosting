# VTM5e-Hosting

ASE project for VTM5e online host service

A web app for a Vampire: The Masquerade 5th Edition table: character sheets, a dice roller for the table's homebrew rules, and a shared roll history. So far it has a working dice roller; accounts, sheets and history come next.

## Run the app

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The app needs no environment variables or database yet.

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

The browser holds the current roll between steps, so a result is not yet proof of what the server rolled. That changes when rolls are saved to a database for the shared history.

## Credits

This is an unofficial fan project, not official World of Darkness material. Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit [worldofdarkness.com](https://www.worldofdarkness.com).

The Dark Pack logo in `public/` is Paradox's official file. Their [Dark Pack terms](https://www.paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement) require it on the site. All other icons are our own drawings.
