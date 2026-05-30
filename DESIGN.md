# CROSSOUL — Design System

> Source of truth for CROSSOUL's visual language. All tokens live in
> [`src/styles/kindred.css`](src/styles/kindred.css) under `:root`. This document explains
> *what* the system is and *why*, so new screens stay consistent.

---

## 1. Design Philosophy

CROSSOUL is a student-first social app that bridges campus life and local cafes. The
interface borrows Apple's system design language — **pure-black dark mode, system-white
light mode, SF Pro type, squircle radii, glass surfaces** — because students live on iOS
and Android and expect native-feeling polish.

**Core principles:**

1. **Monochrome base, intentional accent.** The UI is black/white/grey. Color appears
   only where it carries meaning (chat bubbles, semantic states, feature accents). This
   keeps the product from looking like a generic "AI-generated SaaS template."
2. **No decorative gradients.** Avatar fallbacks, covers, progress bars, and badges use
   solid tokens, never purple→pink→orange gradients. (See §9 — Anti-Patterns.)
3. **Content is the hero.** Posts, stamps, and people fill the screen. Chrome (header, nav)
   is glass and recedes; it disappears entirely inside a chat thread.
4. **Editorial, not flashy.** Bebas Neue display type and a polaroid/sticker aesthetic for
   meme stamps give the brand a hand-made, zine-like character instead of corporate gloss.
5. **Touch-native.** Every interactive target ≥ 44×44px. Safe-area aware. Reduced-motion
   respected globally.

---

## 2. Color System

Tokens are CSS custom properties. Dark is the default; light is applied via
`prefers-color-scheme` or an explicit `data-theme="light"` override. **Always reference the
variable, never a raw hex**, so both themes stay correct.

### Backgrounds

| Token | Dark | Light | Use |
|-------|------|-------|-----|
| `--bg` | `#000000` | `#FFFFFF` | App canvas |
| `--bg-1` | `#0A0A0A` | `#F2F2F7` | Raised surface / page |
| `--bg-2` | `#1C1C1E` | `#FFFFFF` | Cards, inputs |
| `--bg-3` | `#2C2C2E` | `#E5E5EA` | Hover, chips, fills |
| `--bg-4` | `#3A3A3C` | `#D1D1D6` | Strongest fill |

### Text

| Token | Dark | Light | Use |
|-------|------|-------|-----|
| `--text-1` | `#FFFFFF` | `#000000` | Primary text, also doubles as the monochrome accent fill |
| `--text-2` | `rgba(235,235,245,.6)` | `rgba(60,60,67,.6)` | Secondary |
| `--text-3` | `…,.3` | `…,.3` | Tertiary / muted |
| `--text-4` | `…,.18` | `…,.18` | Faintest / disabled |

### Separators

`--sep` (strong, ~0.65/0.29) · `--sep-2` (hairline, ~0.36/0.18). Borders must use these so
they stay visible in both themes.

### Glass surfaces

`--glass-nav`, `--glass-card`, `--glass-modal`, `--glass-border`, `--glass-border-2`.
Every glass element pairs `backdrop-filter: blur(...)` with a **solid base color** so it
stays opaque if blur is unsupported (notably older iOS WebView).

### Accent — monochromatic

| Token | Dark | Light |
|-------|------|-------|
| `--accent` | `#FFFFFF` | `#000000` |
| `--accent-fg` | `#000000` | `#FFFFFF` |
| `--accent-2` | `rgba(255,255,255,.08)` | `rgba(0,0,0,.06)` |
| `--accent-3` | `rgba(255,255,255,.12)` | `rgba(0,0,0,.10)` |

The primary CTA is `background: var(--text-1); color: var(--bg-1)` — a high-contrast
black-on-white (or white-on-black) pill. No gradient buttons.

### Chat bubbles (contrast-locked)

`--chat-out` `#2563EB` / `--chat-out-fg` `#FFFFFF` (sent) · `--chat-in` `#1C1C1E` (dark) /
`#E9E9EB` (light), `--chat-in-fg` accordingly. These are fixed across themes so legibility
never breaks.

### Semantic + feature accents

Used sparingly, for meaning only:

| Token | Hex | Meaning |
|-------|-----|---------|
| `--green` | `#30D158` | Success |
| `--red` | `#FF453A` | Error / destructive |
| `--accent-campus` | `#2563EB` | Campus feed |
| `--accent-bridge` | `#16A34A` | Cafe / "bridge" |
| `--accent-poll` | `#7C3AED` | Polls |
| `--accent-capsule` | `#F59E0B` | Time capsules |
| `--accent-confession` | `#EF4444` | Confessions |
| `--accent-warm` | `#E11D48` | Highlights |

These are point accents (an icon tint, an active-mode badge) — **never large fills or
gradients.**

### Avatar fallback palette (ink)

When a user has no photo, fall back to a solid color hashed from their username — an
"ink" palette, not gradients:

```
#1F2937  #374151  #0F172A  #1E293B  #27272A  #3F3F46  #1C1917  #292524
```

Profile / modal avatar fallbacks use `var(--text-1)` solid with `var(--bg-1)` initials.

---

## 3. Typography

```
--font: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text",
        "Helvetica Neue", system-ui, ..., sans-serif;
--emoji-font: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", ...;
```

- **Body / UI:** SF Pro (system stack). Free, native, fast.
- **Display / headlines / stamp labels:** **Bebas Neue** (Google Fonts, ~6kb subset,
  `@import` at top of kindred.css). Tall condensed caps — gives the brand its zine/poster
  voice.
- **Emoji:** rendered via `TelegramEmoji` component for cross-platform consistency
  (`--emoji-font` is the CSS fallback).
