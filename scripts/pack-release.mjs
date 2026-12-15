import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));

execFileSync("npm", ["run", "build"], { cwd: rootDir, stdio: "inherit" });
execFileSync("npm", ["run", "test:coverage"], { cwd: rootDir, stdio: "inherit" });

const tgzOut = execFileSync("npm", ["pack", "--silent"], {
  cwd: rootDir,
  encoding: "utf8",
}).trim();

console.log(`[wrapup] packed release tarball: ${tgzOut} (v${pkg.version})`);
