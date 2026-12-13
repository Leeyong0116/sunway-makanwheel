# SpinEat Sunway — Theme A: Midnight Bistro Design System

A high-contrast, full-bleed architectural design system built for real production speed. Zero AI slop, zero nested rounded card soup, zero drop shadows.

## 1. Core Color Palette (Full-Bleed Bands)

| Token | CSS Variable | Tailwind Utility | Hex | Role |
| :--- | :--- | :--- | :--- | :--- |
| Deep Espresso | `--bg-void` | `bg-void` / `text-void` | `#0E0E0E` | Primary hero canvas, top bar, dark KPI bands |
| Charcoal Band | `--bg-band` | `bg-band` | `#161616` | Alternating dark section band |
| Elevated Charcoal | `--bg-band-alt` | `bg-band-alt` | `#1E1E1E` | Secondary dark band / table header / hover row |
| Pure Paper | `--bg-paper` | `bg-paper` / `text-paper` | `#FFFFFF` | High-contrast white bands, QR tickets, forms |
| Electric Lime | `--accent-lime` | `bg-lime` / `text-lime` | `#C8FF2E` | **Single signature accent** — Spin CTA, active 20% discount, live pointer |
| Muted Grey | `--ink-muted` | `text-muted` | `#8E9299` | Secondary labels, helper metadata |
| Signal Red | `--accent-danger` | `bg-danger` / `text-danger` | `#FF3B30` | No-show, cooldown <80, destructive states |

Hairline dividers:
- Dark bands: `border-white/10` (`1px solid rgba(255, 255, 255, 0.10)`)
- White bands: `border-black/12` (`1px solid rgba(14, 14, 14, 0.12)`)

## 2. Typography

Loaded via `next/font/google` in `src/app/layout.tsx`:
- **Display (`font-display` / `Syne`)**: Weights `600`, `700`, `800`. Monumental headlines, big discount readouts (`20%`, `10%`, `5%`), wheel segment text, 4-digit check-in codes (`tabular-nums`).
- **UI & Body (`font-sans` / `Plus Jakarta Sans`)**: Weights `400`, `500`, `600`, `700`. Tables, `<select>` dropdowns, inputs, descriptions, buttons.

## 3. Architectural Rules (Non-Negotiable)

1. **NO `div`-in-`div` nested rounded cards**: Use full-bleed edge-to-edge horizontal bands (`w-full bg-void`, `w-full bg-paper`, `w-full bg-band`) with inner content alignment (`max-w-[1200px] mx-auto px-5 sm:px-8` for dashboards/admin, `max-w-[680px] mx-auto px-5` for focused student flows) and `1px` hairline borders.
2. **NO drop shadows**: Never use `shadow-sm`, `shadow-md`, `shadow-lg`, or `shadow-xl`. Hierarchy comes strictly from band contrast, scale, and hairlines.
3. **Sharp `0px`–`2px` edges**: Use `rounded-none` or `rounded-[2px]` on buttons, inputs, tables, and dropdowns. Never `rounded-2xl` / `rounded-3xl` SaaS boxes. (Only the Spin Wheel itself is circular.)
4. **NO pill button strips or bullet lists**: Replace multi-pill filter rows with crisp native `<select>` dropdowns styled with `.select-dark` (on dark bands) or `.select-light` (on white bands).
5. **No template chrome**: No ALL-CAPS tracked eyebrows, no `A · B · C` middle-dot strings, no `→` arrows appended to buttons.

## 4. Bespoke Form & Dropdown Classes (`globals.css`)

- `.select-dark` — `#161616` background, `#FFFFFF` text, `1px solid rgba(255,255,255,0.16)`, custom crisp white chevron, `#C8FF2E` focus outline, `0px` radius.
- `.select-light` — `#FFFFFF` background, `#0E0E0E` text, `1px solid rgba(14,14,14,0.22)`, custom crisp black chevron, `#0E0E0E` focus outline, `0px` radius.
- `.input-dark` / `.input-light` — Matching sharp `0px`–`2px` hairline inputs.
