import fs from "node:fs";
import path from "node:path";

const CORE_XML_ENTITIES = new Set([
  "&amp;",
  "&lt;",
  "&gt;",
  "&quot;",
  "&apos;",
  "&#39;",
  "&#x27;",
  "&#34;",
  "&#x22;",
  "&#38;",
  "&#x26;",
  "&#60;",
  "&#x3c;",
  "&#62;",
  "&#x3e;",
]);

export const TYPOGRAPHY_HTML_ENTITIES = [
  "nbsp",
  "rarr",
  "larr",
  "uarr",
  "darr",
  "harr",
  "rArr",
  "lArr",
  "mdash",
  "ndash",
  "hellip",
  "copy",
  "reg",
  "trade",
  "times",
  "divide",
  "middot",
  "bull",
  "laquo",
  "raquo",
  "ldquo",
  "rdquo",
  "lsquo",
  "rsquo",
  "sect",
  "para",
  "deg",
  "plusmn",
  "micro",
  "euro",
  "pound",
  "yen",
  "cent",
  "check",
  "cross",
  "star",
];

export const COMMON_HTML_ENTITIES = [
  "amp",
  "lt",
  "gt",
  "quot",
  "apos",
  ...TYPOGRAPHY_HTML_ENTITIES,
];

const DOUBLE_ESCAPED_HTML_RE =
  /&amp;(?:[a-zA-Z]{2,16}|#[0-9]{1,7}|#x[0-9a-fA-F]{1,6});/g;

const ALL_ENTITY_RE = new RegExp(
  `&(?:${COMMON_HTML_ENTITIES.join("|")}|#[0-9]{2,7}|#x[0-9a-fA-F]{2,6});`,
  "g"
);

const TYPOGRAPHY_ENTITY_RE = new RegExp(
  `&(?:${TYPOGRAPHY_HTML_ENTITIES.join("|")});`,
  "g"
);

const NON_LD_SCRIPT_RE =
  /<script\b(?![^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>[\s\S]*?<\/script>/gi;
const STYLE_BLOCK_RE = /<style\b[^>]*>[\s\S]*?<\/style>/gi;

const TEXT_NODE_CONTEXT_RE =
  /(?:\bchildren\s*:\s*(?:\[\s*(?:[^[\]]*,\s*)?)?|\b(?:createElement|_jsxs?|\bjsxs?)\s*\([^;{}]*,\s*|\bcreateTextNode\s*\(\s*|\.(?:textContent|innerText)\s*=\s*)$/;

function preserveNewlines(match) {
  return match.replace(/[^\n]/g, " ");
}

function lineNumberAt(text, offset) {
  let line = 1;
  for (let i = 0; i < offset; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function makeSnippet(text, start, end) {
  const s = Math.max(0, start - 32);
  const e = Math.min(text.length, end + 32);
  return text.slice(s, e).replace(/\s+/g, " ").trim();
}

function matchesAnyPattern(value, patterns) {
  if (!patterns || patterns.length === 0) return false;
  for (const pat of patterns) {
    if (typeof pat === "string") {
      if (value.includes(pat)) return true;
    } else if (pat instanceof RegExp) {
      pat.lastIndex = 0;
      if (pat.test(value)) return true;
    }
  }
  return false;
}

function isMarkupOrSvgString(str) {
  const trimmed = str.trim();
  if (trimmed.startsWith("data:image/svg+xml")) return true;
  if (trimmed.startsWith("<!DOCTYPE") || trimmed.startsWith("<!doctype")) return true;
  if (/^<(?:svg|html|head|body|div|span|p|a|table|tr|td|th|ul|ol|li|pre|code|h[1-6]|img|path|g|rect|circle)\b[^>]*>/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Extract JS string literals while skipping comments and regex literals.
 */
function extractJsStringLiterals(source) {
  const out = [];
  const len = source.length;
  let i = 0;
  let prevSig = "";

  while (i < len) {
    const ch = source[i];

    // Single-line comment
    if (ch === "/" && source[i + 1] === "/") {
      i += 2;
      while (i < len && source[i] !== "\n") i += 1;
      continue;
    }

    // Multi-line comment
    if (ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    // Regex literal heuristic: after operator/delimiter/keyword, not after identifier/number/)/]
    if (
      ch === "/" &&
      source[i + 1] !== "/" &&
      source[i + 1] !== "*" &&
      (prevSig === "" || "=(:,[!&|?;{}~^+-*%<>".includes(prevSig))
    ) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < len) {
        const c = source[j];
        if (c === "\n") break;
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) {
          closed = true;
          j += 1;
          while (j < len && /[a-z]/i.test(source[j])) j += 1;
          break;
        }
        j += 1;
      }
      if (closed) {
        i = j;
        prevSig = "/";
        continue;
      }
    }

    // Quoted strings: ', ", `
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      const start = i;
      i += 1;
      let value = "";
      let hasInterpolation = false;
      while (i < len) {
        const c = source[i];
        if (c === "\\") {
          const next = source[i + 1];
          if (next === "n") value += "\n";
          else if (next === "t") value += "\t";
          else if (next === "r") value += "\r";
          else if (next !== undefined) value += next;
          i += 2;
          continue;
        }
        if (quote === "`" && c === "$" && source[i + 1] === "{") {
          hasInterpolation = true;
          // Flush current static chunk, skip interpolation expression roughly
          if (value.includes("&")) {
            out.push({ start, end: i, value, quote });
          }
          value = "";
          let depth = 1;
          i += 2;
          while (i < len && depth > 0) {
            if (source[i] === "{") depth += 1;
            else if (source[i] === "}") depth -= 1;
            i += 1;
          }
          continue;
        }
        if (c === quote) {
          i += 1;
          break;
        }
        value += c;
        i += 1;
      }
      if (value.includes("&")) {
        out.push({ start, end: i, value, quote, hasInterpolation });
      }
      prevSig = quote;
      continue;
    }

    if (!/\s/.test(ch)) {
      prevSig = ch;
    }
    i += 1;
  }

  return out;
}

export function findDoubleEscapedHtmlEntities(html, options = {}) {
  const ignorePatterns = options.ignorePatterns || [];
  const file = options.file || "<html-input>";
  const sanitized = String(html || "")
    .replace(NON_LD_SCRIPT_RE, preserveNewlines)
    .replace(STYLE_BLOCK_RE, preserveNewlines);

  const violations = [];
  DOUBLE_ESCAPED_HTML_RE.lastIndex = 0;
  let m;
  while ((m = DOUBLE_ESCAPED_HTML_RE.exec(sanitized)) !== null) {
    const entity = m[0];
    const snippet = makeSnippet(sanitized, m.index, m.index + entity.length);
    if (matchesAnyPattern(entity, ignorePatterns) || matchesAnyPattern(snippet, ignorePatterns)) {
      continue;
    }
    violations.push({
      file,
      kind: "html-double-escaped",
      entity,
      line: lineNumberAt(sanitized, m.index),
      snippet,
    });
  }
  return violations;
}

export function findLeakedJsEntities(jsSource, options = {}) {
  const ignorePatterns = options.ignorePatterns || [];
  const file = options.file || "<js-input>";
  const src = String(jsSource || "");
  if (!src.includes("&")) return [];

  const literals = extractJsStringLiterals(src);
  const violations = [];

  for (const lit of literals) {
    const val = lit.value;
    if (matchesAnyPattern(val, ignorePatterns)) continue;

    // 1. Double-escaped entities in any JS string literal
    DOUBLE_ESCAPED_HTML_RE.lastIndex = 0;
    let dm;
    let flaggedDouble = false;
    while ((dm = DOUBLE_ESCAPED_HTML_RE.exec(val)) !== null) {
      flaggedDouble = true;
      violations.push({
        file,
        kind: "js-double-escaped",
        entity: dm[0],
        line: lineNumberAt(src, lit.start),
        snippet: makeSnippet(src, lit.start, lit.end),
      });
    }
    if (flaggedDouble) continue;

    // 2. Check for known HTML entities
    ALL_ENTITY_RE.lastIndex = 0;
    const entities = [];
    let em;
    while ((em = ALL_ENTITY_RE.exec(val)) !== null) {
      entities.push(em[0]);
    }
    if (entities.length === 0) continue;

    // Inspect preceding JS context (up to 160 chars before string start)
    const before = src.slice(Math.max(0, lit.start - 160), lit.start);
    const inTextNodeContext = TEXT_NODE_CONTEXT_RE.test(before);
    const trimmedVal = val.trim();

    // Direct JSX / DOM text-node position -> ANY HTML entity is a leak
    if (inTextNodeContext) {
      for (const ent of entities) {
        if (matchesAnyPattern(ent, ignorePatterns)) continue;
        violations.push({
          file,
          kind: "js-text-node-entity",
          entity: ent,
          line: lineNumberAt(src, lit.start),
          snippet: makeSnippet(src, lit.start, lit.end),
        });
      }
      continue;
    }

    // Allow SVG data URIs and raw HTML markup templates outside direct text-node positions
    if (isMarkupOrSvgString(val)) continue;

    // Typography/symbol entities (&rarr;, &mdash;, &nbsp;, etc.) are always leaks in UI strings
    TYPOGRAPHY_ENTITY_RE.lastIndex = 0;
    let tm;
    let foundTypography = false;
    while ((tm = TYPOGRAPHY_ENTITY_RE.exec(val)) !== null) {
      if (matchesAnyPattern(tm[0], ignorePatterns)) continue;
      foundTypography = true;
      violations.push({
        file,
        kind: "js-leaked-entity",
        entity: tm[0],
        line: lineNumberAt(src, lit.start),
        snippet: makeSnippet(src, lit.start, lit.end),
      });
    }
    if (foundTypography) continue;

    // Core XML entities (&amp;, &lt;, &gt;, &quot;, &apos;, &#39;):
    // Exact single-entity strings outside text-node positions (e.g. out += "&amp;", replace("&", "&amp;")) are valid.
    // Mixed prose strings like "Build &amp; Test" or "&lt;Button /&gt;" are leaked entities.
    if (CORE_XML_ENTITIES.has(trimmedVal.toLowerCase())) {
      continue;
    }

    // Mixed string containing core XML entity (e.g. "Build &amp; Test", "&lt;div&gt;")
    for (const ent of entities) {
      if (matchesAnyPattern(ent, ignorePatterns)) continue;
      violations.push({
        file,
        kind: "js-leaked-entity",
        entity: ent,
        line: lineNumberAt(src, lit.start),
        snippet: makeSnippet(src, lit.start, lit.end),
      });
    }
  }

  return violations;
}

export function formatEntityViolations(violations) {
  if (!violations || violations.length === 0) return "";
  return violations
    .map(
      (v) =>
        `  - [${v.kind}] ${v.file}:${v.line} found ${v.entity} -> ${v.snippet}`
    )
    .join("\n");
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

export function verifyNoLiteralEntities(distDir, options = {}) {
  const {
    throwOnError = true,
    ignorePatterns = [],
    checkHtml = true,
    checkJs = true,
  } = options;

  if (!distDir || !fs.existsSync(distDir)) {
    throw new Error(`verifyNoLiteralEntities: directory does not exist: ${distDir}`);
  }

  const resolvedDir = path.resolve(distDir);
  const files = walkFiles(resolvedDir);
  const violations = [];
  let htmlFiles = 0;
  let jsFiles = 0;

  for (const file of files) {
    const rel = path.relative(resolvedDir, file).split(path.sep).join("/");
    if (checkHtml && file.endsWith(".html")) {
      htmlFiles += 1;
      const html = fs.readFileSync(file, "utf8");
      violations.push(
        ...findDoubleEscapedHtmlEntities(html, { file: rel, ignorePatterns })
      );
    } else if (
      checkJs &&
      (file.endsWith(".js") || file.endsWith(".mjs")) &&
      !file.endsWith(".map")
    ) {
      jsFiles += 1;
      const js = fs.readFileSync(file, "utf8");
      violations.push(
        ...findLeakedJsEntities(js, { file: rel, ignorePatterns })
      );
    }
  }

  const result = {
    ok: violations.length === 0,
    distDir: resolvedDir,
    scannedFiles: htmlFiles + jsFiles,
    htmlFiles,
    jsFiles,
    violations,
  };

  if (!result.ok && throwOnError) {
    throw new Error(
      `Literal or double-escaped HTML entities detected in ${resolvedDir} (${violations.length} violation(s)):\n${formatEntityViolations(violations)}`
    );
  }

  return result;
}
