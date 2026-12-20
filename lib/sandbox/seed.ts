// lib/sandbox/seed.ts
// Seed function for creating invoices with deterministic ties in createdAt timestamps

import { ObjectId } from 'mongodb';

// Tie groups: seq pairs/triples that share the same millisecond timestamp
// The pattern: ties at (5,6), (12,13,14), (20,21)
// Everything else spread out by 1000ms
const TIE_GROUPS = [
  [5, 6],
  [12, 13, 14],
  [20, 21],
];

interface SeedOptions {
  seed?: number;
  baseTimestamp?: Date;
  amountPerSeq?: number;
}

export interface Invoice {
  _id: ObjectId;
  seq: number;
  createdAt: Date;
  amount: number;
}

export async function seedInvoices(db: any, opts: SeedOptions = {}): Promise<Invoice[]> {
  const { seed = 42, baseTimestamp = new Date('2024-01-01T00:00:00.000Z'), amountPerSeq = 10 } = opts;
  
  // Use seed to offset the base timestamp deterministically
  const seedOffsetMs = (seed * 1000) % 86400000; // within one day
  const base = new Date(baseTimestamp.getTime() + seedOffsetMs);
  
  // Ensure base has millisecond precision
  base.setMilliseconds(0);

  const docs: Invoice[] = [];
  
  for (let seq = 1; seq <= 25; seq++) {
    // Determine the timestamp offset for this seq
    let offsetMs = (seq - 1) * 1000; // default: spread by 1000ms
    
    // Check if this seq is part of a tie group
    for (const group of TIE_GROUPS) {
      if (group.includes(seq)) {
        // Find the minimum offset for this group
        const minOffsetInGroup = group.map(s => (s - 1) * 1000).sort((a, b) => a - b)[0];
        // Set all members of the group to the same offset
        if (group.includes(seq)) {
          offsetMs = minOffsetInGroup;
        }
        break;
      }
    }
    
    const createdAt = new Date(base.getTime() + offsetMs);
    
    // Generate deterministic amount
    const amount = amountPerSeq * seq + (seed % 100);
    
    const _id = new ObjectId();
    
    await db.collection('invoices').insertOne({
      _id,
      seq,
      createdAt,
      amount,
    });
    
    docs.push({ _id, seq, createdAt, amount });
  }
  
  return docs;
}
