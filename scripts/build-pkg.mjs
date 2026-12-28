import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(rootDir, "src");
const distDir = path.join(rootDir, "dist");

function isRunnable(filePath) {
  try {
    if (!fs.statSync(filePath).isFile()) return false;
    const mode = process.platform === "win32" ? fs.constants.F_OK : fs.constants.X_OK;
    fs.accessSync(filePath, mode);
    return true;
  } catch {
    return false;
  }
}

function findUptrans() {
  const isWin = process.platform === "win32";
  const binName = isWin ? "uptrans.exe" : "uptrans";
  const rawCandidates = [
    process.env.UPTRANS_BIN,
    process.env.UPX_BIN,
    isWin && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "up", "bin", "uptrans.exe") : null,
    path.join(os.homedir(), ".local", "bin", binName),
    ...(isWin ? [] : ["/usr/local/bin/uptrans", "/usr/bin/uptrans"]),
  ].filter(Boolean);

  const candidates = [];
  for (const c of rawCandidates) {
    candidates.push(c);
    if (isWin && !c.toLowerCase().endsWith(".exe")) {
      candidates.push(`${c}.exe`);
    }
  }

  for (const c of candidates) {
    if (isRunnable(c)) return c;
  }

  try {
    const lookupCmd = isWin ? "where" : "which";
    const foundLines = execFileSync(lookupCmd, ["uptrans"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const found of foundLines) {
      if (isRunnable(found)) return found;
    }
  } catch {}
  throw new Error("uptrans binary not found. Set UPTRANS_BIN or install uptrans on PATH.");
}

