// lib/fuzzer/oracle.ts
// Ground-truth invoice lookup and pagination result comparison

import type { Db } from 'mongodb';

export interface CompareResult {
  unique: number;
  duplicates: number;
  skipped: number;
  dupIds: string[];
  skippedIds: string[];
  exactMatch: boolean;
}

export async function groundTruth(db: Db): Promise<string[]> {
  const docs = await db.collection('invoices').find({}).sort({ seq: 1 }).toArray();
  return docs.map((doc) => String(doc._id));
}

export function compare(truthIds: string[], returnedIds: string[]): CompareResult {
  const truthSet = new Set(truthIds);
  const counts = new Map<string, number>();

  for (const id of returnedIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  let unique = 0;
  let hasUnknown = false;
  const dupIds: string[] = [];

  for (const [id, count] of counts) {
    if (truthSet.has(id)) {
      unique += 1;
    } else {
      hasUnknown = true;
    }
    if (count > 1) {
      dupIds.push(id);
    }
  }

  const duplicates = returnedIds.length - counts.size;
  const skippedIds = truthIds.filter((id) => !counts.has(id));
  const skipped = skippedIds.length;
  const exactMatch = duplicates === 0 && skipped === 0 && !hasUnknown;

  return {
    unique,
    duplicates,
    skipped,
    dupIds,
    skippedIds,
    exactMatch,
  };
}
