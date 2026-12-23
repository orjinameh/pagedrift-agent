'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {ArrowLeft, CheckCircle2, ShieldAlert} from 'lucide-react';
import {
  fetchReport,
  formatUtcTimestamp,
  getDataMode,
  getEndpoint,
  type DataKey,
  type DataMap,
  type ResourceState,
} from '@/lib/data';
import {HomeView} from './HomeView';
import {PaginationSplitSection} from './PaginationSplitSection';
import {CatMascot, type ModalKey} from './CatMascot';
import {ConsoleModal} from './ConsoleModal';
import {
  OmegaModalContent,
  ReportModalContent,
  SonarModalContent,
} from './ModalViews';
import {PillBadge} from './ui-primitives';

type ActiveView = 'home' | 'proof';

function initialState<T>(key: DataKey): ResourceState<T> {
  return {
    status: 'loading',
    data: null,
    error: null,
    endpoint: getEndpoint(key),
  };
}

export function PageDriftConsole() {
  const dataMode = getDataMode();
  const reducedMotion = Boolean(useReducedMotion());
  const catButtonRef = useRef<HTMLButtonElement>(null);

  const [oldState, setOldState] = useState<ResourceState<DataMap['old']>>(() =>
    initialState('old')
  );
  const [fixedState, setFixedState] = useState<ResourceState<DataMap['fixed']>>(() =>
    initialState('fixed')
  );
  const [omegaState, setOmegaState] = useState<ResourceState<DataMap['omega']>>(() =>
    initialState('omega')
  );
  const [sonarState, setSonarState] = useState<ResourceState<DataMap['sonar']>>(() =>
    initialState('sonar')
  );
  const [reportState, setReportState] = useState<ResourceState<DataMap['report']>>(() =>
    initialState('report')
  );

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalKey | null>(null);

  const loadKey = useCallback(async <K extends DataKey>(key: K) => {
    const endpoint = getEndpoint(key);
    const loading = {status: 'loading' as const, data: null, error: null, endpoint};
    if (key === 'old') setOldState(loading);
    else if (key === 'fixed') setFixedState(loading);
    else if (key === 'omega') setOmegaState(loading);
    else if (key === 'sonar') setSonarState(loading);
    else setReportState(loading);

    try {
      const result = await fetchReport(key);
      const resolved = result.empty
        ? {status: 'empty' as const, data: null, error: null, endpoint: result.endpoint}
        : {status: 'ready' as const, data: result.data, error: null, endpoint: result.endpoint};

      if (key === 'old') setOldState(resolved as ResourceState<DataMap['old']>);
      else if (key === 'fixed') setFixedState(resolved as ResourceState<DataMap['fixed']>);
      else if (key === 'omega') setOmegaState(resolved as ResourceState<DataMap['omega']>);
      else if (key === 'sonar') setSonarState(resolved as ResourceState<DataMap['sonar']>);
      else setReportState(resolved as ResourceState<DataMap['report']>);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch report JSON.';
      const failed = {status: 'error' as const, data: null, error: message, endpoint};

      if (key === 'old') setOldState(failed);
      else if (key === 'fixed') setFixedState(failed);
      else if (key === 'omega') setOmegaState(failed);
      else if (key === 'sonar') setSonarState(failed);
      else setReportState(failed);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const keys: DataKey[] = ['old', 'fixed', 'omega', 'sonar', 'report'];

    const applyResult = <K extends DataKey>(
      key: K,
      state: ResourceState<DataMap[K]>
    ) => {
      if (key === 'old') setOldState(state as ResourceState<DataMap['old']>);
      else if (key === 'fixed') setFixedState(state as ResourceState<DataMap['fixed']>);
      else if (key === 'omega') setOmegaState(state as ResourceState<DataMap['omega']>);
      else if (key === 'sonar') setSonarState(state as ResourceState<DataMap['sonar']>);
      else setReportState(state as ResourceState<DataMap['report']>);
    };

    for (const key of keys) {
      const endpoint = getEndpoint(key);
      fetchReport(key, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          if (result.empty) {
            applyResult(key, {
              status: 'empty',
              data: null,
              error: null,
              endpoint: result.endpoint,
            });
          } else {
            applyResult(key, {
              status: 'ready',
              data: result.data,
              error: null,
              endpoint: result.endpoint,
            });
          }
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          const message =
            err instanceof Error ? err.message : 'Unable to fetch report JSON.';
          applyResult(key, {
            status: 'error',
            data: null,
            error: message,
            endpoint,
          });
        });
    }

    return () => controller.abort();
  }, []);

  const showSampleRibbon = [
    oldState.data?._sample,
    fixedState.data?._sample,
    omegaState.data?._sample,
    sonarState.data?._sample,
    reportState.data?._sample,
  ].some((flag) => flag === true);

  const activeRunId =
    oldState.data?.run_id ??
    fixedState.data?.run_id ??
    omegaState.data?.run_id ??
    sonarState.data?.run_id ??
    reportState.data?.run_id ??
    '—';

  const activeGeneratedAt =
    oldState.data?.generated_at ??
    fixedState.data?.generated_at ??
    omegaState.data?.generated_at ??
    sonarState.data?.generated_at ??
    reportState.data?.generated_at;

  const handleToggleCatMenu = () => {
    if (activeModal !== null) {
      setActiveModal(null);
      setMenuOpen(true);
      return;
    }
    setMenuOpen((prev) => !prev);
  };

  const handleOpenModal = (modal: ModalKey) => {
    setMenuOpen(false);
    setActiveModal(modal);
  };

  const handleCloseModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const modalMeta = (() => {
    if (activeModal === 'omega') {
      return {
        eyebrow: 'Checkpoint recovery',
        title: 'Omega Replay',
        badge: (
          <PillBadge tone="mustard" className="px-2.5 py-0.5 text-xs lg:text-[10px]">
            Recorded replay · not live
          </PillBadge>
        ),
      };
    }
    if (activeModal === 'sonar') {
      const ok = sonarState.data?.status?.toUpperCase() === 'OK';
      return {
        eyebrow: 'SonarQube verification',
        title: 'Quality Gate',
        badge: sonarState.data ? (
          <PillBadge tone={ok ? 'teal' : 'coral'} className="px-2.5 py-0.5 text-xs lg:text-[10px]">
            <CheckCircle2 className="h-3 w-3" />
            {sonarState.data.status}
          </PillBadge>
        ) : undefined,
      };
    }
    return {
      eyebrow: 'Overnight summary',
      title: 'Morning Report',
      badge: reportState.data ? (
        <PillBadge
          tone={reportState.data.unfixed_with_reason.length > 0 ? 'coral' : 'teal'}
          className="px-2.5 py-0.5 text-xs lg:text-[10px]"
        >
          {reportState.data.unfixed_with_reason.length} unfixed
        </PillBadge>
      ) : undefined,
    };
  })();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden lg:h-dvh lg:max-h-dvh lg:overflow-hidden">
      {/* Top bar: fixed height, normal flow; small back arrow only on Proof view */}
      <header className="min-h-14 shrink-0 border-b-[2.5px] border-navy bg-cream/95 lg:h-12 lg:min-h-0">
        <div className="mx-auto flex h-full min-h-14 max-w-[1360px] items-center justify-between gap-3 px-4 py-2 lg:min-h-0 lg:gap-4 lg:px-7 lg:py-0">
          <div className="flex items-center gap-2.5">
            {activeView === 'proof' ? (
              <button
                type="button"
                onClick={() => setActiveView('home')}
                aria-label="Back to Home"
                className="btn-chunky inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-navy bg-cream-card text-navy shadow-hard-xs hover:bg-mustard-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:h-8 lg:w-8"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : null}

            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border-2 border-navy bg-teal shadow-hard-xs">
                <span className="h-3 w-3 rounded-[2px] border-2 border-navy bg-cream-card" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-extrabold tracking-tight text-navy">
                PageDrift
              </span>
            </div>
          </div>

          {showSampleRibbon ? (
            <div
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-navy bg-mustard px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-[0.08em] text-navy shadow-hard-xs whitespace-nowrap shrink-0 lg:px-3 lg:py-0.5 lg:text-[10px] lg:tracking-[0.12em]"
            >
              <ShieldAlert className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
              Sample Data
            </div>
          ) : null}
        </div>
      </header>

      {/* Main flex column: scrolls below 1024px, locked single viewport at >=1024px */}
      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col overflow-x-hidden px-4 pb-6 pt-4 lg:min-h-0 lg:overflow-hidden lg:px-7 lg:pb-[80px] lg:pt-3">
        <AnimatePresence mode="wait">
          {activeView === 'home' ? (
            <motion.div
              key="view-home"
              initial={reducedMotion ? {opacity: 1} : {opacity: 0, x: -16}}
              animate={{opacity: 1, x: 0}}
              exit={reducedMotion ? {opacity: 0} : {opacity: 0, x: -16}}
              transition={{duration: reducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1]}}
              className="flex flex-1 flex-col lg:min-h-0"
            >
              <HomeView
                oldState={oldState}
                fixedState={fixedState}
                onRetryOld={() => void loadKey('old')}
                onSeeProof={() => setActiveView('proof')}
                onOpenOmegaReplay={() => handleOpenModal('omega')}
              />
            </motion.div>
          ) : (
            <motion.div
              key="view-proof"
              initial={reducedMotion ? {opacity: 1} : {opacity: 0, x: 16}}
              animate={{opacity: 1, x: 0}}
              exit={reducedMotion ? {opacity: 0} : {opacity: 0, x: 16}}
              transition={{duration: reducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1]}}
              className="flex flex-1 flex-col gap-3 lg:min-h-0"
            >
              <h1
                className="shrink-0 text-center font-display text-[1.4rem] font-extrabold leading-tight tracking-[-0.03em] text-navy lg:truncate lg:text-[clamp(1.35rem,2.3vw,1.9rem)]"
                style={{textWrap: 'balance'}}
              >
                Pagination bugs lose rows. PageDrift proves the fix.
              </h1>
              <PaginationSplitSection
                oldState={oldState}
                fixedState={fixedState}
                onRetryOld={() => void loadKey('old')}
                onRetryFixed={() => void loadKey('fixed')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer in normal flow; extra bottom padding below 1024px so the cat never covers text */}
      <footer className="shrink-0 border-t-[2.5px] border-navy bg-cream/95 lg:h-9">
        <div className="mx-auto flex h-full max-w-[1360px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-3 font-mono text-xs text-navy-muted lg:flex-nowrap lg:px-7 lg:py-0 lg:pb-0 lg:text-[11px]">
          <span className="break-words tabular-nums lg:truncate">
            run_id={activeRunId} · generated_at={formatUtcTimestamp(activeGeneratedAt)}
          </span>
          <span className="shrink-0">
            source={dataMode === 'api' ? '/api/*' : '/data/*.json'}
          </span>
        </div>
      </footer>

      {/* Fixed bottom-right flat outlined SVG cat mascot (ONLY navigation) */}
      <CatMascot
        menuOpen={menuOpen}
        hasModalOpen={activeModal !== null}
        onToggleMenu={handleToggleCatMenu}
        onCloseMenu={() => setMenuOpen(false)}
        onSelectModal={handleOpenModal}
        triggerRef={catButtonRef}
      />

      {/* Centered 80% viewport modal */}
      <ConsoleModal
        open={activeModal !== null}
        eyebrow={modalMeta.eyebrow}
        title={modalMeta.title}
        badge={modalMeta.badge}
        onClose={handleCloseModal}
        returnFocusRef={catButtonRef}
      >
        {activeModal === 'omega' ? (
          <OmegaModalContent
            state={omegaState}
            onRetry={() => void loadKey('omega')}
          />
        ) : activeModal === 'sonar' ? (
          <SonarModalContent
            state={sonarState}
            onRetry={() => void loadKey('sonar')}
          />
        ) : activeModal === 'report' ? (
          <ReportModalContent
            state={reportState}
            onRetry={() => void loadKey('report')}
          />
        ) : null}
      </ConsoleModal>
    </div>
  );
}
