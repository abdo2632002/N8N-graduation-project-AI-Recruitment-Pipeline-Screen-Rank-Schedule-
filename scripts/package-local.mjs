import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");
const distDir = path.resolve(appRoot, "..", "dist");
const stagingRoot = path.join(distDir, "_staging_pkg");
const innerFolderName = "SmartHire_AI_Local_Setup";
const stagingTarget = path.join(stagingRoot, innerFolderName);
const zipPath = path.join(distDir, `${innerFolderName}.zip`);

const EXCLUDED_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "dist",
  "coverage",
  ".vscode",
  ".idea",
]);

const EXCLUDED_FILE_PATTERNS = [
  /^\.env$/i,
  /^\.env\.local$/i,
  /^\.env\..+\.local$/i,
  /\.crt$/i,
  /\.pem$/i,
  /\.key$/i,
  /\.log$/i,
  /\.tsbuildinfo$/i,
  /^smarthire-execution-log.*\.json$/i,
];

function shouldExclude(relPath, isDir) {
  const base = path.basename(relPath);
  if (isDir) return EXCLUDED_DIRS.has(base);
  if (base === ".env.example") return false;
  return EXCLUDED_FILE_PATTERNS.some((re) => re.test(base));
}

function copyFiltered(srcDir, destDir, relPrefix = "") {
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const isDir = entry.isDirectory();
    if (shouldExclude(rel, isDir)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (isDir) {
      copyFiltered(srcPath, destPath, rel);
    } else {
      cpSync(srcPath, destPath);
    }
  }
}

function listFiles(dir, prefix = "") {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, rel));
    else out.push(rel);
  }
  return out;
}

if (existsSync(stagingRoot)) rmSync(stagingRoot, { recursive: true, force: true });
if (existsSync(zipPath)) rmSync(zipPath, { force: true });
mkdirSync(distDir, { recursive: true });

copyFiltered(appRoot, stagingTarget);

const packagedFiles = listFiles(stagingTarget);
const forbiddenFound = packagedFiles.filter(
  (f) =>
    f.endsWith(".env.local") ||
    f.endsWith(".env") ||
    f.endsWith(".crt") ||
    f.endsWith(".pem") ||
    f.includes("node_modules/") ||
    f.includes(".next/")
);
if (forbiddenFound.length > 0) {
  console.error("ABORT: Forbidden files found in staging package:", forbiddenFound);
  process.exit(1);
}

if (process.platform === "win32") {
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      `$ProgressPreference = 'SilentlyContinue'; Compress-Archive -Path '${stagingTarget}' -DestinationPath '${zipPath}' -Force`,
    ],
    { stdio: "inherit" }
  );
} else {
  execFileSync("zip", ["-r", zipPath, innerFolderName], {
    cwd: stagingRoot,
    stdio: "inherit",
  });
}

rmSync(stagingRoot, { recursive: true, force: true });

const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
console.log(`\n[OK] Packaged ${packagedFiles.length} sanitized files into:`);
console.log(`     ${zipPath} (${sizeKb} KB)`);
