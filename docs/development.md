# Development guide

## Run the app locally

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The app starts at `http://localhost:3000`. The free roller, at `/roller`, works without a database. For accounts and sheets, install Docker and run a local Supabase:

```sh
npx supabase start
```

It creates the tables and prints the values for `.env.local` (see [`.env.example`](../.env.example)). Emails sent locally show up in the mail page it links to.

## Test

```sh
npm test
npm run typecheck
```

The database tests run the real migrations in an in-memory Postgres, so they need no setup.

## Deploy

Vercel hosts the app and fills in the database settings through its Supabase integration. Each production build first applies new files from `supabase/migrations`. Never edit a migration that is already merged: add a new one.

In the Supabase dashboard, under Authentication:

1. **URL Configuration:** set the Site URL to the live address.
2. **Emails, SMTP Settings:** add a mailbox to send from. Without one, only the project's own team gets emails.
3. **Emails, Templates:** paste `supabase/templates/confirmation.html` into "Confirm signup" and `recovery.html` into "Reset password".

## Code layout

| Path | Contents |
| --- | --- |
| [`src/dice`](../src/dice) | The dice engine: rules only, no UI or database code |
| [`src/roller`](../src/roller) | Checks on roll requests, dice symbols and the roll log |
| [`src/character`](../src/character) | The sheet's fields and limits, and how it builds a dice pool |
| [`src/db`](../src/db) | The code that talks to Supabase, apart from the login refresh in `src/proxy.ts` |
| [`src/actions`](../src/actions) | What forms and buttons run on the server |
| [`src/app`](../src/app), [`src/components`](../src/components) | Pages and their parts |
| [`supabase/migrations`](../supabase/migrations) | Tables, and the rules for who may read or change what |

On the free roller the browser holds the roll between steps, so a result there is not proof of what the server rolled. Rolls from a character sheet are stored by the server.
