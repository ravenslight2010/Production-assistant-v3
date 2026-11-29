import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { privateQualification } from "./readiness-private.mjs";
const contract = JSON.parse(readFileSync(new URL("../readiness/contract.json", import.meta.url)));
const context = { repository: contract.repository, commit: "a".repeat(40), tree: "b".repeat(40), lock: "c".repeat(64),
  run: "1", attempt: "1", event: "push", head: null, merge: null };
const env = { GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main",
  ACTIONS_ID_TOKEN_REQUEST_URL: "https://pipelines.actions.githubusercontent.com/token",
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: "synthetic-identity" };
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const enabled = { ...contract, privateController: { enabled: true, origin: "https://controller.example.test",
  audience: "v3-private-qualification", publicKey: publicKey.export({ format: "pem", type: "spki" }) } };
test("missing provisioning blocks without making a network request", async () => {
  const result = await privateQualification(contract, context, { fetchImpl: () => assert.fail("must not contact any service") });
  assert.equal(result.status, "BLOCKED");
});
test("fork PRs and ordinary local calls cannot launch private execution", async () => {
  for (const event of ["pull_request", "pull_request_target", "local"]) {
    const result = await privateQualification(enabled, { ...context, event }, {
      env, fetchImpl: () => assert.fail("must not fetch private data"),
    });
    assert.equal(result.status, "BLOCKED");
  }
});
test("OIDC host lookalikes cannot receive an identity request", async () => {
  for (const url of [
    "https://pipelines.actions.githubusercontent.com.evil.test/token",
    "https://actions.githubusercontent.com@evil.test/token",
    "https://evil-actions.githubusercontent.com/token",
    "http://pipelines.actions.githubusercontent.com/token",
  ]) {
    const result = await privateQualification(enabled, context, {
      env: { ...env, ACTIONS_ID_TOKEN_REQUEST_URL: url },
      fetchImpl: () => assert.fail("must not send identity credentials"),
    });
    assert.equal(result.status, "BLOCKED");
  }
});
test("remote error details, parser paths and raw sensitive canaries never escape", async () => {
  const canary = "SYNTHETIC-sensitive-customer-filename.xlsx";
  for (const fetchImpl of [
    async () => { throw new Error(canary); },
    async () => ({ ok: true, json: async () => ({ value: "opaque" }),
      text: async () => JSON.stringify({ customer: canary, signature: "invented" }) }),
  ]) {
    const result = await privateQualification(enabled, context, { env, fetchImpl });
    assert.equal(result.status, "BLOCKED");
    assert.equal(JSON.stringify(result).includes(canary), false);
  }
});
test("only independently approved signed exact-revision qualification is accepted", async () => {
  const payload = { schema: "v3-private-receipt/1", repository: context.repository, commit: context.commit,
    tree: context.tree, lock: context.lock, run: context.run, attempt: context.attempt, contract: contract.version,
    status: "PASS", qualification: "opaque-qualification", corpusVersion: "opaque-corpus",
    expectationsVersion: "opaque-expectations", approved: true, expires: Date.now() + 600000,
    passed: 6, failed: 0, skipped: 0 };
  const receipt = { payload, signature: sign(null, Buffer.from(JSON.stringify(payload)), privateKey).toString("base64") };
  const result = await privateQualification(enabled, context, { env, fetchImpl: async (url) => (
    new URL(url).hostname === "pipelines.actions.githubusercontent.com"
      ? { ok: true, json: async () => ({ value: "synthetic-oidc" }) }
      : { ok: true, text: async () => JSON.stringify(receipt) }
  ) });
  assert.equal(result.status, "PASS");
  assert.equal(result.tests.passed, 6);
});
