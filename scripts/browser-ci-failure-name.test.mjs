import assert from "node:assert/strict";
import test from "node:test";
import { findFirstFailedTestName } from "./browser-ci-failure-name.mjs";

test("finds the first failed test while ignoring passing and skipped tests", () => {
  const output = [
    "✔ passing case (0.5ms)",
    "﹣ skipped case (0.2ms) # not applicable",
    "✖ first failed case (2.3ms)",
    "✖ second failed case (1.1ms)",
  ].join("\n");

  assert.equal(findFirstFailedTestName(output), "first failed case");
});

test("handles ANSI-colored failed test lines", () => {
  assert.equal(
    findFirstFailedTestName("\u001B[31m✖ browser failure (3ms)\u001B[39m"),
    "browser failure",
  );
});

test("returns no failure for passing and skipped cases", () => {
  assert.equal(
    findFirstFailedTestName(
      "✔ passing case (1ms)\n﹣ skipped case (2ms) # not applicable",
    ),
    null,
  );
});
