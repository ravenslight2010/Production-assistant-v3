import { appendFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import { findFirstFailedTestName } from "./browser-ci-failure-name.mjs";

const browser = process.argv[2];
const supportedBrowsers = new Set(["chromium", "webkit", "firefox"]);

if (!supportedBrowsers.has(browser)) {
  console.error(
    `Expected browser engine chromium, webkit, or firefox; received ${browser ?? "nothing"}.`,
  );
  process.exit(2);
}

const startedAt = performance.now();
const child = spawn(
  "bash",
  ["scripts/run-browser-suite-with-evidence.sh", browser],
  { stdio: ["inherit", "pipe", "inherit"] },
);
let firstFailedTest = null;
let stdoutRemainder = "";
child.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);

  const lines = `${stdoutRemainder}${chunk}`.split(/\r?\n/u);
  stdoutRemainder = lines.pop() ?? "";
  firstFailedTest ??= findFirstFailedTestName(lines.join("\n"));
});
const exitCode = await new Promise((resolve) => {
  child.once("error", (error) => {
    console.error(`Could not start the ${browser} browser suite: ${error.message}`);
    resolve(1);
  });
  child.once("close", (code) => {
    firstFailedTest ??= findFirstFailedTestName(stdoutRemainder);
    resolve(code ?? 1);
  });
});
const durationSeconds = ((performance.now() - startedAt) / 1000).toFixed(1);
const result = exitCode === 0 ? "success" : "failure";

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `result=${result}\nduration_seconds=${durationSeconds}\nfirst_failed_test=${firstFailedTest ?? ""}\n`,
  );
}

console.log(
  `${browser} browser suite ${result} in ${durationSeconds} seconds.`,
);
process.exitCode = exitCode;