const INDEX_DTS = `import type { ReactNode } from "react";

export interface DocsMegaItem {
  slug?: string;
  title: string;
  subtitle?: string;
  href: string;
  external?: boolean;
}

export interface DocsMegaColumn {
  heading?: string;
  wide?: boolean;
  items: DocsMegaItem[];
}

export interface SiteBrand {
  name?: string;
  badge?: string;
  href?: string;
  ariaLabel?: string;
  logoNode?: ReactNode;
  logoSrc?: string;
  logoAlt?: string;
  logoHeight?: number;
}

export interface SiteNavItem {
  label: string;
  href: string;
  matchPrefix?: boolean;
  aliases?: string[];
  external?: boolean;
  isDocs?: boolean;
}

export declare function buildDocsMegaColumns(
  chapters?: unknown[],
  groups?: string[],
  docsBasePath?: string,
  extraLinks?: DocsMegaItem[]
): DocsMegaColumn[];

export declare function DocsMegaPanel(props: Record<string, unknown>): ReactNode;
export declare function SiteHeader(props: Record<string, unknown>): ReactNode;
export declare function SiteHeaderNav(props: Record<string, unknown>): ReactNode;
export declare function SiteHeaderActions(props: Record<string, unknown>): ReactNode;
export declare function SiteHeaderMobileDrawer(props: Record<string, unknown>): ReactNode;
export declare function SiteFooter(props: Record<string, unknown>): ReactNode;
export declare function DocsLayout(props: Record<string, unknown>): ReactNode;
export declare function chapterToMarkdown(chapter: Record<string, unknown> | null | undefined, docsBasePath?: string): string;
export declare function HeadingAnchor(props: Record<string, unknown>): ReactNode;
export declare function slugifyHeading(text?: string): string;
export declare function PoweredByWrapup(props: Record<string, unknown>): ReactNode;
export declare function AttributionGallery(props: Record<string, unknown>): ReactNode;
export declare function Accordion(props: Record<string, unknown>): ReactNode;
export declare function CodeBlock(props: Record<string, unknown>): ReactNode;
export declare function parseHighlightLines(spec?: string | number[]): Record<number, boolean>;
export declare function CodeGroup(props: Record<string, unknown>): ReactNode;
export declare function CopyButton(props: Record<string, unknown>): ReactNode;
export declare function Callout(props: Record<string, unknown>): ReactNode;
export declare function Tabs(props: Record<string, unknown>): ReactNode;
export declare function SearchModal(props: Record<string, unknown>): ReactNode;
export declare function CommandK(props: Record<string, unknown>): ReactNode;
export declare function Dialog(props: Record<string, unknown>): ReactNode;
export declare function Drawer(props: Record<string, unknown>): ReactNode;
export declare function Popover(props: Record<string, unknown>): ReactNode;
export declare function Tooltip(props: Record<string, unknown>): ReactNode;
export declare function DropdownMenu(props: Record<string, unknown>): ReactNode;
export declare function SearchInput(props: Record<string, unknown>): ReactNode;
export declare function HeaderSearch(props: Record<string, unknown>): ReactNode;
export declare function ScrollToTop(props: Record<string, unknown>): ReactNode;
export declare function ThemeSwitcher(props: Record<string, unknown>): ReactNode;
export declare function LanguageSwitcher(props: Record<string, unknown>): ReactNode;
export declare function TableOfContents(props: Record<string, unknown>): ReactNode;
export declare function Checklist(props: Record<string, unknown>): ReactNode;
export declare function Steps(props: Record<string, unknown>): ReactNode;
export declare function FileTree(props: Record<string, unknown>): ReactNode;
export declare function APIParamTable(props: Record<string, unknown>): ReactNode;
export declare function DataTable(props: Record<string, unknown>): ReactNode;
export declare function BenchmarkChart(props: Record<string, unknown>): ReactNode;
export declare function Skeleton(props: Record<string, unknown>): ReactNode;
export declare function MarkdownRenderer(props: Record<string, unknown>): ReactNode;
export declare function ImageLightbox(props: Record<string, unknown>): ReactNode;
export declare function ThemeAsset(props: Record<string, unknown>): ReactNode;
export declare function AsciiHeroCanvas(props: Record<string, unknown>): ReactNode;
export declare function AmbientHeroCanvas(props: Record<string, unknown>): ReactNode;
export declare function AnimatedRoles(props: Record<string, unknown>): ReactNode;
export declare function ShowcaseMarquee(props: Record<string, unknown>): ReactNode;
export declare function TermrecPlayer(props: Record<string, unknown>): ReactNode;
export declare function resolveTermrecTheme(themeOverride?: string | Record<string, unknown> | null): {
  name: string;
  mode: "dark" | "light";
  bg: string;
  fg: string;
  cursor: string;
  border: string;
  chromeBg: string;
  muted: string;
  fontFamily: string;
  fontSize: number;
  palette: string[];
};
export {
  UPLIGHT_THEMES,
  UPLIGHT_DARK,
  UPLIGHT_LIGHT,
  UPLIGHT_DUSK,
  UPLIGHT_PAPER,
  getUpLightTheme,
  toTermrecTheme,
} from "@kennethanceyer/uplight";

export declare function BottomSheet(props: Record<string, unknown>): ReactNode;
export declare function SegmentedControl(props: Record<string, unknown>): ReactNode;
export declare function StatusBadge(props: Record<string, unknown>): ReactNode;
export declare function Badge(props: Record<string, unknown>): ReactNode;
export declare function StatusPill(props: Record<string, unknown>): ReactNode;
export declare function StepSlider(props: Record<string, unknown>): ReactNode;
export declare function StepLevelBars(props: Record<string, unknown>): ReactNode;
export declare function AlertCard(props: Record<string, unknown>): ReactNode;
export declare function LiveActivityFold(props: Record<string, unknown>): ReactNode;
export declare function LiveRunIndicator(props: Record<string, unknown>): ReactNode;
export declare function BottomNav(props: Record<string, unknown>): ReactNode;
export declare function EmptyState(props: Record<string, unknown>): ReactNode;
export declare function Toast(props: Record<string, unknown>): ReactNode;
export declare function ToastStack(props: Record<string, unknown>): ReactNode;
export declare function ToastProvider(props: Record<string, unknown>): ReactNode;
export declare function useToast(): { toasts: unknown[]; push: (input: string | Record<string, unknown>) => string; dismiss: (id: string) => void; clear: () => void };
export declare function ActionButton(props: Record<string, unknown>): ReactNode;
export declare function FileChip(props: Record<string, unknown>): ReactNode;

export declare const FOCUSABLE_SELECTOR: string;
export declare function getFocusableElements(container: unknown): unknown[];
export declare function focusFirstElement(container: unknown, fallback?: unknown): unknown;
export declare function trapFocusKeyDown(e: unknown, container: unknown): boolean;
export declare function rovingIndex(currentIdx: number, length: number, key: string, isDisabled?: ((idx: number) => boolean) | null, orientation?: "horizontal" | "vertical"): number;
export declare function computeCollisionPosition(triggerRect: unknown, floatingRect: unknown, options?: Record<string, unknown>): { placement: string; flipped: boolean; top: number; left: number };

export declare function renderInline(text: string, navigate?: (path: string) => void): ReactNode;
export declare function generatePattern(theme: string, seed: string): string;
export declare function hashPatternSeed(seed: string): number;
export declare const PATTERN_COUNT: number;
export declare function formatPlainSuperscriptText(text: string): string;
export declare function renderSuperscriptText(text: string): ReactNode;
export declare function normalizePath(p?: string): string;
export declare function parseRouteHash(pathWithHash?: string, explicitHash?: string): string;
export declare function isRouteActive(currentRoute: string, targetPath: string, options?: { matchPrefix?: boolean; aliases?: string[] }): boolean;
export declare function scrollToElementById(id: string, offsetPx?: number): boolean;
export declare function scrollToCurrentHash(offsetPx?: number): boolean;
export interface EcosystemSite {
  id?: string;
  label: string;
  href: string;
  icon?: string;
  group?: "core" | "tools" | "libs" | "custom" | string;
  current?: boolean;
}
export interface EcosystemGroup {
  id: string;
  label: string;
  items: EcosystemSite[];
}
export declare const UP_ECOSYSTEM_SITES: EcosystemSite[];
export declare function getEcosystemSites(currentLabel?: string): EcosystemSite[];
export declare function resolveEcosystemSites(sites?: EcosystemSite[], currentLabel?: string): EcosystemSite[];
export declare function splitEcosystemSites(sites?: EcosystemSite[]): { core: EcosystemSite[]; upPackages: EcosystemSite[] };
export declare function groupEcosystemSites(sites?: EcosystemSite[], defaultLabel?: string): EcosystemGroup[];
export declare const DEFAULT_THEME_STORAGE_KEY: string;
export declare function resolveInitialTheme(storageKey?: string): "light" | "dark";
export declare function applyTheme(theme: string, storageKey?: string): "light" | "dark";
export declare function toggleThemeValue(currentTheme: string): "light" | "dark";
export declare function cleanSearchText(s?: string): string;
export declare function tokenizeSearchText(text?: string): string[];
export declare function editDistanceWithin1(a?: string, b?: string): boolean;
export declare function makeSearchSnippet(text?: string, query?: string): string;
export declare function highlightSearchSnippet(text?: string, query?: string): Array<{ text: string; match: boolean }>;
export declare function renderSearchHighlight(text?: string, query?: string): ReactNode;
export declare function buildDocsSearchIndex(options?: Record<string, unknown>): unknown[];
export declare function scoreSearchEntry(item: unknown, q: string, tokens?: string[], stats?: Record<string, unknown>): number;
export declare function runSearchQuery(items: unknown[], rawQuery?: string, limit?: number): unknown[];
export declare const UPLIGHT_SYNTAX_TOKENS: Record<string, { className: string; cssVar: string; tokenVar: string }>;
export declare function getSyntaxTokenClass(role: string): string;
export declare function tokenizeLine(line: string, lang?: string, state?: { mode: string }): Array<{ text: string; role: string }>;
export declare function highlightLine(line: string, lang?: string, lineIdx?: number, state?: { mode: string }): ReactNode;
export declare function highlightCode(code: string, lang?: string): ReactNode;
export declare const WRAPUP_ATTRIBUTION_URL: string;
export declare const WRAPUP_ATTRIBUTION_TEXT: string;
export declare const WRAPUP_ATTRIBUTION_PREFIX: string;
export declare const WRAPUP_ATTRIBUTION_HANDLE: string;
export declare const ATTRIBUTION_SNIPPETS: Array<{ id: string; label: string; format: string; description: string; code: string }>;
export declare function getAttributionSnippet(id: string): { id: string; label: string; format: string; description: string; code: string };
export declare function formatDuration(seconds: number): string;
export declare const DEFAULT_ERROR_MESSAGES: Record<string, string>;
export declare function formatErrorMessage(raw: unknown, options?: { messages?: Partial<Record<string, string>>; maxInlineLength?: number }): { summary: string; detail: string | null; code: number | string | null };
export declare function resolveSiteId(explicitSite?: string): string;
export declare function resolveContentGroup(route?: string): string;
export declare function sanitizeSlug(raw?: string, maxLen?: number): string;
export declare function normalizeEngine(rawEngine?: string): string;
export declare function sanitizeCapability(rawCap?: string): string;
export declare function extractErrorLineNumber(rawError?: string, explicitLine?: number): number;
export declare function sanitizeErrorSignature(rawError?: string): string;
export declare function classifyRunError(rawError?: string, blockedCapability?: string): { category: string; code: string; signature: string; capability: string };
export declare function trackEvent(name: string, params?: Record<string, unknown>): void;
export declare function trackPageView(route?: string, meta?: { title?: string; site?: string }): void;
export declare function trackCodeRun(info: Record<string, unknown>): void;
`;

