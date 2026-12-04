// This script writes the offline snapshot files into the built page. The page
// deploys from `public/`, and the script writes three files there:
//
//   offline-manifest.json          every page file with its SHA-256 hash
//   service-worker.js              the worker, with its build ID filled in
//   service-worker.kill-switch.js  the worker that clears the snapshot
//
// The build ID is a hash of the manifest and the worker template. The same
// page and the same template always give the same build ID.

import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";

import { COMMENT_IGNORED_PATH, stripHtmlComments } from "./offline-hash-rule.mjs";

export const SCHEMA_VERSION = 1;
export const MANIFEST_NAME = "offline-manifest.json";
export const WORKER_NAME = "service-worker.js";
export const KILL_SWITCH_NAME = "service-worker.kill-switch.js";
const BUILD_ID_PLACEHOLDER = '"__OFFLINE_BUILD_ID__"';
export const HASH_RULE_PLACEHOLDER = "__OFFLINE_HASH_RULE__";

// The worker is a classic script, so the shared rule goes in as plain source.
// Stripping the `export ` keywords keeps one definition for both hashers.
const hashRuleSource = (
  await readFile(new URL("./offline-hash-rule.mjs", import.meta.url), "utf-8")
).replace(/^export /gm, "");

// Hash one page file the way the offline worker hashes it. The page hash
// ignores HTML comments; every other file hashes its exact bytes.
export function hashEntry(path, bytes) {
  if (path === COMMENT_IGNORED_PATH) {
    return sha256(stripHtmlComments(Buffer.from(bytes).toString("utf-8")));
  }
  return sha256(bytes);
}

// Fill the worker template: the shared hash rule first, then the build ID.
export function renderWorker(template, buildId) {
  return template
    .replace(HASH_RULE_PLACEHOLDER, hashRuleSource)
    .replace(BUILD_ID_PLACEHOLDER, JSON.stringify(buildId));
}

export const templatePath = resolve(import.meta.dirname, "../src/service-worker.template.js");
export const killSwitchTemplatePath = resolve(
  import.meta.dirname,
  "../src/service-worker.kill-switch.template.js",
);

// These four files are not page content, so no snapshot entry names them.
// `version.json` is the Pages build stamp. It changes on every deploy, so a
// snapshot that held it would download again for no page change.
const GENERATED = new Set([MANIFEST_NAME, WORKER_NAME, KILL_SWITCH_NAME, "version.json"]);

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function portable(path) {
  return path.split(sep).join("/");
}

async function walk(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const name = portable(join(prefix, entry.name));
    if (prefix === "" && GENERATED.has(name)) continue;
    if (entry.isDirectory()) {
      files.push(...(await walk(join(directory, entry.name), name)));
    } else if (entry.isFile()) {
      files.push(name);
    }
  }
  return files.sort();
}

async function pageEntries(directory) {
  const entries = [];
  for (const path of await walk(directory)) {
    entries.push({ path, hash: hashEntry(path, await readFile(join(directory, path))) });
  }
  return entries;
}

export async function writeOfflineFiles(directory, options = {}) {
  const target = resolve(directory);
  const template = options.template ?? (await readFile(templatePath, "utf-8"));
  const killSwitch = options.killSwitch ?? (await readFile(killSwitchTemplatePath, "utf-8"));
  const files = await pageEntries(target);

  if (!files.some((entry) => entry.path === "index.html")) {
    throw new Error(`The page folder has no index.html: ${target}`);
  }
  if (!template.includes(BUILD_ID_PLACEHOLDER)) {
    throw new Error("The worker template has no build ID placeholder.");
  }
  if (!template.includes(HASH_RULE_PLACEHOLDER)) {
    throw new Error("The worker template has no hash rule placeholder.");
  }

  // Hash the manifest body with the template. The build ID is not part of the
  // body, so the hash never folds into itself.
  const workerTemplate = template.replace(HASH_RULE_PLACEHOLDER, hashRuleSource);
  const body = JSON.stringify({ schemaVersion: SCHEMA_VERSION, files });
  const buildId = sha256(`${body}\n${workerTemplate}`);
  const manifest = JSON.stringify({ schemaVersion: SCHEMA_VERSION, buildId, files });

  await writeFile(join(target, MANIFEST_NAME), `${manifest}\n`, "utf-8");
  await writeFile(
    join(target, WORKER_NAME),
    renderWorker(template, buildId),
    "utf-8",
  );
  await writeFile(join(target, KILL_SWITCH_NAME), killSwitch, "utf-8");

  return { buildId, files: files.map((entry) => entry.path), manifest };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const directory = process.argv[2] ?? resolve(import.meta.dirname, "../public");
  const result = await writeOfflineFiles(directory);
  console.log(`Wrote ${result.files.length} page files and build ${result.buildId}.`);
}
