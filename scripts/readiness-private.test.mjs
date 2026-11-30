import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { privateCounts, privateQualification, privateTestArguments } from "./readiness-private.mjs";
import { retrievePrivateFixtures, validFixturePath } from "./readiness-private-inputs.mjs";
import { isolationSelfTest, runSandbox, sandboxArguments } from "./readiness-private-sandbox.mjs";

const contract = JSON.parse(readFileSync(new URL("../readiness/contract.json", import.meta.url)));
const unconfigured = { ...contract, privateWorkbooks: { ...contract.privateWorkbooks, expectationsDigest: null } };
const policy = { ...contract, privateWorkbooks: { ...contract.privateWorkbooks, expectationsDigest: "e".repeat(64) } };
const context = { repository: contract.repository, commit: "a".repeat(40), tree: "b".repeat(40), lock: "c".repeat(64),
  run: "1", attempt: "1", event: "push", head: null, merge: null };
const env = { GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: context.repository,
  READINESS_CORPUS_TOKEN: "synthetic-fixture-token" };
const canary = "SYNTHETIC-sensitive-customer-filename.xlsx";
const defaults = { env, isolate: async () => true, retrieve: async () => {},
  sandbox: async () => ({ exit: 0, blocked: false, durationMs: 1, output: "# pass 6\n# fail 0\n# skipped 0\n" }) };

