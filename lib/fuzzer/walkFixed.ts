// lib/fuzzer/walkFixed.ts
// Deterministic page-by-page walker for fixed sandbox pagination routes

import type { Db } from 'mongodb';
import {
  listOffset,
  listCreatedAtCursor,
  listPagePerPage,
  listExport,
} from '../sandbox/routes.fixed';
import type { RouteInput, WalkHook, WalkItem } from './walk';

const MAX_PAGES = 100;

interface FixedPageResponse {
  items: WalkItem[];
  nextCursor?: string;
}

async function callFixedRoute(
  db: Db,
  routeName: string,
  pageSize: number,
  cursor: string | undefined
): Promise<FixedPageResponse> {
  const cursorParam = cursor !== undefined ? { cursor } : {};
  switch (routeName) {
    case 'listOffset':
      return await listOffset(db, { ...cursorParam, limit: pageSize });
    case 'listCreatedAtCursor':
      return await listCreatedAtCursor(db, { ...cursorParam, limit: pageSize });
    case 'listPagePerPage':
      return await listPagePerPage(db, { ...cursorParam, per_page: pageSize });
    case 'listExport':
      return await listExport(db, { ...cursorParam, limit: pageSize });
    default:
      throw new Error(`Unknown fixed route: ${routeName}`);
  }
}

export async function walkFixed(
  db: Db,
  route: RouteInput,
  pageSize: number,
  hook?: WalkHook
): Promise<string[]> {
  const routeName = typeof route === 'string' ? route : route.name;
  const collectedIds: string[] = [];
  let cursor: string | undefined;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await callFixedRoute(db, routeName, pageSize, cursor);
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
