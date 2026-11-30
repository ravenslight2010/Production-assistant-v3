import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const engines = ["chromium", "webkit", "firefox"];
const baselineRunLimit = 10;
const historyRunSearchLimit = 30;

function displayResult(value) {
  const result = value?.trim().toLowerCase();
  if (result === "success") return "PASS";
  if (result === "failure") return "FAIL";
  if (result === "cancelled") return "CANCELLED";
  if (result === "skipped") return "SKIPPED";
  return "UNKNOWN";
}

function parseDuration(value) {
  const seconds = String(value ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(seconds)) return null;
  const parsed = Number(seconds);
  return Number.isFinite(parsed) ? parsed : null;
}

function displayDuration(value) {
  const seconds = String(value ?? "").trim();
  return parseDuration(seconds) === null ? "not run" : `${seconds}s`;
}

function formatChange(current, baseline) {
  if (current === null || baseline === null) return "—";
  if (baseline === 0) return current === 0 ? "0% (same)" : "— (zero baseline)";
  const change = ((current - baseline) / baseline) * 100;
  const rounded = Math.round(Math.abs(change));
  if (rounded === 0) return "0% (same)";
  return change > 0
    ? `+${rounded}% slower`
    : `-${rounded}% faster`;
}

function recentMedian(records, engine, field) {
  const values = records
    .map((record) => parseDuration(record?.engines?.[engine]?.[field]))
    .filter((value) => value !== null)
    .slice(0, baselineRunLimit)
    .sort((left, right) => left - right);
  if (values.length === 0) return null;
  const middle = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 0
      ? (values[middle - 1] + values[middle]) / 2
      : values[middle];
  return { seconds: median, count: values.length };
}

function displayMedian(median) {
  return median ? `${median.seconds}s (${median.count} runs)` : "not available";
}

export function renderTimingComparison(
  env,
  records = [],
  historyWarning = null,
) {
  return renderTimingComparisonForEngines(
    env,
    records,
    historyWarning,
    engines,
  );
}

function renderTimingComparisonForEngines(
  env,
  records,
  historyWarning,
  selectedEngines,
) {
  const lines = [
    "## Recent main-branch comparison",
    "",
    "Changes compare this run with the median of up to 10 recent main-branch runs. Positive values are slower.",
    "",
    "| Browser | Suite time | Main median | Change | Job time | Main median | Change |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const engine of selectedEngines) {
    const prefix = engine.toUpperCase();
    const label = engine === "webkit" ? "WebKit" : `${engine[0].toUpperCase()}${engine.slice(1)}`;
    const suiteCurrent = parseDuration(env[`${prefix}_SUITE_SECONDS`]);
    const jobCurrent = parseDuration(env[`${prefix}_JOB_SECONDS`]);
    const suiteMedian = recentMedian(records, engine, "suiteSeconds");
    const jobMedian = recentMedian(records, engine, "jobSeconds");
    lines.push(
      `| ${label} | ${displayDuration(env[`${prefix}_SUITE_SECONDS`])} | ${displayMedian(suiteMedian)} | ${formatChange(suiteCurrent, suiteMedian?.seconds ?? null)} | ${displayDuration(env[`${prefix}_JOB_SECONDS`])} | ${displayMedian(jobMedian)} | ${formatChange(jobCurrent, jobMedian?.seconds ?? null)} |`,
    );
  }

  if (historyWarning) {
    lines.push("", `Timing history note: ${historyWarning}`);
  } else if (records.length === 0) {
    lines.push("", "No retained main-branch timing history was available yet.");
  }

  return `${lines.join("\n")}\n`;
}

export function renderBrowserSummary(env, records = [], historyWarning = null) {
  const coreResult = displayResult(env.CORE_RESULT);
  const lines = [
    "## Browser test timings",
    "",
    `Core test checks: **${coreResult}**`,
    "",
    "| Browser | Result | Suite time | Job time |",
    "| --- | --- | ---: | ---: |",
  ];

  for (const engine of engines) {
    const prefix = engine.toUpperCase();
    const label = engine === "webkit" ? "WebKit" : `${engine[0].toUpperCase()}${engine.slice(1)}`;
    lines.push(
      `| ${label} | ${displayResult(env[`${prefix}_RESULT`])} | ${displayDuration(env[`${prefix}_SUITE_SECONDS`])} | ${displayDuration(env[`${prefix}_JOB_SECONDS`])} |`,
    );
  }

  return `${lines.join("\n")}\n\n${renderTimingComparison(env, records, historyWarning)}`;
}