- Letter-spacing tokens (`--tracking*`) are all `0` — SF Pro is already optically spaced.
- Body line-height ≥ 1.5. Profile/post body text uses 1.55.

---

## 4. Radius (squircle scale)

| Token | Value | Use |
|-------|-------|-----|
| `--r-xs` | 8px | Tiny chips, icons backgrounds |
| `--r-sm` | 12px | Small controls |
| `--r` | 16px | Default |
| `--r-lg` | 20px | Cards, inputs |
| `--r-xl` | 28px | Hero blocks, modals, bottom sheets |
| `--r-pill` | 100px | Pills, tabs, FABs, avatars |

---

## 5. Shadows

| Token | Dark | Light |
|-------|------|-------|
| `--shadow-sm` | `0 2px 8px rgba(0,0,0,.55)` | `…,.07` |
| `--shadow` | `0 8px 24px rgba(0,0,0,.65)` | `…,.10` |
| `--shadow-lg` | `0 20px 48px rgba(0,0,0,.75)` | `…,.12` |

Floating avatar (profile) uses a custom dual shadow to pop above the cover:
`0 12px 32px rgba(0,0,0,.28), 0 4px 12px rgba(0,0,0,.18)`.

---

## 6. Motion

```
--ease-out: cubic-bezier(0.4,0,0.2,1);
--t-fast:   200ms …;   --t: 250ms …;   --t-slow: 360ms …;
```

- Micro-interactions: 150–300ms.
- Animate `transform` / `opacity` only (never width/height/top).
- `button:active` scales to `0.96`.
- Framer Motion drives page/sheet transitions.
- **`prefers-reduced-motion: reduce` is honored globally** in kindred.css — durations
  collapse to ~0. Don't add motion that ignores this.
- Sheets enter from bottom (`y: '100%' → 0`). Modals scale `0.96 → 1`.

---

## 7. Layout & Component Patterns

- **Page max-width:** content columns cap at ~680px (profile) / 1100px (desktop shell).
- **Glass header:** 52px tall, `position: sticky; top: 0`, `var(--glass-nav)` + blur,
  hairline bottom border. Carries class `app-shell-header`.
- **Bottom tab bar (mobile):** floating liquid-glass pill, `bottom: calc(1rem +
  env(safe-area-inset-bottom))`, `left/right: 1rem`, `border-radius: 28px`, 5 tabs
  (Feed / Circles / Places / Chats / Profile). Class `bottom-tab-bar`.
- **Stat strips / grids:** 1px-gap grid over `--sep-2` background for hairline dividers.
- **Tabs:** pill row, active tab = `var(--text-1)` fill + `var(--bg-1)` text.
- **Empty states:** dashed `--sep-2` border, centered Lucide icon, title + hint.
- **Meme stamps (ChatStampCard):** polaroid white frame + meme image in true color +
  bottom shade for legibility + grain + holographic shimmer + Bebas Neue label + serial
  footer (`CROSSOUL · NO. 042`) + slight sticker tilt.
- **Icons:** Lucide only. Consistent sizes (13–18px in UI, 22px in tab bar). **Never
  emojis as UI icons.**

---

## 8. Accessibility & Touch

- **Touch targets ≥ 44×44px** — buttons, pills, tabs, modal close, icon buttons.
- **Touch spacing ≥ 8px** between adjacent targets.
- **Focus rings:** global `:focus-visible` outline (`2px solid var(--text-1)`, offset 3px)
  in kindred.css. Inputs get a `--sep` outline.
- **Contrast:** body text ≥ 4.5:1 in both themes (tokens are tuned for this).
- **Icon-only buttons** require `aria-label`.
- **Images** that are meaningful get alt text; decorative avatars use `alt=""`.
- Color is never the only signal (badges carry text, icons carry labels).

---

## 9. Anti-Patterns (do NOT do)

- ❌ Purple→pink→orange (or any multi-stop) decorative gradients on covers, avatars,
  progress bars, badges. Use solid tokens. This is the #1 "AI slop" tell.
- ❌ Raw hex in components — always `var(--token)`.
- ❌ Emojis as UI icons (cheapens the look). Use Lucide SVG.
- ❌ Hover states that scale and shift layout. Use color/opacity transitions.
- ❌ Glass elements with too-low opacity in light mode (invisible). Keep solid base.
- ❌ Touch targets under 44px.
- ❌ Animations that ignore `prefers-reduced-motion`.

---

## 10. Platform Notes (Capacitor iOS / Android)

- **Viewport:** `viewport-fit=cover` in `index.html` so `env(safe-area-inset-*)` works.
- **Safe area:** tab bar, chat input, modals pad with `env(safe-area-inset-bottom)`.
- **Chat thread fullscreen:** when a thread is open, `body.chat-thread-open` hides both
  header and tab bar via `display: none !important`. The chats view wrapper must **not**
  apply a CSS `transform` (it creates a containing block that breaks `position: fixed`
  overlays on iOS — keep it opacity-only).
- **`--vh`:** real viewport height set from `visualViewport.height` in `main.tsx`; use
  `calc(var(--vh,1vh) * 100)` for fullscreen heights instead of `100vh`.
- **Keyboard:** `body.keyboard-open` hides the bottom tab bar.
- **iOS deployment target:** 15.0 (Capacitor 8 minimum). Set in Podfile +
  `project.pbxproj`.

---

## 11. Token Reference

All tokens are defined once in [`src/styles/kindred.css`](src/styles/kindred.css). When
adding a screen: pull from the tables above, never invent a new color or radius. If a new
token is genuinely needed, add it to `:root` (and the light overrides) — never inline it.
