import { spawn, spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, firefox, webkit } from "playwright";

const expectedPanels = ["Tables", "Changes", "Schema", "Sessions", "Checks", "Roles", "Status"];
const engines = { chromium, firefox, webkit };
// CMSC127_BROWSER chooses the engine. Chromium is the default, so a run
// without the variable checks the browser the workflow already used.
const engineName = process.env["CMSC127_BROWSER"] ?? "chromium";
const engine = engines[engineName];
if (engine === undefined) {
  console.error(`CMSC127_BROWSER holds ${JSON.stringify(engineName)}. Use chromium, firefox, or webkit.`);
  process.exit(1);
}
const python = resolve(process.platform === "win32" ? ".venv\\Scripts\\python.exe" : ".venv/bin/python");
const projectRoot = resolve("smoke-project");
// Each engine writes its own evidence, so three runs keep three logs.
const artifactRoot = resolve("smoke-artifacts", engineName);
const serverScript = resolve("server.py");
// A gate that runs beside another gate reserves its own port. CMSC127_PORT
// sets that port. The value below is the one this script used before the port
// became a choice.
const port = process.env["CMSC127_PORT"] ?? "55442";

if (!process.env["CMSC127_DATABASE_URL"]) {
  console.error("Set CMSC127_DATABASE_URL to a disposable database before the browser smoke.");
  process.exit(1);
}

function runSql(statements) {
  const program = [
    "import os",
    "import psycopg",
    "with psycopg.connect(os.environ['CMSC127_DATABASE_URL'], autocommit=True) as connection:",
    ...statements.map((statement) => `    connection.execute(${JSON.stringify(statement)})`),
  ].join("\n");
  const completed = spawnSync(python, ["-c", program], { stdio: "inherit" });
  if (completed.status !== 0) {
    throw new Error("The smoke fixture SQL failed.");
  }
}

const seedSql = [
  "CREATE TABLE IF NOT EXISTS public.smoke_student (id integer PRIMARY KEY, name text NOT NULL)",
  "TRUNCATE public.smoke_student",
  "INSERT INTO public.smoke_student VALUES (1, 'Ana'), (2, 'Ben')",
];
runSql(seedSql);

await mkdir(projectRoot, { recursive: true });
await mkdir(artifactRoot, { recursive: true });
await writeFile(
  resolve(projectRoot, "README.md"),
  "```mermaid\nerDiagram\n  smoke_student {\n    int id PK\n    text name\n  }\n```\n",
  "utf-8",
);

const log = [];
function record(line) {
  log.push(line);
}

const server = spawn(python, [serverScript, "--no-browser"], {
  cwd: projectRoot,
  env: { ...process.env, CMSC127_PORT: port },
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});

let serverOutput = "";
server.stdout.on("data", (chunk) => {
  serverOutput += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  serverOutput += chunk.toString();
});

let browser;
let failure = null;