const VERIFY_DTS = `export interface EntityViolation {
  file: string;
  kind: "html-double-escaped" | "js-double-escaped" | "js-text-node-entity" | "js-leaked-entity";
  entity: string;
  line: number;
  snippet: string;
}

export interface VerifyEntitiesOptions {
  throwOnError?: boolean;
  ignorePatterns?: Array<string | RegExp>;
  checkHtml?: boolean;
  checkJs?: boolean;
}

export interface VerifyEntitiesResult {
  ok: boolean;
  distDir: string;
  scannedFiles: number;
  htmlFiles: number;
  jsFiles: number;
  violations: EntityViolation[];
}

export declare const TYPOGRAPHY_HTML_ENTITIES: string[];
export declare const COMMON_HTML_ENTITIES: string[];
export declare function findDoubleEscapedHtmlEntities(
  html: string,
  options?: { file?: string; ignorePatterns?: Array<string | RegExp> }
): EntityViolation[];
export declare function findLeakedJsEntities(
  jsSource: string,
  options?: { file?: string; ignorePatterns?: Array<string | RegExp> }
): EntityViolation[];
export declare function formatEntityViolations(violations: EntityViolation[]): string;
export declare function verifyNoLiteralEntities(
  distDir: string,
  options?: VerifyEntitiesOptions
): VerifyEntitiesResult;
`;

