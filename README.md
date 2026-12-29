<p align="center">
  <img src="./docs/assets/logo_dark.svg#gh-dark-mode-only" width="76" alt="wrapup logo" />
  <img src="./docs/assets/logo_light.svg#gh-light-mode-only" width="76" alt="wrapup logo" />
</p>

<h1 align="center">wrapup</h1>

<p align="center">
  Independent flat monochrome UI component framework authored in .upx and compiled with uptrans for unified navigation, Docs panels, and interactive storyboards.
</p>

<p align="center">
  <a href="https://github.com/KennethanCeyer/wrapup/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/KennethanCeyer/wrapup/ci.yml?branch=main&style=flat&label=CI&labelColor=222222" alt="CI" /></a>
  <a href="https://github.com/KennethanCeyer/wrapup/releases"><img src="https://img.shields.io/github/v/release/KennethanCeyer/wrapup?style=flat&label=release&labelColor=222222&color=555555" alt="Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/KennethanCeyer/wrapup?style=flat&label=license&labelColor=222222&color=555555" alt="License" /></a>
  <a href="https://wrapup.uplang.dev/docs/testing-and-coverage"><img src="https://img.shields.io/badge/coverage-99.9%25-555555?style=flat&labelColor=222222" alt="Coverage 99.9%" /></a>
  <a href="https://wrapup.uplang.dev/storyboard"><img src="https://img.shields.io/badge/storyboard-37%20components-555555?style=flat&labelColor=222222" alt="Storyboard 37 components" /></a>
  <a href="https://uptrans.uplang.dev"><img src="https://img.shields.io/badge/built%20with-.upx%20%2B%20uptrans-555555?style=flat&labelColor=222222" alt="Built with .upx and uptrans" /></a>
</p>

<p align="center">
  <a href="https://wrapup.uplang.dev">Website</a> |
  <a href="https://wrapup.uplang.dev/storyboard">Storyboard</a> |
  <a href="https://wrapup.uplang.dev/docs/typography">Typography</a> |
  <a href="https://wrapup.uplang.dev/docs/color-palette">Color Palette</a> |
  <a href="https://wrapup.uplang.dev/docs/getting-started">Docs</a> |
  <a href="https://wrapup.uplang.dev/reference">Reference</a> |
  <a href="https://wrapup.uplang.dev/attribution">Attribution</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/storyboard_dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./docs/assets/storyboard_light.png">
    <img src="./docs/assets/storyboard_light.png" alt="wrapup interactive Storyboard preview" width="840">
  </picture>
</p>

The capture above shows the live `wrapup.uplang.dev` Interactive Storyboard rendering `SiteHeader` and the canonical full-width `DocsMegaPanel`, complete with viewport width switching, Light and Dark stage toggles, prop reference tables, accessibility rules, and per-component testing checklists.

## Quick Start

Install `wrapup` alongside React 18 or 19 in any `.upx` project bundled with `uptrans`:

```bash
npm install react react-dom
npm install https://github.com/KennethanCeyer/wrapup/releases/download/v0.2.25/wrapup-0.2.25.tgz
```

Load the flat monochrome stylesheet once in `src/main.upx` so `uptrans web bundle` merges design tokens and component rules automatically while keeping `src/ssr.upx` free of CSS imports:

```upx
import 'wrapup/styles.css'
import './styles/global.css'
import { createRoot } from 'react-dom/client'
import { App } from './App.upx'

const root = document.getElementById("root")
if root != null {
    createRoot(root).render(<App />)
}
```

Compose `SiteHeader`, `DocsLayout`, `SiteFooter`, `SearchModal`, and `ScrollToTop` in `src/App.upx`:

```upx
import { useState } from 'react'
import { SiteHeader, DocsLayout, SiteFooter, ScrollToTop } from 'wrapup'

export func App({ initialPath }) {
    const [route, setRoute] = useState(initialPath || "/")
    const [theme, setTheme] = useState("light")

    return <div>
        <SiteHeader
            brand={{ name: "mysite", badge: "v1.0", href: "/" }}
            navItems={[{ label: "Docs", href: "/docs", isDocs: true }]}
            docsChapters={CHAPTERS}
            route={route}
            navigate={setRoute}
            theme={theme}
            toggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        />
        <DocsLayout chapters={CHAPTERS} activeSlug="intro" navigate={setRoute} theme={theme} />
        <SiteFooter brandName="mysite" metaText="Apache-2.0" navigate={setRoute} />
        <ScrollToTop />
    </div>
}
```

Every component receives branding, routes, chapters, and runtime hooks strictly through props, with zero personal data or site-specific coupling inside the package.

