# wrapup Component and Utility Guide

Every symbol listed below is authored in `.upx`, compiled to standard ESM via `uptrans emit-js`, stripped of personal data, and verified by automated tests at 99.9%+ statement/line coverage and 100% function coverage.

## Navigation and Shell Components

### SiteHeader
Sticky 64px top bar providing brand rendering (`logoNode` or `logoSrc`), primary navigation, canonical full-width `DocsMegaPanel`, `Cmd+K` / `Ctrl+K` search trigger, optional `LanguageSwitcher`, repository shortcut, `ThemeSwitcher`, scroll auto-hide, and full-screen mobile drawer.

- Required props: none (all optional with clean defaults).
- Key props: `brand`, `navItems`, `docsChapters`, `docsGroups`, `docsColumns`, `docsBasePath`, `defaultDocSlug`, `extraDocsLinks`, `route`, `navigate`, `theme`, `toggleTheme`, `onOpenSearch`, `repoUrl`, `lang`, `languages`, `onSwitchLanguage`, `extraSlot`, `mobileExtraLinks`, `autoHide`.

### DocsMegaPanel & buildDocsMegaColumns
Standalone full-width header-anchored Docs panel. `buildDocsMegaColumns(chapters, groups, docsBasePath, extraLinks)` converts flat chapter metadata into structured column definitions automatically.

- Key props: `open`, `columns`, `activeSlug`, `activeRoute`, `onSelect`, `onMouseEnter`, `onMouseLeave`, `onFocus`, `onBlur`, `ariaLabel`.

### SiteFooter
Unified page footer supporting brand metadata, copyright copy, internal and external text links, social Remix icon links, an Ecosystem directory row, and the mandatory `Powered by @wrapup` notice.

- Key props: `brandName`, `metaText`, `copyright`, `links`, `socialLinks`, `ecosystemSites`, `ecosystemLabel`, `navigate`, `attributionVariant`, `showAttributionArrow`.

### PoweredByWrapup
Official attribution lockup linking to `https://wrapup.uplang.dev`.

- Variants: `inline` (default), `badge`, `pill`, `block`, `minimal`.
- Key props: `variant`, `showArrow`, `href`, `prefix`, `handle`, `className`.

### AttributionGallery
Interactive tabbed showcase of all 8 official copyable `Powered by @wrapup` formats (UPX Component, UPX Badge, HTML Link, HTML Flat Badge, Markdown Link, Markdown HTML Lockup, Inline SVG Badge, Plain Text).

- Key props: `defaultFormatId`, `className`.

### Tabs
Flat monochrome bottom-underline tab bar with full WAI-ARIA `tablist`/`tab` roles and `ArrowRight`, `ArrowLeft`, `Home`, and `End` keyboard navigation.

- Key props: `tabs`, `activeId`, `onChange`, `ariaLabel`, `className`.

### ThemeSwitcher
Accessible Light/Dark theme toggle button supporting `line` and `fill` Remix Icon styles.

- Key props: `theme`, `toggleTheme`, `iconStyle`, `className`, `ariaLabel`.

### LanguageSwitcher
Accessible dropdown locale selector supporting string arrays or `{ code, label }` objects, outside-click dismissal, and `Escape` close.

- Key props: `lang`, `languages`, `onSwitchLanguage`, `className`.

### ScrollToTop
Fixed circular button that appears once `window.scrollY` passes `threshold` (default `360`).

- Key props: `threshold`, `className`, `ariaLabel`.

## Documentation and Search Components

### DocsLayout
Unified 3 column documentation workspace (sticky filterable sidebar, fluid article column, sticky scroll-spy right ToC) plus mobile collapsible chapter bar, GitHub Edit/Issue contribution links, and Previous/Next chapter pagination.

- Key props: `chapters`, `groups`, `activeSlug`, `docsBasePath`, `navigate`, `theme`, `onExecuteCode`, `onOpenPlayground`, `renderWidget`, `sidebarFooter`, `editUrl`, `issueUrl`, `filterPlaceholder`.

### SearchModal
Keyboard-accessible modal (`Cmd+K`, `Ctrl+K`, `/`) backed by weighted multi-token search scoring, focused excerpts, `ArrowUp`/`ArrowDown`/`Enter`/`Escape` handling, backdrop click dismissal, and body scroll lock.

- Key props: `open`, `onClose`, `items`, `navigate`, `onSelectItem`, `placeholder`, `emptyHint`, `ariaLabel`.

### SearchInput
Controlled inline search field that swaps its magnifying glass icon for an accessible Clear button whenever `value` is non-empty.

- Key props: `value`, `onChange`, `placeholder`, `ariaLabel`, `className`.

### HeaderSearch
Expandable inline search form for compact header slots with automatic focus and empty-blur collapse.

- Key props: `placeholder`, `onSubmitQuery`, `className`.

### TableOfContents
Proportional vertical outline with continuous reading progress bar, automatic H3 collapse when heading count exceeds `maxH3Threshold` (default `12`), and header-compensated smooth scrolling.

- Key props: `headings`, `endElementId`, `maxH3Threshold`, `className`.

## Content and Editorial Components

