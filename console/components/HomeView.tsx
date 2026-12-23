'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import Image from 'next/image';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Ghost,
  RotateCcw,
} from 'lucide-react';
import type {PaginationReport, ResourceState} from '@/lib/data';
import {cn} from '@/lib/utils';
import {EyebrowLabel, PanelStateView} from './ui-primitives';
import {HeroStackSvg} from './HeroStackSvg';

interface HeroChipMetrics {
  unique: number;
  totalExpected: number;
  firstDupId: number | null;
  firstDupCount: number;
  firstSkippedId: number | null;
}

function deriveHeroMetrics(data: PaginationReport): HeroChipMetrics {
  const counts = new Map<number, number>();
  const sourceIds =
    Array.isArray(data.returned_ids) && data.returned_ids.length > 0
      ? data.returned_ids
      : (data.pages ?? []).flatMap((p) => p.ids ?? []);

  for (const id of sourceIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const firstDupId =
    data.duplicates > 0 && Array.isArray(data.dup_ids) && data.dup_ids.length > 0
      ? data.dup_ids[0]
      : null;

  const firstDupCount =
    firstDupId !== null ? Math.max(2, counts.get(firstDupId) ?? 2) : 0;

  const firstSkippedId =
    data.skipped > 0 && Array.isArray(data.skipped_ids) && data.skipped_ids.length > 0
      ? data.skipped_ids[0]
      : null;

  return {
    unique: data.unique,
    totalExpected: data.total_expected,
    firstDupId,
    firstDupCount,
    firstSkippedId,
  };
}

function AssemblingHeroStage({
  oldState,
  onRetryOld,
}: {
  oldState: ResourceState<PaginationReport>;
  onRetryOld: () => void;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const stageRef = useRef<HTMLDivElement>(null);
  const canTiltRef = useRef(false);

  const [runId, setRunId] = useState(0);
  const [ghostMarch, setGhostMarch] = useState(false);
  const [idleActive, setIdleActive] = useState(false);
  const [topSwapped, setTopSwapped] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, {stiffness: 180, damping: 20, mass: 0.6});
  const rotateY = useSpring(rawRotateY, {stiffness: 180, damping: 20, mass: 0.6});

  // Desktop-only pointer tilt detection (skip on touch devices)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => {
      canTiltRef.current = mq.matches;
      if (!mq.matches) {
        rawRotateX.set(0);
        rawRotateY.set(0);
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [rawRotateX, rawRotateY]);

  // Sequence phase timers (restarted cleanly whenever runId increments)
  useEffect(() => {
    if (reducedMotion || oldState.status !== 'ready') return;

    const ghostTimer = window.setTimeout(() => {
      setGhostMarch(true);
    }, 1980);

    let swapInterval: number | null = null;
    let swapBackTimer: number | null = null;
    const idleTimer = window.setTimeout(() => {
      setIdleActive(true);
      swapInterval = window.setInterval(() => {
        setTopSwapped(true);
        swapBackTimer = window.setTimeout(() => {
          setTopSwapped(false);
        }, 2200);
      }, 8000);
    }, 2820);

    return () => {
      window.clearTimeout(ghostTimer);
      window.clearTimeout(idleTimer);
      if (swapInterval !== null) {
        window.clearInterval(swapInterval);
      }
      if (swapBackTimer !== null) {
        window.clearTimeout(swapBackTimer);
      }
    };
  }, [runId, reducedMotion, oldState.status]);

  const metrics = useMemo(
    () => (oldState.data ? deriveHeroMetrics(oldState.data) : null),
    [oldState.data]
  );

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !canTiltRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    rawRotateY.set(Math.max(-1, Math.min(1, nx)) * 6);
    rawRotateX.set(Math.max(-1, Math.min(1, -ny)) * 6);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  const handleReplay = () => {
    if (reducedMotion) return;
    setGhostMarch(false);
    setIdleActive(false);
    setTopSwapped(false);
    setRunId((id) => id + 1);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleReplay();
    }
  };

  if (oldState.status === 'loading') {
    return (
      <PanelStateView
        kind="loading"
        title="Loading old_way.json..."
        message={`Fetching ${oldState.endpoint}`}
        minHeight="min-h-[280px] lg:min-h-[420px]"
      />
    );
  }

  if (oldState.status === 'error') {
    return (
      <PanelStateView
        kind="error"
        title="Unable to render drift stack"
        message={oldState.error ?? 'Unknown fetch error.'}
        endpoint={oldState.endpoint}
        onRetry={onRetryOld}
        minHeight="min-h-[280px] lg:min-h-[420px]"
      />
    );
  }

  if (oldState.status === 'empty' || !metrics) {
    return (
      <PanelStateView
        kind="empty"
        title="No drift data available"
        message="Provide valid counts in old_way.json to render the hero illustration."
        endpoint={oldState.endpoint}
        onRetry={onRetryOld}
        minHeight="min-h-[280px] lg:min-h-[420px]"
      />
    );
  }

  return (
    <div
      ref={stageRef}
      role="button"
      tabIndex={0}
      onClick={handleReplay}
      onKeyDown={handleKeyDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Replay file stack assembly animation"
      title={reducedMotion ? undefined : 'Click or tap to replay assembly'}
      className={cn(
        'hero-interactive relative mx-auto flex w-full max-w-[720px] flex-col items-center justify-center rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy lg:h-full lg:max-h-[560px]',
        !reducedMotion && 'cursor-pointer'
      )}
    >
      {/* Perspective wrapper for desktop spring pointer tilt */}
      <div className="relative flex w-full items-center justify-center [perspective:1000px] lg:h-full lg:min-h-0">
        <motion.div
          style={reducedMotion ? undefined : {rotateX, rotateY}}
          className="relative w-full max-w-[387px] aspect-[800/620] lg:h-[min(540px,100%)] lg:w-auto lg:max-w-full"
        >
          {/* Layered inline SVG isometric file stack */}
          <HeroStackSvg
            runId={runId}
            idleActive={idleActive}
            ghostMarch={ghostMarch}
            topSwapped={topSwapped}
            reducedMotion={reducedMotion}
          />

          {/* Step 7: Data-driven chips fade & slide in (2.4s → 2.8s), then gently float out of phase */}
          <div
            key={`chips-${runId}`}
            className="pointer-events-none absolute inset-0 z-20"
          >
            {/* Teal unique chip near the top */}
            <motion.div
              initial={reducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              transition={
                reducedMotion
                  ? {duration: 0.4}
                  : {duration: 0.36, delay: 2.42, ease: [0.16, 1, 0.3, 1]}
              }
              className="absolute left-[2%] top-[5%] lg:left-[3%] lg:top-[8%]"
            >
              <div
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border-2 border-navy bg-teal-light px-2.5 py-1 font-mono text-xs font-extrabold text-teal shadow-hard-xs whitespace-nowrap lg:px-3 lg:py-1.5',
                  idleActive && !reducedMotion && 'hero-chip-float hero-chip-float-a'
                )}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="tabular-nums">
                  {metrics.unique} unique / {metrics.totalExpected}
                </span>
              </div>
            </motion.div>

            {/* Coral duplicate chip pinned near the protruding coral card */}
            {metrics.firstDupId !== null ? (
              <motion.div
                initial={reducedMotion ? {opacity: 0} : {opacity: 0, x: 14, y: 6}}
                animate={{opacity: 1, x: 0, y: 0}}
                transition={
                  reducedMotion
                    ? {duration: 0.4}
                    : {duration: 0.36, delay: 2.54, ease: [0.16, 1, 0.3, 1]}
                }
                className="absolute right-[0%] top-[43%] lg:right-[1%] lg:top-[44%]"
              >
                <div
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border-2 border-navy bg-coral px-2.5 py-1 font-mono text-xs font-extrabold text-white shadow-hard-sm whitespace-nowrap lg:px-3 lg:py-1.5',
                    idleActive && !reducedMotion && 'hero-chip-float hero-chip-float-b'
                  )}
                >
                  <Copy className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Duplicate #{metrics.firstDupId} ×{metrics.firstDupCount}
                  </span>
                </div>
              </motion.div>
            ) : null}

            {/* Dashed ghost skipped chip pinned near the dashed slot */}
            {metrics.firstSkippedId !== null ? (
              <motion.div
                initial={reducedMotion ? {opacity: 0} : {opacity: 0, x: -14, y: 6}}
                animate={{opacity: 1, x: 0, y: 0}}
                transition={
                  reducedMotion
                    ? {duration: 0.4}
                    : {duration: 0.36, delay: 2.66, ease: [0.16, 1, 0.3, 1]}
                }
                className="absolute left-[0%] top-[59%] lg:left-[1%] lg:top-[58%]"
              >
                <div
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border-2 border-dashed border-coral-dark bg-cream-card/95 px-2.5 py-1 font-mono text-xs font-extrabold text-coral-dark shadow-hard-xs whitespace-nowrap lg:px-3 lg:py-1.5',
                    idleActive && !reducedMotion && 'hero-chip-float hero-chip-float-c'
                  )}
                >
                  <Ghost className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Skipped slot #{metrics.firstSkippedId}{' '}
                    <span className="uppercase tracking-wider opacity-90">MISSING</span>
                  </span>
                </div>
              </motion.div>
            ) : null}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export function HomeView({
  oldState,
  onRetryOld,
  onSeeProof,
  onOpenOmegaReplay,
}: {
  oldState: ResourceState<PaginationReport>;
  fixedState: ResourceState<PaginationReport>;
  onRetryOld: () => void;
  onSeeProof: () => void;
  onOpenOmegaReplay: () => void;
}) {
  const clippyMessage = (() => {
    if (oldState.status === 'ready' && oldState.data) {
      const {duplicates, skipped} = oldState.data;
      return `Caught ${duplicates} duplicate${duplicates === 1 ? '' : 's'} and ${skipped} skipped row${skipped === 1 ? '' : 's'}.`;
    }
    if (oldState.status === 'loading') {
      return 'Reading pagination run data from your configured source...';
    }
    if (oldState.status === 'error') {
      return 'Could not load old_way.json — check your source and retry.';
    }
    return 'No records loaded yet. Add run data to inspect drift counts.';
  })();

  return (
    <div className="mx-auto grid w-full max-w-[1260px] flex-1 grid-cols-1 items-start gap-5 lg:h-full lg:min-h-0 lg:grid-cols-12 lg:items-center lg:gap-8">
      {/* Left column: Eyebrow, bold headline, subtext, 2 chunky buttons, Clippy Bot */}
      <div className="flex flex-col justify-center space-y-4 lg:col-span-5 lg:min-h-0 lg:space-y-5">
        <EyebrowLabel className="text-xs tracking-[0.14em] text-navy-muted lg:text-[11px] lg:tracking-[0.16em]">
          AUTONOMOUS REPAIR CONSOLE
        </EyebrowLabel>

        <h1
          className="font-display text-[clamp(2.25rem,9vw,2.75rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-navy lg:text-[clamp(2.2rem,3.8vw,3.4rem)] lg:leading-[1.03]"
          style={{textWrap: 'balance'}}
        >
          Pagination bugs lose rows.{' '}
          <span className="inline-block rounded-xl border-[2.5px] border-navy bg-teal-light px-2 py-0.5 text-teal shadow-hard-sm">
            PageDrift
          </span>{' '}
          proves the fix.
        </h1>

        <p className="max-w-lg text-[15px] leading-relaxed text-navy-soft lg:text-base">
          Spot duplicate and missing rows caused by mid-scroll inserts, verify the patched cursor, and inspect recovery evidence from one screen.
        </p>

        <div className="flex w-full flex-col gap-3 pt-1 lg:w-auto lg:flex-row lg:flex-wrap lg:items-center">
          <button
            type="button"
            onClick={onSeeProof}
            className="btn-chunky inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-navy bg-navy px-5 py-2.5 text-sm font-bold text-cream shadow-hard-md whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:w-auto"
          >
            See the proof
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenOmegaReplay}
            className="btn-chunky inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-navy bg-coral px-5 py-2.5 text-sm font-bold text-white shadow-hard-md whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:w-auto"
          >
            <RotateCcw className="h-4 w-4" />
            Replay SIGKILL run
          </button>
        </div>

        {/* Small Clippy Bot speech card */}
        <div
          className={cn(
            'flex w-full items-center gap-3 rounded-2xl border-[2.5px] border-navy bg-cream-card p-3 shadow-hard-sm lg:max-w-md lg:p-2.5'
          )}
        >
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-navy bg-cream">
            <Image
              src="/images/mascot.jpg"
              alt="Clippy Bot mascot"
              fill
              sizes="48px"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-teal lg:text-[10px]">
              Clippy Bot
            </p>
            <p className="text-sm font-semibold leading-snug text-navy tabular-nums">
              {clippyMessage}
            </p>
          </div>
        </div>
      </div>

      {/* Right column: Self-assembling layered SVG hero stack */}
      <div className="flex w-full flex-col justify-center pb-2 lg:col-span-7 lg:h-full lg:max-h-[560px] lg:min-h-0 lg:pb-0">
        <AssemblingHeroStage oldState={oldState} onRetryOld={onRetryOld} />
      </div>
    </div>
  );
}
