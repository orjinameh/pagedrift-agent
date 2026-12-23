'use client';

import {Fragment, useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {CheckCircle2, Copy, Ghost, XCircle} from 'lucide-react';
import type {PaginationReport, ResourceState} from '@/lib/data';
import {cn} from '@/lib/utils';
import {ChunkyCard, PanelStateView, PillBadge} from './ui-primitives';

type TabKey = 'old' | 'fix';

interface SlotDetail {
  state: 'normal' | 'duplicate' | 'skipped';
  occurrences: number;
  pages: number[];
}

interface UnifiedSlot {
  id: number;
  oldDetail: SlotDetail | null;
  fixedDetail: SlotDetail | null;
  oldStartsPage: number | null;
  fixedStartsPage: number | null;
}

function analyzeReport(report: PaginationReport | null): {
  details: Map<number, SlotDetail>;
  pageStarts: Map<number, number>;
  maxId: number;
} {
  const details = new Map<number, SlotDetail>();
  const pageStarts = new Map<number, number>();
  if (!report) {
    return {details, pageStarts, maxId: 0};
  }

  const occurrences = new Map<number, number>();
  const returnedSource =
    Array.isArray(report.returned_ids) && report.returned_ids.length > 0
      ? report.returned_ids
      : (report.pages ?? []).flatMap((p) => p.ids ?? []);

  for (const id of returnedSource) {
    occurrences.set(id, (occurrences.get(id) ?? 0) + 1);
  }

  const pageMap = new Map<number, number[]>();
  const sortedPages = [...(report.pages ?? [])].sort((a, b) => a.page - b.page);

  for (const slice of sortedPages) {
    const ids = slice.ids ?? [];
    for (const id of ids) {
      const existing = pageMap.get(id) ?? [];
      if (!existing.includes(slice.page)) {
        existing.push(slice.page);
      }
      pageMap.set(id, existing);
    }
    if (ids.length > 0) {
      const firstNewId = ids.find((id) => {
        const list = pageMap.get(id) ?? [];
        return list.length === 1 && list[0] === slice.page;
      });
      const anchor = firstNewId ?? ids[0];
      if (!pageStarts.has(anchor)) {
        pageStarts.set(anchor, slice.page);
      }
    }
  }

  const dupSet = new Set<number>(report.dup_ids ?? []);
  const skippedSet = new Set<number>(report.skipped_ids ?? []);

  let maxId = report.total_expected ?? 0;
  for (const id of returnedSource) {
    if (id > maxId) maxId = id;
  }
  for (const id of skippedSet) {
    if (id > maxId) maxId = id;
  }

  for (let id = 1; id <= maxId; id += 1) {
    const count = occurrences.get(id) ?? 0;
    const isSkipped = skippedSet.has(id) || count === 0;
    const isDup = dupSet.has(id) || count > 1;
    details.set(id, {
      state: isSkipped ? 'skipped' : isDup ? 'duplicate' : 'normal',
      occurrences: count,
      pages: pageMap.get(id) ?? [],
    });
  }

  return {details, pageStarts, maxId};
}

function MetricBlock({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'neutral' | 'coral' | 'teal';
}) {
  const toneClass =
    tone === 'coral'
      ? value > 0
        ? 'bg-coral-light border-coral-dark text-coral-dark'
        : 'bg-cream border-navy text-navy'
      : tone === 'teal'
        ? 'bg-teal-light border-teal text-teal'
        : 'bg-cream border-navy text-navy';

  return (
    <div className={cn('rounded-xl border-2 px-2.5 py-2 shadow-hard-xs transition-colors lg:px-4', toneClass)}>
      <p className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-navy-muted lg:text-[10px] lg:tracking-[0.12em]">
        {label}
      </p>
      <p className="mt-0.5 font-display text-2xl font-extrabold leading-none tabular-nums lg:text-3xl">
        {value}
      </p>
    </div>
  );
}

export function PaginationSplitSection({
  oldState,
  fixedState,
  onRetryOld,
  onRetryFixed,
}: {
  oldState: ResourceState<PaginationReport>;
  fixedState: ResourceState<PaginationReport>;
  onRetryOld: () => void;
  onRetryFixed: () => void;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const [activeTab, setActiveTab] = useState<TabKey>('old');
  const [transitionGen, setTransitionGen] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [progress, setProgress] = useState<{gen: number; index: number}>({
    gen: 0,
    index: Number.MAX_SAFE_INTEGER,
  });

  const oldMeta = useMemo(() => analyzeReport(oldState.data), [oldState.data]);
  const fixedMeta = useMemo(() => analyzeReport(fixedState.data), [fixedState.data]);

  const slots = useMemo<UnifiedSlot[]>(() => {
    const maxId = Math.max(oldMeta.maxId, fixedMeta.maxId);
    const list: UnifiedSlot[] = [];
    for (let id = 1; id <= maxId; id += 1) {
      list.push({
        id,
        oldDetail: oldMeta.details.get(id) ?? null,
        fixedDetail: fixedMeta.details.get(id) ?? null,
        oldStartsPage: oldMeta.pageStarts.get(id) ?? null,
        fixedStartsPage: fixedMeta.pageStarts.get(id) ?? null,
      });
    }
    return list;
  }, [oldMeta, fixedMeta]);

  const slotCount = slots.length;
  const settledUpTo =
    reducedMotion || transitionGen === 0
      ? slotCount
      : progress.gen === transitionGen
        ? progress.index
        : 0;

  useEffect(() => {
    if (transitionGen === 0 || reducedMotion || slotCount === 0) {
      return;
    }

    let current = 0;
    const stepMs = Math.max(26, Math.min(48, Math.round(920 / slotCount)));
    const timer = window.setInterval(() => {
      current += 1;
      setProgress({gen: transitionGen, index: current});
      if (current >= slotCount) {
        window.clearInterval(timer);
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [transitionGen, reducedMotion, slotCount]);

  const handleSelectTab = (next: TabKey) => {
    if (next === activeTab) return;
    setActiveTab(next);
    setTransitionGen((g) => g + 1);
  };

  const activeState = activeTab === 'old' ? oldState : fixedState;
  const activeReport = activeState.data;
  const activeRetry = activeTab === 'old' ? onRetryOld : onRetryFixed;

  const selectedSlot = selectedId !== null ? slots.find((s) => s.id === selectedId) : undefined;
  const splitIndex = slots.length > 13 ? Math.ceil(slots.length / 2) : slots.length;
  const rows = [slots.slice(0, splitIndex), slots.slice(splitIndex)].filter(
    (row) => row.length > 0
  );

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col pb-1.5 pr-1 lg:min-h-0 lg:overflow-hidden lg:pr-1.5">
      <ChunkyCard
        tone="cream"
        shadow="md"
        className="flex flex-col p-3.5 lg:h-full lg:min-h-0 lg:overflow-hidden lg:p-5"
      >
        {/* Card header: ONLY the two pill-style tabs inside the card */}
        <div className="mb-3.5 flex shrink-0 flex-col gap-2.5 border-b-2 border-navy/15 pb-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-3">
          <div
            role="tablist"
            aria-label="Pagination comparison views"
            className="grid w-full grid-cols-2 gap-2 lg:flex lg:w-auto lg:flex-wrap lg:items-center lg:gap-2.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'old'}
              onClick={() => handleSelectTab('old')}
              className={cn(
                'btn-chunky inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border-[2.5px] border-navy px-2.5 py-2 text-xs font-extrabold tracking-wide shadow-hard-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:min-h-0 lg:w-auto lg:whitespace-nowrap lg:px-4 lg:py-1.5 lg:text-sm',
                activeTab === 'old'
                  ? 'bg-coral text-white'
                  : 'bg-cream text-navy hover:bg-coral-light'
              )}
            >
              <XCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">The Old Broken Way</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'fix'}
              onClick={() => handleSelectTab('fix')}
              className={cn(
                'btn-chunky inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border-[2.5px] border-navy px-2.5 py-2 text-xs font-extrabold tracking-wide shadow-hard-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:min-h-0 lg:w-auto lg:whitespace-nowrap lg:px-4 lg:py-1.5 lg:text-sm',
                activeTab === 'fix'
                  ? 'bg-teal text-white'
                  : 'bg-cream text-navy hover:bg-teal-light'
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">PageDrift Fix</span>
            </button>
          </div>

          {activeTab === 'old' && oldState.data ? (
            <PillBadge tone="coral" className="self-start px-3 py-1 text-xs lg:self-auto lg:text-[11px]">
              {oldState.data.duplicates} dup · {oldState.data.skipped} skip
            </PillBadge>
          ) : activeTab === 'fix' && fixedState.data?.exact_match ? (
            <PillBadge tone="teal" className="self-start px-3 py-1 text-xs lg:self-auto lg:text-[11px]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Exact Match
            </PillBadge>
          ) : null}
        </div>

        {/* Active tab content */}
        {activeState.status === 'loading' ? (
          <PanelStateView
            kind="loading"
            title={
              activeTab === 'old'
                ? 'Loading old_way.json...'
                : 'Loading fixed.json...'
            }
            message={`Fetching ${activeState.endpoint}`}
            minHeight="min-h-[260px] lg:min-h-0 lg:flex-1"
          />
        ) : activeState.status === 'error' ? (
          <PanelStateView
            kind="error"
            title={
              activeTab === 'old'
                ? 'Failed to load old pagination report'
                : 'Failed to load fixed pagination report'
            }
            message={activeState.error ?? 'Unknown fetch error.'}
            endpoint={activeState.endpoint}
            onRetry={activeRetry}
            minHeight="min-h-[260px] lg:min-h-0 lg:flex-1"
          />
        ) : activeState.status === 'empty' || !activeReport ? (
          <PanelStateView
            kind="empty"
            title="No pagination records found"
            message="The dataset returned no pages, returned_ids, or expected row count."
            endpoint={activeState.endpoint}
            onRetry={activeRetry}
            minHeight="min-h-[260px] lg:min-h-0 lg:flex-1"
          />
        ) : (
          <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:gap-3.5">
            {/* Three count boxes in one row */}
            <div className="grid shrink-0 grid-cols-3 gap-2 lg:gap-3">
              <MetricBlock
                label="Unique"
                value={activeReport.unique}
                tone={activeTab === 'fix' ? 'teal' : 'neutral'}
              />
              <MetricBlock
                label="Duplicates"
                value={activeReport.duplicates}
                tone={activeTab === 'old' ? 'coral' : 'neutral'}
              />
              <MetricBlock
                label="Skipped"
                value={activeReport.skipped}
                tone={activeTab === 'old' ? 'coral' : 'neutral'}
              />
            </div>

            {/* Compact legend line */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 font-mono text-xs font-bold uppercase tracking-wider text-navy-muted lg:text-[10px]">
              <span className="text-navy tabular-nums">
                1–{slots.length} slots · {activeReport.pages.length} pages
              </span>
              {activeTab === 'old' ? (
                <div className="flex items-center gap-3 text-coral-dark">
                  <span className="inline-flex items-center gap-1">
                    <Copy className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                    Dup ×N
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Ghost className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                    Ghost skip
                  </span>
                </div>
              ) : (
                <span className="text-teal tabular-nums">
                  {Math.min(settledUpTo, slots.length)} / {slots.length} locked
                </span>
              )}
            </div>

            {/* Single shared tile grid: wrapping 32px tiles below 1024px, 13+12 48px rows on desktop */}
            <div className="flex shrink-0 flex-col gap-3 rounded-2xl border-2 border-navy/15 bg-cream p-3 lg:gap-3.5 lg:p-4">
              {rows.map((row, rowIdx) => (
                <div
                  key={`row-${rowIdx}`}
                  className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2.5 lg:gap-y-3"
                >
                  {row.map((slot, colIdx) => {
                    const globalIdx = rowIdx === 0 ? colIdx : splitIndex + colIdx;
                    const pageBoundary =
                      activeTab === 'old' ? slot.oldStartsPage : slot.fixedStartsPage;
                    const showDivider = pageBoundary !== null && colIdx > 0;

                    const isSettled =
                      activeTab === 'fix'
                        ? globalIdx < settledUpTo
                        : slotCount - 1 - globalIdx < settledUpTo;

                    const currentDetail = isSettled
                      ? activeTab === 'fix'
                        ? slot.fixedDetail
                        : slot.oldDetail
                      : activeTab === 'fix'
                        ? slot.oldDetail
                        : slot.fixedDetail;

                    const visualMode: TabKey = isSettled
                      ? activeTab
                      : activeTab === 'fix'
                        ? 'old'
                        : 'fix';

                    const tileState = currentDetail?.state ?? 'skipped';
                    const isOldSkippedNowFilled =
                      activeTab === 'fix' &&
                      isSettled &&
                      slot.oldDetail?.state === 'skipped' &&
                      slot.fixedDetail?.state === 'normal';
                    const isOldDupNowFixed =
                      activeTab === 'fix' &&
                      isSettled &&
                      slot.oldDetail?.state === 'duplicate' &&
                      slot.fixedDetail?.state === 'normal';
                    const isSelected = selectedId === slot.id;

                    const titleText = currentDetail
                      ? tileState === 'skipped'
                        ? `ID ${slot.id}: skipped slot`
                        : tileState === 'duplicate'
                          ? `ID ${slot.id}: returned ×${currentDetail.occurrences} (pages ${currentDetail.pages.join(', ')})`
                          : `ID ${slot.id}: page ${currentDetail.pages.join(', ')}`
                      : `ID ${slot.id}`;

                    return (
                      <Fragment key={`slot-${slot.id}`}>
                        {showDivider ? (
                          <span
                            aria-hidden="true"
                            title={`Page ${pageBoundary} boundary`}
                            className="mx-0.5 flex h-8 shrink-0 items-center justify-center lg:h-12"
                          >
                            <span className="h-5 w-[2px] rounded-full bg-navy/30 lg:h-7" />
                          </span>
                        ) : null}

                        <motion.button
                          type="button"
                          onClick={() =>
                            setSelectedId((prev) => (prev === slot.id ? null : slot.id))
                          }
                          title={titleText}
                          initial={false}
                          animate={{
                            scale: isOldSkippedNowFilled
                              ? [0.76, 1.06, 1]
                              : isOldDupNowFixed
                                ? [0.9, 1.04, 1]
                                : 1,
                            opacity: isOldDupNowFixed
                              ? [0.35, 1]
                              : visualMode === 'old' && tileState === 'skipped'
                                ? 0.78
                                : 1,
                          }}
                          transition={{
                            duration: reducedMotion
                              ? 0
                              : isOldSkippedNowFilled || isOldDupNowFixed
                                ? 0.34
                                : 0.2,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className={cn(
                            'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 font-mono text-xs font-bold leading-none transition-colors duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:h-12 lg:w-12 lg:rounded-xl lg:text-sm',
                            tileState === 'skipped'
                              ? 'border-dashed border-coral-dark bg-cream/70 text-coral-dark'
                              : tileState === 'duplicate'
                                ? visualMode === 'old'
                                  ? 'animate-dup-flash border-navy bg-coral-light text-coral-dark shadow-hard-xs'
                                  : 'border-coral-dark bg-coral-light text-coral-dark shadow-hard-xs'
                                : visualMode === 'fix'
                                  ? 'border-navy bg-teal-light text-navy shadow-hard-xs'
                                  : 'border-navy bg-cream-card text-navy shadow-hard-xs',
                            isSelected && 'ring-2 ring-navy ring-offset-2 ring-offset-cream'
                          )}
                        >
                          <span className="tabular-nums">{slot.id}</span>

                          <AnimatePresence>
                            {visualMode === 'old' && tileState === 'duplicate' && currentDetail ? (
                              <motion.span
                                key="dup-badge"
                                initial={reducedMotion ? false : {scale: 0.4, opacity: 0}}
                                animate={{scale: 1, opacity: 1}}
                                exit={reducedMotion ? {opacity: 0} : {scale: 0.3, opacity: 0}}
                                transition={{duration: reducedMotion ? 0 : 0.18}}
                                className="animate-dup-flash-badge pointer-events-none absolute -right-2 -top-2 rounded-full border border-navy px-1 py-0 font-mono text-xs font-extrabold leading-none tabular-nums lg:-right-1.5 lg:-top-1.5 lg:px-1.5 lg:py-[1px] lg:text-[9px]"
                              >
                                ×{currentDetail.occurrences}
                              </motion.span>
                            ) : null}
                          </AnimatePresence>

                          <AnimatePresence>
                            {visualMode === 'fix' && tileState === 'normal' ? (
                              <motion.span
                                key="fix-check"
                                initial={reducedMotion ? false : {scale: 0.4, opacity: 0}}
                                animate={{scale: 1, opacity: 1}}
                                exit={reducedMotion ? {opacity: 0} : {scale: 0.4, opacity: 0}}
                                transition={{duration: reducedMotion ? 0 : 0.18}}
                                className="pointer-events-none absolute -right-1.5 -top-1.5 rounded-full bg-cream-card text-teal"
                                aria-hidden="true"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                              </motion.span>
                            ) : null}
                          </AnimatePresence>
                        </motion.button>
                      </Fragment>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Caption ONLY on the Old Broken Way tab; wraps cleanly below the grid on mobile */}
            {activeTab === 'old' && oldState.data ? (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-1 font-mono text-xs text-navy-muted lg:flex-nowrap lg:text-[11px]">
                {selectedSlot?.oldDetail ? (
                  <span className="break-words font-semibold text-navy lg:truncate">
                    ID #{selectedSlot.id}:{' '}
                    {selectedSlot.oldDetail.state === 'skipped'
                      ? 'skipped ghost slot'
                      : selectedSlot.oldDetail.state === 'duplicate'
                        ? `duplicated ×${selectedSlot.oldDetail.occurrences} (pages ${selectedSlot.oldDetail.pages.join(', ')})`
                        : `returned once (page ${selectedSlot.oldDetail.pages.join(', ')})`}
                  </span>
                ) : (
                  <span className="break-words tabular-nums lg:truncate">
                    dup_ids=[{oldState.data.dup_ids.join(', ')}] · skipped_ids=[{oldState.data.skipped_ids.join(', ')}]
                  </span>
                )}
                {selectedId !== null ? (
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="min-h-[44px] shrink-0 px-2 font-bold text-navy underline underline-offset-2 lg:min-h-0 lg:px-0"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </ChunkyCard>
    </div>
  );
}
