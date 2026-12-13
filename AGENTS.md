<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Design system

Read `DESIGN.md` at the repo root before authoring or modifying any UI. SpinEat Sunway uses the **Shopify (`shopify`)** two-track design system (`src/app/design-tokens.css`):
- **Night track**: Pure black `#000000` (`bg-void` / `bg-ds-canvas-night`), `#0a0a0a` (`bg-band` / `bg-ds-canvas-night-elevated`), and deep slate `#1e2c31` (`bg-band-alt` / `border-ds-hairline-dark`).
- **Editorial & transactional track**: Pure white `#ffffff` (`bg-ds-canvas-light`), warm cream `#fbfbf5` (`bg-paper` / `bg-ds-canvas-cream`), `#c1fbd4` Aloe Mint (`bg-lime` / `bg-ds-aloe-10`), and `#d4f9e0` Pistachio Mint (`bg-ds-pistachio-10`).
- **Typography**: `Inter` Variable with `font-feature-settings: "ss03"` globally and refined thin-weight (`300`/`330`) monumental display headings.
- **Layout constraints**: Full-screen / full-bleed color bands, zero nested `div`-in-`div` rounded cards, zero drop shadows, sharp `0px`–`2px` edges, and `<select>` dropdowns (`.select-dark` / `.select-light`) instead of pill button strips.
