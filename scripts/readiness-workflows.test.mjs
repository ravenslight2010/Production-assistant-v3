import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CODEQL_CATEGORY } from "./readiness-security.mjs";
const read = (name) => readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), "utf8");
const readAutoMergeEvaluator = () => {
  const match = read("auto-merge").match(/node --input-type=module <<'CHECKS'\n([\s\S]*?)\n\s+CHECKS\n/u);
  assert.ok(match, "auto-merge workflow must keep its check evaluator inline and testable");
  return match[1];
};
const runAutoMergeEvaluator = (checksJson) =>
  spawnSync(process.execPath, ["--input-type=module", "-e", readAutoMergeEvaluator()], {
    encoding: "utf8",
    env: { ...process.env, CHECKS_JSON: checksJson },
  });

test("auto-merge accepts skipped advisory checks but ignores its own pending check", () => {
  const workflow = read("auto-merge");
  assert.match(workflow, /gh pr checks "\$PR_URL" --json name,state 2>\/dev\/null \|\| true/u);
  assert.doesNotMatch(workflow, /gh pr checks "\$PR_URL" --json name,state,conclusion/u);

  const result = runAutoMergeEvaluator(
    JSON.stringify([
      { name: "test", state: "SUCCESS" },
      { name: "CodeRabbit", state: "SKIPPED" },
      { name: "auto-merge", state: "IN_PROGRESS" },
    ]),
  );
  assert.equal(result.status, 0, result.stderr);
});

test("auto-merge blocks failed, incomplete, and unknown check results", () => {
  for (const conclusion of ["failure", "cancelled", "timed_out", "action_required", "stale", "startup_failure"]) {
    const result = runAutoMergeEvaluator(
      JSON.stringify([
        { name: "test", state: "SUCCESS" },
        { name: "other-check", state: conclusion.toUpperCase() },
      ]),
    );
    assert.notEqual(result.status, 0, `${conclusion} must block merging`);
  }

  for (const check of [
    { name: "incomplete-check", state: "IN_PROGRESS" },
    { name: "unknown-check", state: "UNKNOWN" },
  ]) {
    const result = runAutoMergeEvaluator(JSON.stringify([{ name: "test", state: "SUCCESS" }, check]));
    assert.notEqual(result.status, 0, `${check.name} must block merging`);
  }
});

test("auto-merge fails closed on invalid, empty, or self-only check results", () => {
  for (const checksJson of [
    "not-json",
    "[]",
    JSON.stringify([{ name: "auto-merge", state: "IN_PROGRESS" }]),
    JSON.stringify([{ state: "SUCCESS" }]),
  ]) {
    const result = runAutoMergeEvaluator(checksJson);
    assert.notEqual(result.status, 0, `${checksJson} must block merging`);
  }
});

test("successful auto-merges dispatch exact main readiness from a default-branch workflow", () => {
  const workflow = read("dispatch-main-readiness");
  assert.match(workflow, /workflow_run:\s*\n\s+workflows: \["Auto-merge"\]\s*\n\s+types: \[completed\]/u);
  assert.match(workflow, /github\.event\.workflow_run\.conclusion == 'success'/u);
  assert.match(workflow, /UPSTREAM_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/u);
  assert.match(workflow, /commits\/\$UPSTREAM_SHA\/pulls\?per_page=100/u);
  assert.match(workflow, /pr\.base\?\.ref === "main"/u);
  assert.match(workflow, /pr\.head\?\.sha === process\.env\.UPSTREAM_SHA/u);
  assert.match(workflow, /pr\.merged_at/u);
  assert.match(workflow, /mergedMainPRs\.length !== 1/u);
  assert.match(workflow, /gh workflow run readiness\.yml --repo "\$GITHUB_REPOSITORY" --ref main -f revision="\$merge_sha"/u);
  assert.match(workflow, /^\s+actions: write$/mu);
  assert.doesNotMatch(workflow, /pull_request_target/u);
  assert.doesNotMatch(read("auto-merge"), /^\s+actions: write$/mu);
});

