// lib/sandbox/routes.fixed.ts
// Fixed routes using composite keyset pagination
// Each takes (db, params) and returns { items, nextCursor? },
// sorted newest first with composite cursor

import { ObjectId } from 'mongodb';

interface ListItem {
  _id: ObjectId;
  seq: number;
  createdAt: Date;
  amount: number;
}

interface CursorInfo {
  createdAt: Date;
  _id: ObjectId;
}

interface RouteMeta {
  name: string;
  paramStyle: string;
}

export class BadCursorError extends Error {
  status = 400;

  constructor(message = 'Invalid cursor') {
    super(message);
    this.name = 'BadCursorError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const OBJECT_ID_HEX_RE = /^[0-9a-f]{24}$/;

// decodeCursor: validate and decode a base64url-encoded cursor string.
// Returns { createdAt: Date, _id: ObjectId } or throws BadCursorError (status 400).
export function decodeCursor(cursor: string): CursorInfo {
  // Reject non-strings, empty strings, strings over 200 chars, or invalid base64url chars
  if (
    typeof cursor !== 'string' ||
    cursor.length > 200 ||
    !BASE64URL_RE.test(cursor) ||
    cursor.length % 4 === 1
  ) {
    throw new BadCursorError('Invalid cursor');
  }

  // Decode base64url
  let jsonStr: string;
  try {
    let b64 = cursor.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) {
      b64 += '=';
    }
    jsonStr = Buffer.from(b64, 'base64').toString('utf8');
  } catch {
    throw new BadCursorError('Invalid cursor');
  }

  // Parse JSON
  let obj: unknown;
  try {
    obj = JSON.parse(jsonStr);
  } catch {
    throw new BadCursorError('Invalid cursor');
  }

  // Must be a plain object
  if (
    obj === null ||
    typeof obj !== 'object' ||
    Array.isArray(obj) ||
    Object.getPrototypeOf(obj) !== Object.prototype
  ) {
    throw new BadCursorError('Invalid cursor');
  }

  // Must have exactly createdAt and _id keys
  const record = obj as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length !== 2 ||
    !Object.prototype.hasOwnProperty.call(record, 'createdAt') ||
    !Object.prototype.hasOwnProperty.call(record, '_id')
  ) {
    throw new BadCursorError('Invalid cursor');
  }

  // Validate createdAt is a string equal to new Date(x).toISOString()
  const rawCreatedAt = record.createdAt;
  if (typeof rawCreatedAt !== 'string') {
    throw new BadCursorError('Invalid cursor');
  }
  const createdAt = new Date(rawCreatedAt);
  if (Number.isNaN(createdAt.getTime()) || createdAt.toISOString() !== rawCreatedAt) {
    throw new BadCursorError('Invalid cursor');
  }

  // Validate _id is a lowercase 24-char hex string
  const rawId = record._id;
  if (typeof rawId !== 'string' || !OBJECT_ID_HEX_RE.test(rawId)) {
    throw new BadCursorError('Invalid cursor');
  }
  const _id = new ObjectId(rawId);

  return { createdAt, _id };
}

// encodeCursor: encode createdAt and _id as a base64url JSON string
function encodeCursor(createdAt: Date, _id: ObjectId): string {
  const obj = {
    createdAt: createdAt.toISOString(),
    _id: _id.toHexString(),
  };
  const jsonStr = JSON.stringify(obj);
  // base64url encode without padding
  const b64 = Buffer.from(jsonStr, 'utf8').toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return b64;
}

// ensureIndexes: create composite index on { createdAt: -1, _id: -1 }
export async function ensureIndexes(db: any): Promise<void> {
  await db.collection('invoices').createIndex({ createdAt: -1, _id: -1 });
}

// Shared helper: composite keyset pagination sorted newest first
async function listWithCompositeCursor(
  db: any,
  cursorStr: string | undefined,
  limit: number
): Promise<{ items: ListItem[]; nextCursor?: string }> {
  const cursor = cursorStr !== undefined ? decodeCursor(cursorStr) : undefined;
  const filter: any = cursor
    ? {
        $or: [
          { createdAt: { $lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
        ],
      }
    : {};

  const items = await db.collection('invoices')
    .find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .toArray();

  let nextCursor: string | undefined;
  if (items.length > 0) {
    const last = items[items.length - 1];
    nextCursor = encodeCursor(last.createdAt, last._id);
  }

  return { items, nextCursor };
}

// 1. listOffset: uses composite keyset pagination with cursor
export async function listOffset(
  db: any,
  params: { cursor?: string; limit?: number } = {}
): Promise<{ items: ListItem[]; nextCursor?: string }> {
  const limit = params && params.limit !== undefined ? params.limit : 50;
  return listWithCompositeCursor(db, params?.cursor, limit);
}

// 2. listCreatedAtCursor: cursor encodes createdAt and _id
export async function listCreatedAtCursor(
  db: any,
  params: { cursor?: string; limit?: number } = {}
): Promise<{ items: ListItem[]; nextCursor?: string }> {
  const limit = params && params.limit !== undefined ? params.limit : 50;
  return listWithCompositeCursor(db, params?.cursor, limit);
}

// 3. listPagePerPage: composite keyset pagination with cursor
export async function listPagePerPage(
  db: any,
  params: { cursor?: string; per_page?: number } = {}
): Promise<{ items: ListItem[]; nextCursor?: string }> {
  const perPage = params && params.per_page !== undefined ? params.per_page : 5;
  return listWithCompositeCursor(db, params?.cursor, perPage);
}

// 4. listExport: composite keyset pagination with cursor
export async function listExport(
  db: any,
  params: { cursor?: string; limit?: number } = {}
): Promise<{ items: ListItem[]; nextCursor?: string }> {
  const limit = params && params.limit !== undefined ? params.limit : 50;
  return listWithCompositeCursor(db, params?.cursor, limit);
}

// ROUTES_FIXED: metadata for fixed routes
export const ROUTES_FIXED: RouteMeta[] = [
  { name: 'listOffset', paramStyle: 'limit' },
  { name: 'listCreatedAtCursor', paramStyle: 'cursor' },
  { name: 'listPagePerPage', paramStyle: 'cursor' },
  { name: 'listExport', paramStyle: 'cursor' },
];