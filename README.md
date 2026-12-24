# VTM5e-Hosting

ASE project for VTM5e online host service

A web app for a Vampire: The Masquerade 5th Edition table: character sheets, a dice roller for the table's homebrew rules, and a shared roll history. So far the repository holds the dice engine; the app comes next.

## Run the tests

Requires Node.js 22.12 or later.

```sh
npm ci
npm test
npm run typecheck
```

## Dice engine

- [`docs/dice-rules.md`](docs/dice-rules.md) lists the rules case by case.
- [`src/dice/engine.ts`](src/dice/engine.ts) applies them, with no UI or database code.
- [`src/dice/engine.test.ts`](src/dice/engine.test.ts) tests every case under its id, such as B8.
