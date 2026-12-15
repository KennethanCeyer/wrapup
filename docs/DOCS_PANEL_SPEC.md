# Canonical Docs Mega-Panel Specification

This document specifies the unified header documentation panel behavior implemented by `SiteHeader` and `DocsMegaPanel` in `wrapup`. It standardizes documentation expansion across `up`, `upx`, `uptrans`, `uplift`, `upkg`, `upkit`, `upterm`, `upped`, `upcom`, `termrec`, `coffee-bun`, and any other portal using `wrapup`.

## Geometry

- `.docs-mega-panel` is mounted as a direct child of `<header class="site-header">` with `position: absolute; top: 100%; left: 0; right: 0; z-index: 45;`.
- The surface spans the full viewport width with `background-color: var(--bg-canvas)`, `border-top: 1px solid var(--border-subtle)`, and `border-bottom: 1px solid var(--border-strong)`.
- `.docs-mega-inner` centers content to `max-width: var(--max-width)` (`1200px`) and selects a column template automatically:
  - 3 columns with wide lead column (`minmax(0, 1.9fr) minmax(0, 1fr) minmax(0, 1fr)`) when the first group has 4 or more chapters and there are at least 2 groups.
  - 3 balanced columns (`.cols-3-even`) when 3 groups have fewer than 4 lead items.
  - 2 columns (`.cols-2`) when exactly 2 groups exist.
  - 1 column (`.cols-1`) for single-group portals.
- Floating centered popovers (`.nav-mega-panel` with `transform: translateX(-50%)`) are retired so every portal shares the exact same edge-to-edge expansion geometry.

## Interaction State Machine

1. **Open**: Entering `.nav-docs-trigger` with a pointer or focusing its link cancels any pending close timer and opens `DocsMegaPanel` immediately (`aria-expanded="true"`).
2. **Scroll Lock**: Header auto-hide evaluates `hidden && !docsOpen`, keeping the header pinned while the panel is open.
3. **Sibling Hover Dismissal**: Entering any sibling navigation link closes `DocsMegaPanel` immediately.
4. **Graceful Leave**: Leaving `<header>` or moving keyboard focus outside `headerRef` schedules a 160 ms close timer so diagonal mouse travel into a chapter column never causes flicker.
5. **Deterministic Close**: Pressing `Escape`, clicking a chapter link, or changing `route` clears any queued timer and closes the panel immediately.

## Responsive Behavior

- At `max-width: 1024px`, `.docs-mega-inner` collapses smoothly to 2 columns.
- At `max-width: 768px`, desktop `.nav-links` and `.docs-mega-panel` hide while `SiteHeader` provides `.mobile-drawer` with a 2 column `.mobile-docs-sub` grid and `DocsLayout` displays `.docs-mobile-bar` above the article.
