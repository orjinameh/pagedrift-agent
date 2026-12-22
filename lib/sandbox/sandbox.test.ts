// lib/sandbox/sandbox.test.ts
// Vitest tests for sandbox routes and seeding
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient, ObjectId } from 'mongodb';
import { seedInvoices } from './seed';
import { ROUTES } from './routes';

let mongoServer: MongoMemoryServer;
let mongoClient: MongoClient;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = await mongoServer.getUri();
  mongoClient = new MongoClient(uri);
  await mongoClient.connect();
});

afterAll(async () => {
  if (mongoClient) {
    await mongoClient.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Sandbox - seeding and routes', () => {
  beforeEach(async () => { await mongoClient.db().collection('invoices').deleteMany({}); });
  it('seeding gives 25 rows', async () => {
    const db = mongoClient.db();
    const docs = await seedInvoices(db, { seed: 123 });
    expect(docs).toHaveLength(25);
  });

  it('ties exist in createdAt timestamps', async () => {
    const db = mongoClient.db();
    const docs = await seedInvoices(db, { seed: 123 });
    const timestamps = docs.map(d => d.createdAt.getTime());
    // Check that some ties exist: seq 5 and 6 should share timestamp,
    // seq 12, 13, 14 should share timestamp, seq 20 and 21 should share timestamp
    const tie56 = docs.find(d => d.seq === 5)!.createdAt.getTime() === docs.find(d => d.seq === 6)!.createdAt.getTime();
    const tie123 = docs.find(d => d.seq === 12)!.createdAt.getTime() === docs.find(d => d.seq === 13)!.createdAt.getTime();
    const tie2021 = docs.find(d => d.seq === 20)!.createdAt.getTime() === docs.find(d => d.seq === 21)!.createdAt.getTime();
    expect(tie56).toBe(true);
    expect(tie123).toBe(true);
    expect(tie2021).toBe(true);
  });

  it('listClean walks all 25 with page size 5 and no writes in between', async () => {
    const db = mongoClient.db();
    await seedInvoices(db, { seed: 123 });
    
    // Walk all 25 documents using listClean with page size 5
    let remaining = 25;
    let cursor: { createdAt: Date; _id: ObjectId } | undefined;
    let allItems: any[] = [];
    
    while (remaining > 0) {
      const pageSize = Math.min(5, remaining);
      const params: any = {};
      if (cursor) {
        params.createdAt = cursor.createdAt;
        params._id = cursor._id;
      }
      
      const cleanResult = await import('./routes').then(m => m.listClean(db, params));
      allItems.push(...cleanResult.items);
      remaining -= cleanResult.items.length;
      
      if (!cleanResult.nextCursor) {
        break;
      }
      cursor = cleanResult.nextCursor;
    }
    
    expect(allItems).toHaveLength(25);
  });

  it('listClean with limit 5 returns 5 items on page 1 and walks 25 unique ids', async () => {
    const db = mongoClient.db();
    await seedInvoices(db, { seed: 123 });
    const { listClean } = await import('./routes');

    const firstPage = await listClean(db, { limit: 5 });
    expect(firstPage.items).toHaveLength(5);

    const ids: string[] = firstPage.items.map(item => String(item._id));
    let cursor = firstPage.nextCursor;
    while (cursor) {
      const nextPage = await listClean(db, {
        createdAt: cursor.createdAt,
        _id: cursor._id,
        limit: 5,
      });
      if (nextPage.items.length === 0) {
        break;
      }
      for (const item of nextPage.items) {
        ids.push(String(item._id));
      }
      cursor = nextPage.nextCursor;
    }

    expect(ids).toHaveLength(25);
    expect(new Set(ids).size).toBe(25);
  });
});
