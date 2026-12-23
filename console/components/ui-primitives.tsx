'use client';

import type {ReactNode} from 'react';
import {AlertTriangle, Inbox, Loader2, RefreshCw} from 'lucide-react';
import {cn} from '@/lib/utils';

export type CardTone = 'cream' | 'coral' | 'teal' | 'mustard' | 'navy';
export type CardShadow = 'lg' | 'md' | 'sm';

const CARD_TONES: Record<CardTone, string> = {
  cream: 'bg-cream-card text-navy',
  coral: 'bg-coral-light text-navy',
  teal: 'bg-teal-light text-navy',
  mustard: 'bg-mustard-light text-navy',
  navy: 'bg-navy text-cream',
};

const CARD_SHADOWS: Record<CardShadow, string> = {
  lg: 'shadow-hard-lg',
  md: 'shadow-hard-md',
  sm: 'shadow-hard-sm',
};

export function ChunkyCard({
  children,
  tone = 'cream',
  shadow = 'md',
  className,
}: {
  children: ReactNode;
  tone?: CardTone;
  shadow?: CardShadow;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border-[2.5px] border-navy',
        CARD_TONES[tone],
        CARD_SHADOWS[shadow],
        className
      )}
    >
      {children}
    </div>
  );
}

export type BadgeTone = 'navy' | 'teal' | 'coral' | 'mustard' | 'cream';

const BADGE_TONES: Record<BadgeTone, string> = {
  navy: 'bg-navy text-cream',
  teal: 'bg-teal text-white',
  coral: 'bg-coral text-white',
  mustard: 'bg-mustard text-navy',
  cream: 'bg-cream-card text-navy',
};

export function PillBadge({
  children,
  tone = 'cream',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border-2 border-navy px-3 py-1 text-xs font-bold tracking-wide shadow-hard-xs whitespace-nowrap shrink-0',
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function EyebrowLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'font-mono text-xs font-semibold uppercase tracking-[0.12em] text-navy-muted lg:text-[11px] lg:tracking-[0.14em]',
        className
      )}
    >
      {children}
    </p>
  );
}

export function GeometricTriangle({className}: {className?: string}) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block h-0 w-0 border-x-[9px] border-b-[16px] border-x-transparent', className)}
    />
  );
}

export function FloatingDecorCluster({variant = 'hero'}: {variant?: 'hero' | 'section'}) {
  if (variant === 'section') {
    return (
      <div aria-hidden="true" className="pointer-events-none select-none">
        <span className="animate-drift-float absolute -right-3 -top-3 h-4 w-4 rounded-[4px] border-2 border-navy bg-mustard shadow-hard-xs" />
        <span className="animate-drift-float-delayed absolute -left-2.5 bottom-8 h-3.5 w-3.5 rounded-full border-2 border-navy bg-teal" />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      <span className="animate-drift-float absolute -left-4 -top-4 h-6 w-6 rotate-12 rounded-md border-[2.5px] border-navy bg-mustard shadow-hard-xs" />
      <span className="animate-drift-float-delayed absolute -right-3.5 top-12 h-5 w-5 rounded-full border-[2.5px] border-navy bg-coral shadow-hard-xs" />
      <span className="animate-drift-float absolute -bottom-3 left-10 h-4 w-4 rounded-full border-2 border-navy bg-teal" />
      <GeometricTriangle className="animate-drift-float-delayed absolute -bottom-3.5 right-12 border-b-navy" />
    </div>
  );
}

export function PanelStateView({
  kind,
  title,
  message,
  endpoint,
  onRetry,
  minHeight = 'min-h-[260px]',
}: {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  message: string;
  endpoint?: string;
  onRetry?: () => void;
  minHeight?: string;
}) {
  if (kind === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex flex-col justify-between rounded-xl border-2 border-dashed border-navy/35 bg-cream p-6',
          minHeight
        )}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold text-navy-muted">
          <Loader2 className="h-4 w-4 animate-spin text-navy" />
          <span>{title}</span>
        </div>
        <div className="my-5 space-y-3">
          <div className="h-8 w-2/3 animate-pulse rounded-lg bg-cream-tint" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-14 animate-pulse rounded-lg bg-cream-tint" />
            <div className="h-14 animate-pulse rounded-lg bg-cream-tint" />
            <div className="h-14 animate-pulse rounded-lg bg-cream-tint" />
          </div>
          <div className="h-10 w-full animate-pulse rounded-lg bg-cream-tint" />
        </div>
        <p className="font-mono text-xs text-navy-muted">{message}</p>
      </div>
    );
  }

  if (kind === 'empty') {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-navy/40 bg-cream p-8 text-center',
          minHeight
        )}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-navy bg-mustard-light shadow-hard-xs">
          <Inbox className="h-6 w-6 text-navy" />
        </div>
        <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
        <p className="mt-1 max-w-sm text-sm text-navy-muted">{message}</p>
        {endpoint ? (
          <p className="mt-3 rounded-md border border-navy/20 bg-cream-tint px-2.5 py-1 font-mono text-xs text-navy-muted lg:text-[11px]">
            {endpoint}
          </p>
        ) : null}
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="btn-chunky mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-navy bg-cream-card px-4 py-2 text-xs font-bold text-navy shadow-hard-sm whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:min-h-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reload source
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border-2 border-coral-dark bg-coral-light p-8 text-center',
        minHeight
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-navy bg-coral text-white shadow-hard-xs">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-navy-soft">{message}</p>
      {endpoint ? (
        <p className="mt-3 rounded-md border border-navy/25 bg-white/80 px-2.5 py-1 font-mono text-xs text-navy lg:text-[11px]">
          Source: {endpoint}
        </p>
      ) : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="btn-chunky mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-navy bg-coral px-4 py-2 text-xs font-bold text-white shadow-hard-sm whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:min-h-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry load
        </button>
      ) : null}
    </div>
  );
}
