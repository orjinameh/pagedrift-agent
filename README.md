# PageDrift

Offset and timestamp-only pagination repeat or lose rows. PageDrift reproduces the bug deterministically, checks results with an independent oracle, and verifies a composite `(createdAt, _id)` keyset fix.

## Unattended run (GitHub Actions)

| | |
|---|---|
| Span | 2026-12-22 21:34 to 2026-12-23 03:47 UTC (6h 13m wall clock) |
| Trials | 1,132,000 seeded trials, each run against the broken and the fixed route |
| Broken routes | 932,278 trials failed |
| Fixed routes | 0 trials failed |

| Route | Broken: failed / trials | Fixed: failed |
|---|---|---|
| listOffset | 244,346 / 284,000 | 0 |
| listCreatedAtCursor | 203,135 / 284,000 | 0 |
| listPagePerPage | 242,563 / 282,000 | 0 |
| listExport | 242,234 / 282,000 | 0 |

**Crash recovery.** The first job was stopped with SIGKILL at 00:44:10 UTC. A second job on a new machine resumed at 00:44:41 from 324 saved batches (Omega `FileMemoryStore`). All 566 batch numbers appear once in the log; only the batch in flight at the kill was redone. The `SIGKILL exit=0` line is a logging quirk: `$?` was read after `$(date)`.

Evidence: `runs/night-shift.log`, `runs/actions-first-job.log`, `runs/actions-resume-job.log`, `data/`.

## Run it

```sh
npm ci
npx vitest run lib
npx tsx scripts/repro.ts          # broken routes
npx tsx scripts/repro.ts fixed    # keyset routes
cd console && npm install && npm run dev
```

No database account is needed: MongoDB runs in memory.

## Built with

- **Tirion**: scaffolded the project and wrote much of the sandbox, oracle, walker and fix, with human review and manual corrections (`docs/tirion-usage.md`, `DECISIONS.md`).
- **Omega** (`@future-agi/omega-memory`): checkpoints for the long run.
- **SonarQube Cloud**: automatic analysis of `main`.
- **Google AI Studio**: the console UI.

## Limitations

- The broken routes are a sample app written for this project.
- PageDrift does not yet discover routes in other repositories or open pull requests.
- The long run does not call Tirion; `SKIP_TIRION` was set on Actions.

The long run used the code as of 2026-12-22. Later commits are SonarQube cleanups only.
