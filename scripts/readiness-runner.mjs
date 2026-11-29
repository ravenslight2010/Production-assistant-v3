import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { envelope, evaluateReadiness, sourceContext } from "./readiness-evidence.mjs";
import { discover } from "./readiness-coverage.mjs";
import { privateQualification } from "./readiness-private.mjs";
import { inspectHostedSecurity } from "./readiness-security.mjs";

export function tapCounts(text) {
  const total = (kind) => [...text.matchAll(new RegExp(`^# ${kind} (\\d+)\\s*$`, "gmu"))]
    .reduce((sum, match) => sum + Number(match[1]), 0);
  const skipped = [...text.matchAll(/^ok \d+ - (.+?) # SKIP(?: .*)?$/gmu)].map((m) => m[1]);
  return { passed: total("pass"), failed: total("fail"), skipped };
}
export function commandsFor(lane, files = discover()) {
  const pnpm = (id, script) => ({ id, executable: "pnpm", args: ["run", script] });
  const tests = (id, names) => ({ id, executable: process.execPath,
    args: ["--test", "--test-concurrency=1", "--test-reporter=tap", ...names], tests: true });
  const build = pnpm("build", "build");
  if (lane === "contract") return [
    pnpm("generated-api", "check:api-generated"), pnpm("types", "typecheck"),
    pnpm("syntax", "check:server"), build,
    { id: "pwa-assets", executable: process.execPath, args: ["scripts/readiness-pwa.mjs"] },
    { id: "agent-docs", executable: process.execPath, args: ["agents/scripts/check-agent-docs.mjs"] },
    pnpm("no-ai", "check:no-ai"), pnpm("research", "check:research"),
  ];
  if (lane === "public") return [tests("public-tests", files.filter((f) => f.endsWith(".test.mjs") && !f.startsWith("e2e/")))];
  if (["chromium", "firefox", "webkit", "windows"].includes(lane)) return [build, tests("browser", files.filter((f) => f.startsWith("e2e/")))];
  if (lane === "database") return [build, { id: "postgres-rehearsal", executable: "bash", args: ["db/run-local-tests.sh"], rehearsal: true }];
  if (lane === "dependencies") return [pnpm("production-audit", "audit:prod:ci")];
  if (lane === "coverage") return [
    { id: "coverage-inventory", executable: process.execPath, args: ["scripts/readiness-coverage.mjs"] },
    tests("readiness-contract-tests", files.filter((f) => f.startsWith("scripts/readiness-") && f.endsWith(".test.mjs"))),
    { id: "coverage-impact", executable: process.execPath, args: ["scripts/readiness-coverage.mjs", "--impact"] },
  ];
  throw new Error("Unknown public lane");
}
export async function executeCommand(command, env, { timeoutMs = 30 * 60 * 1000 } = {}) {
  const start = Date.now();
  return new Promise((resolve) => {
    const child = spawn(command.executable, command.args, {
      env, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" && command.executable === "pnpm",
      detached: process.platform !== "win32",
    });
    let text = ""; let oversized = false; let timedOut = false; let spawnError = false; let cancelled = false;
    let forceTimer;
    const capture = (chunk) => {
      if (text.length + chunk.length > 32_000_000) { oversized = true; stop(); return; }
      text += chunk.toString();
    };
    function stop() {
      const signal = (name) => {
        try {
          if (process.platform !== "win32" && child.pid) process.kill(-child.pid, name);
          else child.kill(name);
        } catch { /* process already exited */ }
      };
      signal("SIGTERM");
      if (!forceTimer) forceTimer = setTimeout(() => signal("SIGKILL"), 5000);
    }
    const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    const cancel = () => { cancelled = true; stop(); };
    process.once("SIGTERM", cancel);
    process.once("SIGINT", cancel);
    child.stdout.on("data", capture); child.stderr.on("data", capture);
    child.on("error", () => { spawnError = true; });
    child.on("close", (code) => {
      clearTimeout(timer); clearTimeout(forceTimer);
      process.removeListener("SIGTERM", cancel); process.removeListener("SIGINT", cancel);
      resolve({ id: command.id, exit: Number.isInteger(code) && code >= 0 && code <= 255 ? code : -1, durationMs: Date.now() - start,
        output: text, blocked: oversized || timedOut || spawnError || cancelled });
    });
  });
}
export async function runLane(contract, context, lane, env = process.env) {
  if (lane === "private-workbooks") return privateQualification(contract, context, { env });
  if (lane === "static-security") return inspectHostedSecurity(contract, context, { env });
  const item = envelope(contract, context, lane);
  item.reason = "preparation-failed";
  if (env.READINESS_PREPARED === "false") return item;
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--"], { stdio: "ignore" });
    const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { encoding: "utf8" });
    if (untracked.trim()) throw new Error("untracked-source");
  } catch { item.reason = "dirty-source-revision"; return item; }
  item.status = "PASS"; item.reason = "passed";
  const publicEnv = { ...env, V3_SKIP_PRIVATE_SOURCE_CORPUS: "true", V3_REQUIRE_PRIVATE_SOURCE_CORPUS: "false",
    BROWSER: lane === "windows" ? "chromium" : lane, BROWSER_ENGINE: lane === "windows" ? "chromium" : lane };
  for (const command of commandsFor(lane)) {
    const commandEnv = { ...publicEnv };
    if (command.id !== "coverage-impact") {
      delete commandEnv.GITHUB_TOKEN;
      delete commandEnv.GH_TOKEN;
    }
    delete commandEnv.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
    const receipt = await executeCommand(command, commandEnv);
    item.commands.push({ id: receipt.id, exit: receipt.exit, durationMs: receipt.durationMs });
    // Public commands run only synthetic data. Private output never enters here.
    process.stdout.write(receipt.output);
    if (command.tests) {
      const counts = tapCounts(receipt.output);
      item.tests.passed += counts.passed; item.tests.failed += counts.failed;
      item.tests.skipped.push(...counts.skipped);
    }
    if (command.rehearsal && receipt.exit === 0) item.tests.passed++;
    if (receipt.exit !== 0 || receipt.blocked) {
      item.status = receipt.blocked ? "BLOCKED" : "FAIL";
      item.reason = receipt.blocked ? "command-infrastructure-blocked" : "command-failed";
      break;
    }
  }
  item.finished = Date.now();
  return item;
}
export function reportMarkdown(report) {
  return [
    "# V3 Production Readiness", "",
    `**Automated readiness: ${report.status}**`, "",
    `Commit: \`${report.commit}\` · run ${report.run}, attempt ${report.attempt}`, "",
    `Production approval: ${report.operationalApproval}.`, "",
    "| Lane | Result | Seconds | Passed checks |", "| --- | --- | ---: | ---: |",
    ...report.lanes.map((e) => `| ${e.lane} | ${e.status} | ${e.durationMs === null ? "—" : (e.durationMs / 1000).toFixed(1)} | ${e.tests?.passed ?? "—"} |`),
    "", "Database counts represent one complete rehearsal, not the number of SQL assertions.",
    "", "## Blockers", ...report.reasons.map((r) => `- ${r.lane}: ${r.reason}`),
    ...(report.requiredGaps || []).map((g) => `- **${g.id}** (${g.owner}): ${g.reason}`),
    "", "Physical-device, actual-environment and backup/restore/recovery approval remain separate.", "",
  ].join("\n");
}
export function collectEvidence(root) {
  const evidence = [];
  let visited = 0;
  const visit = (directory, depth) => {
    if (depth > 3) { evidence.push(null); return; }
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (++visited > 100) throw new Error("Evidence inventory exceeded its bound");
      const file = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) { evidence.push(null); continue; }
      if (entry.isDirectory()) { visit(file, depth + 1); continue; }
      if (!entry.name.endsWith(".json") || (directory === root && entry.name.startsWith("report"))) continue;
      try {
        if (statSync(file).size > 32768) throw new Error("Oversized envelope");
        evidence.push(JSON.parse(readFileSync(file)));
      } catch { evidence.push(null); }
    }
  };
  try { visit(root, 0); } catch { evidence.push(null); }
  return evidence;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const contract = JSON.parse(readFileSync("readiness/contract.json"));
  const context = sourceContext();
  mkdirSync(".readiness-evidence", { recursive: true });
  if (process.argv[2] === "report") {
    // Preserve artifact directories: flattening can silently overwrite duplicate
    // same-named envelopes before the verifier sees them.
    const evidence = collectEvidence(".readiness-evidence");
    const report = evaluateReadiness(evidence, contract, context);
    report.requiredGaps = contract.requiredGaps;
    const registry = JSON.parse(readFileSync("readiness/coverage.json"));
    report.coverage = registry.capabilities.map(({ id, state, owner, invariants, lanes }) => ({ id, state, owner, invariants, lanes }));
    writeFileSync(".readiness-evidence/report.json", JSON.stringify(report, null, 2));
    const markdown = reportMarkdown(report);
    writeFileSync(".readiness-evidence/report.md", markdown);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
    console.log(markdown); process.exitCode = report.status === "PASS" ? 0 : 1;
  } else {
    const lane = process.argv[2];
    if (!contract.requiredLanes.includes(lane)) throw new Error("Unknown readiness lane");
    let result = envelope(contract, context, lane);
    try { result = await runLane(contract, context, lane); }
    catch { result.reason = "lane-infrastructure-blocked"; result.finished = Date.now(); }
    writeFileSync(`.readiness-evidence/${lane}.json`, JSON.stringify(result, null, 2));
    console.log(`Readiness lane ${lane}: ${result.status} (${result.reason})`);
    process.exitCode = result.status === "PASS" ? 0 : 1;
  }
}
