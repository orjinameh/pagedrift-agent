'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import {motion, useReducedMotion} from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  GitPullRequest,
  PauseCircle,
  Play,
  RotateCcw,
  ShieldCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  computeElapsedSeconds,
  formatUtcTimeOnly,
  type MorningReport,
  type OmegaState,
  type ResourceState,
  type SonarGate,
} from '@/lib/data';
import {cn} from '@/lib/utils';
import {PanelStateView, PillBadge} from './ui-primitives';

type ReplayPhase = 'idle' | 'checkpoint' | 'killed' | 'resuming' | 'resumed';

export function OmegaModalContent({
  state,
  onRetry,
}: {
  state: ResourceState<OmegaState>;
  onRetry: () => void;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const [phase, setPhase] = useState<ReplayPhase>('idle');
  const [animatedDoneCount, setAnimatedDoneCount] = useState<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const doneCountTotal = useMemo(() => {
    if (!state.data) return 0;
    return state.data.completed.filter((item) => item.state === 'done').length;
  }, [state.data]);

  const totalItems = state.data?.completed.length ?? 0;
  const visibleDoneCount = animatedDoneCount ?? doneCountTotal;
  const progressPercent = totalItems > 0 ? Math.round((visibleDoneCount / totalItems) * 100) : 0;

  const recoveryGapSec = useMemo(
    () =>
      state.data
        ? computeElapsedSeconds(state.data.killed_at, state.data.resumed_at)
        : null,
    [state.data]
  );

  const runReplay = () => {
    if (!state.data) return;
    clearTimers();

    if (reducedMotion) {
      setPhase('resumed');
      setAnimatedDoneCount(doneCountTotal);
      return;
    }

    setPhase('checkpoint');
    setAnimatedDoneCount(0);

    const stepInterval = 320;
    for (let i = 1; i <= doneCountTotal; i += 1) {
      timersRef.current.push(
        window.setTimeout(() => {
          setAnimatedDoneCount(i);
        }, i * stepInterval)
      );
    }

    const afterCheckpoints = doneCountTotal * stepInterval + 350;

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('killed');
      }, afterCheckpoints)
    );

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('resuming');
      }, afterCheckpoints + 1100)
    );

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('resumed');
        setAnimatedDoneCount(doneCountTotal);
      }, afterCheckpoints + 2100)
    );
  };

  if (state.status === 'loading') {
    return (
      <PanelStateView
        kind="loading"
        title="Loading omega_state.json..."
        message={`Fetching ${state.endpoint}`}
        minHeight="min-h-[360px]"
      />
    );
  }

  if (state.status === 'error') {
    return (
      <PanelStateView
        kind="error"
        title="Failed to load Omega checkpoint state"
        message={state.error ?? 'Unknown fetch error.'}
        endpoint={state.endpoint}
        onRetry={onRetry}
        minHeight="min-h-[360px]"
      />
    );
  }

  if (state.status === 'empty' || !state.data) {
    return (
      <PanelStateView
        kind="empty"
        title="No checkpoint records found"
        message="The Omega state file contains no completed steps or recovery timestamps."
        endpoint={state.endpoint}
        onRetry={onRetry}
        minHeight="min-h-[360px]"
      />
    );
  }

  const isReplaying = phase === 'checkpoint' || phase === 'killed' || phase === 'resuming';

  const statusLabel =
    phase === 'killed'
      ? 'SIGKILL (replay)'
      : phase === 'checkpoint'
        ? 'checkpointing (replay)'
        : phase === 'resuming'
          ? 'resuming (replay)'
          : phase === 'resumed'
            ? state.data.status
            : state.data.status;

  const statusTone =
    phase === 'killed'
      ? 'coral'
      : phase === 'checkpoint' || phase === 'resuming'
        ? 'mustard'
        : 'teal';

  return (
    <div className="space-y-5">
      {/* Replay control strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-navy bg-cream p-4 shadow-hard-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-navy bg-mustard-light px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-navy lg:text-[11px]">
            <Film className="h-3.5 w-3.5" />
            Recorded replay · not live
          </span>
          <PillBadge tone={statusTone}>
            {phase === 'killed' ? (
              <Zap className="h-3.5 w-3.5" />
            ) : phase === 'resuming' ? (
              <RotateCcw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            {statusLabel}
          </PillBadge>
        </div>

        <button
          type="button"
          onClick={runReplay}
          disabled={isReplaying}
          className="btn-chunky inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-navy bg-coral px-4 py-2 text-xs font-bold text-white shadow-hard-sm whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:min-h-0 lg:w-auto"
        >
          <Play className="h-3.5 w-3.5" />
          {isReplaying ? 'Replaying recording...' : 'Replay recorded SIGKILL run'}
        </button>
      </div>

      {phase !== 'idle' ? (
        <div
          role="status"
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-navy px-4 py-2.5 font-mono text-xs font-semibold shadow-hard-xs',
            phase === 'killed'
              ? 'bg-coral text-white'
              : phase === 'resuming'
                ? 'bg-mustard text-navy'
                : 'bg-teal-light text-navy'
          )}
        >
          <span>
            {phase === 'checkpoint' &&
              `[REPLAY] Replaying saved checkpoints up to ${state.data.last_checkpoint_at}...`}
            {phase === 'killed' &&
              `[REPLAY] Recorded SIGKILL hit at ${state.data.killed_at}. Process halted cleanly.`}
            {phase === 'resuming' &&
              `[REPLAY] Restoring from checkpoint and resuming at ${state.data.resumed_at}...`}
            {phase === 'resumed' &&
              `[REPLAY COMPLETE] Ready for recorded next_step: ${state.data.next_step}`}
          </span>
          <span className="text-xs uppercase tracking-wider opacity-85 lg:text-[10px]">
            omega_state.json
          </span>
        </div>
      ) : null}

      {/* Progress bar */}
      <div className="rounded-xl border-2 border-navy bg-cream p-4 shadow-hard-xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-navy">
            Checkpoint Progress
          </span>
          <span className="font-mono text-sm font-bold text-navy tabular-nums">
            {visibleDoneCount} / {totalItems} done ({progressPercent}%)
          </span>
        </div>
        <div className="h-4 w-full overflow-hidden rounded-full border-2 border-navy bg-white p-0.5">
          <motion.div
            initial={false}
            animate={{width: `${progressPercent}%`}}
            transition={{duration: reducedMotion ? 0 : 0.32, ease: [0.16, 1, 0.3, 1]}}
            className={cn(
              'h-full rounded-full transition-colors',
              phase === 'killed' ? 'bg-coral' : 'bg-teal'
            )}
          />
        </div>
        <p className="mt-2.5 font-mono text-xs text-navy-muted">
          next_step:{' '}
          <span className="rounded border border-navy/20 bg-white px-2 py-0.5 font-semibold text-navy">
            {state.data.next_step}
          </span>
        </p>
      </div>

      {/* Timeline */}
      <div className="grid gap-3.5 md:grid-cols-3">
        {[
          {
            label: 'Last checkpoint',
            iso: state.data.last_checkpoint_at,
            active: phase === 'checkpoint',
            tone: 'bg-mustard-light',
            icon: Clock,
            note: 'State flushed before signal',
          },
          {
            label: 'Killed at (SIGKILL)',
            iso: state.data.killed_at,
            active: phase === 'killed',
            tone: 'bg-coral-light',
            icon: Zap,
            note: 'Recorded termination timestamp',
          },
          {
            label: 'Resumed at',
            iso: state.data.resumed_at,
            active: phase === 'resuming' || phase === 'resumed',
            tone: 'bg-teal-light',
            icon: RotateCcw,
            note:
              recoveryGapSec !== null
                ? `${recoveryGapSec}s after recorded kill`
                : 'Recovered from checkpoint',
          },
        ].map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.label}
              className={cn(
                'rounded-xl border-2 border-navy p-3.5 transition-transform',
                step.active ? `${step.tone} -translate-y-0.5 shadow-hard-md` : 'bg-cream shadow-hard-xs'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-navy-muted lg:text-[10px] lg:tracking-[0.12em]">
                  {step.label}
                </span>
                <Icon className="h-4 w-4 text-navy" />
              </div>
              <p className="mt-1.5 font-mono text-lg font-bold text-navy tabular-nums">
                {formatUtcTimeOnly(step.iso)}
              </p>
              <p className="mt-0.5 text-xs text-navy-muted">{step.note}</p>
            </div>
          );
        })}
      </div>

      {/* Checkpoint table */}
      <div className="overflow-x-auto rounded-xl border-2 border-navy bg-cream-card shadow-hard-xs">
        <table className="w-full min-w-[540px] border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-navy bg-cream-tint font-mono text-xs uppercase tracking-[0.06em] text-navy lg:text-[11px] lg:tracking-[0.1em]">
              <th className="px-4 py-2.5 font-bold">Route</th>
              <th className="px-4 py-2.5 font-bold">Scenario</th>
              <th className="px-4 py-2.5 font-bold">Patch Hash</th>
              <th className="px-4 py-2.5 text-right font-bold">State</th>
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-navy/10 font-mono text-xs">
            {state.data.completed.map((item, idx) => {
              const actuallyDone = item.state === 'done';
              const replayedDone =
                animatedDoneCount === null
                  ? actuallyDone
                  : actuallyDone && idx < visibleDoneCount;

              return (
                <tr
                  key={`${item.route}-${item.scenario_id}-${item.patch_hash}`}
                  className={cn(!actuallyDone && 'bg-mustard-light/45')}
                >
                  <td className="px-4 py-2.5 font-bold text-navy">{item.route}</td>
                  <td className="px-4 py-2.5 text-navy-soft tabular-nums">{item.scenario_id}</td>
                  <td className="px-4 py-2.5">
                    <span className="rounded border border-navy/25 bg-cream px-2 py-0.5 text-xs text-navy lg:text-[11px]">
                      {item.patch_hash}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {replayedDone ? (
                      <PillBadge tone="teal" className="px-2.5 py-0.5 text-xs lg:text-[11px]">
                        <CheckCircle2 className="h-3 w-3" />
                        done
                      </PillBadge>
                    ) : (
                      <PillBadge tone="mustard" className="px-2.5 py-0.5 text-xs lg:text-[11px]">
                        <PauseCircle className="h-3 w-3" />
                        {actuallyDone ? 'queued' : item.state}
                      </PillBadge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SonarModalContent({
  state,
  onRetry,
}: {
  state: ResourceState<SonarGate>;
  onRetry: () => void;
}) {
  if (state.status === 'loading') {
    return (
      <PanelStateView
        kind="loading"
        title="Loading sonar_gate.json..."
        message={`Fetching ${state.endpoint}`}
        minHeight="min-h-[340px]"
      />
    );
  }

  if (state.status === 'error') {
    return (
      <PanelStateView
        kind="error"
        title="Failed to load quality gate"
        message={state.error ?? 'Unknown fetch error.'}
        endpoint={state.endpoint}
        onRetry={onRetry}
        minHeight="min-h-[340px]"
      />
    );
  }

  if (state.status === 'empty' || !state.data) {
    return (
      <PanelStateView
        kind="empty"
        title="No quality gate conditions"
        message="SonarQube returned no gate status or metric conditions."
        endpoint={state.endpoint}
        onRetry={onRetry}
        minHeight="min-h-[340px]"
      />
    );
  }

  const sonarOk = state.data.status.toUpperCase() === 'OK';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-navy bg-cream p-5 shadow-hard-xs">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-navy-muted lg:text-[11px] lg:tracking-[0.12em]">
            SonarQube Gate Status
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-navy">
            {sonarOk ? 'All recorded conditions passed' : `Gate status: ${state.data.status}`}
          </p>
          <p className="mt-0.5 font-mono text-xs text-navy-muted tabular-nums">
            run_id={state.data.run_id ?? '—'} · {state.data.conditions.length} condition
            {state.data.conditions.length === 1 ? '' : 's'}
          </p>
        </div>

        <PillBadge tone={sonarOk ? 'teal' : 'coral'} className="px-4 py-1.5 text-sm">
          {sonarOk ? (
            <ShieldCheck className="h-4 w-4" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          {state.data.status}
        </PillBadge>
      </div>

      <ul className="space-y-3">
        {state.data.conditions.map((condition) => {
          const passed = condition.status.toUpperCase() === 'OK';
          return (
            <li
              key={condition.metric}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-navy bg-cream-card p-4 shadow-hard-xs"
            >
              <div>
                <p className="text-base font-bold text-navy">{condition.metric}</p>
                <p className="mt-0.5 font-mono text-xs text-navy-muted tabular-nums">
                  value: <span className="font-bold text-navy">{condition.value}</span> · threshold: {condition.threshold}
                </p>
              </div>

              <PillBadge tone={passed ? 'teal' : 'coral'}>
                {passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {condition.status}
              </PillBadge>
            </li>
          );
        })}
      </ul>

      <div className="pt-1">
        {state.data.url ? (
          <a
            href={state.data.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-chunky inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-navy bg-navy px-5 py-2.5 text-xs font-bold text-cream shadow-hard-sm whitespace-nowrap shrink-0 lg:min-h-0 lg:w-auto"
          >
            Open SonarQube Report
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <p className="rounded-xl border-2 border-dashed border-navy/30 bg-cream px-4 py-2.5 font-mono text-xs text-navy-muted">
            No external SonarQube report URL recorded in this run.
          </p>
        )}
      </div>
    </div>
  );
}

export function ReportModalContent({
  state,
  onRetry,
}: {
  state: ResourceState<MorningReport>;
  onRetry: () => void;
}) {
  if (state.status === 'loading') {
    return (
      <PanelStateView
        kind="loading"
        title="Loading morning_report.json..."
        message={`Fetching ${state.endpoint}`}
        minHeight="min-h-[340px]"
      />
    );
  }

  if (state.status === 'error') {
    return (
      <PanelStateView
        kind="error"
        title="Failed to load Morning Report"
        message={state.error ?? 'Unknown fetch error.'}
        endpoint={state.endpoint}
        onRetry={onRetry}
        minHeight="min-h-[340px]"
      />
    );
  }

  if (state.status === 'empty' || !state.data) {
    return (
      <PanelStateView
        kind="empty"
        title="No morning report available"
        message="No scanned routes or fix summaries were found for this run."
        endpoint={state.endpoint}
        onRetry={onRetry}
        minHeight="min-h-[340px]"
      />
    );
  }

  const unfixedList = state.data.unfixed_with_reason ?? [];

  return (
    <div className="space-y-5">
      {state.data.trials ? (
        <p className="font-mono text-xs font-bold text-navy-muted">
          {state.data.trials.toLocaleString('en-US')} seeded trials, each run against the broken and fixed route
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {[
          {label: 'Routes scanned', value: `${state.data.routes_scanned}`, tone: 'bg-cream'},
          {label: 'Broken', value: `${state.data.broken}`, tone: 'bg-coral-light'},
          {label: 'Fixed', value: `${state.data.fixed}`, tone: 'bg-teal-light'},
          {label: 'Duration', value: `${state.data.duration_hours}h`, tone: 'bg-mustard-light'},
        ].map((stat) => (
          <div
            key={stat.label}
            className={cn(
              'rounded-xl border-2 border-navy p-4 shadow-hard-xs',
              stat.tone
            )}
          >
            <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-navy-muted lg:text-[10px] lg:tracking-[0.12em]">
              {stat.label}
            </p>
            <p className="mt-1 font-display text-4xl font-extrabold leading-none text-navy tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-navy-muted lg:text-[11px] lg:tracking-[0.12em]">
            Unfixed routes with reason
          </p>
          <PillBadge tone={unfixedList.length > 0 ? 'coral' : 'teal'} className="px-2.5 py-0.5 text-xs lg:text-[11px]">
            {unfixedList.length} unfixed
          </PillBadge>
        </div>

        {unfixedList.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border-2 border-teal bg-teal-light px-4 py-3.5 text-sm font-semibold text-navy">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal" />
            <span>Zero unfixed routes reported in this run.</span>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {unfixedList.map((item) => (
              <li
                key={`${item.route}-${item.reason}`}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border-2 border-coral-dark bg-coral-light px-4 py-3.5 shadow-hard-xs"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral-dark" />
                  <div>
                    <p className="font-mono text-sm font-bold text-navy">{item.route}</p>
                    <p className="mt-0.5 text-sm text-navy-soft">{item.reason}</p>
                  </div>
                </div>
                <PillBadge tone="coral" className="px-2.5 py-0.5 text-xs lg:text-[10px]">
                  Unfixed
                </PillBadge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-navy/15 pt-4">
        <p className="font-mono text-xs text-navy-muted tabular-nums">
          {state.data.fixed} of {state.data.broken} broken route
          {state.data.broken === 1 ? '' : 's'} repaired · run_id={state.data.run_id ?? '—'}
        </p>

        {state.data.pr_url ? (
          <a
            href={state.data.pr_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-chunky inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-navy bg-navy px-5 py-2.5 text-xs font-bold text-cream shadow-hard-sm whitespace-nowrap shrink-0 lg:min-h-0 lg:w-auto"
          >
            <GitPullRequest className="h-3.5 w-3.5" />
            View Pull Request
          </a>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-navy/35 bg-cream px-3.5 py-2 font-mono text-xs text-navy-muted">
            <GitPullRequest className="h-3.5 w-3.5" />
            No PR URL attached to this run
          </span>
        )}
      </div>
    </div>
  );
}
