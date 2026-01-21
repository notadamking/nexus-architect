# UI Design System Specification

The UI uses Tailwind CSS v4 with custom design tokens for a dark, atmospheric interface.

**Location:** `apps/ui/src/styles/global.css`

---

## Color Palette

### Base Colors (Dark Theme)

8-point progression from darkest to lightest:

| Token | Value | Usage |
|-------|-------|-------|
| `--color-bg-base` | `#06080c` | Darkest background |
| `--color-bg-primary` | `#0a0d12` | Primary background |
| `--color-bg-secondary` | `#0f1318` | Secondary background |
| `--color-bg-tertiary` | `#151a21` | Tertiary/input background |
| `--color-bg-elevated` | `#1c222b` | Elevated surfaces |
| `--color-bg-hover` | `#242c38` | Hover states |
| `--color-bg-active` | `#2d3748` | Active/pressed states |

### Accent (Electric Cyan)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-accent` | `#06b6d4` | Primary action |
| `--color-accent-light` | `#22d3ee` | Hover/highlight |
| `--color-accent-dark` | `#0891b2` | Pressed state |
| `--color-accent-muted` | `#155e75` | Subtle accent |
| `--color-accent-glow` | `rgba(6, 182, 212, 0.25)` | Glow effects |

### Semantic Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-success` | `#34d399` | Running, completed |
| `--color-warning` | `#fbbf24` | Unsaved, caution |
| `--color-error` | `#f87171` | Error, failure |
| `--color-info` | `#38bdf8` | Information |
| `--color-violet` | `#a78bfa` | Planner, secondary |

### Text Hierarchy

| Token | Value | Usage |
|-------|-------|-------|
| `--color-text-primary` | `#f8fafc` | Headings, main content |
| `--color-text-secondary` | `#94a3b8` | Secondary labels |
| `--color-text-tertiary` | `#64748b` | Muted text |
| `--color-text-muted` | `#475569` | Placeholder, disabled |

### Borders

| Token | Value | Usage |
|-------|-------|-------|
| `--color-border` | `rgba(148, 163, 184, 0.1)` | Regular borders |
| `--color-border-subtle` | `rgba(148, 163, 184, 0.06)` | Subtle dividers |
| `--color-border-strong` | `rgba(148, 163, 184, 0.16)` | Emphasized borders |

---

## Typography

### Fonts

| Type | Font | Weights |
|------|------|---------|
| Display/UI | Outfit | 300-800 |
| Monospace | JetBrains Mono | 400-600 |

### Size Scale

| Class | Size |
|-------|------|
| `text-2xs` | 10px |
| `text-xs` | 11px |
| `text-sm` | 13px |
| `text-base` | 14px |
| `text-md` | 15px |
| `text-lg` | 17px |
| `text-xl` | 20px |
| `text-2xl` | 24px |
| `text-3xl` | 30px |

### Line Heights

`1.25` (snug) to `1.625` (relaxed)

---

## Spacing

**Base Unit:** `--spacing: 0.25rem = 4px`

8-point grid system:
- `p-1` = 4px
- `p-2` = 8px
- `p-4` = 16px
- `p-5` = 20px
- `p-6` = 24px

---

## Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-xs` | 4px | Small elements |
| `--radius-sm` | 6px | Buttons, inputs |
| `--radius-md` | 8px | Cards |
| `--radius-lg` | 12px | Panels |
| `--radius-xl` | 16px | Large containers |
| `--radius-2xl` | 24px | Modals |
| `--radius-full` | 9999px | Badges, pills |

---

## Shadows

Deep, atmospheric shadows for dark theme:

| Token | Value |
|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.4)` |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.3)` |
| `--shadow-lg` | `0 10px 25px rgba(0,0,0,0.4)` |
| `--shadow-glow` | `0 0 20px var(--color-accent-glow)` |

---

## Animations

### Keyframes

| Name | Duration | Description |
|------|----------|-------------|
| `fadeIn` | 200ms | Opacity only |
| `fadeInUp` | 300ms | Opacity + slide 8px |
| `slideUp` | 200ms | Translation only |
| `slideDown` | 200ms | Translation only |
| `scaleIn` | 300ms | Scale from 0.96 |
| `pulse` | 2.5s | Opacity pulse |
| `shimmer` | - | Background shift |
| `glow` | 2s | Box shadow breathing |

### Animation Classes

```css
.animate-fade-in      /* 200ms fade */
.animate-fade-in-up   /* 300ms fade + slide */
.animate-scale-in     /* 300ms scale, bounce easing */
.animate-pulse-slow   /* 2.5s infinite pulse */
.animate-glow         /* 2s infinite glow */
```

---

## Component Styles

### Card

```css
.card {
  background: rgba(12, 16, 22, 0.85);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 12px;
  box-shadow: var(--shadow-lg);
}
```

### Button Variants

| Variant | Style |
|---------|-------|
| Primary | Cyan accent, glow on hover |
| Secondary | Bordered, hover background |
| Ghost | Transparent, text only |
| Danger | Red/error color |

### Input

```css
.input {
  background: var(--color-bg-tertiary);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
}

.input:focus {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 2px var(--color-accent-glow);
}
```

### Badge

```css
.badge {
  font-size: 11px;
  text-transform: uppercase;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--radius-full);
}
```

Variants: `accent`, `success`, `warning`, `error`, `info`

---

## Special Effects

### Gradient Text

```css
.gradient-text {
  background: linear-gradient(135deg, var(--color-accent-light), var(--color-accent));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
```

### Glow Border

```css
.glow-border::after {
  background: radial-gradient(... var(--color-accent) ...);
  filter: blur(8px);
}
```

### Status Indicator

Pulsing dot with animated ring for active states.

---

## Z-Index Scale

| Token | Value | Usage |
|-------|-------|-------|
| `--z-base` | 0 | Default |
| `--z-elevated` | 10 | Elevated content |
| `--z-dropdown` | 100 | Dropdowns, popovers |
| `--z-sticky` | 200 | Sticky headers |
| `--z-overlay` | 500 | Overlays, backdrops |
| `--z-modal` | 1000 | Modals |
| `--z-toast` | 2000 | Toasts, notifications |

---

## Layout Constants

| Element | Width |
|---------|-------|
| Left Panel Tab Strip | 72px |
| Left Panel Content | 280-560px (resizable) |
| Right Sidebar | 360px |
| Bottom Timeline | 150px (collapsed height) |

---

## Source Files

| File | Description |
|------|-------------|
| `apps/ui/src/styles/global.css` | Design tokens and base styles |
| `apps/ui/tailwind.config.js` | Tailwind configuration |
| `apps/ui/postcss.config.js` | PostCSS configuration |
