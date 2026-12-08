# AGENTS.md

healthlog-extensions handles a person's health data. These rules hold for every change, issue, pull request and CI run.

## Commands

- No build or install: the repository holds docs and the vocabulary check until the first extension lands.
- Changed-files check, before every push: `node scripts/vocabulary.ts` and `node --test 'scripts/*.test.ts'` (Node 26), `typos`, and `actionlint` when a file under `.github/workflows/` changed.

## Repo rules

- Critical: any code that holds a HealthLog token or a device credential, or writes to HealthLog. Elevated: everything that reads HealthLog data.
- HealthLog is the system of record: use its documented REST API, custom metrics and MCP server only, never its database, UI or container files. Keep no second store of health data.
- Upstream first: a feature that helps every HealthLog user goes to HealthLog as an issue or pull request, not into this repository.
- Keep health data out of the repository, issues, pull requests, comments, logs and CI. This covers device exports, API responses, database files, screenshots and values copied from a real account.
- Use synthetic fixtures only: made-up values under a `fixtures/synthetic/` folder. `.gitignore` blocks export and database files elsewhere.
- Log no health values and no request bodies. A log line names the event, never the reading. Describe a bug with made-up values.
- Describe values and changes against the person's own range. README and docs name no medical condition: `node scripts/vocabulary.ts` checks them against its word list.

## Pointers

- Stack and conventions: [LandinHaus/handbook](https://github.com/LandinHaus/handbook).
- Commit subjects and pull request titles follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/).