try {
  const startupDeadline = Date.now() + 15_000;
  let address;
  while (Date.now() < startupDeadline) {
    const match = /Local harness page: (http:\/\/127\.0\.0\.1:\d+\/)/.exec(serverOutput);
    if (match?.[1]) {
      address = match[1];
      break;
    }
    if (server.exitCode !== null) {
      break;
    }
    await delay(50);
  }
  if (!address) {
    throw new Error(`The harness did not print its address. ${serverOutput}`);
  }
  record(`address: ${address}`);

  browser = await engine.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const browserErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      browserErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => browserErrors.push(error.message));

  await page.goto(address, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => document.querySelectorAll("#panels button").length === 7,
    undefined,
    { timeout: 10_000 },
  );
  const panelLabels = await page.locator("#panels button").allTextContents();
  if (JSON.stringify(panelLabels) !== JSON.stringify(expectedPanels)) {
    throw new Error(`Unexpected panels: ${JSON.stringify(panelLabels)}`);
  }
  record(`panels: ${panelLabels.join(", ")}`);

  await page.waitForFunction(
    () => document.querySelector("#poll-summary")?.textContent?.startsWith("Last table poll:")
      || document.querySelector("#connection-message")?.textContent?.length,
    undefined,
    { timeout: 15_000 },
  );
  const pollSummary = await page.locator("#poll-summary").textContent();
  if (!pollSummary?.startsWith("Last table poll:")) {
    const message = await page.locator("#connection-message").textContent();
    throw new Error(`The page did not connect to PostgreSQL. ${message ?? "No status message."}`);
  }
  record(`poll: ${pollSummary}`);

  const tablesText = await page.locator("#panel-content").textContent();
  if (!tablesText?.includes("smoke_student") || !tablesText?.includes("Ana")) {
    throw new Error(`The Tables panel did not render the seeded rows: ${tablesText ?? ""}`);
  }
  await page.screenshot({ path: resolve(artifactRoot, "01-tables.png"), fullPage: true });

  let panelNumber = 2;
  let schemaSvgs = [];
  let schemaText = [];
  let schemaLabelFont = "";
  let schemaPageFont = "";
  let schemaLabelColor = { actual: "", expected: "" };
  for (const panel of expectedPanels.slice(1)) {
    const button = page.getByRole("button", { name: panel, exact: true });
    await button.click();
    if (await button.getAttribute("aria-pressed") !== "true") {
      throw new Error(`The ${panel} tab did not become active.`);
    }
    await page.waitForTimeout(panel === "Schema" ? 1_500 : 250);
    if (panel === "Schema") {
      await page.waitForFunction(
        () => {
          const nodes = [...document.querySelectorAll(".mermaid")];
          return nodes.length === 2 && nodes.every((node) => node.querySelector("svg") !== null);
        },
        undefined,
        { timeout: 10_000 },
      );
      const schemaNodes = await page.locator(".mermaid").evaluateAll((nodes) =>
        nodes.map((node) => ({
          svgs: node.querySelectorAll("svg").length,
          text: node.textContent ?? "",
        })),
      );
      schemaSvgs = schemaNodes.map((node) => node.svgs);
      schemaText = schemaNodes.map((node) => node.text);
      schemaLabelFont = await page
        .locator(".mermaid .nodeLabel")
        .first()
        .evaluate((node) => getComputedStyle(node).fontFamily);
      schemaPageFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
      schemaLabelColor = await page.evaluate(() => {
        const labels = [...document.querySelectorAll(".mermaid p")];
        const probe = document.createElement("span");
        probe.style.color = getComputedStyle(document.documentElement)
          .getPropertyValue("--text")
          .trim();
        document.body.append(probe);
        const expected = getComputedStyle(probe).color;
        probe.remove();
        const first = labels[0];
        return {
          count: labels.length,
          actual: first === undefined ? "" : getComputedStyle(first).color,
          expected,
        };
      });
    }
    const name = `${String(panelNumber).padStart(2, "0")}-${panel.toLowerCase()}.png`;
    panelNumber += 1;
    await page.screenshot({ path: resolve(artifactRoot, name), fullPage: true });
  }

  if (JSON.stringify(schemaSvgs) !== JSON.stringify([1, 1])) {
    throw new Error(`The Schema panel did not draw both diagrams: ${JSON.stringify(schemaSvgs)}`);
  }
  if (schemaText.some((text) => /Syntax error/i.test(text))) {
    throw new Error(`A schema diagram failed to render: ${JSON.stringify(schemaText)}`);
  }
  if (!schemaText.every((text) => text.includes("smoke_student"))) {
    throw new Error(`A schema diagram did not draw the expected entity: ${JSON.stringify(schemaText)}`);
  }
  record(`schema diagrams: ${JSON.stringify(schemaSvgs)}`);

  const pageFont = schemaPageFont;
  const labelFont = schemaLabelFont;
  if (labelFont !== pageFont) {
    throw new Error(`A schema label uses ${labelFont}, not the page font ${pageFont}.`);
  }
  record(`schema label font: ${labelFont}`);

  if (schemaLabelColor.count === 0) {
    throw new Error("No diagram label was found to check.");
  }
  if (schemaLabelColor.count !== 12) {
    throw new Error(`Expected 12 diagram labels, found ${schemaLabelColor.count}.`);
  }
  if (schemaLabelColor.actual !== schemaLabelColor.expected) {
    throw new Error(
      `A diagram label uses ${schemaLabelColor.actual}, not the text colour ${schemaLabelColor.expected}.`,
    );
  }
  record(`schema labels: ${schemaLabelColor.count}, colour ${schemaLabelColor.actual}`);

  const themes = [
    "upv-light", "upv-dark", "github-light", "github-dark", "one-dark", "nord",
    "solarized-light", "solarized-dark", "catppuccin-latte", "catppuccin-mocha",
    "tokyo-night", "gruvbox-light", "gruvbox-dark", "sofia-light", "sofia-dark",
  ];
  await page.setViewportSize({ width: 360, height: 800 });
  for (const theme of themes) {
    await page.evaluate((value) => localStorage.setItem("cmsc127-theme", value), theme);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelectorAll("#panels button").length === 7,
      undefined,
      { timeout: 10_000 },
    );
    await page.waitForFunction(
      () => document.querySelectorAll("#panel-content tbody tr").length > 0,
      undefined,
      { timeout: 10_000 },
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (overflow > 0) {
      throw new Error(`The ${theme} theme overflows 360 px by ${overflow} px.`);
    }
  }
  record(`360 px: ${themes.length} themes, no horizontal overflow`);

  if (browserErrors.length > 0) {
    throw new Error(`Browser errors: ${browserErrors.join(" | ")}`);
  }
  record(`Browser smoke passed. Rendered ${panelLabels.length} tabs and both schema diagrams. No console or page errors.`);
} catch (error) {
  failure = error instanceof Error ? error : new Error(String(error));
  record(`FAILED: ${failure.message}`);
  if (browser) {
    const pages = browser.contexts().flatMap((context) => context.pages());
    const page = pages[0];
    if (page) {
      try {
        await page.screenshot({ path: resolve(artifactRoot, "failure.png"), fullPage: true });
      } catch {
        record("The failure screenshot could not be written.");
      }
    }
  }
} finally {
  record(`os: ${process.platform} ${process.arch}`);
  record(`node: ${process.version}`);
  if (browser) {
    record(`${engineName}: ${browser.version()}`);
  }
  record(`run: ${process.env.GITHUB_RUN_ID ?? "local"} attempt ${process.env.GITHUB_RUN_ATTEMPT ?? "local"}`);
  record(`commit: ${process.env.GITHUB_SHA ?? "local"}`);
  record(`server output: ${serverOutput.trim() || "(none)"}`);
  await writeFile(resolve(artifactRoot, "smoke.log"), `${log.join("\n")}\n`, "utf-8");
  console.log(log.join("\n"));

  try {
    if (browser) {
      await browser.close();
    }
  } finally {
    if (server.exitCode === null) {
      const stopped = new Promise((resolveExit) => server.once("exit", resolveExit));
      server.kill();
      await stopped;
    }
  }
  runSql(["DROP TABLE IF EXISTS public.smoke_student"]);
}

if (failure) {
  process.exitCode = 1;
}
