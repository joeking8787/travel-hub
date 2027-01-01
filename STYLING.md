# STYLING: Color Palette, Typography & Touch Ergonomics

> Companion docs: [SPEC](SPEC.md) · [WORKFLOWS](WORKFLOWS.md) · [MOCKUPS](MOCKUPS.md) · [STYLING](STYLING.md)

## PART 5: UI STYLING & COLOR PALETTE GUIDE

### 5.1 Light Mode Palette (Daylight & Print Friendly, WCAG AA+)
- **Neutral Surfaces & Ink:**
  - App Backdrop: `#F4F6F9` • Card/Paper Surface: `#FFFFFF` • Subtle Drawer/Sidebar: `#F8FAFC` • Hover: `#F1F5F9`
  - Default Border: `#E2E8F0` • Strong/Input Border: `#CBD5E1`
  - Primary Ink: `#0F172A` • Secondary Text: `#334155` • Muted Helper Text: `#56657A` (`#64748B` is too faint over the texture)
  - Top Bar & Bottom Nav (`bar`): `#FFFFFF`, also the `theme-color` in `index.html`, `src/theme.ts` and `vite.config.ts`
- **Brand Blue (links, icons, active tab, tints; never a fill behind text):**
  - Text & Icons (`brand`): `#1D4ED8` (Hover `#1E40AF`) • Soft Selection Tint: `#EFF6FF` • Border: `#BFDBFE`
- **Accent (fills, the same in both modes):**
  - Primary Buttons & Pressed Chips (`accent`): `#2563EB` (Hover `#1D4ED8`) • Text & Icons on it (`on-accent`): `#FFFFFF`
- **Semantic Category & Status Badges (`border-l-4` stripe + tinted pill + high-contrast ink):**
  - **Transit (`TRANSIT`):** Accent `#0284C7` | Bg `#F0F9FF` | Text `#0369A1` | Border `#BAE6FD`
  - **Booked / Offline Ready (`BOOKED`):** Accent `#059669` | Bg `#ECFDF5` | Text `#047857` | Border `#A7F3D0`
  - **Not Booked / Urgent Alert (`NOT_BOOKED`):** Accent `#DC2626` | Bg `#FEF2F2` | Text `#B91C1C` | Border `#FECACA`
  - **Buy at Venue (`BUY_AT_VENUE`):** Accent `#D97706` | Bg `#FFFBEB` | Text `#B45309` | Border `#FDE68A`
  - **Food (`FOOD`):** Accent `#EA580C` | Bg `#FFF7ED` | Text `#C2410C` | Border `#FED7AA`
  - **Shopping (`SHOPPING`):** Accent `#7C3AED` | Bg `#F5F3FF` | Text `#6D28D9` | Border `#DDD6FE`
  - **Activity (`ACTIVITY`):** Accent `#0D9488` | Bg `#F0FDFA` | Text `#0F766E` | Border `#99F6E4`
  - **To-Do (`TODO`):** Accent `#475569` | Bg `#F8FAFC` | Text `#334155` | Border `#CBD5E1`
- **Planner Matrix Tints:** Column headings, cards and time-of-day pills use the `-soft`, `-line` and `-ink` tokens of `transit`, `activity`, `food`, `stay` (violet), `venue` and `alert` in `src/index.css`, with light and dark values.
- **Calendar Stay Ribbons (Rotate per Stay):**
  1. `#E0F2FE` / `#075985` • 2. `#EDE9FE` / `#5B21B6` • 3. `#CCFBF1` / `#115E59` • 4. `#FEF3C7` / `#92400E` • 5. `#FCE7F3` / `#9D174D`
- **Dark Mode (Default):** Toggle `☀️ / 🌙` in the top bar (PC) or on the list of trips (Android), remembered per device. `@media print` ALWAYS forces Light Mode paper output.
  - App Backdrop: `#0B1120` • Surface: `#131C2E` • Drawer: `#0F1728` • Hover: `#1C2840` • Bars: `#0E1626` • Border: `#26344D`
  - Ink: `#F1F5F9` • Secondary: `#CBD5E1` • Muted: `#94A3B8` • Brand: `#93C5FD` (Hover `#BFDBFE`, Tint `#172554`, Border `#1E40AF`)
  - The other dark tokens are in `src/index.css`.
- **Backdrop Texture:** Three soft pools of light (`--glow-1` to `--glow-3`) and a fine grain (`--grain-opacity`), painted once behind the page on `body::before` and `body::after`. It is CSS and an inline SVG, so nothing is downloaded, and nothing in it moves.
  - Cards, windows, sticky headings and trays stay opaque. Only page-level headings and short lines sit on the texture.
  - Trip covers on the landing page are a gradient of the trip's first two part colors, never a picture.
  - The texture is gone on paper, and when the device asks for reduced transparency, more contrast or forced colors.
- **New Colors:** Add a token in `src/index.css` first, with light and dark values. Never put a hex in a component.
- **Fixed Overlay Colors:** Toasts, the lightbox and window backdrops use the `overlay` tokens, which are dark in both modes.

### 5.2 Typography, Radius & Touch Ergonomics
- **Font Stack:** `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` + `font-variant-numeric: tabular-nums` on all times and dates.
- **Scale:** Title `22px` bold • Day Header `18px` semibold • Section Labels `11–12px` bold uppercase `tracking-wider` • Body/Card Title `14–15px` • Notes `13px` • Pills `11–12px` semibold.
- **Borders & Radii:** Prefer crisp `1px` borders + subtle `0 1px 2px rgba(15,23,42,0.04)` shadow. Cards `rounded-lg` (`8px`), buttons/inputs `rounded-md` (`6px`), status pills `rounded-full`.
- **Android Touch Targets:** Minimum `44×44px` hit areas on all buttons/checkboxes/pills; bottom nav `60px + env(safe-area-inset-bottom)`.
- **Lightbox Backdrop:** `rgba(9, 13, 22, 0.92)` with subtle blur.
