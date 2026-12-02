# Architecture

LandinHaus health is one Node process that serves the API, the web app and the scheduled imports, with one SQLite file as its store. It is built for a single person on a home server and is reached only through a reverse proxy that handles the login.

## Stack

| Part | Choice |
|---|---|
| Language | TypeScript (strict) in one pnpm workspace: `server`, `web`, `schemas` |
| Runtime | Node 26 LTS, one process for API, web app and jobs |
| API | Fastify 5 with zod schemas at every boundary and an OpenAPI 3.1 description (`@fastify/swagger`) |
| Web app | Vite single-page app with TanStack Router, Mantine 9, ECharts 6 and Lingui 6, served by the same process |
| Scheduled jobs | croner in-process, no overlapping runs, explicit time zone |
| Store | SQLite through `node:sqlite` (WAL, STRICT tables); better-sqlite3 as the fallback while `node:sqlite` is a release candidate |
| Backup | A nightly snapshot with SQLite's `backup()` into a folder your backup tool copies offsite |
| Analysis | Own TypeScript (median and MAD baselines, rolling means, rule checks, RMSSD) with simple-statistics |
| FIT files | fit-file-parser |
| Login | None in the app: a reverse proxy in front authenticates (forward auth), and the app trusts the user header from that proxy only |
| Image | Distroless Node 26 image, non-root, read-only root filesystem |

## Data flow

1. A scheduled job pulls a rolling window from each source (Garmin's Personal API first), keeps every raw response on disk by its SHA-256 and upserts normalized rows. Re-parsing a stored file beats fetching it again.
2. The analysis reads the night metrics, computes each value's usual range from your own history and writes the results with the rule version that produced them, so old results stay reproducible.
3. The web app reads through the API. One export endpoint writes all rows as one JSON file with a format name and an integer schema version.

## Rules the code follows

- Every user-facing sentence lives in the Lingui message catalog under a message id; no user-facing strings in code. Wording changes are catalog changes.
- Health data never enters the repository, logs or CI. Fixtures are synthetic.
- No telemetry. The only outbound connections are to the configured data sources.
- ECG reports are stored as the device's PDF and linked, never parsed or interpreted.
