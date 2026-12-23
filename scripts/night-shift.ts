// scripts/night-shift.ts
// Resumable fuzzing run. Every finished step is saved to Omega's FileMemoryStore,
// so kill -9 and restart continues at the first unfinished step.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { FileMemoryStore, createMemoryRecord } from '@future-agi/omega-memory';
import { MongoClient, type Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { compare, groundTruth } from '../lib/fuzzer/oracle';
import { walk } from '../lib/fuzzer/walk';
import * as fixedWalker from '../lib/fuzzer/walkFixed';
import { seedInvoices } from '../lib/sandbox/seed';

const HOURS = Number(process.env.NIGHT_HOURS ?? 6.25);
const DIR = process.env.RUN_DIR ?? 'runs';
const OUT = process.env.OUT_DIR ?? 'data';
const TRIALS = 2000;
const ROUTES = ['listOffset', 'listCreatedAtCursor', 'listPagePerPage', 'listExport'];
const walkFixed = ((fixedWalker as any).walkFixed ?? (fixedWalker as any).walk) as typeof walk;
const patchHash = createHash('sha256')
  .update(readFileSync('lib/sandbox/routes.fixed.ts'))
  .digest('hex')
  .slice(0, 8);

mkdirSync(DIR, { recursive: true });
mkdirSync(OUT, { recursive: true });

function log(message: string) {
  const line = `${new Date().toISOString()} ${message}`;
  console.log(line);
  appendFileSync(`${DIR}/night-shift.log`, line + '\n');
}

function writeAtomic(path: string, value: unknown) {
  writeFileSync(`${path}.tmp`, JSON.stringify(value, null, 2));
  renameSync(`${path}.tmp`, path);
}

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function trial(db: Db, walker: typeof walk, route: string, seed: number) {
  const next = random(seed);
  const pageSize = 2 + Math.floor(next() * 7);
  const col = db.collection('invoices');
  await col.deleteMany({});
  await seedInvoices(db, { seed });
  const before = await groundTruth(db);

  const returned = await walker(db, route as any, pageSize, async () => {
    const roll = next();
    const rows = await col.find({}).sort({ createdAt: -1, _id: -1 }).toArray();
    if (rows.length === 0) return;
    const pick = rows[Math.floor(next() * rows.length)];
    if (roll < 0.2) {
      const newest = rows[0].createdAt.getTime() + 1000;
      await col.insertOne({ seq: 1000 + rows.length, createdAt: new Date(newest), amount: 1 });
    } else if (roll < 0.35) {
      await col.insertOne({ seq: 2000 + rows.length, createdAt: pick.createdAt, amount: 1 });
    } else if (roll < 0.5) {
      await col.deleteOne({ _id: pick._id });
    }
  });

  const after = new Set(await groundTruth(db));
  const fair = before.filter((id) => after.has(id));
  const fairSet = new Set(fair);
  return compare(fair, returned.filter((id) => fairSet.has(id)));
}

async function batch(db: Db, n: number) {
  const route = ROUTES[n % ROUTES.length];
  const totals = { trials: TRIALS, brokenFailed: 0, fixedFailed: 0, duplicates: 0, skipped: 0, firstBadSeed: null as number | null };
  for (let i = 0; i < TRIALS; i++) {
    const seed = n * TRIALS + i + 1;
    const broken = await trial(db, walk, route, seed);
    const fixed = await trial(db, walkFixed, route, seed);
    if (!broken.exactMatch) totals.brokenFailed++;
    totals.duplicates += broken.duplicates;
    totals.skipped += broken.skipped;
    if (!fixed.exactMatch) {
      totals.fixedFailed++;
      totals.firstBadSeed ??= seed;
    }
  }
  return { route, ...totals };
}

function askTirion(route: string) {
  const prompt =
    `Do not modify any files. Read lib/sandbox/routes.ts, lib/sandbox/routes.fixed.ts ` +
    `and data/repro.json. In under 150 words explain why ${route} loses or repeats rows ` +
    `and whether the fixed version resolves it.`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const answer = execFileSync('/bin/bash', ['tirion-safe.sh', '--prompt', prompt], {
        encoding: 'utf8',
        timeout: 10 * 60 * 1000,
      });
      return { ok: true, attempt, answer };
    } catch (error: any) {
      log(`tirion attempt ${attempt} for ${route} failed: exit ${error.status ?? error.code}`);
    }
  }
  return { ok: false, attempt: 3, answer: '' };
}

