// lib/fuzzer/walk.ts
// Deterministic page-by-page walker for sandbox pagination routes

import type { Db, ObjectId } from 'mongodb';
import {
  ROUTES,
  listOffset,
  listCreatedAtCursor,
  listPagePerPage,
  listExport,
  listClean,
} from '../sandbox/routes';

const MAX_PAGES = 100;
const INITIAL_CREATED_AT_SENTINEL = new Date('9999-12-31T23:59:59.999Z');

export interface WalkItem {
  _id: ObjectId;
  seq: number;
  createdAt: Date;
  amount: number;
}

export interface WalkCursor {
  createdAt: Date;
  _id: ObjectId;
}

interface PageResponse {
  items: WalkItem[];
  nextCursor?: WalkCursor;
}

export type RouteInput = (typeof ROUTES)[number] | string;

export type WalkHook = (
  page: number,
  db: Db,
  pageItems: WalkItem[]
) => Promise<void> | void;

async function callRoute(
  db: Db,
  routeName: string,
  page: number,
  pageSize: number,
  cursor: WalkCursor | undefined
): Promise<PageResponse> {
  switch (routeName) {
    case 'listOffset':
      return await listOffset(db, { page, limit: pageSize });
    case 'listCreatedAtCursor':
      return await listCreatedAtCursor(db, {
        createdAt: cursor ? cursor.createdAt : INITIAL_CREATED_AT_SENTINEL,
        limit: pageSize,
      });
    case 'listPagePerPage':
      return await listPagePerPage(db, { page, per_page: pageSize });
    case 'listExport':
      return await listExport(db, { page, limit: pageSize });
    case 'listClean':
      return await listClean(
        db,
        cursor
          ? { createdAt: cursor.createdAt, _id: cursor._id, limit: pageSize }
          : { limit: pageSize }
      );
    default:
      throw new Error(`Unknown route: ${routeName}`);
  }
}

export async function walk(
  db: Db,
  route: RouteInput,
  pageSize: number,
  hook?: WalkHook
): Promise<string[]> {
  const routeName = typeof route === 'string' ? route : route.name;
  const collectedIds: string[] = [];
  let cursor: WalkCursor | undefined;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await callRoute(db, routeName, page, pageSize, cursor);
    const items = response.items ?? [];

    if (items.length === 0) {
      break;
    }

    for (const item of items) {
      collectedIds.push(String(item._id));
    }

    if (!response.nextCursor) {
      break;
    }

    cursor = response.nextCursor;

    if (hook && page < MAX_PAGES) {
      await hook(page, db, items);
    }
  }

  return collectedIds;
}