### Accordion
Flat monochrome grid-animated expandable list supporting single-open or `allowMultiple` modes, inline markdown rendering, icons, metadata tags, bullet lists, and Show More navigation links.

- Key props: `items`, `defaultOpenIndex`, `allowMultiple`, `navigate`, `className`.

### CodeBlock
Syntax-highlighted code display with integrated `CopyButton`, optional `actionLabel`/`onAction`, and decoupled async `runnable` + `onExecute` runner with race-safe output pane.

- Key props: `code`, `title`, `lang`, `runnable`, `onExecute`, `actionLabel`, `onAction`, `className`.

### CopyButton
Standalone accessible clipboard button with icon confirmation and automatic timer cleanup.

- Key props: `text`, `showText`, `label`, `copiedLabel`, `resetMs`, `onCopy`, `className`.

### Callout
Restrained monochrome alert/note panel supporting `info`, `note`, `tip`, `warning`, and `danger` tones.

- Key props: `tone`, `title`, `body`, `href`, `linkLabel`, `navigate`, `children`, `className`.

### Checklist
Structured checklist with Remix checkbox icons supporting safe inline markdown or trusted `allowHtml`.

- Key props: `items`, `allowHtml`, `navigate`, `className`.

### MarkdownRenderer
Structured editorial block renderer handling `html`, `code`, `checklist`, `accordion`, `callout`, `page-preview`, `youtube`, `pdf`, and `audio` blocks plus desktop hover footnote tooltips and mobile footnote modals.

- Key props: `blocks`, `previewData`, `navigate`, `allowHtmlChecklist`, `className`.

## Media and Motion Components

### ImageLightbox
Full-viewport image zoom dialog with `Escape`, close button, and backdrop dismissal.

- Key props: `item` (`{ src, alt, caption }`), `onClose`.

### ThemeAsset
Dual Light/Dark image container switched purely via `html[data-theme]` CSS rules for zero hydration flicker.

- Key props: `lightSrc`, `darkSrc`, `alt`, `loading`, `className`.

### AsciiHeroCanvas
Pointer-reactive monochrome ASCII density canvas with HiDPI scaling and `prefers-reduced-motion: reduce` support.

- Key props: `theme`, `glyphs`, `cellSize`, `className`.

### AnimatedRoles
Character-staggered rotating role text display.

- Key props: `roles`, `displayInterval`, `initialRestInterval`, `className`.

### ShowcaseMarquee
Opposite-theme dual-row counter-scrolling interactive project gallery with Previous/Pause/Next buttons and pointer drag-to-scrub.

- Key props: `projects`, `theme`, `id`, `eyebrow`, `title`, `lead`, `hint`, `className`.

### TermrecPlayer & resolveTermrecTheme
Adaptive wrapper around `@kennethanceyer/termrec-player` synchronizing live `html[data-theme]` mutations through `MutationObserver`.

- Key props: `cast`, `mountPlayer`, `title`, `autoplay`, `loop`, `themeOverride`, `className`.

## App & Mobile UI Components

### BottomSheet
Accessible flat monochrome slide-up / modal sheet dialog with backdrop dismissal, Escape key close, safe-area inset bottom padding, and optional header actions & footer slots.

- Key props: `open`, `onClose`, `title`, `ariaLabel`, `closeLabel`, `headerActions`, `footer`, `maxWidth`, `className`, `panelClassName`, `testId`.

