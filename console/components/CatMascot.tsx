'use client';

import {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {FileText, RotateCcw, ShieldCheck, X} from 'lucide-react';
import {cn} from '@/lib/utils';

export type ModalKey = 'omega' | 'sonar' | 'report';

export function CatMascot({
  menuOpen,
  hasModalOpen,
  onToggleMenu,
  onCloseMenu,
  onSelectModal,
  triggerRef,
}: {
  menuOpen: boolean;
  hasModalOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onSelectModal: (modal: ModalKey) => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasBeenTapped, setHasBeenTapped] = useState(false);
  const [bubbleExpired, setBubbleExpired] = useState(false);

  // Auto-hide the "Tap me" speech bubble after 6 seconds on first load
  useEffect(() => {
    const id = window.setTimeout(() => {
      setBubbleExpired(true);
    }, 6000);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        onCloseMenu();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseMenu();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, onCloseMenu, triggerRef]);

  const handleTapCat = () => {
    setHasBeenTapped(true);
    onToggleMenu();
  };

  const showBubble = !menuOpen && !hasModalOpen && !hasBeenTapped && !bubbleExpired;

  const menuItems: {
    key: ModalKey;
    label: string;
    toneClass: string;
    icon: React.ComponentType<{className?: string}>;
  }[] = [
    {
      key: 'omega',
      label: 'Omega Replay',
      toneClass: 'bg-coral text-white hover:bg-coral-dark',
      icon: RotateCcw,
    },
    {
      key: 'sonar',
      label: 'Quality Gate',
      toneClass: 'bg-teal text-white hover:brightness-95',
      icon: ShieldCheck,
    },
    {
      key: 'report',
      label: 'Morning Report',
      toneClass: 'bg-mustard text-navy hover:brightness-95',
      icon: FileText,
    },
  ];

  return (
    <div ref={containerRef}>
      {/* Mobile / Tablet (<1024px) Bottom Sheet Menu */}
      <AnimatePresence>
        {menuOpen ? (
          <div className="lg:hidden">
            <motion.div
              key="sheet-backdrop"
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: reducedMotion ? 0 : 0.16}}
              onClick={onCloseMenu}
              className="fixed inset-0 z-40 bg-navy/45 backdrop-blur-[1px]"
            />
            <motion.div
              key="cat-bottom-sheet"
              role="menu"
              aria-label="Inspect console panels"
              initial={reducedMotion ? {opacity: 1} : {y: '100%'}}
              animate={{y: 0}}
              exit={reducedMotion ? {opacity: 0} : {y: '100%'}}
              transition={{duration: reducedMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1]}}
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl border-x-[2.5px] border-t-[3px] border-navy bg-cream-card p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-4px_0_#10213A]"
            >
              <div className="mb-3.5 flex items-center justify-between">
                <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-navy-muted">
                  Inspect Run Evidence
                </p>
                <button
                  type="button"
                  onClick={onCloseMenu}
                  aria-label="Close menu"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-2 border-navy bg-cream text-navy shadow-hard-xs"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex flex-col gap-2.5">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      onClick={() => onSelectModal(item.key)}
                      className={cn(
                        'btn-chunky inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-[2.5px] border-navy px-5 py-3 text-sm font-extrabold tracking-wide shadow-hard-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy',
                        item.toneClass
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Fixed Cat Trigger (+ desktop floating menu) */}
      <div className="fixed bottom-[max(12px,env(safe-area-inset-bottom))] right-[max(12px,env(safe-area-inset-right))] z-40 flex flex-col items-end gap-1.5 select-none lg:bottom-11 lg:right-5">
        {/* Desktop (>=1024px) floating 3-pill stack */}
        <AnimatePresence>
          {menuOpen ? (
            <motion.div
              key="cat-menu-desktop"
              role="menu"
              aria-label="Inspect console panels"
              initial={reducedMotion ? {opacity: 1} : {opacity: 0, y: 10, scale: 0.94}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={reducedMotion ? {opacity: 0} : {opacity: 0, y: 8, scale: 0.95}}
              transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
              className="mb-1 hidden flex-col items-end gap-2 lg:flex"
            >
              {menuItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    initial={reducedMotion ? false : {opacity: 0, x: 10}}
                    animate={{opacity: 1, x: 0}}
                    transition={{duration: 0.16, delay: reducedMotion ? 0 : idx * 0.035}}
                    onClick={() => onSelectModal(item.key)}
                    className={cn(
                      'btn-chunky inline-flex items-center gap-2 rounded-full border-[2.5px] border-navy px-4 py-2 text-xs font-extrabold tracking-wide shadow-hard-sm whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy',
                      item.toneClass
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </motion.button>
                );
              })}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Speech bubble: auto-hides after first tap or 6 seconds */}
        <AnimatePresence>
          {showBubble ? (
            <motion.div
              key="cat-bubble"
              aria-hidden="true"
              initial={reducedMotion ? {opacity: 1} : {opacity: 0, y: 6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: 4}}
              transition={{duration: 0.18}}
              className="animate-bubble-float relative mr-1 rounded-full border-2 border-navy bg-cream-card px-2.5 py-0.5 font-mono text-xs font-bold text-navy shadow-hard-xs lg:mr-2 lg:text-[10px]"
            >
              Tap me
              <span className="absolute -bottom-[5px] right-3.5 h-2 w-2 rotate-45 border-b-2 border-r-2 border-navy bg-cream-card" />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Flat outlined SVG cat mascot button */}
        <button
          ref={triggerRef}
          type="button"
          onClick={handleTapCat}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label={menuOpen ? 'Close PageDrift mascot menu' : 'Open PageDrift mascot menu'}
          className="group relative flex h-[56px] w-[56px] items-center justify-center rounded-2xl bg-transparent transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:h-[58px] lg:w-[68px]"
        >
          <svg
            viewBox="0 0 110 96"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Flat outlined cat mascot"
            className="h-full w-full overflow-visible"
          >
            {/* Hard offset solid navy shadow */}
            <g transform="translate(5 5)">
              <path
                d="M27 32L21 12L41 22H65L85 12L79 32C85 39 87 48 85 57C82 72 69 83 53 83C37 83 24 72 21 57C19 48 21 39 27 32Z"
                fill="#10213A"
              />
              <path
                d="M78 72C94 74 102 64 99 52C97 45 92 43 90 47"
                stroke="#10213A"
                strokeWidth="12"
                strokeLinecap="round"
              />
            </g>

            {/* Animated curling tail */}
            <g className="cat-tail">
              <path
                d="M78 72C94 74 102 64 99 52C97 45 92 43 90 47"
                stroke="#10213A"
                strokeWidth="13"
                strokeLinecap="round"
              />
              <path
                d="M78 72C94 74 102 64 99 52C97 45 92 43 90 47"
                stroke="#149A80"
                strokeWidth="7"
                strokeLinecap="round"
              />
            </g>

            {/* Main cat body/head silhouette */}
            <path
              d="M27 32L21 12L41 22H65L85 12L79 32C85 39 87 48 85 57C82 72 69 83 53 83C37 83 24 72 21 57C19 48 21 39 27 32Z"
              fill="#FFFBF3"
              stroke="#10213A"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />

            {/* Inner ears */}
            <path
              d="M29 27L26 17L38 23Z"
              fill="#F06449"
              stroke="#10213A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M77 27L80 17L68 23Z"
              fill="#F06449"
              stroke="#10213A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Forehead teal stripes */}
            <path
              d="M47 22V30M53 22V32M59 22V30"
              stroke="#149A80"
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            {/* Collar band + mustard bell */}
            <path
              d="M32 72C40 77 66 77 74 72"
              stroke="#F06449"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M32 72C40 77 66 77 74 72"
              stroke="#10213A"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.35"
            />
            <circle
              cx="53"
              cy="77"
              r="6.2"
              fill="#F4B942"
              stroke="#10213A"
              strokeWidth="2.6"
            />
            <circle cx="53" cy="78" r="1.4" fill="#10213A" />

            {/* Cheek blushes */}
            <circle cx="33" cy="55" r="4" fill="#F06449" opacity="0.28" />
            <circle cx="73" cy="55" r="4" fill="#F06449" opacity="0.28" />

            {/* Blinking eyes */}
            <ellipse className="cat-eye" cx="40" cy="48" rx="4.2" ry="4.8" fill="#10213A" />
            <ellipse className="cat-eye" cx="66" cy="48" rx="4.2" ry="4.8" fill="#10213A" />
            <circle cx="38.8" cy="46.5" r="1.3" fill="#FFFBF3" />
            <circle cx="64.8" cy="46.5" r="1.3" fill="#FFFBF3" />

            {/* Nose & happy smile */}
            <path
              d="M50 53H56L53 56.5Z"
              fill="#F06449"
              stroke="#10213A"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M46 58.5C48 61.5 51.5 61.5 53 58.5C54.5 61.5 58 61.5 60 58.5"
              stroke="#10213A"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Whiskers */}
            <path
              d="M25 51L14 49M25 56L15 58M81 51L92 49M81 56L91 58"
              stroke="#10213A"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
