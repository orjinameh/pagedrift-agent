# DECISIONS.md

## Stack

- **Framework**: Next.js (App Router) + TypeScript
- **Database**: MongoDB (Atlas for the long run, a local in-memory Mongo for clean clones)
- **Long-run execution**: Separate Node script, not inside the Next server
- **UI design reference**: docs/inspi

## Database

- Short-term / hackathon: local in-memory MongoDB
- Long-term: MongoDB Atlas

## Execution model

- The Next.js server handles the UI and API routes
- A separate Node script performs the unattended long-run checks
- No pagination logic lives inside the Next server's request cycle

## Fuzzer walk and reproduction

- `lib/fuzzer/walk.ts` drives each route deterministically with `await hook(page, db, pageItems)` between pages and a 100-page safety cap; no threads or timers.
- `walk.ts` follows each route's actual parameter signature in `lib/sandbox/routes.ts` (including passing `{ page, limit }` to `listExport`, and a far-future `createdAt` sentinel on page 1 for `listCreatedAtCursor`).
- `scripts/repro.ts` evaluates each `(route, scenario)` pair in a fresh in-memory MongoDB seeded with seed 123 and `pageSize` 5, compares returned ids filtered to the before∩after fair truth set via `groundTruth()`/`compare()` from `lib/fuzzer/oracle.ts`, records `extraneous` separately, and writes `data/repro.json` atomically via temp file + rename.
- `listCreatedAtCursor` and `listClean` accept an optional `limit` (defaulting to the existing fallback when omitted) while keeping their respective filters and sort order unchanged; `lib/fuzzer/walk.ts` passes `limit: pageSize` to both. `scripts/repro.ts` covers five scenarios: `baseline`, `head-insert`, `mid-delete`, `delete-behind`, and `tied-timestamp`.
- `lib/sandbox/routes.fixed.ts` exports `BadCursorError` (`status = 400`), `decodeCursor`, `ensureIndexes`, `ROUTES_FIXED`, and the four route functions (`listOffset`, `listCreatedAtCursor`, `listPagePerPage`, `listExport`) sharing one composite keyset helper. `decodeCursor` strictly validates length, base64url charset/padding, plain-object JSON, exact keys (`createdAt`, `_id`), canonical ISO `createdAt`, and lowercase 24-hex `_id`.
- `lib/fuzzer/walkFixed.ts` mirrors `walk()` against `routes.fixed.ts` using opaque `nextCursor` strings (`per_page` for `listPagePerPage`, `limit` for the others), and `scripts/repro.ts fixed` runs `walkFixed` with `ensureIndexes` and writes `data/repro.fixed.json` atomically.