// lib/sandbox/cursor.test.ts
// Vitest tests for fixed pagination routes and strict cursor validation

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';
import { seedInvoices } from './seed';
import {
  BadCursorError,
  ROUTES_FIXED,
  decodeCursor,
  ensureIndexes,
  listOffset,
} from './routes.fixed';
import { walkFixed } from '../fuzzer/walkFixed';

function toBase64Url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function expectBadCursor(input: string): void {
  let caught: unknown;
  try {
    decodeCursor(input);
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(BadCursorError);
  expect((caught as BadCursorError).status).toBe(400);
}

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

describe('Fixed routes and cursor decoding', () => {
  beforeEach(async () => {
    await mongoClient.db().collection('invoices').deleteMany({});
  });

  for (const route of ROUTES_FIXED) {
    it(`${route.name} walks 25 unique ids with page size 5`, async () => {
      const db = mongoClient.db();
      await seedInvoices(db, { seed: 123 });
      await ensureIndexes(db);

      const ids = await walkFixed(db, route, 5);
      expect(ids).toHaveLength(25);
      expect(new Set(ids).size).toBe(25);
    });
  }

  it('rejects invalid cursors with BadCursorError (status 400)', () => {
    const validDate = '2024-01-01T00:00:00.000Z';
    const validId = '0123456789abcdef01234567';

    const invalidInputs = [
      '',
      'abc!!',
      toBase64Url('null'),
      toBase64Url('{"$ne":null}'),
      toBase64Url(JSON.stringify({ createdAt: validDate, _id: 'not-a-valid-objectid' })),
      'a'.repeat(300),
      toBase64Url(JSON.stringify({ createdAt: validDate, _id: validId.toUpperCase() })),
      toBase64Url(JSON.stringify({ createdAt: '2024-01-01', _id: validId })),
      toBase64Url(JSON.stringify({ createdAt: 'not-a-date', _id: validId })),
      toBase64Url(JSON.stringify({ createdAt: validDate, _id: validId, extra: 1 })),
      toBase64Url(JSON.stringify([validDate, validId])),
      toBase64Url('{bad-json'),
    ];

    for (const input of invalidInputs) {
      expectBadCursor(input);
    }
  });

  it('round-trips a valid cursor returned by listOffset', async () => {
    const db = mongoClient.db();
    await seedInvoices(db, { seed: 123 });
    await ensureIndexes(db);

    const page = await listOffset(db, { limit: 5 });
    expect(page.nextCursor).toBeTypeOf('string');

    const decoded = decodeCursor(page.nextCursor!);
    const last = page.items[page.items.length - 1];
    expect(decoded.createdAt.toISOString()).toBe(last.createdAt.toISOString());
    expect(decoded._id.toHexString()).toBe(last._id.toHexString());
  });
});
