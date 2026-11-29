import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { envelope, evaluateReadiness, inspectEvidence, REQUIRED_COMMANDS, verifyPrivateReceipt } from "./readiness-evidence.mjs";

const now = 1_800_000_000_000;
const base = JSON.parse(readFileSync(new URL("../readiness/contract.json", import.meta.url)));
const context = { repository: base.repository, commit: "a".repeat(40), tree: "b".repeat(40),
  lock: "c".repeat(64), run: "123", attempt: "2", event: "push", head: null, merge: null };
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const policy = { ...base, requiredGaps: [], privateController: { ...base.privateController,
  enabled: true, publicKey: publicKey.export({ type: "spki", format: "pem" }) } };
function receipt(changes = {}) {
  const payload = {
    schema: "v3-private-receipt/1", repository: context.repository, commit: context.commit,
    tree: context.tree, lock: context.lock, run: context.run, attempt: context.attempt,
    contract: policy.version, status: "PASS", qualification: "qualification-opaque",
    corpusVersion: "corpus-version-opaque", expectationsVersion: "expectations-opaque",
    approved: true, expires: now + 60000, passed: 6, failed: 0, skipped: 0, ...changes,
  };
  return { payload, signature: sign(null, Buffer.from(JSON.stringify(payload)), privateKey).toString("base64") };
}
function good(lane) {
  const e = envelope(policy, context, lane, now - 1000);
  e.finished = now; e.status = "PASS"; e.reason = "passed";
  e.commands = REQUIRED_COMMANDS[lane].map((id) => ({ id, exit: 0, durationMs: 1 }));
  e.tests.passed = lane === "private-workbooks" ? 6 : 10;
  if (lane === "private-workbooks") e.privateReceipt = receipt();
  return e;
}
function all() { return policy.requiredLanes.map(good); }
test("full exact-revision evidence passes but never grants production approval", () => {
  const report = evaluateReadiness(all(), policy, context, now);
  assert.equal(report.status, "PASS");
  assert.match(report.operationalApproval, /Not granted/u);
});
for (const [name, change] of [
  ["failed", (e) => { e.status = "FAIL"; e.reason = "assertion-failed"; }],
  ["blocked", (e) => { e.status = "BLOCKED"; }],
  ["skipped", (e) => { e.status = "SKIP"; }],
  ["cancelled", (e) => { e.status = "cancelled"; }],
  ["timed-out", (e) => { e.status = "timed_out"; }],
  ["wrong-commit", (e) => { e.commit = "d".repeat(40); }],
  ["wrong-tree", (e) => { e.tree = "d".repeat(40); }],
  ["wrong-lock", (e) => { e.lock = "d".repeat(64); }],
  ["wrong-run", (e) => { e.run = "222"; }],
  ["wrong-attempt", (e) => { e.attempt = "1"; }],
  ["wrong-contract", (e) => { e.contract = "older"; }],
  ["wrong-head", (e) => { e.head = "d".repeat(40); }],
  ["wrong-merge", (e) => { e.merge = "d".repeat(40); }],
  ["future", (e) => { e.finished = now + 120000; }],
  ["stale", (e) => { e.started = now - 86400000; }],
  ["negative-count", (e) => { e.tests.passed = -1; }],
  ["missing-count", (e) => { e.tests.passed = 0; }],
  ["unexpected-skip", (e) => { e.tests.skipped = ["important-test"]; }],
  ["false-pass", (e) => { e.commands[0].exit = 1; }],
  ["missing-command", (e) => { e.commands.pop(); }],
  ["duplicate-command", (e) => { e.commands.push(e.commands[0]); }],
  ["extra-key", (e) => { e.diagnostic = "must-not-leak"; }],
]) {
  test(`required ${name} evidence cannot pass`, () => {
    const entries = all(); change(entries.find((e) => e.lane === "public"));
    assert.notEqual(evaluateReadiness(entries, policy, context, now).status, "PASS");
  });
}
test("missing, duplicate, unknown and incomplete matrix evidence block", () => {
  for (const entries of [all().slice(1), [...all(), good("public")],
    [...all(), { lane: "invented" }], all().filter((e) => e.lane !== "webkit")]) {
    assert.equal(evaluateReadiness(entries, policy, context, now).status, "BLOCKED");
  }
});
test("required known coverage gaps block otherwise successful evidence", () => {
  assert.equal(evaluateReadiness(all(), { ...policy, requiredGaps: base.requiredGaps }, context, now).status, "BLOCKED");
});
test("only explicitly reviewed skips on the correct lane are accepted", () => {
  const e = good("public"); e.tests.skipped = [...base.publicPrivateCorpusSkips];
  assert.equal(inspectEvidence(e, policy, context, now), null);
  e.tests.skipped.push(e.tests.skipped[0]);
  assert.equal(inspectEvidence(e, policy, context, now), "unexpected-skip");
  const f = good("firefox"); f.tests.skipped = [...base.nonChromiumVisualSkips];
  assert.equal(inspectEvidence(f, policy, context, now), null);
  f.lane = "chromium";
  assert.equal(inspectEvidence(f, policy, context, now), "unexpected-skip");
});
test("private evidence requires approved exact-revision signed sanitized data", () => {
  assert.equal(verifyPrivateReceipt(receipt(), policy, context, now), true);
  for (const changes of [{ approved: false }, { commit: "d".repeat(40) }, { expires: now - 1 },
    { skipped: 1 }, { passed: 0 }, { customerName: "synthetic-sensitive-canary" }]) {
    assert.equal(verifyPrivateReceipt(receipt(changes), policy, context, now), false);
  }
  assert.equal(verifyPrivateReceipt(receipt(), base, context, now), false);
  assert.equal(verifyPrivateReceipt({ ...receipt(), signature: "invalid" }, policy, context, now), false);
  const e = good("private-workbooks"); e.tests.passed++;
  assert.equal(inspectEvidence(e, policy, context, now), "private-count-mismatch");
});
test("malformed input never becomes a pass", () => {
  for (const input of [null, {}, [null], [42], ["sensitive-canary"]]) {
    assert.notEqual(evaluateReadiness(input, policy, context, now).status, "PASS");
  }
});
