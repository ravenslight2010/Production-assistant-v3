// Read-only smoke checks for an explicitly configured isolated staging rig.
// The CLI accepts HTTPS root URLs only. Loopback HTTP is available only as an
// in-process test option, never as a CLI flag. No credentials or mutations.
//
// Run: V3_STAGING_BASE_URL=https://staging.example.com node agents/scripts/staging-smoke.mjs

import path from "node:path";
import { fileURLToPath } from "node:url";
import { check, isHealthyBody, summarizeChecks } from "./smoke.mjs";

const REQUEST_TIMEOUT_MS = 10_000;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function parseStagingBase(value, { allowLoopbackHttp = false } = {}) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Set V3_STAGING_BASE_URL to the isolated staging HTTPS root URL.");
  }
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new Error("The staging base URL is invalid.");
  }
  const loopbackHttp = allowLoopbackHttp && parsed.protocol === "http:" && LOOPBACK_HOSTS.has(parsed.hostname);
  if (parsed.protocol !== "https:" && !loopbackHttp) {
    throw new Error("The staging base URL must use HTTPS.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== "/") {
    throw new Error("The staging base URL must be a root URL without credentials, query, or fragment.");
  }
  return parsed.origin;
}

export function isStaticShell(body) {
  return typeof body === "string"
    && /<html[\s>]/iu.test(body)
    && /<div\s+id=["']root["']/iu.test(body)
    && /<script[^>]+type=["']module["'][^>]+src=["']\/assets\//iu.test(body);
}

export function isManifestBody(body) {
  return Boolean(body && typeof body === "object"
    && typeof body.name === "string" && body.name.trim()
    && body.start_url === "/" && body.scope === "/");
}

export function isServiceWorkerBody(body) {
  return typeof body === "string"
    && /self\.addEventListener\(["']install["']/u.test(body)
    && /self\.addEventListener\(["']fetch["']/u.test(body);
}

function sanitizeDetail(value) {
  if (!value) return value;
  return String(value)
    .replace(/[a-z][a-z\d+.-]*:\/\/[^\s]+/giu, "[redacted-url]")
    .replace(/[\u0000-\u001f\u007f]+/gu, " ")
    .slice(0, 160);
}

async function readOnlyCheck(name, fn) {
  const result = await check(name, fn);
  return { ...result, detail: sanitizeDetail(result.detail) };
}

async function get(fetchImpl, base, pathname, accept) {
  const response = await fetchImpl(`${base}${pathname}`, {
    method: "GET",
    headers: { accept },
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status !== 200) throw new Error(`status ${response.status}`);
  return response;
}

export async function runStagingSmoke(value = process.env.V3_STAGING_BASE_URL, {
  allowLoopbackHttp = false,
  fetchImpl = fetch,
} = {}) {
  let base;
  try {
    base = parseStagingBase(value, { allowLoopbackHttp });
  } catch (error) {
    return [{ name: "staging URL policy", ok: false, detail: sanitizeDetail(error.message) }];
  }

  const checks = [];
  checks.push(await readOnlyCheck("health", async () => {
    const response = await get(fetchImpl, base, "/healthz", "application/json");
    const body = await response.json().catch(() => null);
    if (!isHealthyBody(body)) throw new Error("unexpected health response");
  }));
  checks.push(await readOnlyCheck("static shell", async () => {
    const response = await get(fetchImpl, base, "/", "text/html");
    if (!/text\/html/iu.test(response.headers.get("content-type") ?? "")) {
      throw new Error("unexpected content type");
    }
    if (!isStaticShell(await response.text())) throw new Error("unexpected static shell");
  }));
  checks.push(await readOnlyCheck("manifest", async () => {
    const response = await get(fetchImpl, base, "/manifest.webmanifest", "application/manifest+json, application/json");
    if (!/(?:application\/manifest\+json|application\/json)/iu.test(response.headers.get("content-type") ?? "")) {
      throw new Error("unexpected content type");
    }
    const body = await response.json().catch(() => null);
    if (!isManifestBody(body)) throw new Error("unexpected manifest");
  }));
  checks.push(await readOnlyCheck("service worker", async () => {
    const response = await get(fetchImpl, base, "/sw.js", "text/javascript, application/javascript");
    if (!/javascript/iu.test(response.headers.get("content-type") ?? "")) {
      throw new Error("unexpected content type");
    }
    if (!isServiceWorkerBody(await response.text())) throw new Error("unexpected service worker");
  }));
  return checks;
}

const invokedDirectly = process.argv[1]
  && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (invokedDirectly) {
  const checks = await runStagingSmoke();
  const summary = summarizeChecks(checks);
  for (const item of checks) {
    console.log(`${item.ok ? "ok" : "FAIL"} - ${item.name}${item.ok ? "" : ` (${item.detail})`}`);
  }
  console.log(summary.ok ? `PASS: ${summary.total} read-only checks` : `FAIL: ${summary.failed.join("; ")}`);
  process.exit(summary.ok ? 0 : 1);
}
