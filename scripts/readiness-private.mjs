import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { envelope } from "./readiness-evidence.mjs";
import { retrievePrivateFixtures, validPrivateConfiguration } from "./readiness-private-inputs.mjs";
import { isolationSelfTest, runSandbox } from "./readiness-private-sandbox.mjs";

export const PRIVATE_TEST_FILES = [
  "core/source-workbook-corpus.test.mjs", "core/workbook-capacity-import.test.mjs",
  "core/station-workflows.test.mjs", "core/schedule-workbook-import.test.mjs",
];
export function privateTestArguments(contract) {
  const escaped = contract.publicPrivateCorpusSkips.map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  return ["--test", "--test-concurrency=1", "--test-reporter=tap",
    "--test-name-pattern", `^(?:${escaped.join("|")})$`, ...PRIVATE_TEST_FILES];
}
export function privateCounts(output) {
  const count = (name) => {
    const values = [...output.matchAll(new RegExp(`^# ${name} (\\d+)\\s*$`, "gmu"))];
    return values.length === 1 ? Number(values[0][1]) : null;
  };
  return { passed: count("pass"), failed: count("fail"), skipped: count("skipped") };
}

function privateFailureSuites(output, contract) {
  const failedLines = String(output).split(/\r?\n/u)
    .filter((line) => /^not ok \d+ - /u.test(line));
  return contract.publicPrivateCorpusSkips.flatMap((title, index) =>
    failedLines.some((line) => line.includes(title)) ? [index + 1] : []);
}

const PRIVATE_CAPACITY_DIAGNOSTICS = Object.freeze({
  inventory: "i", schema: "c",
  "dough-format": "df", "dough-expectation": "de", "dough-parser": "dp",
  "dough-hash": "dh", "dough-output": "do", "dough-execution": "dx",
  "dough-anchor": "da", "dough-yield": "dy", "dough-citation": "dc",
  "shipping-format": "sf", "shipping-expectation": "se", "shipping-parser": "sp",
  "shipping-hash": "sh", "shipping-output": "so", "shipping-execution": "sx",
  "shipping-anchor": "sa",
});
const PRIVATE_FLOOR_FLOW_DIAGNOSTICS = Object.freeze({
  "no-current-yield": "n",
  "station-metrics": "m",
});

