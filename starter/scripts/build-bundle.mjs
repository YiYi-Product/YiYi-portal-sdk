#!/usr/bin/env node
/**
 * Validates `dist/` against YiYi Media Phase 2B Hosted Static Bundle security rules
 * and packages `dist.zip` ready for upload in Admin -> System Settings -> Custom Portal.
 *
 * Rules enforced:
 * - Root `index.html` must exist and reference relative assets (`./`)
 * - No symlinks, no `.env`/secret filenames, no Service Worker scripts (`sw.js`, `service-worker.js`)
 * - Allowlisted static web extensions only (matches backend PortalBundleService)
 * - <= 500 files, <= 50 MiB total extracted size, <= 15 MiB compressed `dist.zip`
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const outZip = path.join(rootDir, "dist.zip");

const MAX_ZIP_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 500;

const ALLOWED_EXTENSIONS = new Set([
  ".html",
  ".htm",
  ".js",
  ".mjs",
  ".css",
  ".json",
  ".svg",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
  ".avif",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".txt",
  ".xml",
  ".map",
  ".webmanifest",
  ".wasm",
  ".mp4",
  ".webm",
  ".mp3",
  ".ogg",
]);

const FORBIDDEN_FILENAMES = new Set([
  ".env",
  ".env.local",
  ".env.production",
  ".htaccess",
  "sw.js",
  "service-worker.js",
  "serviceworker.js",
]);

function fail(message) {
  console.error(`[build-bundle] ERROR: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(distDir) || !fs.statSync(distDir).isDirectory()) {
  fail(`Missing build directory: ${distDir}. Run "vite build --base=./" first.`);
}

const files = [];
let totalBytes = 0;

function walk(dir, relPrefix = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const absPath = path.join(dir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const stat = fs.lstatSync(absPath);

    if (stat.isSymbolicLink()) {
      fail(`Symlinks are forbidden in hosted portal bundles: ${relPath}`);
    }
    if (stat.isDirectory()) {
      walk(absPath, relPath);
      continue;
    }
    if (!stat.isFile()) {
      fail(`Unsupported filesystem entry: ${relPath}`);
    }

    const baseLower = entry.name.toLowerCase();
    if (
      FORBIDDEN_FILENAMES.has(baseLower) ||
      baseLower.startsWith(".env.") ||
      baseLower.endsWith(".pem") ||
      baseLower.endsWith(".key")
    ) {
      fail(`Forbidden filename in dist/: ${relPath}`);
    }

    const ext = path.extname(baseLower);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      fail(`Disallowed file extension "${ext}" for ${relPath}`);
    }

    totalBytes += stat.size;
    files.push({ relPath, size: stat.size });
  }
}

walk(distDir);

if (!files.some((f) => f.relPath === "index.html")) {
  fail("dist/index.html is required at the root of the bundle.");
}
if (files.length > MAX_FILES) {
  fail(`File count ${files.length} exceeds limit of ${MAX_FILES}.`);
}
if (totalBytes > MAX_EXTRACTED_BYTES) {
  fail(
    `Extracted size ${(totalBytes / (1024 * 1024)).toFixed(2)} MiB exceeds 50 MiB limit.`,
  );
}

// Verify relative base (./) in dist/index.html so assets load cleanly under any mount path
const indexHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf8");
if (/(?:src|href)=["']\/assets\//.test(indexHtml)) {
  fail(
    'dist/index.html references root-absolute "/assets/...". Build with "vite build --base=./" so asset paths are relative.',
  );
}
if (/navigator\.serviceWorker\.register\s*\(/i.test(indexHtml)) {
  fail("Service Worker registration is forbidden in hosted portal bundles.");
}

if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

// Build deterministic zip with standard `zip` CLI (macOS/Linux) or python3 zipfile fallback
try {
  execFileSync("zip", ["-rq", "-9", outZip, "."], { cwd: distDir, stdio: "inherit" });
} catch {
  // Fallback to Python stdlib zipfile (works cross-platform without `zip` binary)
  execFileSync(
    "python3",
    [
      "-c",
      `import os, sys, zipfile
dist_dir, out_zip = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, _, filenames in os.walk(dist_dir):
        for fn in sorted(filenames):
            abs_p = os.path.join(root, fn)
            rel_p = os.path.relpath(abs_p, dist_dir).replace(os.sep, "/")
            zf.write(abs_p, rel_p)
`,
      distDir,
      outZip,
    ],
    { stdio: "inherit" },
  );
}

const zipBytes = fs.statSync(outZip).size;
if (zipBytes > MAX_ZIP_BYTES) {
  fs.unlinkSync(outZip);
  fail(`Compressed dist.zip (${(zipBytes / (1024 * 1024)).toFixed(2)} MiB) exceeds 15 MiB limit.`);
}

const sha256 = crypto
  .createHash("sha256")
  .update(fs.readFileSync(outZip))
  .digest("hex");

console.log("[build-bundle] OK");
console.log(`  Output:    ${outZip}`);
console.log(`  Files:     ${files.length} (max ${MAX_FILES})`);
console.log(`  Extracted: ${(totalBytes / 1024).toFixed(1)} KiB (max 51200 KiB)`);
console.log(`  Zip size:  ${(zipBytes / 1024).toFixed(1)} KiB (max 15360 KiB)`);
console.log(`  SHA-256:   ${sha256}`);
