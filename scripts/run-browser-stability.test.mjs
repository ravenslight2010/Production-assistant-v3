import assert from "node:assert/strict";
import test from "node:test";
import {
  browserStabilityArguments,
  buildStabilityPlan,
  runBrowserStability,
  sanitizeStabilityTestName,
  spawnWithDeadline,
  STABILITY_FILES,
} from "./run-browser-stability.mjs";

test("stability plan runs each bounded browser file exactly three times", () => {
  for (const engine of ["chromium", "webkit"]) {
    const plan = buildStabilityPlan(engine);
    assert.equal(plan.length, 9);
    for (const file of STABILITY_FILES) {
      assert.deepEqual(plan.filter((item) => item.file === file).map((item) => item.repetition), [1, 2, 3]);
    }
    assert.ok(plan.every((item) => item.engine === engine));
  }
  assert.throws(() => buildStabilityPlan("firefox"), /only chromium and webkit/u);
});

test("browser commands use Node's cross-platform runner and an explicit test timeout", () => {
  assert.deepEqual(browserStabilityArguments(STABILITY_FILES[0], 123_000), [
    "--test", "--test-timeout=123000", STABILITY_FILES[0],
  ]);
  assert.throws(() => browserStabilityArguments("e2e/other.browser.test.mjs"), /Unsupported/u);
  assert.throws(() => browserStabilityArguments(STABILITY_FILES[0], 20), /timeout/u);
});

test("stability summaries bound and flatten test names without retaining raw output", () => {
  assert.equal(sanitizeStabilityTestName("  first\nsecond\u0000  "), "first second");
  assert.equal(sanitizeStabilityTestName("x".repeat(250)).length, 200);
  assert.equal(sanitizeStabilityTestName("\n"), null);
  assert.equal(sanitizeStabilityTestName(null), null);
});

test("process deadlines terminate a stalled child cross-platform", async () => {
  const result = await spawnWithDeadline(process.execPath, ["-e", "setTimeout(() => {}, 10_000)"], {
    timeoutMs: 100,
  });
  assert.equal(result.timedOut, true);
  assert.notEqual(result.code, 0);
});

test("runner emits one sanitized JSON log record per planned execution", async () => {
  const { mkdtemp, readFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const directory = await mkdtemp(`${tmpdir()}/v3-stability-test-`);
  try {
    const { EventEmitter } = await import("node:events");
    const fakeSpawn = () => {
      const child = new EventEmitter();
      child.stdout = new EventEmitter();
      child.stderr = new EventEmitter();
      child.pid = 12_345;
      setImmediate(() => {
        child.stdout.emit("data", "raw stack traces are not retained\n");
        child.emit("close", 0, null);
      });
      return child;
    };
    const logPath = `${directory}/stability.jsonl`;
    const exitCode = await runBrowserStability("chromium", { logPath, spawnImpl: fakeSpawn });
    assert.equal(exitCode, 0);
    const lines = (await readFile(logPath, "utf8")).trim().split("\n");
    assert.equal(lines.length, 9);
    const records = lines.map((line) => JSON.parse(line));
    assert.ok(records.every((record) => record.result === "pass" && record.firstFailedTest === null));
    assert.doesNotMatch(await readFile(logPath, "utf8"), /raw stack traces/u);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