### SegmentedControl
Mutually exclusive flat monochrome option selector supporting string or `{ value, label, icon?, disabled? }` options, `sm`/`md` sizing, `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation, and optional `onTapFeedback`.

- Key props: `options`, `value`, `onChange`, `ariaLabel`, `size`, `fullWidth`, `onTapFeedback`, `className`.

### StatusBadge
Flat monochrome status pill and animated/static indicator dot supporting `neutral`, `online`, `running`, `completed`, `warning`, `failed`, `cancelled`, and `locked` tones.

- Key props: `tone`, `label`, `dot`, `pulse`, `mono`, `icon`, `ariaLabel`, `className`, `testId`.

### StepSlider & StepLevelBars
Generalized discrete stepped range slider with tick marks, animated monochrome cursor, live description readout, compact mode, Escape close, haptic/touch overlay hooks, and `StepLevelBars` mini level indicator.

- Key props (`StepSlider`): `options`, `value`, `onChange`, `label`, `ariaLabel`, `compact`, `onClose`, `closeLabel`, `onStepFeedback`, `onDragStart`, `onDragEnd`, `touchOverlay`, `className`, `testId`.
- Key props (`StepLevelBars`): `value`, `options`, `bars`, `className`.

### AlertCard
Full-width flat monochrome alert/error card with automatic nested JSON/HTTP error unwrapping via `formatErrorMessage()`, collapsible monospace details panel, and optional retry action.

- Key props: `tone`, `summary`, `detail`, `rawError`, `errorMessages`, `detailsLabel`, `hideLabel`, `onRetry`, `retryLabel`, `retrying`, `defaultExpanded`, `className`, `testId`, `detailTestId`.

### LiveActivityFold & LiveRunIndicator
Real-time 3-dot pulsing execution indicator with phase text and tabular elapsed timer paired with a collapsible step timeline supporting expandable command/output logs, file path links, and command copy callbacks.

- Key props (`LiveRunIndicator`): `status`, `startedAt`, `phase`, `queuedLabel`, `className`, `testId`.
- Key props (`LiveActivityFold`): `status`, `startedAt`, `completedAt`, `phase`, `label`, `steps`, `defaultOpen`, `onOpenPath`, `onCopyCommand`, `onToggleFeedback`, `className`, `testId`.

### BottomNav
Safe-area-aware mobile/PWA bottom tab navigation bar with Remix icons, active icon swaps, numeric badges, and tap feedback hook.

- Key props: `items`, `activeId`, `onChange`, `ariaLabel`, `onTapFeedback`, `className`.

### EmptyState
Flat monochrome zero-state view with Remix icon, heading, subtitle, optional primary CTA button, and hairline-divided starter prompt actions.

- Key props: `icon`, `title`, `subtitle`, `action`, `starters`, `compact`, `className`, `testId`, `children`.

### Toast
Accessible floating pill toast notification with `neutral` and `danger` tones, optional inline action button, close button, and automatic timer cleanup.

- Key props: `message`, `visible`, `tone`, `icon`, `actionLabel`, `onAction`, `onDismiss`, `durationMs`, `className`, `testId`.

### ActionButton
Unified flat monochrome button primitive covering `primary`, `secondary`, `ghost`, `icon`, `pill`, and `danger` variants with `aria-busy` spinner state and haptic hook.

- Key props: `variant`, `size`, `icon`, `active`, `loading`, `disabled`, `type`, `ariaLabel`, `ariaPressed`, `title`, `onClick`, `onTapFeedback`, `className`, `style`, `testId`.

### FileChip
Clickable flat monochrome monospace file reference pill with automatic image/audio/video/text/code Remix icon detection and overflow truncation.

- Key props: `path`, `label`, `icon`, `onClick`, `href`, `className`, `testId`.

## Runtime Utilities (13 Modules)

| Module | Exports | Purpose |
| --- | --- | --- |
| `utils/focus` | `FOCUSABLE_SELECTOR`, `getFocusableElements`, `focusFirstElement`, `trapFocusKeyDown`, `rovingIndex`, `computeCollisionPosition` | WAI-ARIA focus trapping, roving tabindex, and floating collision math |
| `utils/inlineMarkdown` | `renderInline`, `isSafeUrl` | Inline code, bold text, URL scheme safety guard, and internal/external links |
| `utils/pattern` | `generatePattern`, `hashPatternSeed`, `PATTERN_COUNT` | Deterministic 20-preset monochrome CSS background patterns |
| `utils/superscript` | `formatPlainSuperscriptText`, `renderSuperscriptText` | `(^note)` and `^(note)` inline superscript rendering |
| `utils/router` | `normalizePath`, `parseRouteHash`, `isRouteActive`, `scrollToElementById`, `scrollToCurrentHash` | Consistent SPA path normalization and hash scrolling |
| `utils/ecosystem` | `UP_ECOSYSTEM_SITES`, `getEcosystemSites`, `resolveEcosystemSites`, `splitEcosystemSites`, `groupEcosystemSites` | Official ecosystem directory metadata and grouped navigation helpers |
| `utils/theme` | `DEFAULT_THEME_STORAGE_KEY`, `resolveInitialTheme`, `applyTheme`, `toggleThemeValue` | Safe Light/Dark state persistence and system fallback |
| `utils/search` | `cleanSearchText`, `tokenizeSearchText`, `editDistanceWithin1`, `makeSearchSnippet`, `highlightSearchSnippet`, `renderSearchHighlight`, `buildDocsSearchIndex`, `scoreSearchEntry`, `runSearchQuery` | Weighted full-text client search engine |
| `utils/syntax` | `UPLIGHT_SYNTAX_TOKENS`, `getSyntaxTokenClass`, `tokenizeLine`, `highlightLine`, `highlightCode` | Zero-dependency monochrome syntax tokenizer |
| `utils/attribution` | `WRAPUP_ATTRIBUTION_URL`, `WRAPUP_ATTRIBUTION_TEXT`, `WRAPUP_ATTRIBUTION_PREFIX`, `WRAPUP_ATTRIBUTION_HANDLE`, `ATTRIBUTION_SNIPPETS`, `getAttributionSnippet` | Official `Powered by @wrapup` copyable format registry |
| `utils/duration` | `formatDuration` | Tabular elapsed duration formatting (`0s`, `42s`, `3m 05s`, `1h 04m`) |
| `utils/errorFormat` | `DEFAULT_ERROR_MESSAGES`, `formatErrorMessage` | Nested JSON/HTTP error unwrapper with localized summary overrides |
| `utils/analytics` | `resolveSiteId`, `resolveContentGroup`, `sanitizeSlug`, `normalizeEngine`, `sanitizeCapability`, `extractErrorLineNumber`, `sanitizeErrorSignature`, `classifyRunError`, `trackEvent`, `trackPageView`, `trackCodeRun` | Privacy-safe GA4 instrumentation and error signature sanitization |
