import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The offline build writes the manifest and the worker into the built page.
// These tests state what it must do.

const root = resolve(import.meta.dirname, "../..");
const fixtureRoot = resolve(root, ".vitest/offline-fixture");

async function fixture(directory: string, appSource = "export const a = 1;\n"): Promise<string> {
  await mkdir(resolve(directory, "vendor"), { recursive: true });
  await writeFile(resolve(directory, "index.html"), "<!doctype html><title>a</title>\n", "utf-8");
  await writeFile(resolve(directory, "app.js"), appSource, "utf-8");
  await writeFile(resolve(directory, "vendor", "mermaid.min.js"), "// mermaid\n", "utf-8");
  return directory;
}

describe("offline build", () => {
  it("writes a manifest with one hash per page file", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const target = await fixture(fixtureRoot);
    const result = await writeOfflineFiles(target);
    const manifest = JSON.parse(await readFile(resolve(target, "offline-manifest.json"), "utf-8"));
    expect(manifest.files.map((entry: { path: string }) => entry.path)).toEqual([
      "app.js", "index.html", "vendor/mermaid.min.js",
    ]);
    const app = await readFile(resolve(target, "app.js"));
    expect(manifest.files[0].hash).toBe(createHash("sha256").update(app).digest("hex"));
    expect(manifest.buildId).toBe(result.buildId);
    expect(result.buildId).toMatch(/^[0-9a-f]{64}$/);
    const worker = await readFile(resolve(target, "service-worker.js"), "utf-8");
    expect(worker).toContain(`"${result.buildId}"`);
    expect(worker).not.toContain("__OFFLINE_BUILD_ID__");
  });

  it("writes the same bytes for the same page", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const target = await fixture(fixtureRoot);
    const first = await writeOfflineFiles(target);
    const firstManifest = await readFile(resolve(target, "offline-manifest.json"), "utf-8");
    const second = await writeOfflineFiles(target);
    expect(second.buildId).toBe(first.buildId);
    expect(await readFile(resolve(target, "offline-manifest.json"), "utf-8")).toBe(firstManifest);
  });

  it("keeps generated files out of the manifest", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const target = await fixture(fixtureRoot);
    const first = await writeOfflineFiles(target);
    const second = await writeOfflineFiles(target);
    const manifest = JSON.parse(await readFile(resolve(target, "offline-manifest.json"), "utf-8"));
    const paths = manifest.files.map((entry: { path: string }) => entry.path);
    expect(paths).not.toContain("service-worker.js");
    expect(paths).not.toContain("offline-manifest.json");
    expect(second.buildId).toBe(first.buildId);
  });

  it("leaves the version stamp out of the manifest and the build ID", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const target = await fixture(resolve(root, ".vitest/offline-stamp"));
    await rm(resolve(target, "version.json"), { force: true });
    const first = await writeOfflineFiles(target);
    await writeFile(
      resolve(target, "version.json"),
      '{"commit":"1111111111111111111111111111111111111111","run":"1","attempt":"1"}\n',
      "utf-8",
    );
    const second = await writeOfflineFiles(target);
    const manifest = JSON.parse(await readFile(resolve(target, "offline-manifest.json"), "utf-8"));
    const paths = manifest.files.map((entry: { path: string }) => entry.path);
    expect(paths).not.toContain("version.json");
    expect(second.buildId).toBe(first.buildId);
  });

  it("changes the build ID when one page file changes", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const first = await writeOfflineFiles(await fixture(fixtureRoot));
    const second = await writeOfflineFiles(await fixture(fixtureRoot, "export const a = 2;\n"));
    expect(second.buildId).not.toBe(first.buildId);
  });

  it("writes the kill-switch worker beside the worker", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const target = await fixture(fixtureRoot);
    await writeOfflineFiles(target);
    const worker = await readFile(resolve(target, "service-worker.kill-switch.js"), "utf-8");
    expect(worker).toContain("cmsc127-harness-");
    expect(worker).toContain("unregister");
  });

  it("refuses a page folder with no index.html", async () => {
    const { writeOfflineFiles } = await import("../../scripts/build-offline.mjs");
    const target = resolve(root, ".vitest/offline-empty");
    await mkdir(target, { recursive: true });
    await expect(writeOfflineFiles(target)).rejects.toThrow(/index\.html/);
  });

  it("hashes index.html without its HTML comments, against the saved live bytes", async () => {
    // Netlify adds one HTML comment to the page it serves. The saved live
    // bytes (tests/fixtures/netlify-index-live.html) carry that comment; the
    // committed public/index.html does not. Both must hash the same, and a
    // changed tag or script must still fail.
    const { hashEntry } = await import("../../scripts/build-offline.mjs");
    const committed = await readFile(resolve(root, "public", "index.html"));
    const live = await readFile(resolve(root, "tests", "fixtures", "netlify-index-live.html"));
    expect(live.toString("utf-8")).not.toBe(committed.toString("utf-8"));
    expect(live.toString("utf-8")).toContain("<!--");
    expect(hashEntry("index.html", live)).toBe(hashEntry("index.html", committed));
    const changedTag = Buffer.from(
      committed.toString("utf-8").replace("<title>CMSC 127 Harness</title>", "<title>Changed</title>"),
      "utf-8",
    );
    expect(hashEntry("index.html", changedTag)).not.toBe(hashEntry("index.html", committed));
    const script = Buffer.from("console.log('page');\n", "utf-8");
    const changedScript = Buffer.from("console.log('changed');\n", "utf-8");
    expect(hashEntry("app.js", changedScript)).not.toBe(hashEntry("app.js", script));
    // Every other file hashes its exact bytes, comment or not.
    expect(hashEntry("app.js", Buffer.from("// a comment\nconsole.log('page');\n", "utf-8")))
      .not.toBe(hashEntry("app.js", script));
  });

  it("fills the worker's hash rule placeholder", async () => {
    const { writeOfflineFiles, renderWorker } = await import("../../scripts/build-offline.mjs");
    const { readFileSync } = await import("node:fs");
    const template = readFileSync(resolve(root, "src", "service-worker.template.js"), "utf-8");
    expect(template).toContain("__OFFLINE_HASH_RULE__");
    const worker = renderWorker(template, "a".repeat(64));
    expect(worker).not.toContain("__OFFLINE_HASH_RULE__");
    expect(worker).not.toContain("__OFFLINE_BUILD_ID__");
    expect(worker).toContain("stripHtmlComments");
    expect(worker).not.toMatch(/^export /m);
    const target = await fixture(fixtureRoot);
    const result = await writeOfflineFiles(target);
    const written = await readFile(resolve(target, "service-worker.js"), "utf-8");
    expect(written).toBe(renderWorker(template, result.buildId));
  });
});