## Unified Docs Panel Standard

`wrapup` standardizes documentation panel expansion on the `up` full-width header-anchored pattern via `SiteHeader` and `DocsMegaPanel`:

- Spans edge-to-edge directly beneath `<header class="site-header">` with `.docs-mega-inner` aligned to `1200px`.
- Opens immediately on pointer enter or keyboard focus (`aria-expanded="true"`), locks header auto-hide while open, dismisses immediately when hovering sibling navigation links, applies a 160 ms grace window on header leave, and closes cleanly on `Escape` or route change.
- Collapses gracefully on tablet and mobile into `.mobile-drawer` and `DocsLayout`'s `.docs-mobile-bar`.

Read the full specification in [docs/DOCS_PANEL_SPEC.md](./docs/DOCS_PANEL_SPEC.md).

## Component Catalog (37 Components & 10 Utilities)

| Category | Exports |
| --- | --- |
| Navigation & Shell | `SiteHeader`, `DocsMegaPanel`, `buildDocsMegaColumns`, `SiteFooter`, `PoweredByWrapup`, `AttributionGallery`, `Tabs`, `ThemeSwitcher`, `LanguageSwitcher`, `ScrollToTop` |
| Docs & Search | `DocsLayout`, `SearchModal`, `SearchInput`, `HeaderSearch`, `TableOfContents` |
| Content & Controls | `Accordion`, `CodeBlock`, `CopyButton`, `Callout`, `Checklist`, `MarkdownRenderer` |
| Media & Motion | `ImageLightbox`, `ThemeAsset`, `AsciiHeroCanvas`, `AnimatedRoles`, `ShowcaseMarquee`, `TermrecPlayer`, `resolveTermrecTheme` |
| App & Mobile UI | `BottomSheet`, `SegmentedControl`, `StatusBadge`, `StepSlider`, `StepLevelBars`, `AlertCard`, `LiveActivityFold`, `LiveRunIndicator`, `BottomNav`, `EmptyState`, `Toast`, `ActionButton`, `FileChip` |
| Runtime Utilities | `renderInline`, `generatePattern`, `hashPatternSeed`, `formatPlainSuperscriptText`, `renderSuperscriptText`, `normalizePath`, `parseRouteHash`, `isRouteActive`, `scrollToElementById`, `resolveInitialTheme`, `applyTheme`, `toggleThemeValue`, `cleanSearchText`, `makeSearchSnippet`, `buildDocsSearchIndex`, `scoreSearchEntry`, `runSearchQuery`, `highlightLine`, `highlightCode`, `ATTRIBUTION_SNIPPETS`, `getAttributionSnippet`, `formatDuration`, `DEFAULT_ERROR_MESSAGES`, `formatErrorMessage` |
| Build Verification (`wrapup/verify`) | `verifyNoLiteralEntities`, `findDoubleEscapedHtmlEntities`, `findLeakedJsEntities`, `formatEntityViolations`, CLI `wrapup-verify-entities <distDir>` |

Full prop-by-prop documentation is maintained in [docs/COMPONENTS.md](./docs/COMPONENTS.md) and interactively at [wrapup.uplang.dev/storyboard](https://wrapup.uplang.dev/storyboard).

<details>
<summary>Build and test from source (standalone up v0.5.15)</summary>

`wrapup` pins `up = "0.5.15"` under `[toolchain]` in [upkg.toml](./upkg.toml). Install the standalone `up v0.5.15` toolchain and `uptrans` binary (no Zig or external LLVM toolchain required):

```bash
curl -fsSL https://raw.githubusercontent.com/KennethanCeyer/up/v0.5.15/install.sh | UP_VERSION=0.5.15 sh
up version --verbose
uptrans check src && uptrans check website/src
npm run build
npm run test:coverage
npm run website:build
```

See [wrapup.uplang.dev/docs/testing-and-coverage](https://wrapup.uplang.dev/docs/testing-and-coverage) for test architecture and coverage reports.

</details>

## License and Footer Attribution Policy

`wrapup` is licensed under the Apache License 2.0 with a required footer attribution notice. Any website rendered with `wrapup` components or stylesheets must include a legible `Powered by @wrapup` link to `https://wrapup.uplang.dev` in its footer.

Using `<SiteFooter />` satisfies this requirement automatically. For custom footers, render `<PoweredByWrapup />` or copy any of the 8 ready-made formats (UPX, HTML, Markdown, SVG, plain text) from [ATTRIBUTION.md](./ATTRIBUTION.md) or [wrapup.uplang.dev/attribution](https://wrapup.uplang.dev/attribution).

See [LICENSE](./LICENSE) for the complete license text and attribution notice.