test("hosted workbook tests cannot run from PRs, non-main refs, other repositories or local calls", async () => {
  for (const change of [
    { context: { ...context, event: "pull_request" } }, { context: { ...context, event: "pull_request_target" } },
    { context: { ...context, event: "local" } }, { env: { ...env, GITHUB_ACTIONS: "false" } },
    { env: { ...env, GITHUB_REF: "refs/heads/other" } },
    { env: { ...env, GITHUB_REPOSITORY: "other/repo" } },
  ]) {
    const result = await privateQualification(policy, change.context ?? context, {
      ...defaults, ...change, isolate: () => assert.fail("untrusted execution must stop before data access"),
    });
    assert.equal(result.reason, "untrusted-private-trigger");
  }
  for (const ancestor of [false, true]) {
    const result = await privateQualification(policy, { ...context, event: "workflow_dispatch" }, {
      ...defaults, isMainAncestor: () => ancestor,
    });
    assert.equal(result.status, ancestor ? "PASS" : "BLOCKED");
  }
});
test("missing reviewed expectations, credential or isolation fail closed without private retrieval", async () => {
  for (const [current, options, reason] of [
    [policy, { ...defaults, env: { ...env, READINESS_PRIVATE_PREPARED: "false" } }, "private-preparation-failed"],
    [unconfigured, defaults, "private-approved-inputs-not-configured"],
    [policy, { ...defaults, env: { ...env, READINESS_CORPUS_TOKEN: "" } }, "private-corpus-authorization-missing"],
    [policy, { ...defaults, isolate: async () => false }, "private-isolation-unavailable"],
  ]) {
    const result = await privateQualification(current, context, {
      ...options, retrieve: () => assert.fail("must not retrieve private fixtures"),
    });
    assert.equal(result.status, "BLOCKED");
    assert.equal(result.reason, reason);
  }
});
test("only six executed private tests and pinned inputs produce hosted qualification", async () => {
  let root;
  const result = await privateQualification(policy, context, {
    ...defaults, retrieve: async (config, destination, options) => {
      root = destination; assert.equal(options.token, env.READINESS_CORPUS_TOKEN);
      assert.equal(config.revision, policy.privateWorkbooks.revision);
    },
    sandbox: async (options, { signal }) => {
      assert.equal(existsSync(options.fixtures), true);
      assert.ok(!JSON.stringify(options).includes(env.READINESS_CORPUS_TOKEN));
      assert.equal(signal.aborted, false);
      assert.deepEqual(options.args, privateTestArguments(policy));
      return defaults.sandbox();
    },
  });
  assert.equal(result.status, "PASS");
  assert.equal(result.tests.passed, 6);
  assert.equal(result.privateReceipt.assurance, "github-hosted-automatic");
  assert.equal(existsSync(root), false);
  assert.deepEqual(result.commands.map((c) => c.id), ["private-isolation", "private-inputs", "private-corpus-tests"]);
});
test("assertions, skips, missing totals, partial execution and raw errors never turn into a pass or private output", async () => {
  for (const command of [
    { exit: 1, output: `${canary}\n# pass 5\n# fail 1\n# skipped 0\n`, expected: "FAIL" },
    { exit: 0, output: `${canary}\n# pass 5\n# fail 0\n# skipped 1\n`, expected: "BLOCKED" },
    { exit: 0, output: "# pass 0\n# fail 0\n# skipped 0\n", expected: "BLOCKED" },
    { exit: 0, output: "# pass 6\n# fail 0\n", expected: "BLOCKED" },
    { exit: 0, blocked: true, output: "", expected: "BLOCKED" },
    { exit: 0, output: "# pass 6\n# pass 6\n# fail 0\n# skipped 0\n", expected: "BLOCKED" },
  ]) {
    const result = await privateQualification(policy, context, {
      ...defaults, sandbox: async () => ({ blocked: false, durationMs: 1, ...command }),
    });
    assert.equal(result.status, command.expected);
    assert.equal(JSON.stringify(result).includes(canary), false);
  }
  const parent = mkdtempSync(path.join(tmpdir(), "v3-cleanup-test-"));
  try {
    for (const boundary of ["retrieve", "sandbox"]) {
      const result = await privateQualification(policy, context, {
        ...defaults, temporaryRoot: parent, [boundary]: async () => { throw new Error(canary); },
      });
      assert.equal(result.status, "BLOCKED");
      assert.equal(JSON.stringify(result).includes(canary), false);
      assert.deepEqual(readdirSync(parent), []);
    }
  } finally { rmSync(parent, { recursive: true, force: true }); }
});
test("private assertion failures expose allowlisted suite numbers but never titles or private diagnostics", async () => {
  const output = [
    `not ok 4 - ${contract.publicPrivateCorpusSkips[3]}`,
    `not ok 5 - ${contract.publicPrivateCorpusSkips[4]} ${canary}`,
    "# READINESS_PRIVATE_DIAG:capacity:dough-output,shipping-hash",
    "# READINESS_PRIVATE_DIAG:floor-flow:station-metrics",
    "# pass 4", "# fail 2", "# skipped 0",
  ].join("\n");
  const result = await privateQualification(policy, context, {
    ...defaults, sandbox: async () => ({ exit: 1, blocked: false, durationMs: 1, output }),
  });
  assert.equal(result.status, "FAIL");
  assert.equal(result.reason, "private-workbook-assertions-failed-suite-4-suite-5-s4dosh-s5fm");
  assert.ok(result.reason.length <= 100);
  assert.equal(JSON.stringify(result).includes(contract.publicPrivateCorpusSkips[3]), false);
  assert.equal(JSON.stringify(result).includes(canary), false);

  const untrustedDiagnostic = output.replace("dough-output,shipping-hash", "dough-output,customer-data");
  const rejected = await privateQualification(policy, context, {
    ...defaults, sandbox: async () => ({ exit: 1, blocked: false, durationMs: 1, output: untrustedDiagnostic }),
  });
  assert.equal(rejected.reason, "private-workbook-assertions-failed-suite-4-suite-5-s5fm");
  assert.equal(JSON.stringify(rejected).includes("customer-data"), false);

  const untrustedFloor = output.replace("floor-flow:station-metrics", "floor-flow:station-metrics,customer-data");
  const floorRejected = await privateQualification(policy, context, {
    ...defaults, sandbox: async () => ({ exit: 1, blocked: false, durationMs: 1, output: untrustedFloor }),
  });
  assert.equal(floorRejected.reason, "private-workbook-assertions-failed-suite-4-suite-5-s4dosh");
  assert.equal(JSON.stringify(floorRejected).includes("customer-data"), false);

  const noCurrentYield = output.replace("floor-flow:station-metrics", "floor-flow:no-current-yield");
  const noYieldResult = await privateQualification(policy, context, {
    ...defaults, sandbox: async () => ({ exit: 1, blocked: false, durationMs: 1, output: noCurrentYield }),
  });
  assert.equal(noYieldResult.reason, "private-workbook-assertions-failed-suite-4-suite-5-s4dosh-s5fn");
});
test("cancellation aborts retrieval and cleans up its scratch directory", async () => {
  let directory;
  const result = await privateQualification(policy, context, { ...defaults,
    retrieve: async (_config, root, { signal }) => {
      directory = root;
      process.emit("SIGTERM");
      assert.equal(signal.aborted, true);
      throw new Error(canary);
    },
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(existsSync(directory), false);
  assert.equal(JSON.stringify(result).includes(canary), false);
});
test("fixture retrieval pins inputs, keeps metadata bounded and accepts large expectation blobs", async () => {
  const bytes = { "manifest.json": Buffer.from("synthetic-manifest"),
    "parser-expectations.json": Buffer.from("synthetic-reviewed-expectations"),
    "corpus/example.xlsx": Buffer.from("synthetic-workbook") };
  const tree = Object.keys(bytes).map((name, index) => ({
    path: name, type: "blob", mode: "100644", sha: String(index + 1).repeat(40),
  }));
  const config = { ...policy.privateWorkbooks,
    manifestDigest: createHash("sha256").update(bytes["manifest.json"]).digest("hex"),
    expectationsDigest: createHash("sha256").update(bytes["parser-expectations.json"]).digest("hex") };
  const root = mkdtempSync(path.join(tmpdir(), "v3-retrieval-test-"));
  const fetcher = (changes = {}, sourceBytes = bytes) => async (url, options) => {
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, "Bearer synthetic");
    let data;
    if (url.endsWith(config.repository)) data = { private: true, full_name: config.repository, ...changes.repository };
    else if (url.includes("/commits/")) data = { sha: config.revision, tree: { sha: "f".repeat(40) }, ...changes.commit };
    else if (url.includes("/trees/")) data = { truncated: false, sha: "f".repeat(40), tree, ...changes.tree };
    else {
      const file = tree.find((entry) => url.endsWith(entry.sha));
      const buffer = sourceBytes[file.path];
      data = { encoding: "base64", content: buffer.toString("base64"), size: buffer.length };
    }
    return { ok: true, text: async () => JSON.stringify(data) };
  };
  try {
    await retrievePrivateFixtures(config, path.join(root, "valid"), { token: "synthetic", fetchImpl: fetcher() });
    assert.deepEqual(readFileSync(path.join(root, "valid/corpus/example.xlsx")), bytes["corpus/example.xlsx"]);
    const largeExpectations = Buffer.alloc(6_200_000, 0x61);
    const largeBytes = { ...bytes, "parser-expectations.json": largeExpectations };
    const largeConfig = { ...config,
      expectationsDigest: createHash("sha256").update(largeExpectations).digest("hex") };
    await retrievePrivateFixtures(largeConfig, path.join(root, "large-expectations"), {
      token: "synthetic", fetchImpl: fetcher({}, largeBytes),
    });
    assert.deepEqual(readFileSync(path.join(root, "large-expectations/parser-expectations.json")), largeExpectations);
    await assert.rejects(retrievePrivateFixtures(config, path.join(root, "oversized-metadata"), {
      token: "synthetic", fetchImpl: async () => ({ ok: true, text: async () => "x".repeat(8_000_001) }),
    }), /private-inputs-oversized/u);
    for (const changes of [
      { repository: { private: false } }, { repository: { full_name: "other/repo" } },
      { commit: { sha: "a".repeat(40) } }, { tree: { truncated: true } },
      { tree: { tree: [...tree, { path: "corpus/link", mode: "120000", type: "blob", sha: "d".repeat(40) }] } },
      { tree: { tree: [...tree, { ...tree[0], path: "../escape" }] } },
      { tree: { tree: tree.slice(1) } },
    ]) await assert.rejects(retrievePrivateFixtures(config, path.join(root, "invalid"), { token: "synthetic", fetchImpl: fetcher(changes) }));
    await assert.rejects(retrievePrivateFixtures({ ...config, expectationsDigest: "a".repeat(64) },
      path.join(root, "wrong-hash"), { token: "synthetic", fetchImpl: fetcher() }));
  } finally { rmSync(root, { recursive: true, force: true }); }
  for (const value of ["/corpus/x", "corpus/../x", "corpus//x", "corpus\\x", "corpus/\0x", "README.md"]) {
    assert.equal(validFixturePath(value), false);
  }
});
test("sandbox binds only explicit read-only inputs and clears credentials and network access", () => {
  const args = sandboxArguments({ source: process.cwd(), fixtures: "/synthetic-fixtures", args: ["--test"] });
  for (const required of ["--unshare-all", "--clearenv", "--die-with-parent", "--new-session", "--cap-drop"]) {
    assert.ok(args.includes(required));
  }
  for (const unsafe of ["--share-net", "--share-user", "--bind", "--ro-bind / /"]) assert.ok(!args.includes(unsafe));
  assert.ok(!args.includes(process.env.HOME));
  assert.deepEqual(privateCounts("# pass 6\n# fail 0\n# skipped 0\n"), { passed: 6, failed: 0, skipped: 0 });
});
test("isolation canaries require all boundaries and clean scratch space after failures", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "v3-selftest-"));
  try {
    for (const [output, expected] of [
      ['{"readOnly":true,"networkDenied":true,"clean":true,"hidden":true}\n', true],
      ['{"readOnly":true,"networkDenied":false,"clean":true,"hidden":true}\n', false],
      [canary, false],
    ]) {
      assert.equal(await isolationSelfTest({ temporaryRoot: root,
        sandbox: async () => ({ exit: 0, blocked: false, output }) }), expected);
      assert.deepEqual(readdirSync(root), []);
    }
    assert.equal(await isolationSelfTest({ temporaryRoot: root,
      sandbox: async () => { throw new Error(canary); } }), false);
    assert.deepEqual(readdirSync(root), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("sandbox supervisor bounds captured output and terminates timed-out or cancelled children", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "v3-supervisor-test-"));
  const executable = path.join(root, "synthetic-sandbox");
  const options = { source: process.cwd(), fixtures: root, args: [] };
  try {
    writeFileSync(executable, `#!${process.execPath}\nprocess.stdout.write('x'.repeat(1000));setInterval(()=>{},1000);\n`, { mode: 0o700 });
    const oversized = await runSandbox(options, { executable, maxBytes: 32, timeoutMs: 2000 });
    assert.equal(oversized.blocked, true);
    assert.ok(oversized.output.length <= 32);
    writeFileSync(executable, `#!${process.execPath}\nsetInterval(()=>{},1000);\n`, { mode: 0o700 });
    const timed = await runSandbox(options, { executable, timeoutMs: 50 });
    assert.equal(timed.blocked, true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 50);
    try {
      const cancelled = await runSandbox(options, { executable, signal: controller.signal, timeoutMs: 2000 });
      assert.equal(cancelled.blocked, true);
      assert.notEqual(cancelled.exit, 0);
    } finally { clearTimeout(timer); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
