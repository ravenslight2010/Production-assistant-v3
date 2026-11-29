import { createHash, createPublicKey, verify } from "node:crypto";
import { execFileSync } from "node:child_process";

export const STATES = ["PASS", "FAIL", "BLOCKED"];
export const REQUIRED_COMMANDS = {
  contract: ["generated-api", "types", "syntax", "build", "pwa-assets", "agent-docs", "no-ai", "research"],
  public: ["public-tests"], database: ["build", "postgres-rehearsal"],
  chromium: ["build", "browser"], firefox: ["build", "browser"], webkit: ["build", "browser"],
  windows: ["build", "browser"], dependencies: ["production-audit"],
  "static-security": ["codeql-findings", "secret-findings", "gitleaks"],
  coverage: ["coverage-inventory", "coverage-impact", "readiness-contract-tests"],
  "private-workbooks": ["protected-controller"],
};
const SHA = /^[a-f0-9]{40}$/u;
const DIGEST = /^[a-f0-9]{64}$/u;
const DECIMAL = /^\d+$/u;
const KEYS = ["schema", "contract", "repository", "commit", "tree", "lock", "run", "attempt",
  "event", "head", "merge", "lane", "status", "reason", "started", "finished",
  "toolchain", "commands", "tests", "privateReceipt"];

export function exactKeys(value, keys) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).sort().join("\0") === [...keys].sort().join("\0");
}
export function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}
export function sourceContext(env = process.env) {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
  return {
    repository: env.GITHUB_REPOSITORY || "ravenslight2010/Production-assistant-v3",
    commit: git("rev-parse", "HEAD"), tree: git("rev-parse", "HEAD^{tree}"),
    // Git blob bytes are stable across Windows autocrlf checkouts.
    lock: digest(execFileSync("git", ["show", "HEAD:pnpm-lock.yaml"])),
    run: env.GITHUB_RUN_ID || "0", attempt: env.GITHUB_RUN_ATTEMPT || "0",
    event: env.GITHUB_EVENT_NAME || "local", head: env.READINESS_PR_HEAD || null,
    merge: env.READINESS_PR_MERGE || null,
  };
}
export function envelope(contract, context, lane, now = Date.now()) {
  return {
    schema: contract.evidenceVersion, contract: contract.version, ...context,
    lane, status: "BLOCKED", reason: "not-executed", started: now, finished: now,
    toolchain: { node: process.version, platform: process.platform, arch: process.arch },
    commands: [], tests: { passed: 0, failed: 0, skipped: [] }, privateReceipt: null,
  };
}

// The only private evidence accepted is an exact, signed, non-identifying envelope.
// The controller, not repository code, must own the signing key and isolate tests.
export function verifyPrivateReceipt(receipt, contract, context, now = Date.now()) {
  try {
    if (!contract.privateController.enabled || !contract.privateController.publicKey) return false;
    if (!exactKeys(receipt, ["payload", "signature"])) return false;
    const p = receipt.payload;
    const keys = ["schema", "repository", "commit", "tree", "lock", "run", "attempt", "contract",
      "status", "qualification", "corpusVersion", "expectationsVersion", "approved", "expires",
      "passed", "failed", "skipped"];
    if (!exactKeys(p, keys) || p.schema !== "v3-private-receipt/1") return false;
    for (const key of ["repository", "commit", "tree", "lock", "run", "attempt"]) {
      if (p[key] !== context[key]) return false;
    }
    if (p.contract !== contract.version || !STATES.includes(p.status)) return false;
    if (!Number.isSafeInteger(p.expires) || p.expires < now || p.expires > now + 3_600_000) return false;
    if (p.approved !== true || ![p.qualification, p.corpusVersion, p.expectationsVersion]
      .every((v) => typeof v === "string" && /^[a-zA-Z0-9-]{8,80}$/u.test(v))) return false;
    if (![p.passed, p.failed, p.skipped].every((v) => Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000)) return false;
    if (p.status === "PASS" && (p.passed === 0 || p.failed !== 0 || p.skipped !== 0)) return false;
    const key = createPublicKey(contract.privateController.publicKey);
    if (key.asymmetricKeyType !== "ed25519") return false;
    return typeof receipt.signature === "string"
      && /^[A-Za-z0-9+/]{86}==$/u.test(receipt.signature)
      && verify(null, Buffer.from(JSON.stringify(p)), key, Buffer.from(receipt.signature, "base64"));
  } catch { return false; }
}

