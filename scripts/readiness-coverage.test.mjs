import assert from "node:assert/strict";
import test from "node:test";
import { discover, impactDigest, impactProblems, inventoryProblems, matches, requiresIndependentCoverageReview, retirementProblems } from "./readiness-coverage.mjs";
import { hasIndependentReview } from "./readiness-review.mjs";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const registry = { groups: { tests: ["api.test.mjs", "migration.test.sql", "import.test.mjs", "ui.test.mjs", "worker.test.mjs"] },
  capabilities: ["api", "migration", "import", "ui", "worker"].map((id) => ({
    id, owner: "maintainer", sources: [`${id}/**`], groups: ["tests"], invariants: ["safe-retry"], lanes: ["public"], state: "covered",
  })) };
const contract = { requiredLanes: ["public"] };
function fixture(id) {
  const changes = [{ path: `${id}/source.mjs`, content: "hash" }, { path: `tests/${id === "migration" ? "migration.test.sql" : `${id}.test.mjs`}`, content: "new-test" }];
  return { registry, changes, base: "base", declaration: {
    version: "v3-impact/1", base: "base", entries: [{ capability: id,
      sourceDigest: impactDigest([changes[0]]), invariants: ["safe-retry"],
      tests: [changes[1].path], mode: "extended",
      explanation: "Added a focused regression asserting that retries cannot duplicate the mutation." }],
  } };
}
for (const id of ["api", "migration", "import", "ui", "worker"]) {
  test(`${id} changes require exact current impact and relevant changed coverage`, () => {
    const f = fixture(id);
    assert.deepEqual(impactProblems(f), []);
    assert.ok(impactProblems({ ...f, declaration: null }).length);
    assert.ok(impactProblems({ ...f, changes: [{ ...f.changes[0], content: "new-hash" }] }).length);
    assert.ok(impactProblems({ ...f, changes: [f.changes[0]] }).some((p) => p.startsWith("unchanged-tests")));
    f.declaration.entries[0].mode = "existing-reviewed";
    assert.ok(impactProblems(f).some((p) => p.startsWith("review-required")));
    assert.deepEqual(impactProblems({ ...f, reviewed: true }), []);
  });
}
test("inventory rejects deleted, duplicate, and newly unregistered test suites", () => {
  const refs = registry.groups.tests.map((n) => `tests/${n}`);
  assert.deepEqual(inventoryProblems(registry, refs, contract), []);
  assert.ok(inventoryProblems(registry, refs.slice(1), contract).some((p) => p.startsWith("missing")));
  assert.ok(inventoryProblems(registry, [...refs, "tests/new.test.mjs"], contract).some((p) => p.startsWith("unregistered")));
});
test("unrelated test edits, timestamps and unknown invariants do not satisfy traceability", () => {
  const f = fixture("api"); f.declaration.entries[0].tests = ["tests/worker.test.mjs"];
  assert.ok(impactProblems(f).includes("unchanged-tests:api"));
  f.declaration.entries[0].invariants = ["invented"];
  assert.ok(impactProblems(f).includes("invalid-impact:api"));
  assert.deepEqual(impactProblems({ ...f, changes: [{ path: "docs/readme.md", content: "changed" }] }), []);
});
test("CSS changes are included in client coverage impact checks", () => {
  const client = {
    groups: { e2e: ["schedule.browser.test.mjs"] },
    capabilities: [{
      id: "client", owner: "client-maintainer", sources: ["client/**", "e2e/**"],
      groups: ["e2e"], invariants: ["accessible-keyboard"], lanes: ["public"], state: "covered",
    }],
  };
  const changes = [{ path: "client/src/index.css", content: "safe-css-digest" }];
  const declaration = {
    version: "v3-impact/1", base: "base",
    entries: [{
      capability: "client", sourceDigest: impactDigest(changes), invariants: ["accessible-keyboard"],
      tests: ["e2e/schedule.browser.test.mjs"], mode: "existing-coverage",
      explanation: "The existing schedule browser journey checks accessible contrast and keyboard use.",
    }],
  };
  assert.deepEqual(impactProblems({ registry: client, changes, declaration, base: "base", requireIndependentReview: false }), []);
  assert.ok(impactProblems({
    registry: client, changes, declaration: null, base: "base", requireIndependentReview: false,
  }).includes("missing-or-stale-impact"));
});
test("patterns respect directory boundaries and nested matching", () => {
  assert.equal(matches("core/*import*", "core/source-workbook-import.mjs"), true);
  assert.equal(matches("client/**", "client/src/views/Run.tsx"), true);
  assert.equal(matches("core/*", "core/nested/file.mjs"), false);
});
test("discovery catches future test directories and refuses unconfigured runtimes", () => {
  const root = mkdtempSync(path.join(tmpdir(), "v3-readiness-inventory-"));
  try {
    mkdirSync(path.join(root, "new-tests"));
    mkdirSync(path.join(root, "attached_assets"));
    writeFileSync(path.join(root, "new-tests", "future.test.tsx"), "// synthetic");
    writeFileSync(path.join(root, "attached_assets", "private.test.mjs"), "// never inspect");
    assert.deepEqual(discover(root), ["new-tests/future.test.tsx"]);
    const custom = { ...registry, groups: { tests: ["future.test.tsx"] } };
    assert.ok(inventoryProblems(custom, ["tests/future.test.tsx"], contract).includes("unsupported-test-runtime:tests/future.test.tsx"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("test or capability retirement needs a substantive record and independent review", () => {
  const current = structuredClone(registry);
  current.groups.tests = current.groups.tests.slice(1);
  assert.ok(retirementProblems(registry, current, true).length);
  current.retirements = [{ type: "test", id: "tests/api.test.mjs",
    reason: "The API was retired and replacement checks preserve the historical safety boundary." }];
  assert.ok(retirementProblems(registry, current, false).length);
  assert.deepEqual(retirementProblems(registry, current, true), []);
});
test("automated public coverage is opt-in for PRs and main without granting protected approval", () => {
  const policy = { publicPrReview: "automated" };
  assert.equal(requiresIndependentCoverageReview({ event: "pull_request" }, policy), false);
  for (const event of ["push", "workflow_dispatch", "pull_request_target", "local"]) {
    assert.equal(requiresIndependentCoverageReview({ event }, policy, "refs/heads/main"), true);
  }
  assert.equal(requiresIndependentCoverageReview({ event: "pull_request" }, {}), true);
  const publicPolicy = { ...policy, publicMainReview: "automated" };
  for (const event of ["push", "workflow_dispatch"]) {
    assert.equal(requiresIndependentCoverageReview({ event }, publicPolicy, "refs/heads/main"), false);
    for (const ref of [undefined, "refs/heads/feature", "refs/tags/main", "refs/pull/1/merge"]) {
      assert.equal(requiresIndependentCoverageReview({ event }, publicPolicy, ref), true);
    }
  }
  for (const event of ["pull_request_target", "schedule", "local", undefined]) {
    assert.equal(requiresIndependentCoverageReview({ event }, publicPolicy, "refs/heads/main"), true);
  }
  assert.equal(requiresIndependentCoverageReview({ event: "push" },
    { ...policy, publicMainReview: "unexpected" }, "refs/heads/main"), true);
  assert.equal(requiresIndependentCoverageReview({ event: "pull_request" },
    { publicMainReview: "automated" }, "refs/heads/main"), true);
  const requireIndependentReview = requiresIndependentCoverageReview(
    { event: "push" }, publicPolicy, "refs/heads/main");
  const f = fixture("api");
  f.declaration.entries[0].mode = "existing-coverage";
  assert.deepEqual(impactProblems({ ...f, reviewed: false, requireIndependentReview }), []);
  assert.ok(impactProblems({ ...f, reviewed: false }).includes("review-required:api"));
  f.declaration.entries[0].invariants = ["unregistered"];
  assert.ok(impactProblems({ ...f, requireIndependentReview }).includes("invalid-impact:api"));
  const current = structuredClone(registry);
  current.groups.tests = current.groups.tests.slice(1);
  assert.ok(retirementProblems(registry, current, false, { requireIndependentReview }).length);
  current.retirements = [{ type: "test", id: "tests/api.test.mjs",
    reason: "The retired API is covered by the documented replacement contract and its assertions." }];
  assert.deepEqual(retirementProblems(registry, current, false, { requireIndependentReview }), []);
  assert.ok(retirementProblems(registry, current, false).includes("retirement-review-required:tests/api.test.mjs"));
});
test("independent review is exact-head, nonauthor, maintainer approval, never a local flag", async () => {
  const context = { repository: "example/repository", commit: "a".repeat(40), merge: null };
  const pr = { number: 1, base: { ref: "main" }, head: { sha: context.commit, repo: { full_name: context.repository } }, user: { login: "author" } };
  const review = { state: "APPROVED", commit_id: context.commit, user: { login: "reviewer", type: "User" } };
  const env = { GITHUB_ACTIONS: "true", GITHUB_TOKEN: "synthetic" };
  const fetchImpl = async (url) => ({ ok: true, json: async () => (
    url.includes("/commits/") ? [pr] : url.includes("/reviews") ? [review] : { permission: "maintain" }
  ) });
  assert.equal(await hasIndependentReview(context, { env, fetchImpl }), true);
  review.user.login = "author";
  assert.equal(await hasIndependentReview(context, { env, fetchImpl }), false);
  review.user.login = "reviewer"; review.commit_id = "b".repeat(40);
  assert.equal(await hasIndependentReview(context, { env, fetchImpl }), false);
  assert.equal(await hasIndependentReview(context, { env: { REVIEWED: "true" }, fetchImpl }), false);
});
