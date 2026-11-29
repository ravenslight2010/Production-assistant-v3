import { envelope, verifyPrivateReceipt } from "./readiness-evidence.mjs";

// This client never receives a workbook, raw diagnostic, private path or signing
// key. Isolation/approval happens in a separately administered controller.
export async function privateQualification(contract, context, {
  env = process.env, fetchImpl = fetch, now = Date.now,
} = {}) {
  const result = envelope(contract, context, "private-workbooks", now());
  result.reason = "private-controller-not-provisioned";
  const config = contract.privateController;
  if (!config.enabled || !config.origin || !config.publicKey) return result;
  if (env.GITHUB_ACTIONS !== "true" || !["push", "workflow_dispatch"].includes(context.event)
    || (context.event === "push" && env.GITHUB_REF !== "refs/heads/main")) {
    result.reason = "untrusted-private-trigger"; return result;
  }
  try {
    const origin = new URL(config.origin);
    const oidc = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
    if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/"
      || origin.search || origin.hash || oidc.protocol !== "https:"
      || !oidc.hostname.endsWith(".actions.githubusercontent.com")) throw new Error("invalid-configuration");
    oidc.searchParams.set("audience", config.audience);
    const identity = await fetchImpl(oidc, {
      headers: { Authorization: `Bearer ${env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` },
      signal: AbortSignal.timeout(30000), redirect: "error",
    });
    if (!identity.ok) throw new Error("identity-unavailable");
    const token = await identity.json();
    if (typeof token.value !== "string" || token.value.length > 16000) throw new Error("invalid-identity");
    // A synchronous controller response is deliberately bounded. Controllers
    // may pre-provision workers; unavailable/queued qualification stays blocked.
    const response = await fetchImpl(new URL("/qualify", origin), {
      method: "POST", headers: { Authorization: `Bearer ${token.value}`, "Content-Type": "application/json" },
      body: JSON.stringify({ schema: "v3-private-request/1", ...context, contract: contract.version }),
      signal: AbortSignal.timeout(25 * 60 * 1000), redirect: "error",
    });
    if (!response.ok) throw new Error("qualification-unavailable");
    const text = await response.text();
    if (text.length > 8192) throw new Error("oversized-receipt");
    const receipt = JSON.parse(text);
    if (!verifyPrivateReceipt(receipt, contract, context, now())) throw new Error("unverified-receipt");
    result.privateReceipt = receipt;
    result.status = receipt.payload.status;
    result.reason = result.status === "PASS" ? "qualified" : "private-qualification-not-passed";
    result.tests = { passed: receipt.payload.passed, failed: receipt.payload.failed, skipped: [] };
    result.commands = [{ id: "protected-controller", exit: result.status === "PASS" ? 0 : 1, durationMs: now() - result.started }];
  } catch {
    // No error.message/stack or response body is safe to log at this boundary.
    result.reason = "private-qualification-unavailable";
  }
  result.finished = now();
  return result;
}
