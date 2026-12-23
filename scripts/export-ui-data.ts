// Writes the console's proof data from a real run. Run from the repo root:
//   npx tsx scripts/export-ui-data.ts
import { writeFileSync } from 'node:fs';
import { MongoClient, type Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { walk } from '../lib/fuzzer/walk';
import * as fixedWalker from '../lib/fuzzer/walkFixed';
import { seedInvoices } from '../lib/sandbox/seed';

const PAGE_SIZE = 5;
const OUT = 'console/public/data';
const SONAR_KEY = 'orjinameh_pagedrift-agent';
const walkFixed = ((fixedWalker as any).walkFixed ?? (fixedWalker as any).walk) as typeof walk;

// Same writes for both runs: 2 new rows arrive after page 1,
// 2 already delivered rows are removed after page 2.
async function proof(db: Db, walker: typeof walk) {
  const col = db.collection('invoices');
  await col.deleteMany({});
  await seedInvoices(db, { seed: 123 });
  const original = await col.find({}).toArray();
  const seqOf = new Map(original.map((d) => [String(d._id), d.seq as number]));
  const newest = Math.max(...original.map((d) => d.createdAt.getTime()));
  const delivered: any[] = [];

  const ids = await walker(db, 'listOffset' as any, PAGE_SIZE, async (page: number, _db: Db, items: any[]) => {
    delivered.push(...items);
    if (page === 1) {
      await col.insertMany([1, 2].map((i) => ({ seq: 100 + i, createdAt: new Date(newest + i * 1000), amount: i })));
    }
    if (page === 2) {
      const gone = delivered.filter((d) => seqOf.has(String(d._id))).slice(0, 2).map((d) => d._id);
      await col.deleteMany({ _id: { $in: gone } });
    }
  });

  const returned = ids.filter((id) => seqOf.has(id)).map((id) => seqOf.get(id) as number);
  const counts = new Map<number, number>();
  returned.forEach((n) => counts.set(n, (counts.get(n) ?? 0) + 1));
  const all = [...seqOf.values()].sort((a, b) => a - b);
  const dup = all.filter((n) => (counts.get(n) ?? 0) > 1);
  const skipped = all.filter((n) => !counts.has(n));
  const pages = [];
  for (let i = 0; i < returned.length; i += PAGE_SIZE) {
    pages.push({ page: i / PAGE_SIZE + 1, ids: returned.slice(i, i + PAGE_SIZE) });
  }
  return {
    run_id: 'proof-seed-123',
    generated_at: new Date().toISOString(),
    total_expected: all.length,
    unique: counts.size,
    duplicates: returned.length - counts.size,
    skipped: skipped.length,
    exact_match: dup.length === 0 && skipped.length === 0,
    returned_ids: returned,
    dup_ids: dup,
    skipped_ids: skipped,
    pages,
  };
}

async function sonar() {
  const res = await fetch(`https://sonarcloud.io/api/qualitygates/project_status?projectKey=${SONAR_KEY}`);
  if (!res.ok) throw new Error(`Sonar HTTP ${res.status}: check SONAR_KEY`);
  const { projectStatus } = (await res.json()) as any;
  return {
    run_id: 'sonarcloud-main',
    generated_at: new Date().toISOString(),
    status: projectStatus.status,
    url: `https://sonarcloud.io/summary/overall?id=${SONAR_KEY}`,
    conditions: (projectStatus.conditions ?? []).map((c: any) => ({
      metric: c.metricKey,
      status: c.status,
      value: String(c.actualValue ?? ''),
      threshold: String(c.errorThreshold ?? ''),
    })),
  };
}

async function main() {
  const server = await MongoMemoryServer.create();
  const client = new MongoClient(server.getUri());
  await client.connect();
  const db = client.db('proof');
  const save = (name: string, value: unknown) => writeFileSync(`${OUT}/${name}.json`, JSON.stringify(value, null, 2));

  const old = await proof(db, walk);
  const fixed = await proof(db, walkFixed);
  save('old_way', old);
  save('fixed', fixed);
  console.log('old  ', old.unique, 'unique', old.duplicates, 'dup', old.skipped, 'skipped');
  console.log('fixed', fixed.unique, 'unique', fixed.duplicates, 'dup', fixed.skipped, 'skipped');
  await client.close();
  await server.stop();

  const gate = await sonar();
  save('sonar_gate', gate);
  console.log('sonar', gate.status);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
