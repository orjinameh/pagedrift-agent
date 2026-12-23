'use client';

import {motion} from 'motion/react';

interface Point {
  x: number;
  y: number;
}

function roundedPolyPath(points: Point[], radius: number): string {
  const n = points.length;
  const parts: string[] = [];

  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const len1 = Math.hypot(v1x, v1y) || 1;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y) || 1;

    const r = Math.min(radius, len1 * 0.42, len2 * 0.42);
    const p1x = curr.x + (v1x / len1) * r;
    const p1y = curr.y + (v1y / len1) * r;
    const p2x = curr.x + (v2x / len2) * r;
    const p2y = curr.y + (v2y / len2) * r;

    if (i === 0) {
      parts.push(`M ${p1x.toFixed(1)} ${p1y.toFixed(1)}`);
    } else {
      parts.push(`L ${p1x.toFixed(1)} ${p1y.toFixed(1)}`);
    }
    parts.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function shiftPoints(points: Point[], dx: number, dy: number): Point[] {
  return points.map((p) => ({x: p.x + dx, y: p.y + dy}));
}

function cardCorners(cx: number, cy: number): Point[] {
  return [
    {x: cx + 44, y: cy - 86}, // Top (A)
    {x: cx + 178, y: cy - 12}, // Right (B)
    {x: cx - 32, y: cy + 88}, // Bottom (C)
    {x: cx - 166, y: cy + 14}, // Left (D)
  ];
}

function topFolderCorners(cx: number, cy: number): Point[] {
  const [a, b, c, d] = cardCorners(cx, cy);
  const lerp = (p: Point, q: Point, t: number): Point => ({
    x: p.x + (q.x - p.x) * t,
    y: p.y + (q.y - p.y) * t,
  });
  const tabStart = lerp(d, a, 0.14);
  const tabEnd = lerp(d, a, 0.44);
  const tabPeak1 = {x: tabStart.x - 10, y: tabStart.y - 20};
  const tabPeak2 = {x: tabEnd.x - 10, y: tabEnd.y - 20};
  return [tabStart, tabPeak1, tabPeak2, tabEnd, a, b, c, d];
}

function mustardTabPath(cx: number, cy: number): string {
  const c = {x: cx - 32, y: cy + 88};
  const pts: Point[] = [
    {x: c.x - 36, y: c.y - 20},
    {x: c.x - 14, y: c.y - 31},
    {x: c.x + 2, y: c.y - 22},
    {x: c.x + 20, y: c.y - 31},
    {x: c.x + 42, y: c.y - 20},
    {x: c.x, y: c.y},
  ];
  return roundedPolyPath(pts, 7);
}

function mustardTabLipPath(cx: number, cy: number): string {
  const c = {x: cx - 32, y: cy + 88};
  const pts: Point[] = [
    {x: c.x - 36, y: c.y - 20},
    {x: c.x, y: c.y},
    {x: c.x + 42, y: c.y - 20},
    {x: c.x + 42, y: c.y - 8},
    {x: c.x, y: c.y + 12},
    {x: c.x - 36, y: c.y - 8},
  ];
  return roundedPolyPath(pts, 4);
}

function textLine(
  cx: number,
  cy: number,
  row: number,
  lenRatio: number
): {x1: number; y1: number; x2: number; y2: number} {
  const baseStart = {x: cx - 108 + row * 34, y: cy + 16 + row * 19};
  const dx = 148 * lenRatio;
  const dy = -70 * lenRatio;
  return {
    x1: baseStart.x,
    y1: baseStart.y,
    x2: baseStart.x + dx,
    y2: baseStart.y + dy,
  };
}

interface CardVisualProps {
  cx: number;
  cy: number;
  variant: 'cream' | 'coral' | 'folder' | 'mustardBase';
  landingDelay: number;
  initRotate: number;
  reducedMotion: boolean;
  lines?: Array<{row: number; len: number}>;
  showCheck?: boolean;
  idleActive?: boolean;
}

