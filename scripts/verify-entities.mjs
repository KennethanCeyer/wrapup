#!/usr/bin/env node
import path from "node:path";
import { verifyNoLiteralEntities, formatEntityViolations } from "../dist/verify.js";

function main(argv) {
  let targetDir = "";
  let checkHtml = true;
  let checkJs = true;
  let quiet = false;
  const ignorePatterns = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--no-html") checkHtml = false;
    else if (arg === "--no-js") checkJs = false;
    else if (arg === "--quiet" || arg === "-q") quiet = true;
    else if (arg === "--ignore" && argv[i + 1]) {
      ignorePatterns.push(argv[i + 1]);
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: wrapup-verify-entities <distDir> [--no-html] [--no-js] [--ignore <substring>] [--quiet]"
      );
      process.exit(0);
    } else if (!arg.startsWith("-") && !targetDir) {
      targetDir = arg;
    }
  }

  if (!targetDir) {
    console.error("Usage: wrapup-verify-entities <distDir>");
    process.exit(2);
  }

  const res = verifyNoLiteralEntities(path.resolve(targetDir), {
    throwOnError: false,
    checkHtml,
    checkJs,
    ignorePatterns,
  });

  if (!res.ok) {
    console.error(
      `[wrapup-verify-entities] FAILED: ${res.violations.length} literal/double-escaped HTML entity violation(s) in ${res.distDir}:`
    );
    console.error(formatEntityViolations(res.violations));
    process.exit(1);
  }

  if (!quiet) {
    console.log(
      `[wrapup-verify-entities] OK: scanned ${res.htmlFiles} HTML and ${res.jsFiles} JS file(s) in ${res.distDir} (0 entity leaks)`
    );
  }
}

main(process.argv.slice(2));