export function inspectEvidence(item, contract, context, now = Date.now()) {
  if (!exactKeys(item, KEYS)) return "invalid-envelope";
  if (item.schema !== contract.evidenceVersion || item.contract !== contract.version) return "wrong-contract";
  for (const key of ["repository", "commit", "tree", "lock", "run", "attempt", "event", "head", "merge"]) {
    if (item[key] !== context[key]) return "wrong-identity";
  }
  if (item.repository !== contract.repository || !SHA.test(item.commit) || !SHA.test(item.tree)
    || !DIGEST.test(item.lock) || !DECIMAL.test(item.run) || !DECIMAL.test(item.attempt)) return "invalid-identity";
  if (!STATES.includes(item.status) || !contract.requiredLanes.includes(item.lane)) return "invalid-state";
  if (typeof item.reason !== "string" || !/^[a-z0-9-]{1,100}$/u.test(item.reason)) return "invalid-reason";
  if (![item.started, item.finished].every(Number.isSafeInteger) || item.started > item.finished
    || item.finished > now + 60_000 || now - item.started > contract.maxEvidenceAgeSeconds * 1000) return "stale-evidence";
  if (!exactKeys(item.toolchain, ["node", "platform", "arch"])
    || Object.values(item.toolchain).some((v) => typeof v !== "string" || !/^[a-zA-Z0-9_.-]{1,40}$/u.test(v))) return "invalid-toolchain";
  if (!Array.isArray(item.commands) || !item.commands.every((c) => exactKeys(c, ["id", "exit", "durationMs"])
    && /^[a-z0-9-]{1,80}$/u.test(c.id) && Number.isInteger(c.exit) && c.exit >= -1 && c.exit <= 255
    && Number.isSafeInteger(c.durationMs) && c.durationMs >= 0)) return "invalid-commands";
  if (!exactKeys(item.tests, ["passed", "failed", "skipped"])
    || ![item.tests.passed, item.tests.failed].every((v) => Number.isSafeInteger(v) && v >= 0)
    || !Array.isArray(item.tests.skipped)) return "invalid-counts";
  const allowedSkips = item.lane === "public" ? contract.publicPrivateCorpusSkips
    : ["firefox", "webkit"].includes(item.lane) ? contract.nonChromiumVisualSkips : [];
  if (new Set(item.tests.skipped).size !== item.tests.skipped.length
    || item.tests.skipped.some((s) => !allowedSkips.includes(s))) return "unexpected-skip";
  if (item.lane === "private-workbooks") {
    if (!verifyPrivateReceipt(item.privateReceipt, contract, context, now)) return "private-qualification-unavailable";
    const p = item.privateReceipt.payload;
    if (p.status !== item.status || p.passed !== item.tests.passed || p.failed !== item.tests.failed
      || p.skipped !== item.tests.skipped.length) return "private-count-mismatch";
  } else if (item.privateReceipt !== null) return "unexpected-private-receipt";
  if (item.status === "PASS" && (item.commands.length === 0 || item.commands.some((c) => c.exit !== 0)
    || item.tests.failed !== 0)) return "false-pass";
  if (item.status === "PASS" && (item.commands.length !== REQUIRED_COMMANDS[item.lane]?.length
    || new Set(item.commands.map((c) => c.id)).size !== item.commands.length
    || item.commands.some((c) => !REQUIRED_COMMANDS[item.lane].includes(c.id)))) return "missing-command";
  if (["public", "chromium", "firefox", "webkit", "windows", "database"].includes(item.lane)
    && item.status === "PASS" && item.tests.passed === 0) return "missing-test-counts";
  return null;
}

export function evaluateReadiness(evidence, contract, context, now = Date.now()) {
  const reasons = [];
  let failure = false;
  if (!Array.isArray(evidence)) evidence = [];
  for (const id of contract.requiredLanes) {
    const entries = evidence.filter((e) => e?.lane === id);
    if (entries.length !== 1) { reasons.push({ lane: id, reason: entries.length ? "duplicate-evidence" : "missing-evidence" }); continue; }
    const item = entries[0];
    const error = inspectEvidence(item, contract, context, now);
    if (error) reasons.push({ lane: id, reason: error });
    else if (item.status !== "PASS") {
      failure ||= item.status === "FAIL";
      reasons.push({ lane: id, reason: item.reason });
    }
  }
  if (evidence.some((e) => !contract.requiredLanes.includes(e?.lane))) reasons.push({ lane: "contract", reason: "unknown-lane" });
  for (const gap of contract.requiredGaps) reasons.push({ lane: "coverage", reason: gap.id });
  return {
    schema: "v3-readiness-report/1", contract: contract.version, ...context,
    status: failure ? "FAIL" : reasons.length ? "BLOCKED" : "PASS",
    operationalApproval: contract.operationalApproval, reasons,
    lanes: evidence.map((e) => ({
      lane: contract.requiredLanes.includes(e?.lane) ? e.lane : "unknown",
      status: inspectEvidence(e, contract, context, now) ? "BLOCKED" : e.status,
      durationMs: Number.isSafeInteger(e?.finished - e?.started) ? Math.max(0, e.finished - e.started) : null,
      tests: inspectEvidence(e, contract, context, now) ? null : e.tests,
    })),
  };
}