function compactCss(source) {
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let i = 0;
  const len = source.length;
  while (i < len) {
    const ch = source[i];
    if (!inSingle && !inDouble && ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    if (ch === "\\" && (inSingle || inDouble)) {
      out += ch + (source[i + 1] || "");
      i += 2;
      continue;
    }
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    out += ch;
    i += 1;
  }
  return out
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n")
    .replace(/\n\{\n/g, " {\n")
    .replace(/;\n\}/g, ";}")
    .replace(/\n\}/g, "}")
    .replace(/\{\n/g, "{")
    .replace(/;\n(?![^{]*\{)/g, ";")
    .concat("\n");
}

function main() {
  const uptrans = findUptrans();
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  console.log(`[wrapup] emitting ESM modules via ${uptrans}`);
  execFileSync(uptrans, ["emit-js", "src", "-o", "dist"], {
    cwd: rootDir,
    stdio: "inherit",
  });

  const uplightCssPath = path.join(rootDir, "node_modules", "@kennethanceyer", "uplight", "themes", "css", "uplight.css");
  if (!fs.existsSync(uplightCssPath)) {
    throw new Error(`Missing @kennethanceyer/uplight CSS at ${uplightCssPath}. Run npm install first.`);
  }
  const uplightCss = fs.readFileSync(uplightCssPath, "utf8");
  const stylesSrcDir = path.join(srcDir, "styles");
  const stylesDistDir = path.join(distDir, "styles");
  fs.mkdirSync(stylesDistDir, { recursive: true });

  const CSS_LAYERS = [
    "reset.css",
    "typography.css",
    "navigation.css",
    "docs.css",
    "overlays.css",
    "data-display.css",
    "layout.css",
    "motion.css",
  ];

  const rawTokensCss = `${uplightCss}\n${fs.readFileSync(path.join(stylesSrcDir, "tokens.css"), "utf8")}`;
  const tokensCss = compactCss(rawTokensCss);
  fs.writeFileSync(path.join(distDir, "tokens.css"), tokensCss, "utf8");
  fs.writeFileSync(path.join(stylesDistDir, "tokens.css"), tokensCss, "utf8");

  const layerChunks = [];
  for (const layerName of CSS_LAYERS) {
    const rawLayer = fs.readFileSync(path.join(stylesSrcDir, layerName), "utf8");
    const compactedLayer = compactCss(rawLayer);
    fs.writeFileSync(path.join(stylesDistDir, layerName), compactedLayer, "utf8");
    layerChunks.push(rawLayer);
  }

  const stylesCss = compactCss(`${rawTokensCss}\n${layerChunks.join("\n")}`);
  fs.writeFileSync(path.join(distDir, "styles.css"), stylesCss, "utf8");
  fs.writeFileSync(path.join(distDir, "index.d.ts"), INDEX_DTS, "utf8");

  fs.copyFileSync(path.join(rootDir, "scripts", "lib", "verify-entities.mjs"), path.join(distDir, "verify.js"));
  fs.writeFileSync(path.join(distDir, "verify.d.ts"), VERIFY_DTS, "utf8");

  console.log(
    `[wrapup] built dist/ ESM modules, tokens.css (${tokensCss.length} B), styles.css (${stylesCss.length} B), ${CSS_LAYERS.length + 1} modular dist/styles/*.css layers, verify.js, and .d.ts`
  );
}

main();
