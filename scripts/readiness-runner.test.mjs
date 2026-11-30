import assert from "node:assert/strict";
import test from "node:test";
import { collectEvidence, commandsFor, executeCommand, reportMarkdown, tapCounts } from "./readiness-runner.mjs";
import { inspectHostedSecurity } from "./readiness-security.mjs";
import { pwaAssetProblems } from "./readiness-pwa.mjs";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
test("TAP count extraction retains skip identities and multiple suite totals", () => {
  assert.deepEqual(tapCounts("ok 1 - allowed # SKIP reason\n# pass 10\n# fail 0\n# pass 2\n# fail 1\n"),
    { passed: 12, failed: 1, skipped: ["allowed"] });
});
test("public discovery includes script tests previously omitted from package test", () => {
  const mergedSuites = ["agents/scripts/staging-smoke.test.mjs", "core/public-source-corpus.test.mjs", "scripts/run-browser-stability.test.mjs"];
  const c = commandsFor("public", ["scripts/readiness-runner.test.mjs", "scripts/browser-failure-evidence.test.mjs", "e2e/test.browser.test.mjs", ...mergedSuites]);
  assert.ok(c[0].args.includes("scripts/browser-failure-evidence.test.mjs"));
  for (const suite of mergedSuites) assert.ok(c[0].args.includes(suite));
  assert.ok(!c[0].args.includes("e2e/test.browser.test.mjs"));
});
test("command errors and timeout retain explicit infrastructure failures", async () => {
  const missing = await executeCommand({ id: "missing", executable: "/nonexistent/v3-test", args: [] }, process.env);
  assert.equal(missing.blocked, true);
  assert.equal(missing.exit, -1);
  const timeout = await executeCommand({ id: "timeout", executable: process.execPath, args: ["-e", "setInterval(()=>{},1000)"] }, process.env, { timeoutMs: 40 });
  assert.equal(timeout.blocked, true);
});
test("report never grants production approval", () => {
  const markdown = reportMarkdown({ status: "BLOCKED", commit: "a".repeat(40), run: "1", attempt: "1",
    operationalApproval: "Not granted by this pipeline", lanes: [], reasons: [{ lane: "private-workbooks", reason: "missing-evidence" }] });
  assert.match(markdown, /Automated readiness: BLOCKED/u);
  assert.match(markdown, /Not granted/u);
});
test("PWA assets need valid manifest semantics and local shell/worker/icons", () => {
  const manifest = { name: "Synthetic", short_name: "Test", start_url: "/", scope: "/",
    display: "standalone", icons: [{ src: "/logo.svg" }] };
  assert.deepEqual(pwaAssetProblems(manifest, () => true), []);
  assert.ok(pwaAssetProblems(manifest, () => false).length);
  assert.ok(pwaAssetProblems({ ...manifest, start_url: "//remote.example" }, () => true).length);
  assert.ok(pwaAssetProblems({ ...manifest, icons: [{ src: "/../private" }] }, () => true).length);
});
test("artifact collection preserves duplicate same-named lane reports", () => {
  const root = mkdtempSync(path.join(tmpdir(), "v3-readiness-artifacts-"));
  try {
    for (const name of ["first-artifact", "second-artifact"]) {
      mkdirSync(path.join(root, name));
      writeFileSync(path.join(root, name, "public.json"), JSON.stringify({ lane: "public", status: "PASS" }));
    }
    writeFileSync(path.join(root, "report.json"), JSON.stringify({ oldReport: true }));
    const evidence = collectEvidence(root);
    assert.equal(evidence.filter((e) => e.lane === "public").length, 2);
    assert.equal(evidence.length, 2);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("security checks inspect the exact SARIF upload and block a high finding", async () => {
  const contract = JSON.parse(readFileSync(new URL("../readiness/contract.json", import.meta.url)));
  const context = { repository: contract.repository, commit: "a".repeat(40), run: "1", attempt: "2" };
  const env = { GITHUB_TOKEN: "synthetic", READINESS_SECRET_SCAN_TOKEN: "synthetic-alerts", READINESS_CODEQL_RESULT: "success",
    READINESS_SARIF_ID: "upload-opaque", READINESS_GITLEAKS_RESULT: "success" };
  const fetchImpl = async (url, options) => ({ ok: true, json: async () => {
    if (url.includes("/sarifs/")) return { processing_status: "complete", analyses_url: `https://api.github.com/repos/${contract.repository}/code-scanning/analyses?sarif_id=upload-opaque` };
    if (url.includes("/analyses?")) return [{ id: 1, commit_sha: context.commit, category: ".github/workflows/codeql.yml:analyze", tool: { name: "CodeQL" }, results_count: 1 }];
    if (options.headers.Accept === "application/sarif+json") return { runs: [{ tool: { driver: { rules: [
      { id: "password-hash", properties: { "security-severity": "8.1" } },
    ] } }, results: [{ ruleId: "password-hash" }] }] };
    return [];
  } });
  assert.equal((await inspectHostedSecurity(contract, context, { env, fetchImpl })).status, "FAIL");
  const missingRulesFetch = async (url, options) => ({ ok: true, json: async () => {
    if (url.includes("/sarifs/")) return { processing_status: "complete", analyses_url: `https://api.github.com/repos/${contract.repository}/code-scanning/analyses?sarif_id=upload-opaque` };
    if (url.includes("/analyses?")) return [{ id: 1, commit_sha: context.commit, category: ".github/workflows/codeql.yml:analyze", tool: { name: "CodeQL" }, results_count: 1 }];
    if (options.headers.Accept === "application/sarif+json") return { runs: [{ tool: { driver: { name: "CodeQL" } }, results: [{ ruleId: "password-hash" }] }] };
    return [];
  } });
  assert.equal((await inspectHostedSecurity(contract, context, { env, fetchImpl: missingRulesFetch })).status, "BLOCKED");
  assert.equal((await inspectHostedSecurity(contract, context, { env: { ...env, READINESS_SARIF_ID: "" }, fetchImpl })).status, "BLOCKED");
  assert.equal((await inspectHostedSecurity(contract, context, { env, fetchImpl: async () => ({ ok: false }) })).status, "BLOCKED");
});
test("security accepts the established category only for the exact candidate upload", async () => {
  const contract = JSON.parse(readFileSync(new URL("../readiness/contract.json", import.meta.url)));
  const context = { repository: contract.repository, commit: "a".repeat(40), run: "1", attempt: "2" };
  const env = { GITHUB_TOKEN: "synthetic", READINESS_SECRET_SCAN_TOKEN: "synthetic-alerts", READINESS_CODEQL_RESULT: "success",
    READINESS_SARIF_ID: "upload-opaque", READINESS_GITLEAKS_RESULT: "success" };
  for (const [override, expected, expectedExports] of [
    [{}, "PASS", 1],
    [{ category: "readiness/javascript-typescript" }, "BLOCKED", 0],
    [{ commit_sha: "b".repeat(40) }, "BLOCKED", 0],
    [{ tool: { name: "Other" } }, "BLOCKED", 0],
  ]) {
    let exports = 0;
    const fetchImpl = async (url, options) => ({ ok: true, json: async () => {
      const request = new URL(url);
      assert.equal(options.headers.Authorization, `Bearer ${request.pathname.includes("/secret-scanning/")
        ? env.READINESS_SECRET_SCAN_TOKEN : env.GITHUB_TOKEN}`);
      if (request.pathname.endsWith("/sarifs/upload-opaque")) return {
        processing_status: "complete",
        analyses_url: `https://api.github.com/repos/${contract.repository}/code-scanning/analyses?sarif_id=upload-opaque`,
      };
      if (request.searchParams.has("sarif_id")) {
        assert.equal(request.searchParams.get("sarif_id"), env.READINESS_SARIF_ID);
        return [{ id: 1, commit_sha: context.commit, category: ".github/workflows/codeql.yml:analyze",
          tool: { name: "CodeQL" }, results_count: 0, ...override }];
      }
      if (options.headers.Accept === "application/sarif+json") {
        exports++;
        assert.ok(request.pathname.endsWith("/analyses/1"));
        // GitHub omits rules when the assessed analysis has no findings.
        return { runs: [{ tool: { driver: { name: "CodeQL" } }, results: [] }] };
      }
      return [];
    } });
    assert.equal((await inspectHostedSecurity(contract, context, { env, fetchImpl })).status, expected);
    assert.equal(exports, expectedExports);
  }

  const missingDriverFetch = async (url, options) => ({ ok: true, json: async () => {
    if (url.includes("/sarifs/")) return { processing_status: "complete", analyses_url: `https://api.github.com/repos/${contract.repository}/code-scanning/analyses?sarif_id=upload-opaque` };
    if (url.includes("/analyses?")) return [{ id: 1, commit_sha: context.commit, category: ".github/workflows/codeql.yml:analyze", tool: { name: "CodeQL" }, results_count: 0 }];
    if (options.headers.Accept === "application/sarif+json") return { runs: [{ tool: {}, results: [] }] };
    return [];
  } });
  assert.equal((await inspectHostedSecurity(contract, context, { env, fetchImpl: missingDriverFetch })).status, "BLOCKED");
});
test("secret scanning requires its own credential and never silently falls back to the workflow token", async () => {
  const contract = JSON.parse(readFileSync(new URL("../readiness/contract.json", import.meta.url)));
  const context = { repository: contract.repository, commit: "a".repeat(40), run: "1", attempt: "1" };
  const env = { GITHUB_TOKEN: "synthetic-codeql", READINESS_CODEQL_RESULT: "success",
    READINESS_GITLEAKS_RESULT: "success", READINESS_SARIF_ID: "opaque-upload" };
  let secretCalls = 0;
  const fetchImpl = async (url, options) => {
    let body;
    if (url.includes("/secret-scanning/")) {
      secretCalls++;
      assert.equal(options.headers.Authorization, "Bearer synthetic-alerts");
      return { ok: false };
    }
    assert.equal(options.headers.Authorization, "Bearer synthetic-codeql");
    if (url.includes("/sarifs/")) body = { processing_status: "complete",
      analyses_url: `https://api.github.com/repos/${contract.repository}/code-scanning/analyses?sarif_id=opaque-upload` };
    else if (url.includes("/analyses?")) body = [{ id: 1, commit_sha: context.commit, category: ".github/workflows/codeql.yml:analyze",
      tool: { name: "CodeQL" }, results_count: 0 }];
    else body = { runs: [{ tool: { driver: { name: "CodeQL" } }, results: [] }] };
    return { ok: true, json: async () => body };
  };
  const absent = await inspectHostedSecurity(contract, context, { env, fetchImpl });
  assert.equal(absent.status, "BLOCKED");
  assert.equal(absent.reason, "secret-scanning-authorization-missing");
  assert.equal(secretCalls, 0);
  const denied = await inspectHostedSecurity(contract, context, {
    env: { ...env, READINESS_SECRET_SCAN_TOKEN: "synthetic-alerts" }, fetchImpl,
  });
  assert.equal(denied.status, "BLOCKED");
  assert.equal(denied.reason, "secret-scanning-evidence-unavailable");
  assert.equal(secretCalls, 1);
  assert.ok(!JSON.stringify(denied).includes("synthetic-alerts"));
});
