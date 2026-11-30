import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const SHA = /^[a-f0-9]{40}$/u;
const DIGEST = /^[a-f0-9]{64}$/u;
const repositoryName = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/u;
const MAX_METADATA_RESPONSE_CHARS = 8_000_000;
const MAX_BLOB_RESPONSE_CHARS = 44_000_000;
export function validPrivateConfiguration(config) {
  return config?.mode === "github-hosted" && repositoryName.test(config.repository)
    && SHA.test(config.revision) && DIGEST.test(config.manifestDigest)
    && DIGEST.test(config.expectationsDigest) && config.expectedTests === 6;
}
export function validFixturePath(value) {
  return typeof value === "string" && value.length < 512 && !/[\u0000-\u001f\\]/u.test(value)
    && !path.posix.isAbsolute(value) && !value.split("/").some((s) => ["", ".", ".."].includes(s))
    && (["manifest.json", "parser-expectations.json"].includes(value) || value.startsWith("corpus/"));
}

export async function retrievePrivateFixtures(config, destination, {
  token, fetchImpl = fetch, signal,
} = {}) {
  if (!validPrivateConfiguration(config) || !token) throw new Error("private-inputs-not-configured");
  const base = `https://api.github.com/repos/${config.repository}`;
  const get = async (route) => {
    const response = await fetchImpl(base + route, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      redirect: "error", signal: AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(30000)]),
    });
    if (!response.ok) throw new Error("private-inputs-unavailable");
    const text = await response.text();
    const maxResponseChars = route.startsWith("/git/blobs/")
      ? MAX_BLOB_RESPONSE_CHARS
      : MAX_METADATA_RESPONSE_CHARS;
    if (text.length > maxResponseChars) throw new Error("private-inputs-oversized");
    return JSON.parse(text);
  };
  const repository = await get("");
  if (repository.private !== true || repository.full_name?.toLowerCase() !== config.repository.toLowerCase()) {
    throw new Error("private-repository-required");
  }
  const commit = await get(`/git/commits/${config.revision}`);
  if (commit.sha !== config.revision || !SHA.test(commit.tree?.sha)) throw new Error("private-inputs-wrong-revision");
  const tree = await get(`/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated !== false || tree.sha !== commit.tree.sha || !Array.isArray(tree.tree)
    || tree.tree.length > 1000) throw new Error("private-inputs-incomplete");
  const files = tree.tree.filter((entry) => entry.type !== "tree" && !["README.md", ".gitignore"].includes(entry.path));
  if (!files.length || files.length > 500 || new Set(files.map((f) => f.path)).size !== files.length
    || files.some((f) => f.type !== "blob" || f.mode !== "100644" || !validFixturePath(f.path) || !SHA.test(f.sha))
    || !["manifest.json", "parser-expectations.json"].every((name) => files.some((f) => f.path === name))) {
    throw new Error("private-inputs-invalid");
  }
  let total = 0;
  for (const file of files) {
    const blob = await get(`/git/blobs/${file.sha}`);
    if (blob.encoding !== "base64" || typeof blob.content !== "string") throw new Error("private-inputs-invalid");
    const bytes = Buffer.from(blob.content, "base64");
    total += bytes.length;
    if (!Number.isSafeInteger(blob.size) || bytes.length !== blob.size || total > 32_000_000) {
      throw new Error("private-inputs-oversized");
    }
    const hash = createHash("sha256").update(bytes).digest("hex");
    if ((file.path === "manifest.json" && hash !== config.manifestDigest)
      || (file.path === "parser-expectations.json" && hash !== config.expectationsDigest)) {
      throw new Error("private-inputs-hash-mismatch");
    }
    const target = path.resolve(destination, file.path);
    if (!target.startsWith(path.resolve(destination) + path.sep)) throw new Error("private-inputs-invalid");
    mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
    writeFileSync(target, bytes, { mode: 0o600, flag: "wx" });
  }
}
