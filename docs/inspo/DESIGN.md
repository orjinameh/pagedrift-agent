# PageDrift: design reference (inspiration only)

This is a STYLE + DATA-SHAPE reference for the PageDrift console UI.
Do not treat it as the app. Rebuild the UI from this; copy tokens, rules and snippets as needed.

## Stack the original used
Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4 (`@theme inline`), `motion`, `lucide-react`,
`clsx` + `tailwind-merge` (`cn()` helper). Fonts via `next/font/google`.

## Look (one sentence)
Warm cream paper background, dark-navy 2-3px outlines, hard offset shadows (no blur), pill badges,
flat outlined illustrations, mono labels. Playful but precise.

## Tokens (full set in globals.css)
navy #10213A (soft #1E3557, muted #4A5B75) | cream #FDF7EC (card #FFFBF3, tint #F4E9D5)
teal #149A80 (light #DFF5EF) | coral #F06449 (dark #D6472B, light #FDE7E1) | mustard #F4B942 (light #FEF4D8)
Fonts: display = Bricolage Grotesque 500-800 (tight, bold headlines) | body = DM Sans | mono = JetBrains Mono (IDs, hashes, labels, footer)
Body background: cream + three soft radial gradients (mustard top-left, teal top-right, coral bottom-right).

## Rules that make it look like this
- Cards: `rounded-2xl border-[2.5px] border-navy` + hard shadow (`7px 7px 0 navy` lg / 5px md / 3px sm / 2px xs).
- Buttons (`.btn-chunky`): hover lifts (-1.5px, shadow 5px); active presses (+2px, shadow 1.5px). Navy primary, coral secondary.
- Badges: pill, `border-2 border-navy`, xs shadow, bold 12px.
- Eyebrow labels: mono, 11-12px, uppercase, letter-spacing 0.12-0.14em, navy-muted.
- Tones: red/coral = broken, teal/green = fixed, mustard = highlights/sample ribbon.
- Decor: small floating square (mustard), circle (coral/teal), triangle; all navy-outlined.
- Footer: one mono line (`run_id`, `generated_at`, `source`).
- Respect `prefers-reduced-motion` (all custom animations switch off).

## Layout / behaviour
- Two views switched by state (no routes): HOME and PROOF. Back arrow in top bar on PROOF.
- Desktop (>=1024px): locked to one viewport (`100dvh`, overflow hidden), no page scroll.
  Below 1024px: normal scrolling, stacked column, 44px tap targets, no horizontal scroll.
- Top bar: logo + "SAMPLE DATA" mustard pill when `_sample: true`. No nav tabs.
- HOME: eyebrow, big headline ("Pagination bugs lose rows. PageDrift proves the fix."), subtext,
  two buttons ("See the proof", "Replay SIGKILL run"), small bot card quoting the data
  ("Caught {duplicates} duplicates and {skipped} skipped rows."), and the animated hero stack (see "Hero animation").
- PROOF: one card with two tabs INSIDE it ("The Old Broken Way" red / "PageDrift Fix" green).
  Content: 3 count boxes (unique / duplicates / skipped), a 25-tile grid (13+12) with thin page-boundary
  dividers, and a mono caption `dup_ids=[..] skipped_ids=[..]` on the Old tab only.
  Switching tabs animates the SAME grid: dup tiles settle, ghost slots fill, tiles lock green one by one.
- CAT MASCOT: the only navigation. Fixed bottom-right, SVG, blinks and wags tail, "Tap me" bubble.
  Menu (3 pills): Omega Replay, Quality Gate, Morning Report. Desktop: popover. Phone: bottom sheet.
- MODALS: ~84vw x 82vh centered on desktop, 92dvh bottom sheet on phone. Title, large close button,
  Esc + backdrop close, focus trapped, focus returns to the cat.
  - Omega Replay: checkpoint list (route, scenario_id, patch_hash, done/pending), progress bar,
    killed_at -> resumed_at timeline, "Replay recorded SIGKILL run" button. Always labelled a RECORDED REPLAY, never live.
  - Quality Gate: status badge + conditions list + link if `url` non-empty.
  - Morning Report: routes scanned / broken / fixed, unfixed list with reasons, duration, PR link if non-empty.
- Every panel has loading, empty and error states (a shared PanelStateView: dashed cream box, icon, message, retry button).

## Data rules (strict)
- No hardcoded numbers or IDs in the UI. Everything comes from the JSON via one adapter (one lib/data.ts that fetches the five JSON files).
- Default reads `/data/*.json`; `NEXT_PUBLIC_DATA_MODE=api` reads `/api/{old,fixed,omega,sonar,report}`.
- Files: old_way.json, fixed.json, omega_state.json, sonar_gate.json, morning_report.json (sample files sit next to this file).
- Any file with `"_sample": true` shows the SAMPLE DATA ribbon. Real backend output must omit it.
- Tiles are built from `pages`, `dup_ids`, `skipped_ids`, `total_expected` by a small helper that walks 1..total_expected and marks each ID normal, duplicate or skipped.

## Hero animation (HOME), the signature moment
Build it as an inline layered SVG redraw of hero-stack.jpg (one group per card, ghost slot, check, decor), animated with the `motion` library.
Sequence on load (~2.8s), then idle:
1. ground shadow fades in
2. five isometric file cards DROP IN one by one, bottom to top (~0.2s apart), rotate slightly, spring-land, hard shadow snaps on landing
3. coral card slides out sideways (spring overshoot)
4. dashed ghost slot draws itself, then dash-marches (.animate-ghost-march)
5. teal check circle draws itself and pops
6. decor shapes pop in one by one (mustard triangle, coral/teal circles, plus signs, navy square)
7. data chips fade/slide in (unique, duplicate #id xN, skipped slot #id MISSING), then float out of phase
8. idle: stack floats ~8px/5s with 1.5deg rotation, ground shadow scales in sync, decor floats, top two cards swap every ~8s
Extras: desktop-only spring pointer tilt (perspective wrapper, up to ~6deg), hover pauses float, click/tap replays assembly,
prefers-reduced-motion skips everything except a fade-in. Chip text comes from old_way.json (first dup_id, first skipped_id, unique/total_expected).
CSS for float, ground shadow, chip float, ghost march and radial mask lives in globals.css.

## Notes
- The missing `animate-drift-float` keyframes from the first version are now defined in globals.css.
- The shipped package.json had unused deps (@google/genai, firebase-tools, react-hook-form resolvers). Skip them.
- The original SVG was about 740 lines of hand-placed geometry; redraw it from hero-stack.jpg.

## Files in this zip (flat, no folders)
- DESIGN.md (this file)
- globals.css (colors, hard shadows, all animations), fonts.tsx
- old_way.json, fixed.json, omega_state.json, sonar_gate.json, morning_report.json (the data shape)
- hero-stack.jpg (target look for the hero stack)
No app code is included on purpose. Rebuild components from the rules above.
