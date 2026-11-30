import { envelope } from "./readiness-evidence.mjs";

// Keep the category already used on main; a new category loses PR comparison.
export const CODEQL_CATEGORY = ".github/workflows/codeql.yml:analyze";

export async function inspectHostedSecurity(contract, context, {
  fetchImpl = fetch, env = process.env, now = Date.now,
} = {}) {
  const result = envelope(contract, context, "static-security", now());
  result.reason = "security-evidence-unavailable";
  if (!env.GITHUB_TOKEN || env.READINESS_CODEQL_RESULT !== "success") return result;
  const base = `https://api.github.com/repos/${contract.repository}`;
  async function get(route, accept = "application/vnd.github+json", token = env.GITHUB_TOKEN) {
    const response = await fetchImpl(base + route, {
      headers: { Authorization: `Bearer ${token}`, Accept: accept },
      signal: AbortSignal.timeout(30000), redirect: "error",
    });
    if (!response.ok) throw new Error("security-api-unavailable");
    return response.json();
  }
  async function pages(route, token = env.GITHUB_TOKEN) {
    const out = [];
    for (let page = 1; page <= 100; page++) {
      const rows = await get(`${route}${route.includes("?") ? "&" : "?"}per_page=100&page=${page}`,
        "application/vnd.github+json", token);
      if (!Array.isArray(rows)) throw new Error("invalid-security-response");
      out.push(...rows);
      if (rows.length < 100) return out;
    }
    throw new Error("security-pagination-incomplete");
  }
  try {
    if (!/^[a-zA-Z0-9-]{1,100}$/u.test(env.READINESS_SARIF_ID || "")) return result;
    const upload = await get(`/code-scanning/sarifs/${env.READINESS_SARIF_ID}`);
    if (upload.processing_status !== "complete" || typeof upload.analyses_url !== "string") return result;
    const analysisURL = new URL(upload.analyses_url);
    if (analysisURL.origin !== "https://api.github.com" || analysisURL.pathname !== `/repos/${contract.repository}/code-scanning/analyses`) return result;
    const analyses = await pages(analysisURL.pathname.slice(`/repos/${contract.repository}`.length) + analysisURL.search);
    const analysis = analyses.find((a) => a.commit_sha === context.commit && a.tool?.name === "CodeQL"
      && a.category === CODEQL_CATEGORY
      && !a.error && Number.isInteger(a.results_count) && a.results_count >= 0);
    if (!analysis) return result;
    // Export the assessed analysis, not "latest open alerts", which may already
    // belong to a newer main commit when runs overlap.
    const sarif = await get(`/code-scanning/analyses/${analysis.id}`, "application/sarif+json");
    if (!Array.isArray(sarif.runs) || !sarif.runs.length) throw new Error("missing-sarif");
    let blocking = 0;
    for (const run of sarif.runs) {
      const driver = run.tool?.driver;
      const declaredRules = driver?.rules;
      if (!driver || typeof driver !== "object" || Array.isArray(driver)
        || !Array.isArray(run.results)
        || (declaredRules !== undefined && !Array.isArray(declaredRules))
        || (run.results.length > 0 && declaredRules === undefined)) throw new Error("invalid-sarif");
      // GitHub omits rule metadata for a valid analysis with no findings.
      const rules = declaredRules ?? [];
      for (const finding of run.results) {
        const rule = rules.find((r) => r.id === finding.ruleId);
        if (!rule) throw new Error("unresolved-rule");
        const severity = rule.properties?.["security-severity"];
        if (severity !== undefined && (!Number.isFinite(Number(severity)) || Number(severity) < 0 || Number(severity) > 10)) throw new Error("invalid-severity");
        if (Number(severity) >= 7 || (severity === undefined && (finding.level ?? rule.defaultConfiguration?.level) === "error")) blocking++;
      }
    }
    result.commands.push({ id: "codeql-findings", exit: blocking ? 1 : 0, durationMs: 0 });
    if (blocking) { result.status = "FAIL"; result.reason = "blocking-security-finding"; }
    if (!env.READINESS_SECRET_SCAN_TOKEN) {
      if (result.status !== "FAIL") result.reason = "secret-scanning-authorization-missing";
      return result;
    }
    result.reason = result.status === "FAIL" ? result.reason : "secret-scanning-evidence-unavailable";
    const secrets = await pages("/secret-scanning/alerts?state=open", env.READINESS_SECRET_SCAN_TOKEN);
    result.commands.push({ id: "secret-findings", exit: secrets.length ? 1 : 0, durationMs: 0 });
    if (secrets.length) { result.status = "FAIL"; result.reason = "blocking-security-finding"; }
    const leakStatus = env.READINESS_GITLEAKS_RESULT;
    result.commands.push({ id: "gitleaks", exit: leakStatus === "success" ? 0 : 1, durationMs: 0 });
    if (!["success", "failure"].includes(leakStatus)) return result;
    if (leakStatus !== "success" && !blocking && !secrets.length) return result;
    result.status = blocking || secrets.length ? "FAIL" : "PASS";
    result.reason = result.status === "PASS" ? "security-passed" : "blocking-security-finding";
  } catch { /* API denial, malformed data and missing analysis remain BLOCKED. */ }
  result.finished = now();
  return result;
}
