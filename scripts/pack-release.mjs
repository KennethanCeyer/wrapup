import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const shellOpts = process.platform === "win32" ? { shell: true } : {};

execFileSync("npm", ["run", "build"], { cwd: rootDir, stdio: "inherit", ...shellOpts });
execFileSync("npm", ["run", "test:coverage"], { cwd: rootDir, stdio: "inherit", ...shellOpts });

const tgzOut = execFileSync("npm", ["pack", "--silent"], {
  cwd: rootDir,
  encoding: "utf8",
  ...shellOpts,
}).trim();

console.log(`[wrapup] packed release tarball: ${tgzOut} (v${pkg.version})`);