function privateDiagnosticSuffix(output) {
  const lines = String(output).split(/\r?\n/u).map((line) => line.trim().replace(/^#\s?/u, ""));
  const capacity = lines.filter((line) => line.startsWith("READINESS_PRIVATE_DIAG:capacity:"));
  const floorFlow = lines.filter((line) => line.startsWith("READINESS_PRIVATE_DIAG:floor-flow:"));
  let suffix = "";
  if (capacity.length === 1) {
    const categories = capacity[0].slice("READINESS_PRIVATE_DIAG:capacity:".length).split(",");
    if (categories.length && categories.every((key) => Object.hasOwn(PRIVATE_CAPACITY_DIAGNOSTICS, key))
      && new Set(categories).size === categories.length) {
      const ordered = Object.keys(PRIVATE_CAPACITY_DIAGNOSTICS).filter((key) => categories.includes(key));
      suffix += `-s4${ordered.map((key) => PRIVATE_CAPACITY_DIAGNOSTICS[key]).join("")}`;
    }
  }
  if (floorFlow.length === 1) {
    const categories = floorFlow[0].slice("READINESS_PRIVATE_DIAG:floor-flow:".length).split(",");
    if (categories.length && categories.every((key) => Object.hasOwn(PRIVATE_FLOOR_FLOW_DIAGNOSTICS, key))
      && new Set(categories).size === categories.length) {
      const ordered = Object.keys(PRIVATE_FLOOR_FLOW_DIAGNOSTICS).filter((key) => categories.includes(key));
      suffix += `-s5f${ordered.map((key) => PRIVATE_FLOOR_FLOW_DIAGNOSTICS[key]).join("")}`;
    }
  }
  return suffix;
}

// This host wrapper never prints private diagnostics. Tested code runs only
// inside the credential-free sandbox. It grants no independent human approval.
export async function privateQualification(contract, context, {
  env = process.env, now = Date.now, sandbox = runSandbox, isolate = isolationSelfTest,
  retrieve = retrievePrivateFixtures, source = process.cwd(), temporaryRoot = tmpdir(),
  isMainAncestor = (commit) => {
    execFileSync("git", ["merge-base", "--is-ancestor", commit, "refs/remotes/origin/main"], { stdio: "ignore" });
    return true;
  },
} = {}) {
  const result = envelope(contract, context, "private-workbooks", now());
  result.reason = "untrusted-private-trigger";
  if (env.GITHUB_ACTIONS !== "true" || env.GITHUB_REF !== "refs/heads/main"
    || context.repository !== contract.repository || env.GITHUB_REPOSITORY !== contract.repository
    || !["push", "workflow_dispatch"].includes(context.event)) return result;
  if (context.event === "workflow_dispatch") {
    try { if (!isMainAncestor(context.commit)) return result; } catch { return result; }
  }
  if (env.READINESS_PRIVATE_PREPARED === "false") {
    result.reason = "private-preparation-failed"; return result;
  }
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once("SIGTERM", cancel); process.once("SIGINT", cancel);
  let root;
  try {
    const start = now();
    const isolated = await isolate({ signal: controller.signal });
    result.commands.push({ id: "private-isolation", exit: isolated ? 0 : 1, durationMs: now() - start });
    if (!isolated) { result.reason = "private-isolation-unavailable"; return result; }
    const config = contract.privateWorkbooks;
    if (!validPrivateConfiguration(config)) { result.reason = "private-approved-inputs-not-configured"; return result; }
    if (!env.READINESS_CORPUS_TOKEN) { result.reason = "private-corpus-authorization-missing"; return result; }
    root = mkdtempSync(path.join(temporaryRoot, "v3-private-inputs-"));
    const retrievalStart = now();
    result.reason = "private-inputs-unavailable";
    await retrieve(config, root, { token: env.READINESS_CORPUS_TOKEN, signal: controller.signal });
    result.commands.push({ id: "private-inputs", exit: 0, durationMs: now() - retrievalStart });
    const command = await sandbox({ source, fixtures: root, args: privateTestArguments(contract) },
      { signal: controller.signal });
    result.commands.push({ id: "private-corpus-tests", exit: command.exit, durationMs: command.durationMs });
    const counts = privateCounts(command.output);
    if (command.blocked || controller.signal.aborted || Object.values(counts).some((n) => !Number.isSafeInteger(n) || n < 0)) {
      result.reason = "private-execution-incomplete"; return result;
    }
    if (counts.skipped) { result.reason = "private-required-tests-not-executed"; return result; }
    if (command.exit !== 0 || counts.failed) {
      result.status = "FAIL";
      const failedSuites = privateFailureSuites(command.output, contract);
      const failureReason = failedSuites.length
        ? `private-workbook-assertions-failed-suite-${failedSuites.join("-suite-")}${privateDiagnosticSuffix(command.output)}`
        : "private-workbook-assertions-failed";
      result.reason = failureReason.length <= 100 ? failureReason : "private-workbook-assertions-failed";
    } else if (counts.passed !== config.expectedTests) {
      result.reason = "private-required-tests-not-executed"; return result;
    } else { result.status = "PASS"; result.reason = "private-workbooks-passed"; }
    result.tests = { passed: counts.passed, failed: counts.failed, skipped: [] };
    result.privateReceipt = {
      schema: "v3-private-hosted/1", assurance: "github-hosted-automatic",
      repository: context.repository, commit: context.commit, tree: context.tree, lock: context.lock,
      run: context.run, attempt: context.attempt, contract: contract.version,
      fixtureRevision: config.revision, manifestDigest: config.manifestDigest,
      expectationsDigest: config.expectationsDigest, status: result.status,
      passed: counts.passed, failed: counts.failed, skipped: counts.skipped,
    };
  } catch { /* No raw exception, private path, test title or provider response may escape. */ }
  finally {
    if (root) rmSync(root, { recursive: true, force: true });
    process.removeListener("SIGTERM", cancel); process.removeListener("SIGINT", cancel);
    result.finished = now();
  }
  return result;
}
