# Agent rules

ownpulse handles a person's health data. These rules hold for every change, issue, pull request and CI run.

## Data

- Keep health data out of the repository, issues, pull requests, comments, logs and CI. This covers device exports, API responses, database files, screenshots and values copied from a real account.
- Use synthetic fixtures only: made-up values under a `fixtures/synthetic/` folder. `.gitignore` blocks export and database files elsewhere.
- Log no health values and no request bodies. A log line names the event, never the reading.
- Describe a bug with made-up values.

## Text

- Put every user-facing sentence in the message catalog under a message id. Wording changes are catalog changes.
- Describe values and changes against the person's own range. README, docs and site text name no medical condition: `pnpm vocabulary` checks them against its word list.

## Gates

Run before each push, from the repository root: `pnpm lint`, `pnpm format`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm vocabulary`. CI runs the same, plus REUSE lint and the shared gates. `pnpm exec biome format --write` fixes the formatting.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the stack.
