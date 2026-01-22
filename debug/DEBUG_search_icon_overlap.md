# Debug: Search Icon Overlapping Placeholder Text

## Problem Statement

In the Tasks toolbar, the search icon overlaps with the placeholder text "Search tasks...". The icon should be positioned to the left of the text with proper spacing.

## Expected Behavior

The search icon should appear to the left of the input with adequate padding so the placeholder text starts after the icon.

## Actual Behavior

The search icon visually overlaps with the "S" in "Search tasks...".

## Environment

- Date: 2026-01-21
- Relevant files: apps/ui/src/components/tasks/TasksToolbar.tsx, apps/ui/src/global.css
- Browser: Chrome

## Key Context

### Relevant Code

```tsx
// File: apps/ui/src/components/tasks/TasksToolbar.tsx (lines 113-130)
{/* Search */}
<div className="relative flex-1 max-w-sm">
  <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
  <input
    type="text"
    placeholder="Search tasks..."
    value={filters.searchQuery}
    onChange={(e) => setTasksFilters({ searchQuery: e.target.value })}
    className="w-full pl-[40px] pr-4 py-2.5 bg-bg-tertiary border border-border-subtle rounded-xl text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 outline-none transition-all"
  />
</div>
```

### CSS Context

```css
/* From global.css - custom spacing and padding overrides */
--spacing: 0.25rem; /* 4px base unit */

/* Custom padding utilities (only defined up to pl-6) */
.pl-0 { padding-left: 0; }
.pl-1 { padding-left: calc(var(--spacing) * 1); } /* 4px */
.pl-2 { padding-left: calc(var(--spacing) * 2); } /* 8px */
.pl-3 { padding-left: calc(var(--spacing) * 3); } /* 12px */
.pl-4 { padding-left: calc(var(--spacing) * 4); } /* 16px */
.pl-5 { padding-left: calc(var(--spacing) * 5); } /* 20px */
.pl-6 { padding-left: calc(var(--spacing) * 6); } /* 24px */
/* pl-10, pl-11, pl-12 are NOT defined! */
```

### Calculations

- Icon positioned at `left-4` = 16px from left edge
- Icon size = 14px
- Icon occupies roughly 16px to 30px from left
- Need padding of at least ~36-40px to clear icon with spacing

## Root Cause Hypotheses

1. Custom CSS utilities override Tailwind's generated utilities - padding classes above pl-6 don't exist
2. Arbitrary value syntax `pl-[40px]` may not be working due to CSS specificity or config issues
3. Tailwind v4 arbitrary value syntax might need different format

---

## Attempt Log

### Attempt 1: Increase padding from pl-10 to pl-11

**Hypothesis**: pl-10 wasn't enough padding
**Changes Made**:
- TasksToolbar.tsx: Changed `pl-10` to `pl-11`

**Testing Method**: User screenshot
**Result**: Failed
**Observations**: Icon still overlapping
**Next Steps**: Try pl-12

---

### Attempt 2: Increase padding to pl-12

**Hypothesis**: pl-11 wasn't enough padding
**Changes Made**:
- TasksToolbar.tsx: Changed `pl-11` to `pl-12`

**Testing Method**: User screenshot
**Result**: Failed
**Observations**: Still not working. User said "Something is wrong with the classes you've chosen"
**Next Steps**: Investigate CSS setup

---

### Attempt 3: Use arbitrary value pl-[40px]

**Hypothesis**: Custom padding utilities only go up to pl-6, so pl-12 doesn't exist. Arbitrary values should bypass this.
**Changes Made**:
- TasksToolbar.tsx: Changed `pl-12` to `pl-[40px]`

**Testing Method**: Claude in Chrome - JavaScript inspection
**Result**: Failed
**Observations**:
- Computed padding-left is still `14px`, not `40px`
- Class `pl-[40px]` is in the element's className but no CSS rule is generated for it
- Only `.pl-0` through `.pl-6` exist in the stylesheet
- Tailwind v4 arbitrary values are NOT being generated
- Global rule `input, textarea, select { padding: 10px 14px; }` (line 511 of global.css) is winning
**Next Steps**: Use inline style to override

---

### Attempt 4: Use inline style

**Hypothesis**: Since Tailwind arbitrary values aren't being generated, use inline style to override global input padding
**Changes Made**:
- TasksToolbar.tsx: Add `style={{ paddingLeft: '40px' }}` to input, removed non-working `pl-[40px]` class

**Testing Method**: Claude in Chrome - visual verification after page reload
**Result**: Success
**Observations**: Search icon now has proper spacing from placeholder text

---

## Solution

**Root Cause**: Three compounding issues:
1. Global CSS rule `input, textarea, select { padding: 10px 14px; }` sets padding-left to 14px on all inputs
2. Custom Tailwind utilities only define `pl-0` through `pl-6` (max 24px)
3. Tailwind v4 arbitrary values like `pl-[40px]` are NOT being generated/compiled

**Fix**: Use inline style `style={{ paddingLeft: '40px' }}` to override the global input padding. This has highest specificity and works reliably.

**Related**: Other inputs in the codebase may have similar issues if they need custom padding. Consider either:
- Adding more padding utilities to the custom CSS
- Fixing the Tailwind v4 configuration to generate arbitrary values
- Removing the global input padding rule and letting components define their own
