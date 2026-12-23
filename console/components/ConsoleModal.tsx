'use client';

import {useEffect, useRef, type ReactNode} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {X} from 'lucide-react';
import {EyebrowLabel} from './ui-primitives';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ConsoleModal({
  open,
  title,
  eyebrow,
  badge,
  onClose,
  returnFocusRef,
  children,
}: {
  open: boolean;
  title: string;
  eyebrow: string;
  badge?: ReactNode;
  onClose: () => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const explicitReturnTarget = returnFocusRef?.current ?? null;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      const returnTarget = explicitReturnTarget ?? previouslyFocused;
      if (returnTarget && typeof returnTarget.focus === 'function') {
        returnTarget.focus();
      }
    };
  }, [open, onClose, returnFocusRef]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="modal-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: reducedMotion ? 0 : 0.16}}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy/55 p-0 backdrop-blur-[2px] lg:items-center lg:p-4"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="console-modal-title"
            initial={reducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.97, y: 24}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={reducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.97, y: 20}}
            transition={{duration: reducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1]}}
            onClick={(event) => event.stopPropagation()}
            className="flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-x-[2.5px] border-t-[3px] border-navy bg-cream-card shadow-hard-lg lg:h-[min(82vh,680px)] lg:w-[min(84vw,1040px)] lg:rounded-3xl lg:border-[3px]"
          >
            {/* Modal header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b-[2.5px] border-navy bg-cream px-4 py-3.5 lg:flex-wrap lg:gap-4 lg:px-6 lg:py-4">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <EyebrowLabel className="text-xs lg:text-[11px]">{eyebrow}</EyebrowLabel>
                  {badge}
                </div>
                <h2
                  id="console-modal-title"
                  className="font-display text-xl font-extrabold tracking-tight text-navy sm:text-2xl lg:text-3xl"
                >
                  {title}
                </h2>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="btn-chunky inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-navy bg-cream-card text-navy shadow-hard-xs hover:bg-coral-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:h-10 lg:w-10"
              >
                <X className="h-6 w-6 lg:h-5 lg:w-5" />
              </button>
            </div>

            {/* Modal body with internal scroll only */}
            <div className="flex-1 overflow-y-auto px-4 py-4 pb-[max(20px,env(safe-area-inset-bottom))] lg:px-6 lg:py-5">
              {children}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
