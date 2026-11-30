import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// No inherited environment, home directory, credential file or host network is
// available to tested code. Only runtime directories and explicit inputs mount.
export function sandboxArguments({ source, fixtures, node = process.execPath, args }) {
  const executable = realpathSync(node);
  const mounts = ["/usr", "/bin", "/lib", "/lib64", "/nix/store", path.dirname(executable)]
    .filter((directory, index, all) => existsSync(directory) && all.indexOf(directory) === index);
  return [
    "--unshare-all", "--die-with-parent", "--new-session", "--cap-drop", "ALL", "--clearenv",
    ...mounts.flatMap((directory) => ["--ro-bind", directory, directory]),
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--dir", "/app", "--ro-bind", path.join(source, "core"), "/app/core",
    "--ro-bind", path.join(source, "node_modules"), "/app/node_modules",
    "--ro-bind", path.join(source, "package.json"), "/app/package.json",
    "--ro-bind", fixtures, "/fixtures", "--chdir", "/app",
    "--setenv", "HOME", "/tmp", "--setenv", "PATH", "/usr/bin:/bin",
    "--setenv", "LANG", "C.UTF-8", "--setenv", "TZ", "UTC",
    "--setenv", "V3_REQUIRE_PRIVATE_SOURCE_CORPUS", "true",
    "--setenv", "V3_PRIVATE_SOURCE_CORPUS", "/fixtures/corpus",
    "--setenv", "V3_PRIVATE_SOURCE_MANIFEST", "/fixtures/manifest.json",
    "--setenv", "V3_PRIVATE_SOURCE_EXPECTATIONS", "/fixtures/parser-expectations.json",
    "--", executable, ...args,
  ];
}

// Raw output stays in bounded memory and is never streamed or persisted.
export async function runSandbox(options, {
  executable = process.env.READINESS_BWRAP || "bwrap", timeoutMs = 600_000,
  maxBytes = 2_000_000, signal,
} = {}) {
  const started = Date.now();
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(executable, sandboxArguments(options), {
        env: { PATH: "/usr/bin:/bin", READINESS_HOST_CANARY: "host-only" },
        stdio: ["ignore", "pipe", "pipe"], detached: true,
      });
    } catch { resolve({ exit: -1, blocked: true, output: "", durationMs: Date.now() - started }); return; }
    const chunks = [];
    let bytes = 0; let blocked = false; let forceTimer;
    const terminate = () => {
      blocked = true;
      const kill = (name) => { try { if (child.pid) process.kill(-child.pid, name); } catch { /* exited */ } };
      kill("SIGTERM");
      forceTimer ??= setTimeout(() => kill("SIGKILL"), 1000);
    };
    const capture = (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) terminate();
      else chunks.push(chunk);
    };
    child.stdout.on("data", capture); child.stderr.on("data", capture);
    child.once("error", () => { blocked = true; });
    const timer = setTimeout(terminate, timeoutMs);
    process.once("SIGTERM", terminate); process.once("SIGINT", terminate);
    signal?.addEventListener("abort", terminate, { once: true });
    if (signal?.aborted) terminate();
    child.once("close", (exit) => {
      clearTimeout(timer); clearTimeout(forceTimer);
      process.removeListener("SIGTERM", terminate); process.removeListener("SIGINT", terminate);
      signal?.removeEventListener("abort", terminate);
      resolve({ exit: Number.isInteger(exit) ? exit : -1, blocked,
        output: Buffer.concat(chunks).toString("utf8"), durationMs: Date.now() - started });
    });
  });
}

export async function isolationSelfTest({ sandbox = runSandbox, temporaryRoot = tmpdir(), signal } = {}) {
  let root; let server;
  try {
    root = mkdtempSync(path.join(temporaryRoot, "v3-private-canary-"));
    for (const directory of ["source/core", "source/node_modules", "fixtures/corpus"]) {
      mkdirSync(path.join(root, directory), { recursive: true, mode: 0o700 });
    }
    writeFileSync(path.join(root, "source/package.json"), '{"type":"module"}');
    writeFileSync(path.join(root, "fixtures/corpus/.read-only-canary"), "synthetic", { mode: 0o600 });
    const hostFile = path.join(root, "host-only-canary");
    writeFileSync(hostFile, "synthetic", { mode: 0o600 });
    server = createServer((socket) => socket.end());
    await new Promise((resolve, reject) => {
      server.once("error", reject); server.listen(0, "127.0.0.1", resolve);
    });
    const program = `
      const fs = await import('node:fs');
      const net = await import('node:net');
      let readOnly = false;
      try { fs.writeFileSync('/fixtures/corpus/.read-only-canary', 'changed'); }
      catch { readOnly = fs.readFileSync('/fixtures/corpus/.read-only-canary','utf8') === 'synthetic'; }
      const networkDenied = await new Promise(resolve => {
        const s = net.connect({host:'127.0.0.1',port:${server.address().port}});
        s.on('connect',()=>{s.destroy();resolve(false)});
        s.on('error',()=>resolve(true)); s.setTimeout(1000,()=>{s.destroy();resolve(true)});
      });
      const clean = !Object.keys(process.env).some(k => /TOKEN|SECRET|CANARY|GITHUB|ACTIONS|DATABASE/.test(k));
      const hidden = !fs.existsSync(${JSON.stringify(hostFile)});
      console.log(JSON.stringify({readOnly,networkDenied,clean,hidden}));
      process.exitCode = readOnly && networkDenied && clean && hidden ? 0 : 1;
    `;
    const result = await sandbox({ source: path.join(root, "source"), fixtures: path.join(root, "fixtures"),
      args: ["--input-type=module", "-e", program] }, { signal });
    return !result.blocked && result.exit === 0
      && result.output.trim() === '{"readOnly":true,"networkDenied":true,"clean":true,"hidden":true}';
  } catch { return false; }
  finally {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    if (root) rmSync(root, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once("SIGTERM", cancel); process.once("SIGINT", cancel);
  const passed = process.argv[2] === "--self-test" && await isolationSelfTest({ signal: controller.signal });
  process.removeListener("SIGTERM", cancel); process.removeListener("SIGINT", cancel);
  console.log(passed ? "Private isolation self-test: PASS" : "Private isolation self-test: BLOCKED");
  process.exitCode = passed ? 0 : 1;
}