async function main() {
  writeFileSync(`${DIR}/orchestrator.pid`, String(process.pid));
  const store = new FileMemoryStore(`${DIR}/checkpoint.json`);
  const saved: any[] = await (store as any).list();
  const done = new Map<string, any>();
  for (const record of saved) {
    if (!record.tags?.includes('ckpt')) continue;
    const value = JSON.parse(record.content);
    done.set(value.step, value);
  }

  const save = async (value: any) => {
    await store.put(
      createMemoryRecord({ scope: 'user', ownerId: 'pd', content: JSON.stringify(value), tags: ['ckpt'], importance: 0.5 }),
    );
    done.set(value.step, value);
  };
  const batches = () => [...done.values()].filter((v) => v.kind === 'batch' && v.patchHash === patchHash);
  const spent = () => batches().reduce((sum, v) => sum + v.ms, 0);

  const resumedAt = done.size ? new Date().toISOString() : null;
  const lastBefore = [...done.values()].map((v) => v.at).sort((a, b) => String(a).localeCompare(String(b))).pop() ?? null;
  log(`${resumedAt ? 'RESUME' : 'START'} pid=${process.pid} saved_steps=${done.size} patch=${patchHash} target_hours=${HOURS}`);

  for (const route of process.env.SKIP_TIRION ? [] : ROUTES) {
    const step = `tirion:${route}:${patchHash}`;
    if (done.has(step)) continue;
    const result = askTirion(route);
    appendFileSync(`${DIR}/tirion-calls.jsonl`, JSON.stringify({ at: new Date().toISOString(), route, ...result }) + '\n');
    await save({ step, kind: 'tirion', at: new Date().toISOString(), ok: result.ok });
    log(`checkpoint ${step} ok=${result.ok}`);
  }

  const server = await MongoMemoryServer.create();
  const client = new MongoClient(server.getUri());
  await client.connect();
  const db = client.db('night');
  await db.collection('invoices').createIndex({ createdAt: -1, _id: -1 });

  const report = (status: string, n: number) => {
    const all = batches();
    const now = new Date().toISOString();
    const broken = ROUTES.filter((r) => all.some((v) => v.route === r && v.brokenFailed > 0));
    const unfixed = ROUTES.filter((r) => all.some((v) => v.route === r && v.fixedFailed > 0));
    writeAtomic(`${OUT}/omega_state.json`, {
      run_id: `night-${patchHash}`,
      generated_at: now,
      status,
      killed_at: resumedAt ? lastBefore : null,
      resumed_at: resumedAt,
      last_checkpoint_at: all.map((v) => v.at).sort((a, b) => String(a).localeCompare(String(b))).pop() ?? null,
      next_step: status === 'done' ? '' : `batch ${n}`,
      completed: all.slice(-20).map((v) => ({ route: v.route, scenario_id: v.step, patch_hash: v.patchHash, state: 'done' })),
    });
    writeAtomic(`${OUT}/morning_report.json`, {
      run_id: `night-${patchHash}`,
      generated_at: now,
      routes_scanned: ROUTES.length,
      broken: broken.length,
      fixed: broken.filter((r) => !unfixed.includes(r)).length,
      unfixed_with_reason: unfixed.map((route) => ({
        route,
        reason: `fixed version failed, first seed ${all.find((v) => v.route === route && v.firstBadSeed !== null)?.firstBadSeed}`,
      })),
      duration_hours: Number((spent() / 3_600_000).toFixed(2)),
      trials: all.reduce((sum, v) => sum + v.trials, 0),
      pr_url: '',
    });
  };

  let n = 0;
  while (spent() < HOURS * 3_600_000) {
    const step = `batch:${n}:${patchHash}`;
    if (!done.has(step)) {
      const started = Date.now();
      const result = await batch(db, n);
      await save({ step, kind: 'batch', patchHash, at: new Date().toISOString(), ms: Date.now() - started, ...result });
      log(
        `checkpoint ${step} ${result.route} broken_failed=${result.brokenFailed}/${TRIALS} ` +
          `fixed_failed=${result.fixedFailed} hours=${(spent() / 3_600_000).toFixed(3)}`,
      );
      report('running', n + 1);
    }
    n++;
  }

  report('done', n);
  log(`DONE batches=${batches().length} hours=${(spent() / 3_600_000).toFixed(2)}`);
  await client.close();
  await server.stop();
}

main().catch((error) => {
  log(`CRASH ${error.stack ?? error}`);
  process.exit(1);
});