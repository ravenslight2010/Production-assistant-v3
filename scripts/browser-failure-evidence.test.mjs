import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

import { installBrowserFailureTracing } from "../e2e/browser-failure-tracing.mjs";

const runnerPath = resolve("scripts/run-browser-suite-with-evidence.sh");

function fakeBrowserType(engineName, createdTracePaths) {
  return {
    name: () => engineName,
    async launch() {
      const contexts = [];
      const browser = {
        async newContext() {
          const context = {
            tracing: {
              async start(options) {
                context.traceOptions = options;
              },
              async stop(options) {
                if (options?.path) {
                  createdTracePaths.push(options.path);
                  await writeFile(options.path, `trace-${engineName}`);
                }
              },
            },
            async close() {
              context.closed = true;
            },
          };
          contexts.push(context);
          return context;
        },
        async newPage() {
          const context = await browser.newContext();
          return { context: () => context };
        },
        async close() {
          browser.closed = true;
        },
      };
      return browser;
    },
  };
}

async function writeFakePnpm(binDirectory) {
  const executable = join(binDirectory, "pnpm");
  await writeFile(
    executable,
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" > "$FAKE_BROWSER_COMMAND_LOG"
mkdir -p "$V3_BROWSER_FAILURE_EVIDENCE_DIR/traces" test-results/qc-visual "$V3_BROWSER_TEMP_SCREENSHOTS_DIR"
printf 'generated trace' > "$V3_BROWSER_FAILURE_EVIDENCE_DIR/traces/$BROWSER_ENGINE-123-001.zip"
printf 'unrelated trace note' > "$V3_BROWSER_FAILURE_EVIDENCE_DIR/traces/unrelated.txt"
printf 'source workbook' > "$V3_BROWSER_FAILURE_EVIDENCE_DIR/source.xlsx"
printf 'generated visual screenshot' > test-results/qc-visual/failure.png
printf 'source workbook' > test-results/qc-visual/source.xlsx
printf 'unrelated visual note' > test-results/qc-visual/notes.txt
printf 'generated temp screenshot' > "$V3_BROWSER_TEMP_SCREENSHOTS_DIR/v3-failure.png"
printf 'unrelated temp file' > "$V3_BROWSER_TEMP_SCREENSHOTS_DIR/other.txt"
printf 'synthetic browser test log\\n'
exit "\${FAKE_BROWSER_STATUS:-1}"
`,
    { mode: 0o755 },
  );
  return executable;
}

async function runEvidenceCollector(t, { status, engine = "webkit" }) {
  const directory = await mkdtemp(join(tmpdir(), "browser-evidence-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const projectDirectory = join(directory, "project");
  const binDirectory = join(directory, "bin");
  const screenshotDirectory = join(directory, "temp-screenshots");
  const commandLogPath = join(projectDirectory, "pnpm-command.txt");
  await mkdir(projectDirectory, { recursive: true });
  await mkdir(binDirectory, { recursive: true });
  await mkdir(screenshotDirectory, { recursive: true });
  const scriptPath = join(projectDirectory, "run-browser-suite-with-evidence.sh");
  await writeFile(scriptPath, await readFile(runnerPath));
  await writeFakePnpm(binDirectory);

  const result = spawnSync("bash", [scriptPath, engine], {
    cwd: projectDirectory,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDirectory}:${process.env.PATH}`,
      V3_BROWSER_TEMP_SCREENSHOTS_DIR: screenshotDirectory,
      FAKE_BROWSER_COMMAND_LOG: commandLogPath,
      FAKE_BROWSER_STATUS: String(status),
    },
  });
  return {
    directory: projectDirectory,
    browserCommand: await readFile(commandLogPath, "utf8"),
    evidenceDirectory: join(projectDirectory, "test-results/browser-failure", engine),
    screenshotDirectory,
    result,
  };
}

test("failed runs retain engine-labeled traces and generated screenshots only", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "browser-trace-bootstrap-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const createdTracePaths = [];
  const browserTypes = ["chromium", "webkit", "firefox"].map((engine) =>
    fakeBrowserType(engine, createdTracePaths),
  );

  await installBrowserFailureTracing({
    browserTypes,
    evidenceDirectory: directory,
  });

  for (const engine of ["chromium", "webkit", "firefox"]) {
    const browserType = browserTypes.find((type) => type.name() === engine);
    const browser = await browserType.launch();
    const context = await browser.newContext();
    assert.deepEqual(context.traceOptions, {
      name: `${engine} browser suite`,
      screenshots: true,
      snapshots: true,
      sources: false,
    });
    await context.close();
    await browser.close();
  }

  assert.equal(createdTracePaths.length, 3);
  for (const engine of ["chromium", "webkit", "firefox"]) {
    assert.ok(createdTracePaths.some((path) => path.includes(`/${engine}-`)));
  }
  for (const tracePath of createdTracePaths) {
    assert.match(await readFile(tracePath, "utf8"), /^trace-/);
  }
});

test("failed collector retains logs, traces, and screenshots but excludes unrelated files", async (t) => {
  const { evidenceDirectory, screenshotDirectory, result } =
    await runEvidenceCollector(t, { status: 1, engine: "chromium" });
  assert.equal(result.status, 1, result.stderr);

  const files = [];
  async function collect(directory, prefix = "") {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const relativePath = join(prefix, entry.name);
      if (entry.isDirectory()) await collect(join(directory, entry.name), relativePath);
      else files.push(relativePath);
    }
  }
  await collect(evidenceDirectory);
  assert.ok(files.includes("test.log"));
  assert.ok(files.includes("traces/chromium-123-001.zip"));
  assert.ok(files.includes("screenshots/v3-failure.png"));
  assert.ok(files.includes("screenshots/qc-visual/failure.png"));
  assert.ok(files.every((path) => !/\.(xlsx|txt)$/.test(path)));
  assert.match(await readFile(join(evidenceDirectory, "test.log"), "utf8"), /synthetic browser test log/);
  assert.deepEqual(await readdir(screenshotDirectory), ["other.txt"]);
});

test("WebKit uses its serialized test command while other engines keep the default", async (t) => {
  const webkit = await runEvidenceCollector(t, { status: 1, engine: "webkit" });
  assert.equal(webkit.browserCommand.trim(), "test:browser:webkit");
  const chromium = await runEvidenceCollector(t, { status: 0, engine: "chromium" });
  assert.equal(chromium.browserCommand.trim(), "test:browser");
});

test("passing collector removes traces and screenshot diagnostics", async (t) => {
  const {
    evidenceDirectory,
    directory,
    screenshotDirectory,
    result,
  } = await runEvidenceCollector(t, { status: 0, engine: "chromium" });
  assert.equal(result.status, 0, result.stderr);

  await assert.rejects(
    readFile(evidenceDirectory),
    (error) => error.code === "ENOENT",
  );
  await assert.rejects(
    readFile(join(directory, "test-results/qc-visual/failure.png")),
    (error) => error.code === "ENOENT",
  );
  assert.deepEqual(await readdir(screenshotDirectory), ["other.txt"]);
});
