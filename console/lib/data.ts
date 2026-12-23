export type DataKey = 'old' | 'fixed' | 'omega' | 'sonar' | 'report';
export type DataMode = 'json' | 'api';
export type LoadStatus = 'loading' | 'ready' | 'empty' | 'error';

export interface BaseReportMeta {
  _sample?: boolean;
  run_id?: string;
  generated_at?: string;
}

export interface PageSlice {
  page: number;
  ids: number[];
}

export interface PaginationReport extends BaseReportMeta {
  total_expected: number;
  unique: number;
  duplicates: number;
  skipped: number;
  exact_match?: boolean;
  returned_ids: number[];
  dup_ids: number[];
  skipped_ids: number[];
  pages: PageSlice[];
}

export interface OmegaCompletedItem {
  route: string;
  scenario_id: string;
  patch_hash: string;
  state: 'done' | 'pending' | string;
}

export interface OmegaState extends BaseReportMeta {
  status: string;
  killed_at: string;
  resumed_at: string;
  last_checkpoint_at: string;
  next_step: string;
  completed: OmegaCompletedItem[];
}

export interface SonarCondition {
  metric: string;
  status: string;
  value: string;
  threshold: string;
}

export interface SonarGate extends BaseReportMeta {
  status: string;
  url: string;
  conditions: SonarCondition[];
}

export interface UnfixedRoute {
  route: string;
  reason: string;
}

export interface MorningReport extends BaseReportMeta {
  routes_scanned: number;
  broken: number;
  fixed: number;
  unfixed_with_reason: UnfixedRoute[];
  duration_hours: number;
  trials?: number;
  pr_url: string;
}

export interface DataMap {
  old: PaginationReport;
  fixed: PaginationReport;
  omega: OmegaState;
  sonar: SonarGate;
  report: MorningReport;
}

export interface ResourceState<T> {
  status: LoadStatus;
  data: T | null;
  error: string | null;
  endpoint: string;
}

export interface CanonicalTile {
  id: number;
  state: 'normal' | 'duplicate' | 'skipped' | 'locked';
  occurrences: number;
  pages: number[];
}

const STATIC_PATHS: Record<DataKey, string> = {
  old: '/data/old_way.json',
  fixed: '/data/fixed.json',
  omega: '/data/omega_state.json',
  sonar: '/data/sonar_gate.json',
  report: '/data/morning_report.json',
};

const API_PATHS: Record<DataKey, string> = {
  old: '/api/old',
  fixed: '/api/fixed',
  omega: '/api/omega',
  sonar: '/api/sonar',
  report: '/api/report',
};

export function getDataMode(): DataMode {
  return process.env.NEXT_PUBLIC_DATA_MODE === 'api' ? 'api' : 'json';
}

export function getEndpoint(key: DataKey): string {
  return getDataMode() === 'api' ? API_PATHS[key] : STATIC_PATHS[key];
}

export function isEmptyPayload(key: DataKey, payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') {
    return true;
  }
  const record = payload as Record<string, unknown>;
  if (Object.keys(record).length === 0) {
    return true;
  }

  switch (key) {
    case 'old':
    case 'fixed': {
      const pages = Array.isArray(record.pages) ? record.pages : [];
      const expected = typeof record.total_expected === 'number' ? record.total_expected : 0;
      return pages.length === 0 && expected === 0;
    }
    case 'omega': {
      const completed = Array.isArray(record.completed) ? record.completed : [];
      return completed.length === 0 && !record.next_step && !record.status;
    }
    case 'sonar': {
      const conditions = Array.isArray(record.conditions) ? record.conditions : [];
      return conditions.length === 0 && !record.status;
    }
    case 'report': {
      return (
        typeof record.routes_scanned !== 'number' &&
        typeof record.broken !== 'number' &&
        typeof record.fixed !== 'number'
      );
    }
  }
}

export async function fetchReport<K extends DataKey>(
  key: K,
  signal?: AbortSignal
): Promise<{data: DataMap[K] | null; empty: boolean; endpoint: string}> {
  const endpoint = getEndpoint(key);
  const response = await fetch(endpoint, {
    signal,
    cache: 'no-store',
    headers: {Accept: 'application/json'},
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${endpoint}`);
  }

  const parsed: unknown = await response.json();
  if (isEmptyPayload(key, parsed)) {
    return {data: null, empty: true, endpoint};
  }

  return {data: parsed as DataMap[K], empty: false, endpoint};
}

/**
 * Build the ordered slot strip strictly from the JSON pages array,
 * dup_ids, skipped_ids, and total_expected. Never hardcodes IDs or counts.
 */
export function buildCanonicalSlots(
  report: PaginationReport,
  mode: 'broken' | 'fixed'
): CanonicalTile[] {
  const occurrences = new Map<number, number>();
  const pageMap = new Map<number, number[]>();

  let maxObservedId = 0;
  let minObservedId = Infinity;

  for (const pageSlice of report.pages ?? []) {
    for (const id of pageSlice.ids ?? []) {
      occurrences.set(id, (occurrences.get(id) ?? 0) + 1);
      const list = pageMap.get(id) ?? [];
      if (!list.includes(pageSlice.page)) {
        list.push(pageSlice.page);
      }
      pageMap.set(id, list);
      if (id > maxObservedId) maxObservedId = id;
      if (id < minObservedId) minObservedId = id;
    }
  }

  for (const skippedId of report.skipped_ids ?? []) {
    if (skippedId > maxObservedId) maxObservedId = skippedId;
    if (skippedId < minObservedId) minObservedId = skippedId;
  }

  const dupSet = new Set<number>(report.dup_ids ?? []);
  const skippedSet = new Set<number>(report.skipped_ids ?? []);

  const totalSlots =
    report.total_expected && report.total_expected > 0
      ? Math.max(report.total_expected, maxObservedId)
      : maxObservedId;

  const startId = minObservedId === Infinity ? 1 : Math.min(1, minObservedId);
  const slots: CanonicalTile[] = [];

  for (let id = startId; id <= totalSlots; id += 1) {
    if (id < 1 && !occurrences.has(id) && !skippedSet.has(id)) {
      continue;
    }
    const count = occurrences.get(id) ?? 0;
    const isSkipped = skippedSet.has(id) || count === 0;
    const isDup = dupSet.has(id) || count > 1;

    let state: CanonicalTile['state'] = mode === 'fixed' ? 'locked' : 'normal';
    if (mode === 'broken') {
      if (isSkipped) state = 'skipped';
      else if (isDup) state = 'duplicate';
      else state = 'normal';
    } else {
      if (isSkipped) state = 'skipped';
      else if (isDup) state = 'duplicate';
      else state = 'locked';
    }

    slots.push({
      id,
      state,
      occurrences: count,
      pages: pageMap.get(id) ?? [],
    });
  }

  return slots;
}

export function formatUtcTimestamp(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const isoString = date.toISOString();
  return `${isoString.slice(0, 10)} ${isoString.slice(11, 19)} UTC`;
}

export function formatUtcTimeOnly(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toISOString().slice(11, 19)} UTC`;
}

export function computeElapsedSeconds(startIso?: string, endIso?: string): number | null {
  if (!startIso || !endIso) return null;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, Math.round((end - start) / 1000));
}
