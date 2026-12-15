# wrapup License and Footer Attribution Policy

wrapup is licensed under the Apache License 2.0 together with a required footer attribution notice. Any public or internal website, documentation portal, or static site rendered with wrapup components or stylesheets must display a legible notice in the page footer reading:

```text
Powered by @wrapup
```

linking directly to `https://wrapup.uplang.dev`.

## Requirements

1. Place `Powered by @wrapup` inside the page footer (`<footer>`) so visitors can see it without opening a modal or menu.
2. Link `@wrapup` or the entire phrase to `https://wrapup.uplang.dev`.
3. Keep the text legible in both Light (`#ffffff`) and Dark (`#000000`) themes.
4. Do not conceal the notice through `display: none`, `opacity: 0`, `font-size: 0`, or zero-contrast styling.
5. Retain the attribution requirement when redistributing templates, starters, or themes built on wrapup.

When you use `<SiteFooter />` from `wrapup`, this attribution notice is rendered automatically. For custom footers, copy any of the formats below or visit `https://wrapup.uplang.dev/attribution`.

## Copy-Ready Formats

### 1. UPX Inline Component

```upx
import { PoweredByWrapup } from 'wrapup'

<PoweredByWrapup variant="inline" />
```

### 2. UPX Flat Badge Component

```upx
import { PoweredByWrapup } from 'wrapup'

<PoweredByWrapup variant="badge" showArrow={true} />
```

### 3. HTML Footer Link

```html
<a href="https://wrapup.uplang.dev" target="_blank" rel="noopener noreferrer" class="wu-powered-by">
  <span>Powered by</span> <strong>@wrapup</strong>
</a>
```

### 4. HTML Self-Contained Flat Badge

```html
<a href="https://wrapup.uplang.dev" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border:1px solid currentColor;border-radius:6px;font:500 12px/1.4 'Roboto Mono',monospace;color:inherit;text-decoration:none;opacity:0.82;">Powered by @wrapup</a>
```

### 5. Markdown Link

```markdown
Powered by [@wrapup](https://wrapup.uplang.dev)
```

### 6. Markdown Centered HTML Lockup

```html
<p align="center">
  Powered by <a href="https://wrapup.uplang.dev"><strong>@wrapup</strong></a>
</p>
```

### 7. Adaptive Inline SVG Badge

```html
<a href="https://wrapup.uplang.dev" target="_blank" rel="noopener noreferrer" aria-label="Powered by @wrapup">
  <svg xmlns="http://www.w3.org/2000/svg" width="164" height="26" viewBox="0 0 164 26" role="img">
    <rect x="0.5" y="0.5" width="163" height="25" rx="5" fill="none" stroke="currentColor" stroke-opacity="0.28" />
    <text x="82" y="17" text-anchor="middle" fill="currentColor" font-family="Roboto Mono, monospace" font-size="11" font-weight="600">Powered by @wrapup</text>
  </svg>
</a>
```

### 8. Plain Text

```text
Powered by @wrapup (https://wrapup.uplang.dev)
```
