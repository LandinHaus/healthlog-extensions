## Commands

- No code yet, so no install, build or test command. ARCHITECTURE.md names the planned stack.
- Changed-files check, before every push: `typos`, and `actionlint` when a file under `.github/workflows/` changed. CI (`.github/workflows/ci.yml`) runs the shared gates of LandinHaus/workflows: actionlint, zizmor, typos, dependency review and the pull request title check.

<!-- cedarloom start -->
- Before changing this repository, working on its issues or pull requests, or researching two or more items: load `cl-workflow:workflow` when the cl-workflow plugin is installed, except `/cl-workflow:lite`, whose gate loads it.
- The risk class of a change sets the workflow depth, the review loop and the model; the workflow skill holds the mapping. Repo rules in `AGENTS.md` names what is critical or elevated here beyond the generic classes.
- Open questions go, with your recommendations, where the task brief sends them, else into one issue per task in the issue tracker the project names, else the report. Only while the user allows terminal questions, ask with the question tool (Claude Code: `AskUserQuestion`) instead: one decision per question, related ones in one call.
- Before every push, after your last edit: run the changed-files check that Commands names. Never use `--no-verify`.
- main stays releasable. A red main is fixed before anything else merges.
- Name in one line of the report what you left out as speculative.
- A new dependency needs recent releases and a size that fits, and the pull request names it and why; a few own lines beat one.
- Code your change writes keeps the repository's layers (imports point down, never up), clear module boundaries and interfaces, one source of truth, and names and structure a reader follows without the history. Code that gets a test takes the time, randomness and I/O it uses as parameters.
- Dead code or a structural problem found outside the task becomes, only where the task brief allows issues, an issue whose text holds "maintenance pass", in the tracker the project names unless an open issue there already names it; otherwise a line in the report.
- Tests follow the Tests section of `AGENTS.md`.
- UI code follows the styleguide and tokens that Pointers links: use a token wherever one covers the role.
- Every change considers the targets under Every change considers. Before changing an area with a footgun doc, read that doc.
<!-- cedarloom end -->

## Repo rules

- Health data never enters the repository, its issues, pull requests, logs or CI. Tests and examples use synthetic data only, under a `fixtures/synthetic/` folder (`.gitignore`).
- ownpulse is a personal wellbeing and self-tracking tool, not a medical device: no text says it diagnoses, treats or prevents anything.
- US spelling in identifiers and prose (`_typos.toml`).

## Every change considers

- One person on a home server behind a reverse proxy that handles the login (ARCHITECTURE.md).
- Every new file is covered by `REUSE.toml`.

## Pointers

- [ARCHITECTURE.md](ARCHITECTURE.md): the stack, the data flow and the rules the code follows. [SECURITY.md](SECURITY.md): reporting a vulnerability.
- [docs/agents/bots.md](docs/agents/bots.md): the bots that work this repository's labeled issues.
- Commit subjects and pull request titles follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/), as the history does.
