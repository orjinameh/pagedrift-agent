// scripts/repro.ts
// Reproduces pagination drift scenarios across all sandbox routes

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ObjectId, type Db } from 'mongodb';
import { startDb, stopDb, getDb } from '../lib/sandbox/db';
import { seedInvoices } from '../lib/sandbox/seed';
import { ROUTES } from '../lib/sandbox/routes';
import { ROUTES_FIXED, ensureIndexes } from '../lib/sandbox/routes.fixed';
import { groundTruth, compare } from '../lib/fuzzer/oracle';
import { walk, type RouteInput, type WalkHook, type WalkItem } from '../lib/fuzzer/walk';
import { walkFixed } from '../lib/fuzzer/walkFixed';

const SEED = 123;
const PAGE_SIZE = 5;
const OUTPUT_PATH = path.resolve(process.cwd(), 'data', 'repro.json');
const FIXED_OUTPUT_PATH = path.resolve(process.cwd(), 'data', 'repro.fixed.json');

interface ReproResult {
  route: string;
  scenario: string;
  unique: number;
  duplicates: number;
  skipped: number;
  dupIds: string[];
  skippedIds: string[];
  extraneous: number;
  exactMatch: boolean;
}

interface ReproReport {
  run_id: string;
  generated_at: string;
  results: ReproResult[];
}

interface Scenario {
  name: string;
  createHook: () => WalkHook;
}

async function getMaxSeqAndCreatedAt(db: Db): Promise<{ maxSeq: number; maxCreatedAt: Date }> {
  const docs = await db.collection('invoices').find({}).toArray();
  let maxSeq = 0;
  let maxTime = 0;

  for (const doc of docs) {
    if (typeof doc.seq === 'number' && doc.seq > maxSeq) {
      maxSeq = doc.seq;
    }
    const time = doc.createdAt instanceof Date ? doc.createdAt.getTime() : new Date(doc.createdAt).getTime();
    if (time > maxTime) {
      maxTime = time;
    }
  }

  return { maxSeq, maxCreatedAt: new Date(maxTime) };
}

const SCENARIOS: Scenario[] = [
  {
    name: 'baseline',
    createHook: () => () => {},
  },
  {
    name: 'head-insert',
    createHook: () => async (page, db) => {
      if (page !== 1) return;
      const { maxSeq, maxCreatedAt } = await getMaxSeqAndCreatedAt(db);
      await db.collection('invoices').insertMany([
        {
          _id: new ObjectId(),
          seq: maxSeq + 1,
          createdAt: new Date(maxCreatedAt.getTime() + 1000),
          amount: 10 * (maxSeq + 1) + (SEED % 100),
        },
        {
          _id: new ObjectId(),
          seq: maxSeq + 2,
          createdAt: new Date(maxCreatedAt.getTime() + 2000),
          amount: 10 * (maxSeq + 2) + (SEED % 100),
        },
      ]);
    },
  },
  {
    name: 'mid-delete',
    createHook: () => {
      const seenIds = new Set<string>();
      return async (page, db, pageItems: WalkItem[]) => {
        for (const item of pageItems) {
          seenIds.add(String(item._id));
        }
        if (page !== 2) return;
        const docs = await db
          .collection('invoices')
          .find({})
          .sort({ createdAt: -1, _id: -1 })
          .toArray();
        const unreturned = docs.filter((doc) => !seenIds.has(String(doc._id)));
        const toDelete = unreturned.slice(0, 2).map((doc) => doc._id);
        if (toDelete.length > 0) {
          await db.collection('invoices').deleteMany({ _id: { $in: toDelete } });
        }
      };
    },
  },
  {
    name: 'delete-behind',
    createHook: () => {
      const seenIds: ObjectId[] = [];
      return async (page, db, pageItems: WalkItem[]) => {
        for (const item of pageItems) {
          seenIds.push(item._id);
        }
        if (page !== 2) return;
        const toDelete = seenIds.slice(0, 2);
        if (toDelete.length > 0) {
          await db.collection('invoices').deleteMany({ _id: { $in: toDelete } });
        }
      };
    },
  },
  {
    name: 'tied-timestamp',
    createHook: () => async (page, db, pageItems: WalkItem[]) => {
      if (page !== 1 || pageItems.length === 0) return;
      const lastItem = pageItems[pageItems.length - 1];
      const { maxSeq } = await getMaxSeqAndCreatedAt(db);
      await db.collection('invoices').insertOne({
        _id: new ObjectId(),
        seq: maxSeq + 1,
        createdAt: new Date(lastItem.createdAt.getTime()),
        amount: 10 * (maxSeq + 1) + (SEED % 100),
      });
    },
  },
];

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${crypto.randomUUID()}.tmp`);
  try {
    await fs.writeFile(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    await fs.rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
}

function printTable(results: ReproResult[]): void {
  const headers = ['route', 'scenario', 'unique', 'duplicates', 'skipped', 'extraneous', 'exactMatch'];
  const rows = results.map((r) => [
    r.route,
    r.scenario,
    String(r.unique),
    String(r.duplicates),
    String(r.skipped),
    String(r.extraneous),
    String(r.exactMatch),
  ]);

  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => row[i].length))
  );

  const formatRow = (cells: string[]) =>
    cells.map((cell, i) => cell.padEnd(widths[i])).join(' | ');

  console.log(formatRow(headers));
  console.log(widths.map((w) => '-'.repeat(w)).join('-+-'));
  for (const row of rows) {
    console.log(formatRow(row));
  }
}

async function runCase(route: Exclude<RouteInput, string>, scenario: Scenario, isFixed: boolean): Promise<ReproResult> {
  await startDb();
  try {
    const db = await getDb();
    await seedInvoices(db, { seed: SEED });
    if (isFixed) {
      await ensureIndexes(db);
    }

    const beforeIds = await groundTruth(db);
    const returnedIds = isFixed
      ? await walkFixed(db, route, PAGE_SIZE, scenario.createHook())
      : await walk(db, route, PAGE_SIZE, scenario.createHook());
    const afterIds = await groundTruth(db);

    const afterSet = new Set(afterIds);
    const fairTruthIds = beforeIds.filter((id) => afterSet.has(id));
    const fairTruthSet = new Set(fairTruthIds);

    const filteredReturnedIds = returnedIds.filter((id) => fairTruthSet.has(id));
    const extraneous = returnedIds.length - filteredReturnedIds.length;
    const comparison = compare(fairTruthIds, filteredReturnedIds);

    return {
      route: route.name,
      scenario: scenario.name,
      unique: comparison.unique,
      duplicates: comparison.duplicates,
      skipped: comparison.skipped,
      dupIds: comparison.dupIds,
      skippedIds: comparison.skippedIds,
      extraneous,
      exactMatch: comparison.exactMatch,
    };
  } finally {
    await stopDb();
  }
}

async function main(): Promise<void> {
  const isFixed = process.argv[2] === 'fixed';
  const routes = isFixed ? ROUTES_FIXED : ROUTES;
  const outputPath = isFixed ? FIXED_OUTPUT_PATH : OUTPUT_PATH;
  const results: ReproResult[] = [];

  for (const route of routes) {
    for (const scenario of SCENARIOS) {
      results.push(await runCase(route, scenario, isFixed));
    }
  }

  const report: ReproReport = {
    run_id: `repro-${crypto.randomUUID()}`,
    generated_at: new Date().toISOString(),
    results,
  };

  await writeJsonAtomic(outputPath, report);
  printTable(results);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