function IsometricCardLayer({
  cx,
  cy,
  variant,
  landingDelay,
  initRotate,
  reducedMotion,
  lines = [],
  showCheck = false,
  idleActive = false,
}: CardVisualProps) {
  const basePts = variant === 'folder' ? topFolderCorners(cx, cy) : cardCorners(cx, cy);
  const topPath = roundedPolyPath(basePts, 18);
  const lipPath = roundedPolyPath(shiftPoints(basePts, 0, 12), 18);
  const shadowPath = roundedPolyPath(shiftPoints(basePts, 4, 21), 18);

  const faceFill = variant === 'coral' ? '#F06449' : '#FFFBF3';
  const lipFill = variant === 'coral' ? '#D6472B' : '#F4E9D5';
  const lineColor = variant === 'coral' ? '#FDE7E1' : '#E7D8BE';

  const checkX = cx + 70;
  const checkY = cy - 4;

  return (
    <motion.g
      initial={
        reducedMotion
          ? {opacity: 0, y: 0, rotate: 0, scaleY: 1}
          : {opacity: 0, y: -165, rotate: initRotate, scaleY: 1.02}
      }
      animate={
        reducedMotion
          ? {opacity: 1, y: 0, rotate: 0, scaleY: 1}
          : {
              opacity: [0, 1, 1],
              y: [-165, 6, 0],
              rotate: [initRotate, initRotate * -0.18, 0],
              scaleY: [1.02, 0.96, 1],
            }
      }
      transition={
        reducedMotion
          ? {duration: 0.45}
          : {
              duration: 0.46,
              delay: landingDelay,
              times: [0, 0.62, 1],
              type: 'tween',
              ease: [0.22, 1, 0.36, 1],
            }
      }
      style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
    >
      {/* Hard navy offset shadow snaps in sharply on landing */}
      <motion.path
        d={shadowPath}
        fill="#10213A"
        initial={reducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.96}}
        animate={{opacity: 1, scale: 1}}
        transition={
          reducedMotion
            ? {duration: 0}
            : {duration: 0.14, delay: landingDelay + 0.24, ease: 'easeOut'}
        }
        style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
      />

      {/* Side thickness extrusion */}
      <path
        d={lipPath}
        fill={lipFill}
        stroke="#10213A"
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* Top flat card face */}
      <path
        d={topPath}
        fill={faceFill}
        stroke="#10213A"
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* Faint tan / peach text lines */}
      {lines.map((line, idx) => {
        const coords = textLine(cx, cy, line.row, line.len);
        return (
          <line
            key={idx}
            x1={coords.x1}
            y1={coords.y1}
            x2={coords.x2}
            y2={coords.y2}
            stroke={lineColor}
            strokeWidth="7.5"
            strokeLinecap="round"
          />
        );
      })}

      {/* Mustard corner tab on bottom card */}
      {variant === 'mustardBase' ? (
        <g>
          <path
            d={mustardTabLipPath(cx, cy)}
            fill="#C9921F"
            stroke="#10213A"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d={mustardTabPath(cx, cy)}
            fill="#F4B942"
            stroke="#10213A"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </g>
      ) : null}

      {/* Teal check circle on the top folder card (draws at 1.7s, pulses every 3s in idle) */}
      {showCheck ? (
        <g transform={`translate(${checkX} ${checkY}) scale(1 0.64)`}>
          <motion.g
            initial={reducedMotion ? {scale: 1} : {scale: 0.72, opacity: 0}}
            animate={
              reducedMotion
                ? {scale: 1, opacity: 1}
                : {scale: [0.72, 1.14, 1], opacity: [0, 1, 1]}
            }
            transition={
              reducedMotion
                ? {duration: 0}
                : {duration: 0.42, delay: 1.68, times: [0, 0.55, 1], ease: [0.16, 1, 0.3, 1]}
            }
          >
            {/* Pulsing teal ring every 3s once idle begins */}
            {!reducedMotion && idleActive ? (
              <motion.circle
                cx="0"
                cy="0"
                r="38"
                fill="none"
                stroke="#149A80"
                strokeWidth="4.5"
                initial={{scale: 1, opacity: 0.72}}
                animate={{scale: [1, 1.62], opacity: [0.72, 0]}}
                transition={{
                  duration: 1.25,
                  repeat: Infinity,
                  repeatDelay: 1.75,
                  ease: 'easeOut',
                }}
              />
            ) : null}

            {/* Soft teal tint disc */}
            <circle cx="0" cy="0" r="36" fill="#DFF5EF" fillOpacity="0.82" />

            {/* Self-drawing teal ring */}
            <motion.circle
              cx="0"
              cy="0"
              r="36"
              fill="none"
              stroke="#149A80"
              strokeWidth="7.5"
              strokeLinecap="round"
              initial={reducedMotion ? {pathLength: 1} : {pathLength: 0}}
              animate={{pathLength: 1}}
              transition={
                reducedMotion
                  ? {duration: 0}
                  : {duration: 0.38, delay: 1.7, ease: [0.16, 1, 0.3, 1]}
              }
            />

            {/* Self-drawing teal checkmark */}
            <motion.path
              d="M -15 2 L -4 13 L 17 -10"
              fill="none"
              stroke="#149A80"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reducedMotion ? {pathLength: 1} : {pathLength: 0}}
              animate={{pathLength: 1}}
              transition={
                reducedMotion
                  ? {duration: 0}
                  : {duration: 0.28, delay: 1.84, ease: [0.16, 1, 0.3, 1]}
              }
            />
          </motion.g>
        </g>
      ) : null}
    </motion.g>
  );
}

