import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function pwaAssetProblems(manifest, exists) {
  const problems = [];
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return ["invalid-manifest"];
  if (![manifest.name, manifest.short_name].every((v) => typeof v === "string" && v.trim())) problems.push("missing-app-name");
  if (!["standalone", "minimal-ui", "fullscreen"].includes(manifest.display)) problems.push("invalid-display");
  for (const field of ["start_url", "scope"]) {
    if (typeof manifest[field] !== "string" || !manifest[field].startsWith("/")
      || manifest[field].startsWith("//") || manifest[field].includes("..")) problems.push(`invalid-${field}`);
  }
  if (!Array.isArray(manifest.icons) || !manifest.icons.length) problems.push("missing-icons");
  else for (const icon of manifest.icons) {
    if (typeof icon.src !== "string" || !/^\/[a-zA-Z0-9/_.-]+$/u.test(icon.src)
      || icon.src.includes("..") || !exists(icon.src)) problems.push("missing-or-unsafe-icon");
  }
  if (!exists("/index.html") || !exists("/sw.js")) problems.push("missing-shell-or-worker");
  return problems;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  let problems;
  try {
    const manifest = JSON.parse(readFileSync("dist/manifest.webmanifest"));
    problems = pwaAssetProblems(manifest, (name) => existsSync(path.join("dist", name.replace(/^\//u, ""))));
  } catch { problems = ["unreadable-manifest"]; }
  for (const problem of problems) console.error(problem);
  console.log(`PWA build assets: ${problems.length ? "FAIL" : "PASS"}`);
  process.exitCode = problems.length ? 1 : 0;
}
