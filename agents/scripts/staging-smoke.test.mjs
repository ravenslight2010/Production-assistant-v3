import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { summarizeChecks } from "./smoke.mjs";
import {
  isManifestBody,
  isServiceWorkerBody,
  isStaticShell,
  parseStagingBase,
  runStagingSmoke,
} from "./staging-smoke.mjs";

test("staging URL policy requires an explicit credential-free HTTPS root", () => {
  assert.equal(parseStagingBase("https://staging.example.com/"), "https://staging.example.com");
  for (const value of [
    undefined,
    "",
    "http://staging.example.com",
    "https://user@staging.example.com",
    "https://staging.example.com/path",
    "https://staging.example.com/?target=other",
    "https://staging.example.com/#fragment",
    "not a URL",
  ]) {
    assert.throws(() => parseStagingBase(value));
  }
  assert.throws(() => parseStagingBase("http://127.0.0.1:8080"), /HTTPS/u);
});

test("static shell, manifest, and service-worker checks validate their public contracts", () => {
  assert.ok(isStaticShell('<!doctype html><html><body><div id="root"></div><script type="module" src="/assets/index.js"></script></body></html>'));
  assert.ok(!isStaticShell('<html><div id="root"></div></html>'));
  assert.ok(isManifestBody({ name: "Production Assistant", start_url: "/", scope: "/" }));
  assert.ok(!isManifestBody({ name: "Production Assistant", start_url: "/other", scope: "/" }));
  assert.ok(isServiceWorkerBody('self.addEventListener("install", () => {}); self.addEventListener("fetch", () => {});'));
  assert.ok(!isServiceWorkerBody("console.log('not a worker')"));
});

test("disposable loopback verification passes four GET-only checks without credentials", async (t) => {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({ method: request.method, url: request.url, headers: request.headers });
    if (request.url === "/healthz") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ status: "ok", stationWorker: { status: "active" } }));
    } else if (request.url === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/assets/index-test.js"></script></body></html>');
    } else if (request.url === "/manifest.webmanifest") {
      response.writeHead(200, { "content-type": "application/manifest+json" });
      response.end(JSON.stringify({ name: "Production Assistant", start_url: "/", scope: "/" }));
    } else if (request.url === "/sw.js") {
      response.writeHead(200, { "content-type": "text/javascript" });
      response.end('self.addEventListener("install", () => {}); self.addEventListener("fetch", () => {});');
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const checks = await runStagingSmoke(base, { allowLoopbackHttp: true });
  assert.deepEqual(summarizeChecks(checks), { ok: true, total: 4, failed: [] });
  assert.deepEqual(requests.map((request) => request.url), ["/healthz", "/", "/manifest.webmanifest", "/sw.js"]);
  assert.ok(requests.every((request) => request.method === "GET"));
  assert.ok(requests.every((request) => !request.headers.authorization && !request.headers.cookie));
});

test("staging failures exclude response bodies and target URLs from retained details", async () => {
  const checks = await runStagingSmoke("https://staging.example.com", {
    fetchImpl: async () => new Response("sensitive operational detail", { status: 503 }),
  });
  const summary = summarizeChecks(checks);
  assert.equal(summary.ok, false);
  assert.equal(summary.total, 4);
  assert.ok(summary.failed.every((item) => item.includes("status 503")));
  assert.doesNotMatch(JSON.stringify(checks), /sensitive operational detail|staging\.example\.com/u);
});