export function renderMobileBrowserSummary(
  env,
  engine,
  records = [],
  historyWarning = null,
) {
  if (!engines.includes(engine)) {
    throw new Error(`Unsupported browser engine: ${engine}`);
  }
  const prefix = engine.toUpperCase();
  const label =
    engine === "webkit"
      ? env.TIMING_WORKFLOW_FILE === "safari-ios.yml"
        ? "WebKit mobile viewport"
        : "WebKit"
      : engine === "chromium"
        ? "Android Chrome (Chromium)"
        : "Firefox";
  const lines = [
    `## ${label} browser test timings`,
    "",
    `Result: **${displayResult(env[`${prefix}_RESULT`])}**`,
    "",
    "| Suite time | Job time |",
    "| ---: | ---: |",
    `| ${displayDuration(env[`${prefix}_SUITE_SECONDS`])} | ${displayDuration(env[`${prefix}_JOB_SECONDS`])} |`,
    "",
  ];
  return `${lines.join("\n")}${renderTimingComparisonForEngines(
    env,
    records,
    historyWarning,
    [engine],
  )}`;
}

export function browserSummaryPassed(env) {
  return (
    displayResult(env.CORE_RESULT) === "PASS" &&
    engines.every(
      (engine) =>
        displayResult(env[`${engine.toUpperCase()}_RESULT`]) === "PASS",
    )
  );
}

export function mobileBrowserSummaryPassed(env, engine) {
  return (
    engines.includes(engine) &&
    displayResult(env[`${engine.toUpperCase()}_RESULT`]) === "PASS"
  );
}

export function createTimingRecord(env, selectedEngines = engines) {
  const record = {
    schemaVersion: 1,
    runId: env.GITHUB_RUN_ID || null,
    runAttempt: Number(env.GITHUB_RUN_ATTEMPT) || 1,
    runNumber: Number(env.GITHUB_RUN_NUMBER) || null,
    sha: env.GITHUB_SHA || null,
    createdAt: env.GITHUB_RUN_STARTED_AT || new Date().toISOString(),
    engines: {},
  };

  for (const engine of selectedEngines) {
    const prefix = engine.toUpperCase();
    record.engines[engine] = {
      result: displayResult(env[`${prefix}_RESULT`]),
      suiteSeconds: parseDuration(env[`${prefix}_SUITE_SECONDS`]),
      jobSeconds: parseDuration(env[`${prefix}_JOB_SECONDS`]),
    };
  }

  return record;
}

function isTimingRecord(value) {
  return (
    value?.schemaVersion === 1 &&
    value.engines &&
    Object.keys(value.engines).length > 0 &&
    Object.keys(value.engines).every((engine) => engines.includes(engine))
  );
}

function makeApiUrl(apiBase, path) {
  return `${apiBase.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

async function fetchJson(url, token, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "browser-ci-timing-summary",
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub returned HTTP ${response.status}`);
  }
  return response.json();
}