test("main always requests full readiness without path filtering or cancelling older commits", () => {
  const main = read("readiness");
  assert.match(main, /push:\s*\n\s+branches: \[main\]/u);
  assert.match(main, /workflow_dispatch:/u);
  assert.doesNotMatch(main, /^\s*(?:paths|paths-ignore|concurrency|cancel-in-progress):/mu);
  assert.doesNotMatch(main, /pull_request_target/u);
  assert.match(main, /name: V3 Production Readiness/u);
  assert.match(main, /needs: \[revision, public, codeql, static-security, private-workbooks\]\s*\n\s+if: always\(\)/u);
  assert.match(main, /Validate candidate and change base/u);
  assert.match(main, /test "\$GITHUB_REF" = refs\/heads\/main/u);
  assert.match(main, /git merge-base --is-ancestor "\$REQUESTED_REVISION" refs\/remotes\/origin\/main/u);
  assert.match(main, /needs.revision.outputs.commit/u);
});
test("private lane uses hosted isolation after install with no external controller or raw artifacts", () => {
  const main = read("readiness");
  const privateLane = main.slice(main.indexOf("\n  private-workbooks:"), main.indexOf("\n  readiness:"));
  assert.match(privateLane, /runs-on: ubuntu-latest/u);
  assert.doesNotMatch(privateLane, /id-token:|environment:|controller|test-results\/|attached_assets\//u);
  assert.ok(privateLane.indexOf("pnpm install --frozen-lockfile") < privateLane.indexOf("READINESS_CORPUS_TOKEN:"));
  assert.match(privateLane, /apt-get install -y bubblewrap/u);
  assert.match(privateLane, /READINESS_CORPUS_TOKEN: \$\{\{ secrets.READINESS_CORPUS_TOKEN \}\}/u);
  assert.match(privateLane, /scripts\/readiness-runner.mjs private-workbooks/u);
  assert.match(privateLane, /path: \.readiness-evidence\/private-workbooks.json/u);
  const canaries = read("readiness-boundaries");
  assert.match(canaries, /pull_request:/u);
  assert.match(canaries, /readiness-private-sandbox.mjs --self-test/u);
  assert.doesNotMatch(canaries, /secrets\.|CORPUS_TOKEN|pull_request_target|self-hosted/u);
  assert.match(main, /READINESS_SECRET_SCAN_TOKEN: \$\{\{ secrets.READINESS_SECRET_SCAN_TOKEN \}\}/u);
});
test("all public matrix members execute independently and retain exact-attempt evidence", () => {
  const publicWorkflow = read("readiness-public");
  assert.match(publicWorkflow, /fail-fast: false/u);
  for (const lane of ["contract", "public", "database", "chromium", "firefox", "webkit", "dependencies", "coverage"]) {
    assert.ok(publicWorkflow.includes(lane));
  }
  assert.match(publicWorkflow, /runs-on: windows-latest/u);
  assert.match(publicWorkflow, /runs-on: ubuntu-latest/u);
  assert.doesNotMatch(publicWorkflow, /macos-latest/u);
  const safariIOS = read("safari-ios");
  assert.match(safariIOS, /name: WebKit mobile viewports/u);
  assert.match(safariIOS, /pull_request:/u);
  assert.match(safariIOS, /runs-on: ubuntu-latest/u);
  assert.doesNotMatch(safariIOS, /macos-latest/u);
  assert.match(safariIOS, /run-browser-ci\.mjs webkit/u);
  assert.match(publicWorkflow, /include-hidden-files: true/u);
  assert.match(publicWorkflow, /github.event_name != 'pull_request' && secrets.GITHUB_TOKEN/u);
  assert.match(publicWorkflow, /retention-days: 90/u);
  assert.match(read("readiness"), /pattern: readiness-lane-\*-\$\{\{ github.run_id \}\}-\$\{\{ github.run_attempt \}\}/u);
  assert.match(read("readiness"), /merge-multiple: false/u);
});

test("Gitleaks exception is limited to the reviewed SQL checksum line", () => {
  const config = readFileSync(new URL("../.gitleaks.toml", import.meta.url), "utf8");
  const coverage = JSON.parse(readFileSync(new URL("../readiness/coverage.json", import.meta.url), "utf8"));
  assert.match(config, /\[extend\]\s*\nuseDefault = true/u);
  assert.match(config, /\[\[rules\]\]\s*\nid = "generic-api-key"/u);
  assert.match(config, /condition = "AND"/u);
  assert.match(config, /regexTarget = "line"/u);
  assert.ok(config.includes(String.raw`RUNTIME_ACCESS_SHA256\s*=\s*"[0-9a-f]{64}"`));
  assert.ok(config.includes(String.raw`^db/development-activation\.mjs$`));
  assert.doesNotMatch(config, /commits\s*=|gitleaks:allow/u);
  assert.ok(coverage.capabilities.find((capability) => capability.id === "readiness")?.sources.includes(".gitleaks.toml"));
});

test("existing stable test name remains and CodeQL upload identity is forwarded", () => {
  assert.match(read("test"), /name: test/u);
  assert.match(read("test"), /workflow_call:/u);
  assert.match(read("codeql"), /sarif-id: \$\{\{ steps.analyze.outputs.sarif-id \}\}/u);
  assert.match(read("readiness"), /READINESS_SARIF_ID: \$\{\{ needs.codeql.outputs.sarif-id \}\}/u);
  assert.equal(CODEQL_CATEGORY, ".github/workflows/codeql.yml:analyze");
  assert.equal(read("codeql").match(/^\s+category:\s*(\S+)\s*$/mu)?.[1], CODEQL_CATEGORY);
});
