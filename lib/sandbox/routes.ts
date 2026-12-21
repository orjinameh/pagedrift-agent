// lib/sandbox/routes.ts
// List functions for invoices pagination
// Each takes (db, params) and returns { items, nextCursor? },
// sorted newest first.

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
  expectedBroken?: boolean;
}

// Metadata for each route, discovered by the fuzzer
export const ROUTES: RouteMeta[] = [
  { name: 'listOffset', paramStyle: 'page+limit', expectedBroken: false },
  { name: 'listCreatedAtCursor', paramStyle: 'createdAt cursor', expectedBroken: false },
  { name: 'listPagePerPage', paramStyle: 'page+per_page', expectedBroken: false },
  { name: 'listExport', paramStyle: 'skip+limit', expectedBroken: false },
  { name: 'listClean', paramStyle: 'composite cursor', expectedBroken: false },
];

// Helper: fetch invoices sorted newest first with optional filter
async function fetchInvoices(db: any, filter: any = {}, skip = 0, limit = 50): Promise<ListItem[]> {
  return await db.collection('invoices')
    .find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();
}

// Helper: count matching invoices
async function countInvoices(db: any, filter: any = {}): Promise<number> {
  return await db.collection('invoices').countDocuments(filter);
}

// 1. listOffset: uses skip and limit (page, limit)
export async function listOffset(db: any, params: { page: number; limit: number }): Promise<{ items: ListItem[]; nextCursor?: CursorInfo }> {
  const { page = 1, limit = 5 } = params;
  const skip = (page - 1) * limit;
  const total = await countInvoices(db);
  const items = await fetchInvoices(db, {}, skip, limit);
  let nextCursor: CursorInfo | undefined;
  if (items.length > 0 && skip + items.length < total) {
    const last = items[items.length - 1];
    nextCursor = { createdAt: last.createdAt, _id: last._id };
  }
  return { items, nextCursor };
}

// 2. listCreatedAtCursor: cursor is only createdAt, filter createdAt < c
export async function listCreatedAtCursor(db: any, params: { createdAt: Date; limit?: number }): Promise<{ items: ListItem[]; nextCursor?: CursorInfo }> {
  const { createdAt, limit = 50 } = params;
  const filter = { createdAt: { $lt: createdAt } };
  const total = await countInvoices(db, filter);
  const items = await fetchInvoices(db, filter, 0, limit);
  let nextCursor: CursorInfo | undefined;
  if (items.length > 0) {
    const last = items[items.length - 1];
    nextCursor = { createdAt: last.createdAt, _id: last._id };
  }
  return { items, nextCursor };
}

// 3. listPagePerPage: page and per_page, skip and limit
export async function listPagePerPage(db: any, params: { page: number; per_page: number }): Promise<{ items: ListItem[]; nextCursor?: CursorInfo }> {
  const { page = 1, per_page = 5 } = params;
  const skip = (page - 1) * per_page;
  const total = await countInvoices(db);
  const items = await fetchInvoices(db, {}, skip, per_page);
  let nextCursor: CursorInfo | undefined;
  if (items.length > 0 && skip + items.length < total) {
    const last = items[items.length - 1];
    nextCursor = { createdAt: last.createdAt, _id: last._id };
  }
  return { items, nextCursor };
}

// 4. listExport: paginated export using skip and limit
export async function listExport(db: any, params: { page: number; limit: number }): Promise<{ items: ListItem[]; nextCursor?: CursorInfo }> {
  const { page = 1, limit = 50 } = params;
  const skip = (page - 1) * limit;
  const total = await countInvoices(db);
  const items = await fetchInvoices(db, {}, skip, limit);
  let nextCursor: CursorInfo | undefined;
  if (items.length > 0 && skip + items.length < total) {
    const last = items[items.length - 1];
    nextCursor = { createdAt: last.createdAt, _id: last._id };
  }
  return { items, nextCursor };
}

// 5. listClean: the CORRECT version, for a control.
// Sort by {createdAt:-1,_id:-1} and use the composite cursor
// (createdAt < c) OR (createdAt = c AND _id < id)
export async function listClean(db: any, params: { createdAt?: Date; _id?: ObjectId; limit?: number }): Promise<{ items: ListItem[]; nextCursor?: CursorInfo }> {
  const { createdAt, _id, limit = 50 } = params;
  
  // Build composite filter
  if (createdAt && _id) {
    const createdAtFilter = { createdAt: { $lt: createdAt } };
    const idFilter = { createdAt: createdAt, _id: { $lt: _id } };
    const combinedFilter = { $or: [createdAtFilter, idFilter] };
    const items = await fetchInvoices(db, combinedFilter, 0, limit);
    let nextCursor: CursorInfo | undefined;
    if (items.length > 0) {
      const last = items[items.length - 1];
      nextCursor = { createdAt: last.createdAt, _id: last._id };
    }
    return { items, nextCursor };
  } else {
    // No cursor provided, return all sorted newest first
    const items = await fetchInvoices(db, {}, 0, limit);
    let nextCursor: CursorInfo | undefined;
    if (items.length > 0) {
      const last = items[items.length - 1];
      nextCursor = { createdAt: last.createdAt, _id: last._id };
    }
    return { items, nextCursor };
  }
}
