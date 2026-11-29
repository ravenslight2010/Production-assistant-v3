import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const files = [
  ...readdirSync("server").filter((file) => file.endsWith(".mjs")).map((file) => `server/${file}`),
  ...readdirSync("web").filter((file) => file.endsWith(".js")).map((file) => `web/${file}`),
].sort();

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
