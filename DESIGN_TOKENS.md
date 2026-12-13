# SpinEat Sunway — Design Tokens & UI System

A minimalist, catchy, mobile-first visual system designed for Bandar Sunway university students deciding where to eat between classes. High daylight contrast, tactile ticket surfaces, and one unmistakable signature accent reserved for the spin wheel moment.

## 1. Core Color Palette

| Token | CSS Variable | Hex | Role |
| :--- | :--- | :--- | :--- |
| Canvas | `--bg-canvas` | `#F7F8FA` | App background — crisp daylight paper |
| Surface | `--bg-surface` | `#FFFFFF` | Tickets, panels, modals, active pills |
| Ink Primary | `--ink-primary` | `#141824` | Headlines, prices, primary labels |
| Ink Muted | `--ink-muted` | `#5A6478` | Secondary metadata, helper copy |
| Accent Spin | `--accent-spin` | `#FF3B1F` | **Signature focal accent** — Spin CTA, active wheel pointer, locked discount badge |
| Accent Trust | `--accent-trust` | `#0B875B` | Healthy Trust Score (90–100), verified check-in, Halal/Veg trust indicators |

Supporting utility tokens in `globals.css`:
- `--accent-spin-soft: #FFF1EE` (subtle chili tint for active discount pill/banner)
- `--accent-trust-soft: #ECFDF5` (subtle pandan tint for verified states)
- `--accent-warn: #D97706` / `--accent-warn-soft: #FEF3C7` (Trust 80–89 warning & 60s countdown urgency)
- `--border-subtle: #E2E6EE` (1px hairline structural dividers)
- `--surface-muted: #EEF1F6` (inactive pill tracks, segmented control backgrounds)

## 2. Typography

Loaded via `next/font/google` in `src/app/layout.tsx` and mapped into Tailwind v4 `@theme inline`:

- **Display (`font-display` / `Bricolage Grotesque`)**: Weights `600`, `700`, `800`.
  - Used for page titles, the big decaying discount readout (`20%`, `10%`, `5%`), wheel segment labels, countdown timers, and 4-digit check-in codes (with `tabular-nums`).
- **Body & UI (`font-sans` / `Plus Jakarta Sans`)**: Weights `400`, `500`, `600`, `700`.
  - Used for venue names, filters, descriptions, buttons, and vendor tables.

## 3. Layout & Alignment

- **Student View (`/`)**: Centered mobile-first column (`max-w-[480px] mx-auto px-4`).
  - Left-aligned copy for venue details and filters; center-aligned ONLY for the Spin Wheel stage and locked QR ticket focal block.
- **Vendor Portal (`/vendor`)**: Responsive single-to-two-column workspace (`max-w-[960px] mx-auto px-4 sm:px-6`), left-aligned throughout.

```text
+-----------------------------------+
| SpinEat Sunway   [Student|Vendor] |  <- Sticky AppShell header + Trust pill
+-----------------------------------+
|  Lunch 11:00–14:30   [Solo|Squad] |  <- Quiet controls
|  [Halal] [≤RM15] [≤1.5km]         |  <- Compact hard filters
|                                   |
|          ╭─────────────╮          |
|          │  SPIN WHEEL │          |  <- ONE bold focal moment (#FF3B1F)
|          │   20% OFF   │          |
|          ╰─────────────╯          |
|        [ Spin for 20% off ]       |
+-----------------------------------+
```

## 4. Non-Negotiable Design Rules

1. **Spend boldness in one place**: The Spin Wheel, active discount tier (`20%` → `10%` → `5%`), and locked booking ticket carry the visual drama. Keep filters, headers, and secondary controls quiet.
2. **No AI-template chrome**:
   - No ALL-CAPS tracked-out eyebrow labels above headings.
   - No middle-dot meta strings (`A · B · C`) — use clean spacing or subtle pills.
   - No `→` arrows appended to button labels.
   - No single-word italic/colored accent inside a headline.
   - No uniform SaaS card grids with heavy drop shadows (`shadow-lg` everywhere). Prefer `1px solid var(--border-subtle)` on `--bg-surface`.
3. **Copywriting**: Plain, active verbs in sentence case (`Lock this table`, `Skip for 10% off`, `Confirm check-in`, `Mark no-show`). No filler or apologetic error text.
4. **Motion**: Purposeful only — smooth deceleration on the spin wheel, crisp press feedback on CTAs, and clean state transitions. Respect `prefers-reduced-motion`.
