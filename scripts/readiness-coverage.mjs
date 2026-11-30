import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { digest, exactKeys } from "./readiness-evidence.mjs";
import { sourceContext } from "./readiness-evidence.mjs";
import { hasIndependentReview } from "./readiness-review.mjs";

export const TEST_FILE = /(?:\.test\.(?:mjs|cjs|js|ts|tsx|sql)|\.integration\.mjs)$/u;
export function discover(root = ".") {
  const files = [];
  const excluded = new Set(["node_modules", ".git", ".readiness-evidence", "dist", "attached_assets",
    "test-results", "coverage", ".local", ".playwright", "playwright-report"]);
  const visit = (relative) => {
    for (const entry of readdirSync(path.join(root, relative), { withFileTypes: true })) {
      if ((!relative && excluded.has(entry.name)) || ["node_modules", ".git"].includes(entry.name)) continue;
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) {
        if (TEST_FILE.test(name)) throw new Error("Test inventory cannot contain symlinked tests");
        continue;
      }
      if (entry.isDirectory()) visit(name);
      else if (TEST_FILE.test(name)) files.push(name);
    }
  };
  visit("");
  return files.sort();
}
export function registeredFiles(registry) {
  return Object.entries(registry.groups).flatMap(([dir, names]) => names.map((name) => `${dir}/${name}`)).sort();
}
export function requiresIndependentCoverageReview(context, contract, ref) {
  if (contract.publicPrReview === "automated" && context.event === "pull_request") return false;
  if (contract.publicMainReview === "automated" && ref === "refs/heads/main"
    && ["push", "workflow_dispatch"].includes(context.event)) return false;
  return true;
}
export function retirementProblems(previous, current, reviewed, { requireIndependentReview = true } = {}) {
  if (!previous) return [];
  const removed = [
    ...registeredFiles(previous).filter((p) => !registeredFiles(current).includes(p)).map((id) => ({ type: "test", id })),
    ...previous.capabilities.filter((c) => !current.capabilities.some((n) => n.id === c.id)).map((c) => ({ type: "capability", id: c.id })),
  ];
  return removed.flatMap(({ type, id }) => {
    const records = (current.retirements || []).filter((r) => r.type === type && r.id === id);
    if (records.length !== 1 || typeof records[0].reason !== "string" || records[0].reason.length < 40) return [`unexplained-retirement:${id}`];
    return reviewed || !requireIndependentReview ? [] : [`retirement-review-required:${id}`];
  });
}
export function matches(pattern, file) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/gu, "\\$&");
  const expression = escaped.replace(/\*\*/gu, "\0").replace(/\*/gu, "[^/]*").replaceAll("\0", ".*");
  return new RegExp(`^${expression}$`, "u").test(file);
}
export function inventoryProblems(registry, actual, contract) {
  const problems = [];
  const expected = registeredFiles(registry);
  if (new Set(expected).size !== expected.length) problems.push("duplicate-test-reference");
  for (const file of actual) if (!expected.includes(file)) problems.push(`unregistered:${file}`);
  for (const file of expected) if (!/(?:\.test\.(?:mjs|sql)|\.integration\.mjs)$/u.test(file)) problems.push(`unsupported-test-runtime:${file}`);
  for (const file of expected) if (!actual.includes(file)) problems.push(`missing:${file}`);
  const ids = registry.capabilities.map((c) => c.id);
  if (new Set(ids).size !== ids.length) problems.push("duplicate-capability");
  for (const c of registry.capabilities) {
    if (!/^[a-z0-9-]+$/u.test(c.id) || !c.owner || !c.sources.length || !c.invariants.length
      || !["covered", "partial", "missing"].includes(c.state)
      || c.groups.some((g) => !registry.groups[g]?.length)
      || c.lanes.some((l) => !contract.requiredLanes.includes(l))) problems.push(`invalid-capability:${c.id}`);
  }
  return problems;
}
export function relevantChanges(changes, registry) {
  const grouped = new Map();
  for (const change of changes) {
    if (TEST_FILE.test(change.path) || change.path.startsWith("readiness/impacts/")) continue;
    // Markdown/assets alone do not require a behavior declaration. CI and config do.
    if (!/\.(?:mjs|js|ts|tsx|mts|sql|sh|json|ya?ml|css)$/u.test(change.path)
      && ![".nvmrc", ".npmrc", ".gitignore", "pnpm-lock.yaml"].includes(change.path)) continue;
    const capability = registry.capabilities.find((c) => c.sources.some((p) => matches(p, change.path)));
    const id = capability?.id || "unmapped";
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(change);
  }
  return grouped;
}
export function impactDigest(changes) {
  return digest(JSON.stringify([...changes].sort((a, b) => a.path.localeCompare(b.path))));
}
export function impactProblems({ registry, changes, declaration, base, reviewed = false, requireIndependentReview = true }) {
  const problems = [];
  const grouped = relevantChanges(changes, registry);
  if (!grouped.size) return problems;
  if (!exactKeys(declaration, ["version", "base", "entries"]) || declaration.version !== "v3-impact/1"
    || declaration.base !== base || !Array.isArray(declaration.entries)) return ["missing-or-stale-impact"];
  if (declaration.entries.length !== grouped.size) problems.push("impact-cardinality");
  for (const [id, sources] of grouped) {
    if (id === "unmapped") { problems.push("unmapped-source"); continue; }
    const entries = declaration.entries.filter((e) => e.capability === id);
    const entry = entries[0];
    if (entries.length !== 1 || !exactKeys(entry, ["capability", "sourceDigest", "invariants", "tests", "mode", "explanation"])
      || entry.sourceDigest !== impactDigest(sources)) { problems.push(`stale-impact:${id}`); continue; }
    const cap = registry.capabilities.find((c) => c.id === id);
    const refs = cap.groups.flatMap((g) => registry.groups[g].map((n) => `${g}/${n}`));
    if (!Array.isArray(entry.tests) || !entry.tests.length || entry.tests.some((t) => !refs.includes(t))
      || !Array.isArray(entry.invariants) || !entry.invariants.length || entry.invariants.some((i) => !cap.invariants.includes(i))
      || typeof entry.explanation !== "string" || entry.explanation.length < 40) { problems.push(`invalid-impact:${id}`); continue; }
    if (entry.mode === "extended") {
      if (!entry.tests.some((test) => changes.some((change) => change.path === test && change.content !== null))) problems.push(`unchanged-tests:${id}`);
    } else if (["existing-reviewed", "existing-coverage"].includes(entry.mode)) {
      if (requireIndependentReview && !reviewed) problems.push(`review-required:${id}`);
    } else problems.push(`invalid-mode:${id}`);
  }
  return problems;
}
export function changesFromGit(base) {
  if (!/^[a-f0-9]{40}$/u.test(base)) throw new Error("An exact base commit is required");
  const files = execFileSync("git", ["diff", "--name-only", "--no-renames", "-z", base, "HEAD"], { encoding: "utf8" }).split("\0").filter(Boolean);
  return files.map((file) => {
    let content = null;
    try { content = digest(execFileSync("git", ["show", `HEAD:${file}`], { stdio: ["ignore", "pipe", "ignore"] })); } catch { /* deleted source */ }
    return { path: file, content };
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const registry = JSON.parse(readFileSync("readiness/coverage.json"));
  const contract = JSON.parse(readFileSync("readiness/contract.json"));
  let problems = inventoryProblems(registry, discover(), contract);
  if (process.argv.includes("--impact")) {
    const base = process.env.READINESS_BASE;
    const changes = changesFromGit(base);
    let declaration = null;
    try { declaration = JSON.parse(readFileSync("readiness/impacts/current.json")); } catch { /* fail closed below */ }
    if (process.argv.includes("--draft")) {
      console.log(JSON.stringify({ version: "v3-impact/1", base, entries: [...relevantChanges(changes, registry)].map(([capability, sources]) => ({
        capability, sourceDigest: impactDigest(sources), invariants: [], tests: [], mode: "extended",
        explanation: "Replace with a specific explanation of changed invariants and regression assertions.",
      })) }, null, 2));
      process.exit(problems.length ? 1 : 0);
    }
    const context = sourceContext();
    const requireIndependentReview = requiresIndependentCoverageReview(context, contract, process.env.GITHUB_REF);
    const reviewed = requireIndependentReview ? await hasIndependentReview(context) : false;
    let previous = null;
    try { previous = JSON.parse(execFileSync("git", ["show", `${base}:readiness/coverage.json`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { /* first register introduction */ }
    problems = problems.concat(retirementProblems(previous, registry, reviewed, { requireIndependentReview }));
    const critical = changes.some((c) => /^(?:readiness\/(?!impacts\/)|\.github\/|scripts\/readiness-|e2e\/.*-snapshots\/)/u.test(c.path));
    if (critical && requireIndependentReview && !reviewed) problems.push("independent-policy-review-required");
    problems = problems.concat(impactProblems({ registry, changes, declaration, base, reviewed, requireIndependentReview }));
  }
  for (const problem of problems) console.error(problem);
  console.log(`Coverage maintenance: ${problems.length ? "FAIL" : "PASS"}`);
  process.exitCode = problems.length ? 1 : 0;
}
