# V5 Table

A web app for playing Vampire: The Masquerade 5th Edition, with online character sheets, a dice roller for homebrew or default V5 rules, and a shared roll log.

**[Open the app](https://vtm-5e-hosting.vercel.app)**

![A character sheet with trackers and attributes on the left and the result of a roll on the right](docs/images/character-sheet.png)

## Features

- **Character sheets:** the V5 sheet, with trackers for Health, Willpower, Hunger and Humanity. Dots lock once the Storyteller approves a character.
- **XP:** the Storyteller awards it, and players spend it on the sheet at V5 prices. Every award and spend is in a log, and the Storyteller can undo it.
- **Dice from the sheet:** pick an attribute and a skill, and the app builds the pool and adds Hunger dice. Bonus dice and Willpower rerolls are part of the roll.
- **Chronicles:** a Storyteller creates a chronicle and invites players with a link. One chronicle can have several tables, each with its own players, invite and roll log.
- **Shared roll log:** every roll from a sheet is made and stored by the server. Nobody can edit it.
- **Dice tray:** [roll without an account](https://vtm-5e-hosting.vercel.app/roller).
- **Little personal data:** an account needs a username, a password and an email. The email is only for logging in, verification and password resets. You can [download your data or delete your account](https://vtm-5e-hosting.vercel.app/account) yourself, and the [privacy policy](https://vtm-5e-hosting.vercel.app/privacy) says what is stored.

It works in the browser on phones, tablets and computers.

## Getting started

**Players:** open the invite link from your Storyteller and create an account. Then create a character and send it for approval.

**Storytellers:** [create an account](https://vtm-5e-hosting.vercel.app/signup), start a chronicle, and share its invite link. Approve each character when it arrives.

## Built with

| Part | Technology |
| --- | --- |
| Web app | Next.js, React, TypeScript, Tailwind CSS |
| Accounts, database and live updates | Supabase (Postgres with row-level security) |
| Hosting | Vercel |
| Tests | Vitest, run by GitHub Actions on every pull request |

## Documentation

- [Dice rules](docs/dice-rules.md): every rule, case by case. Each case has a test.
- [Character creation](docs/character-rules.md): the dots and XP a new character may have, and what XP buys later.
- [Decisions](docs/decisions): the main technical choices and the reasons for them.
- [Development guide](docs/development.md): how to run, test and deploy the app, and where everything is in the code.
- [Devlog](docs/devlog.md): how the project was built with AI agents, what went wrong and what was decided.
- [Code map](docs/code-map.md): what each file does and what depends on it, for the AI agents that work on the code.
- [Changelog](CHANGELOG.md)

## Project status

Built for the Agentic Software Engineering (ASE) course and under active development. Player notes and more Storyteller tools come next.

## Credits

This is not official World of Darkness material. Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit [worldofdarkness.com](https://www.worldofdarkness.com).

The Dark Pack logo in `public/` is Paradox's official file. Their [Dark Pack terms](https://www.paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement) require it on the site. All other icons are our own drawings.
