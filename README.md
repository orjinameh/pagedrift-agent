# PageDrift

Offset and timestamp-only pagination can silently repeat or lose rows during traversal. PageDrift reproduces these failures deterministically, checks the observed result with an independent oracle, and verifies a composite `(createdAt, _id)` keyset-pagination fix.

**[Watch the demo](https://youtu.be/TqcnaM0KNCA?si=7N8_V0kwyrSWJqR2)** · **[View the source](https://github.com/orjinameh/pagedrift-agent)**

## At a glance

- Reproduces pagination integrity failures across four sample routes.
- Compares broken implementations with a composite-key keyset fix.
- Uses seeded trials and an independent oracle so failures can be reproduced and checked.
- Persists long-run checkpoints with Omega, allowing a run to resume after process interruption.

## How it fits together

Tirion assisted with project development. The PageDrift harness runs the seeded pagination trials and checks them against its oracle. Omega persists checkpoints for the long-running execution. SonarQube Cloud independently analyzes the repository's `main` branch.

```mermaid
flowchart TD
    T["Tirion<br/>Development assistance<br/>(human review and corrections)"] --> H["PageDrift test harness"]
    H --> W["Seeded route walker"]
    W --> B["Broken pagination routes"]
    W --> F["Composite-key keyset routes"]
    B --> O["Independent oracle"]
    F --> O
    O --> R["Reproducible results"]
    H <--> M["Omega<br/>Persistent run checkpoints"]
    S["SonarQube Cloud<br/>Independent main-branch analysis"] -.-> H
```

*The SonarQube analysis is independent; it is not an automated feedback loop that sends findings to Tirion. The six-hour run below used `SKIP_TIRION=1`, so Tirion was not active during that execution.*

## Unattended run (GitHub Actions)

A six-hour, 13-minute unattended run completed from 2026-12-22 21:34 to 2026-12-23 03:47 UTC.

| Metric | Result |
|---|---:|
| Seeded trials | 1,132,000 |
| Failures across broken routes | 932,278 |
| Failures across fixed routes | 0 |

| Route | Broken: failed / trials | Fixed: failed |
|---|---:|---:|
| `listOffset` | 244,346 / 284,000 | 0 |
| `listCreatedAtCursor` | 203,135 / 284,000 | 0 |
| `listPagePerPage` | 242,563 / 282,000 | 0 |
| `listExport` | 242,234 / 282,000 | 0 |

**Crash recovery.** The first job was stopped with SIGKILL at 00:44:10 UTC. A second job on a new machine resumed at 00:44:41 from 324 saved batches using Omega's `FileMemoryStore`. All 566 batch numbers appear once in the log; only the batch in flight at the interruption was redone. The `SIGKILL exit=0` line is a logging quirk: `$?` was read after `$(date)`.

### Evidence and verification

- [Full six-hour run log](runs/night-shift.log)
- [First job log](runs/actions-first-job.log)
- [Resumed job log](runs/actions-resume-job.log)
- [Machine-readable morning report](data/morning_report.json)
- [GitHub Actions runs](https://github.com/orjinameh/pagedrift-agent/actions)
- [SonarQube Cloud dashboard](https://sonarcloud.io/dashboard?id=orjinameh_pagedrift-agent&branch=main) — the reported Quality Gate passed.

The morning report records four routes scanned, four broken routes, four fixed routes, 1,132,000 trials, and no unresolved fixes.

## Run it locally

Requirements: Node.js and npm.

```sh
npm ci
npx vitest run lib
npx tsx scripts/repro.ts          # broken routes
npx tsx scripts/repro.ts fixed    # keyset routes
cd console && npm install && npm run dev
```

No database account is needed: MongoDB runs in memory.

## Built with

- **Tirion** — assisted with scaffolding and development of much of the sandbox, oracle, walker, and fix; work received human review and manual corrections. See [Tirion usage](docs/tirion-usage.md) and [decisions](DECISIONS.md).
- **Omega** (`@future-agi/omega-memory`) — persisted checkpoints for the long-running execution and enabled recovery.
- **SonarQube Cloud** — independently analyzed the `main` branch; see the [quality dashboard](https://sonarcloud.io/dashboard?id=orjinameh_pagedrift-agent&branch=main).
- **Google AI Studio** — used for the console UI.

## Limitations

- The broken routes are a sample application built for this project.
- PageDrift does not yet discover routes in arbitrary external repositories or automatically open pull requests.
- The six-hour run did not invoke Tirion; `SKIP_TIRION` was set in GitHub Actions.
- Omega checkpoint recovery and SonarQube analysis are demonstrated, but they are not yet connected as an automated findings-to-fix pipeline.

The long run used the code as of 2026-12-22. Later commits are SonarQube cleanups only.