async function downloadTimingRecord(artifact, apiBase, repository, token, fetchImpl) {
  const response = await fetchImpl(
    makeApiUrl(apiBase, `repos/${repository}/actions/artifacts/${artifact.id}/zip`),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "browser-ci-timing-summary",
      },
    },
  );
  if (!response.ok) {
    throw new Error(`GitHub artifact download returned HTTP ${response.status}`);
  }

  const directory = mkdtempSync(join(tmpdir(), "browser-ci-timing-"));
  const archivePath = join(directory, "timing.zip");
  try {
    writeFileSync(archivePath, Buffer.from(await response.arrayBuffer()));
    const json = execFileSync("unzip", ["-p", archivePath], {
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });
    const record = JSON.parse(json);
    if (!isTimingRecord(record)) {
      throw new Error("Timing artifact has an unsupported format");
    }
    return record;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export async function loadRecentMainTimingRecords(
  env,
  fetchImpl = globalThis.fetch,
) {
  const token = env.GITHUB_TOKEN;
  const repository = env.GITHUB_REPOSITORY;
  if (!token || !repository) {
    return {
      records: [],
      warning: "GitHub read access was unavailable, so no baseline could be loaded.",
    };
  }

  const apiBase = env.GITHUB_API_URL || "https://api.github.com";
  const workflowFile = env.TIMING_WORKFLOW_FILE || "test.yml";
  const artifactPrefix = env.TIMING_ARTIFACT_PREFIX || "browser-timing";
  const workflowPath = `repos/${repository}/actions/workflows/${workflowFile}/runs?branch=main&event=push&status=completed&per_page=${historyRunSearchLimit}`;

  try {
    const runResponse = await fetchJson(
      makeApiUrl(apiBase, workflowPath),
      token,
      fetchImpl,
    );
    const runs = (runResponse.workflow_runs || []).filter(
      (run) =>
        run.id &&
        run.id !== Number(env.GITHUB_RUN_ID) &&
        run.head_branch === "main" &&
        run.event === "push" &&
        run.status === "completed",
    );
    const artifactsByRun = await Promise.all(
      runs.map(async (run) => {
        const result = await fetchJson(
          makeApiUrl(
            apiBase,
            `repos/${repository}/actions/runs/${run.id}/artifacts?per_page=100`,
          ),
          token,
          fetchImpl,
        );
        const artifactName = `${artifactPrefix}-${run.id}-${run.run_attempt || 1}`;
        const artifact = (result.artifacts || []).find(
          (candidate) =>
            candidate.name === artifactName && !candidate.expired,
        );
        return artifact ? { run, artifact } : null;
      }),
    );

    const recentArtifacts = artifactsByRun
      .filter(Boolean)
      .sort(
        (left, right) =>
          new Date(right.run.created_at).getTime() -
          new Date(left.run.created_at).getTime(),
      )
      .slice(0, baselineRunLimit);
    const records = await Promise.all(
      recentArtifacts.map(({ artifact }) =>
        downloadTimingRecord(artifact, apiBase, repository, token, fetchImpl),
      ),
    );
    return { records, warning: null };
  } catch {
    return {
      records: [],
      warning:
        "Retained timing history could not be loaded; this run is shown without a baseline.",
    };
  }
}

function isMainPush(env) {
  return env.GITHUB_EVENT_NAME === "push" && env.GITHUB_REF === "refs/heads/main";
}

async function runSummary(env) {
  const history = await loadRecentMainTimingRecords(env);
  const selectedEngines = env.TIMING_ENGINE ? [env.TIMING_ENGINE] : engines;
  if (selectedEngines.some((engine) => !engines.includes(engine))) {
    throw new Error(`Unsupported timing engine: ${env.TIMING_ENGINE}`);
  }
  const record = createTimingRecord(env, selectedEngines);
  if (isMainPush(env)) {
    const outputDirectory = ".browser-ci-timing";
    const outputPath = join(outputDirectory, "timing.json");
    mkdirSync(outputDirectory, { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(record, null, 2)}\n`);
  }

  const summary = env.TIMING_ENGINE
    ? renderMobileBrowserSummary(
        env,
        env.TIMING_ENGINE,
        history.records,
        history.warning,
      )
    : renderBrowserSummary(env, history.records, history.warning);
  if (env.GITHUB_STEP_SUMMARY) {
    appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
  } else {
    process.stdout.write(summary);
  }

  const passed = env.TIMING_ENGINE
    ? mobileBrowserSummaryPassed(env, env.TIMING_ENGINE)
    : browserSummaryPassed(env);
  if (!passed) {
    console.error(
      env.TIMING_ENGINE
        ? "The mobile browser test job did not pass."
        : "One or more core or browser test jobs did not pass.",
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  await runSummary(process.env);
}
