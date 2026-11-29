import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { findFirstFailedTestName } from "./browser-ci-failure-name.mjs";

export const STABILITY_FILES = Object.freeze([
  "e2e/accounts.browser.test.mjs",
  "e2e/inventory.browser.test.mjs",
  "e2e/schedule.browser.test.mjs",
]);
export const STABILITY_REPETITIONS = 3;
export const STABILITY_TEST_TIMEOUT_MS = 180_000;
export const STABILITY_FILE_TIMEOUT_MS = 240_000;

const SUPPORTED_ENGINES = new Set(["chromium", "webkit"]);
const MAX_CAPTURED_OUTPUT = 2 * 1024 * 1024;

export function buildStabilityPlan(engine) {
  if (!SUPPORTED_ENGINES.has(engine)) {
    throw new Error("Stability coverage supports only chromium and webkit.");
  }
  return Array.from({ length: STABILITY_REPETITIONS }, (_, repetition) =>
    STABILITY_FILES.map((file) => ({ engine, file, repetition: repetition + 1 }))).flat();
}

export function browserStabilityArguments(file, testTimeoutMs = STABILITY_TEST_TIMEOUT_MS) {
  if (!STABILITY_FILES.includes(file)) throw new Error("Unsupported stability browser file.");
  if (!Number.isSafeInteger(testTimeoutMs) || testTimeoutMs < 1_000 || testTimeoutMs > 600_000) {
    throw new Error("Browser test timeout must be between 1,000 and 600,000 ms.");
  }
  return ["--test", `--test-timeout=${testTimeoutMs}`, file];
}

export function sanitizeStabilityTestName(value) {
  if (typeof value !== "string") return null;
  const sanitized = value.replace(/[\u0000-\u001f\u007f]+/gu, " ").replace(/\s+/gu, " ").trim();
  return sanitized ? sanitized.slice(0, 200) : null;
}

function terminateProcessTree(child) {
  if (!child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", windowsHide: true });
    return;
  }
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    try { child.kill("SIGKILL"); } catch { /* Already closed. */ }
  }
}

export function spawnWithDeadline(command, args, {
  env = process.env,
  cwd = process.cwd(),
  timeoutMs,
  spawnImpl = spawn,
} = {}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 600_000) {
    throw new Error("Process deadline must be between 1 and 600,000 ms.");
  }
  return new Promise((resolve) => {
    const child = spawnImpl(command, args, {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      detached: process.platform !== "win32",
    });
    let output = "";
    let timedOut = false;
    let settled = false;
    const capture = (chunk) => {
      if (output.length < MAX_CAPTURED_OUTPUT) {
        output = `${output}${chunk}`.slice(0, MAX_CAPTURED_OUTPUT);
      }
    };
    child.stdout.on("data", capture);
    child.stderr.on("data", capture);
    const timer = setTimeout(() => {
      timedOut = true;
      terminateProcessTree(child);
    }, timeoutMs);
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...result, output, timedOut });
    };
    child.once("error", (error) => finish({ code: 1, signal: null, startError: error.message }));
    child.once("close", (code, signal) => finish({ code, signal, startError: null }));
  });
}

export async function runBrowserStability(engine, {
  cwd = process.cwd(),
  env = process.env,
  logPath = path.join("test-results", "browser-stability", `${engine}.jsonl`),
  spawnImpl = spawn,
} = {}) {
  const plan = buildStabilityPlan(engine);
  mkdirSync(path.dirname(logPath), { recursive: true });
  writeFileSync(logPath, "", { flag: "w" });
  let failed = false;

  for (const item of plan) {
    const startedAt = performance.now();
    const childEnv = {
      ...env,
      BROWSER: engine,
      BROWSER_ENGINE: engine,
      V3_BROWSER_CAPTURE_SCREENSHOTS: "0",
    };
    delete childEnv.V3_BROWSER_FAILURE_EVIDENCE_DIR;
    const result = await spawnWithDeadline(
      process.execPath,
      browserStabilityArguments(item.file),
      {
        cwd,
        env: childEnv,
        timeoutMs: STABILITY_FILE_TIMEOUT_MS,
        spawnImpl,
      },
    );
    const firstFailedTest = sanitizeStabilityTestName(findFirstFailedTestName(result.output));
    const record = {
      engine,
      file: item.file,
      repetition: item.repetition,
      result: result.code === 0 && !result.timedOut && !result.startError ? "pass" : "fail",
      durationMs: Math.round(performance.now() - startedAt),
      exitCode: result.code,
      signal: result.signal,
      timedOut: result.timedOut,
      startError: result.startError ? "process-start-failed" : null,
      firstFailedTest,
    };
    const line = JSON.stringify(record);
    appendFileSync(logPath, `${line}\n`);
    console.log(line);
    if (record.result !== "pass") failed = true;
  }
  return failed ? 1 : 0;
}

const invokedDirectly = process.argv[1]
  && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (invokedDirectly) {
  try {
    process.exitCode = await runBrowserStability(process.argv[2]);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Browser stability runner failed.");
    process.exitCode = 2;
  }
}
