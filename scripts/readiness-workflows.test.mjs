import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CODEQL_CATEGORY } from "./readiness-security.mjs";
const read = (name) => readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), "utf8");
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
  assert.match(safariIOS, /pull_request:/u);
  assert.match(safariIOS, /runs-on: macos-latest/u);
  assert.match(safariIOS, /run-browser-ci\.mjs webkit/u);
  assert.match(publicWorkflow, /include-hidden-files: true/u);
  assert.match(publicWorkflow, /github.event_name != 'pull_request' && secrets.GITHUB_TOKEN/u);
  assert.match(publicWorkflow, /retention-days: 90/u);
  assert.match(read("readiness"), /pattern: readiness-lane-\*-\$\{\{ github.run_id \}\}-\$\{\{ github.run_attempt \}\}/u);
  assert.match(read("readiness"), /merge-multiple: false/u);
});
test("existing stable test name remains and CodeQL upload identity is forwarded", () => {
  assert.match(read("test"), /name: test/u);
  assert.match(read("test"), /workflow_call:/u);
  assert.match(read("codeql"), /sarif-id: \$\{\{ steps.analyze.outputs.sarif-id \}\}/u);
  assert.match(read("readiness"), /READINESS_SARIF_ID: \$\{\{ needs.codeql.outputs.sarif-id \}\}/u);
  assert.equal(CODEQL_CATEGORY, ".github/workflows/codeql.yml:analyze");
  assert.equal(read("codeql").match(/^\s+category:\s*(\S+)\s*$/mu)?.[1], CODEQL_CATEGORY);
});
