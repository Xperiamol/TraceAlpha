# Design — TraceAlpha

A locked design system for this app. Every page redesign reads this file before
emitting code. Do not regenerate per page — extend or amend this file when the
system needs to grow.

## Genre
atmospheric (dark AI-tool school), disciplined per Hallmark anti-slop gates.

## Macrostructure family
- Marketing pages (`/`): Marquee-family hero + alternating light/dark sections.
- App pages (`/studio`, `/research/*`, `/settings/*`): Workbench — fixed header, single reading column, sidebar step navigation on result pages.

## Theme (dark, cyan-anchored)
- Paper: slate-950 with restrained radial glow (≤8% alpha)
- Ink: slate-200 (body) / slate-50 (headings)
- Accent: cyan-300, ≤5% of viewport area
- Semantic: emerald (support) · rose (counter) · amber (caution) · violet (authorized)
- Focus: cyan-300 ring, 2px, shown instantly on :focus-visible

## Typography
- Display/body: Geist 400–600, roman only (no italic headers)
- Mono: Geist Mono for IDs, hashes, timestamps
- Kicker labels: max 1–2 per page, cyan-200/70, tracking 0.14em — not full-loud cyan

## Motion
- Easings: cubic-bezier(0.21, 0.65, 0.35, 1) named `ease`
- Reveal: fade + ≤16px rise, ≤320ms; counters ≤900ms
- Reduced-motion: opacity-only, ≤150ms
- Animate transform/opacity only

## Microinteractions stance
- Silent success (no celebratory toasts)
- Cards: hairline border shift on hover, ≤4px translate

## CTA voice
- Primary: solid cyan-300 fill, slate-950 text, rounded-xl
- Secondary: hairline white/15 outline, rounded-xl

## Per-page allowances
- Marketing: particle field at ≤15% opacity, grid fade mask
- App pages: no decorative backgrounds — function carries the page

## What pages MUST share
Wordmark, accent + placement, Geist pairing, CTA voice, kicker rhythm.

## Exports
See `tokens` embedded in `app/globals.css` (Tailwind utility layer + theme lock).