export function HeroStackSvg({
  runId,
  idleActive,
  ghostMarch,
  topSwapped,
  reducedMotion,
}: {
  runId: number;
  idleActive: boolean;
  ghostMarch: boolean;
  topSwapped: boolean;
  reducedMotion: boolean;
}) {
  const cx = 382;
  const ghostPath = roundedPolyPath(cardCorners(cx - 22, 344), 18);

  const card4 = (
    <motion.g
      key="top-card-4"
      animate={
        reducedMotion
          ? {y: 0, x: 0}
          : topSwapped
            ? {y: -52, x: 10}
            : {y: 0, x: 0}
      }
      transition={{type: 'spring', stiffness: 180, damping: 18}}
    >
      <IsometricCardLayer
        cx={cx}
        cy={248}
        variant="cream"
        landingDelay={0.7}
        initRotate={4.4}
        reducedMotion={reducedMotion}
        lines={[
          {row: 0, len: 0.65},
          {row: 1, len: 0.55},
        ]}
      />
    </motion.g>
  );

  const card5 = (
    <motion.g
      key="top-card-5"
      animate={
        reducedMotion
          ? {y: 0, x: 0}
          : topSwapped
            ? {y: 52, x: -10}
            : {y: 0, x: 0}
      }
      transition={{type: 'spring', stiffness: 180, damping: 18}}
    >
      <IsometricCardLayer
        cx={cx}
        cy={196}
        variant="folder"
        landingDelay={0.9}
        initRotate={-5.2}
        reducedMotion={reducedMotion}
        lines={[
          {row: 0, len: 0.52},
          {row: 1, len: 0.68},
          {row: 2, len: 0.44},
        ]}
        showCheck
        idleActive={idleActive}
      />
    </motion.g>
  );

  return (
    <svg
      key={runId}
      viewBox="0 0 800 620"
      role="img"
      aria-label="Assembling isometric stack of five file cards showing a duplicate coral card and a skipped dashed slot"
      className="h-full w-full overflow-visible select-none"
    >
      <defs>
        <mask id={`ghost-reveal-${runId}`} maskUnits="userSpaceOnUse">
          <motion.path
            d={ghostPath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="12"
            strokeLinecap="round"
            initial={reducedMotion ? {pathLength: 1} : {pathLength: 0}}
            animate={{pathLength: 1}}
            transition={
              reducedMotion
                ? {duration: 0}
                : {duration: 0.46, delay: 1.5, ease: [0.16, 1, 0.3, 1]}
            }
          />
        </mask>
      </defs>

      {/* Step 1: Ground shadow ellipse (fades in at 0.0s, thuds on each card landing, syncs with idle float) */}
      <g className="hero-ground-shadow-tighten" style={{transformOrigin: `${cx}px 544px`}}>
        <g
          className={idleActive && !reducedMotion ? 'hero-ground-shadow' : undefined}
          style={{transformOrigin: `${cx}px 544px`}}
        >
          <motion.ellipse
            cx={cx}
            cy="544"
            rx="192"
            ry="38"
            fill="#10213A"
            initial={reducedMotion ? {opacity: 0.22, scaleX: 1, scaleY: 1} : {opacity: 0, scaleX: 0.85, scaleY: 0.8}}
            animate={
              reducedMotion
                ? {opacity: 0.22, scaleX: 1, scaleY: 1}
                : {
                    opacity: [0, 0.22, 0.22, 0.22],
                    scaleX: [0.85, 1, 1.07, 1, 1.07, 1, 1.07, 1, 1.07, 1, 1.08, 1],
                    scaleY: [0.8, 1, 1.15, 1, 1.15, 1, 1.15, 1, 1.15, 1, 1.16, 1],
                  }
            }
            transition={
              reducedMotion
                ? {duration: 0.4}
                : {
                    opacity: {duration: 0.35, times: [0, 0.14, 0.5, 1]},
                    scaleX: {
                      duration: 1.35,
                      times: [0, 0.2, 0.25, 0.33, 0.40, 0.47, 0.55, 0.62, 0.70, 0.77, 0.85, 1],
                      ease: 'easeOut',
                    },
                    scaleY: {
                      duration: 1.35,
                      times: [0, 0.2, 0.25, 0.33, 0.40, 0.47, 0.55, 0.62, 0.70, 0.77, 0.85, 1],
                      ease: 'easeOut',
                    },
                  }
            }
            style={{transformBox: 'fill-box', transformOrigin: 'center center', filter: 'blur(12px)'}}
          />
        </g>
      </g>

      {/* Main stack group floats gently after 2.8s idle begins */}
      <g
        className={idleActive && !reducedMotion ? 'hero-stack-float' : undefined}
        style={{transformOrigin: '400px 330px'}}
      >
        {/* Card 1: Bottom cream card with mustard corner tab (0.1s) */}
        <IsometricCardLayer
          cx={cx}
          cy={446}
          variant="mustardBase"
          landingDelay={0.1}
          initRotate={-4.6}
          reducedMotion={reducedMotion}
          lines={[
            {row: 0, len: 0.56},
            {row: 1, len: 0.42},
          ]}
        />

        {/* Card 2: Lower-middle cream card (0.3s) */}
        <IsometricCardLayer
          cx={cx}
          cy={394}
          variant="cream"
          landingDelay={0.3}
          initRotate={5.1}
          reducedMotion={reducedMotion}
          lines={[
            {row: 0, len: 0.68},
            {row: 1, len: 0.48},
          ]}
        />

        {/* Step 4: Dashed ghost slot outline draws itself at 1.5s, then gently dash-marches */}
        <path
          d={ghostPath}
          fill="none"
          stroke="#10213A"
          strokeWidth="4.5"
          strokeDasharray="14 11"
          strokeLinecap="round"
          strokeLinejoin="round"
          mask={`url(#ghost-reveal-${runId})`}
          className={ghostMarch && !reducedMotion ? 'animate-ghost-march' : undefined}
        />

        {/* Card 3 base twin tucked in stack + sliding coral duplicate card (lands 0.5s, slides out 1.3s) */}
        <g>
          {/* Underlying duplicate coral layer staying aligned with the stack */}
          <IsometricCardLayer
            cx={cx}
            cy={300}
            variant="coral"
            landingDelay={0.5}
            initRotate={-3.8}
            reducedMotion={reducedMotion}
            lines={[
              {row: 0, len: 0.62},
              {row: 1, len: 0.36},
            ]}
          />

          {/* Sliding coral card emerging sideways to the right with spring overshoot */}
          <motion.g
            initial={reducedMotion ? {x: 78, y: 20} : {x: 0, y: 0}}
            animate={{x: 78, y: 20}}
            transition={
              reducedMotion
                ? {duration: 0}
                : {
                    type: 'spring',
                    stiffness: 240,
                    damping: 14,
                    delay: 1.3,
                  }
            }
          >
            <IsometricCardLayer
              cx={cx}
              cy={300}
              variant="coral"
              landingDelay={0.5}
              initRotate={-3.8}
              reducedMotion={reducedMotion}
              lines={[
                {row: 0, len: 0.72},
                {row: 1, len: 0.5},
              ]}
            />
          </motion.g>
        </g>

        {/* Step 8: Top two cards gently swap order every 8s and swap back */}
        {topSwapped ? [card5, card4] : [card4, card5]}
      </g>

      {/* Step 6: Floating decor shapes (1.9s → 2.4s scale bounce pop-in, then separate 4–6s floats) */}
      <g aria-hidden="true">
        {/* Mustard triangle (left-lower) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 1.9}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float drift-med' : undefined}>
            <polygon
              points="156,392 184,424 142,434"
              fill="#F4B942"
              stroke="#10213A"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </g>
        </motion.g>

        {/* Coral circle (left-upper) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.0}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float-delayed drift-slow' : undefined}>
            <circle cx="164" cy="198" r="11" fill="#F06449" stroke="#10213A" strokeWidth="3.5" />
          </g>
        </motion.g>

        {/* Navy square (top-left) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.08}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float drift-alt' : undefined}>
            <rect
              x="266"
              y="74"
              width="18"
              height="18"
              rx="3"
              fill="#10213A"
              transform="rotate(-8 275 83)"
            />
          </g>
        </motion.g>

        {/* Mustard triangle (top-right) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.16}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float-delayed drift-fast' : undefined}>
            <polygon
              points="618,144 652,160 626,184"
              fill="#F4B942"
              stroke="#10213A"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </g>
        </motion.g>

        {/* Coral circle (right-upper) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.24}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float drift-med' : undefined}>
            <circle cx="622" cy="232" r="10.5" fill="#F06449" stroke="#10213A" strokeWidth="3.5" />
          </g>
        </motion.g>

        {/* Teal circle (right-mid) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.3}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float-delayed drift-slow' : undefined}>
            <circle cx="654" cy="404" r="6.5" fill="#149A80" stroke="#10213A" strokeWidth="2.5" />
          </g>
        </motion.g>

        {/* Teal plus sign #1 (right-lower) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.34}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float drift-fast' : undefined}>
            <path
              d="M 608 456 H 628 M 618 446 V 466"
              stroke="#149A80"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </g>
        </motion.g>

        {/* Teal plus sign #2 (bottom-left) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.38}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float-delayed drift-alt' : undefined}>
            <path
              d="M 208 516 H 228 M 218 506 V 526"
              stroke="#149A80"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </g>
        </motion.g>

        {/* Coral circle (bottom-right) */}
        <motion.g
          initial={reducedMotion ? {opacity: 1, scale: 1} : {opacity: 0, scale: 0.15}}
          animate={{opacity: 1, scale: 1}}
          transition={
            reducedMotion
              ? {duration: 0}
              : {type: 'spring', stiffness: 360, damping: 16, delay: 2.42}
          }
          style={{transformBox: 'fill-box', transformOrigin: 'center center'}}
        >
          <g className={idleActive && !reducedMotion ? 'animate-drift-float drift-med' : undefined}>
            <circle cx="526" cy="534" r="10" fill="#F06449" stroke="#10213A" strokeWidth="3.5" />
          </g>
        </motion.g>
      </g>
    </svg>
  );
}
