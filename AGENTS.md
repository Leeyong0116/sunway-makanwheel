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

Read `DESIGN.md` at the repo root before authoring or modifying any UI. SpinEat Sunway uses the **Apple (`apple`)** Light-first / Dark-adaptive design system (`src/app/design-tokens.css` & `src/app/globals.css`):
- **Light Mode (default)**: Pure white `#ffffff` (`bg-page`), cool light grey `#f5f5f7` (`bg-band`), pearl `#fafafc` (`bg-band-alt`), `#1d1d1f` ink (`text-fg`), `#6e6e73` secondary (`text-fg-muted`), `#0071e3` Apple Blue (`bg-accent` / `text-accent`), `#e0e0e0` hairlines (`border-hairline`).
- **Dark Mode (`html[data-theme="dark"]`)**: Pure black `#000000` (`bg-page`), near-black `#1d1d1f` (`bg-band`), tile slate `#272729` (`bg-band-alt`), `#ffffff` ink (`text-fg`), `#a1a1a6` secondary (`text-fg-muted`), `#2997ff` Apple Blue (`bg-accent` / `text-accent`), `#333333` hairlines (`border-hairline`).
- **Typography**: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), sans-serif`, `font-semibold` display (`-0.02em` tracking) and `400` body.
- **Layout constraints**: Full-bleed Apple color bands, zero nested `div`-in-`div` rounded cards, zero drop shadows, sharp architectural edges (`0px`–`4px`), theme-adaptive `.select-apple` / `.input-apple` controls, and always-clickable `Home` navigation + Light/Dark toggle.
