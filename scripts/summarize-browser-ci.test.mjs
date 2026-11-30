import assert from "node:assert/strict";
import test from "node:test";

import {
  browserSummaryPassed,
  createTimingRecord,
  loadRecentMainTimingRecords,
  renderBrowserSummary,
  renderMobileBrowserSummary,
  renderTimingComparison,
  mobileBrowserSummaryPassed,
} from "./summarize-browser-ci.mjs";

const passingResults = {
  CORE_RESULT: "success",
  CHROMIUM_RESULT: "success",
  CHROMIUM_SUITE_SECONDS: "18.4",
  CHROMIUM_JOB_SECONDS: "92",
  WEBKIT_RESULT: "success",
  WEBKIT_SUITE_SECONDS: "31.2",
  WEBKIT_JOB_SECONDS: "104",
  FIREFOX_RESULT: "success",
  FIREFOX_SUITE_SECONDS: "25.0",
  FIREFOX_JOB_SECONDS: "99",
};

test("aggregate summary lists engine results and suite and job durations", () => {
  const summary = renderBrowserSummary(passingResults);

  assert.match(summary, /Core test checks: \*\*PASS\*\*/);
  assert.match(summary, /\| Chromium \| PASS \| 18\.4s \| 92s \|/);
  assert.match(summary, /\| WebKit \| PASS \| 31\.2s \| 104s \|/);
  assert.match(summary, /\| Firefox \| PASS \| 25\.0s \| 99s \|/);
  assert.match(summary, /No retained main-branch timing history was available yet/);
  assert.equal(browserSummaryPassed(passingResults), true);
});

test("aggregate summary keeps failed and unstarted suites visible", () => {
  const summary = renderBrowserSummary({
    ...passingResults,
    WEBKIT_RESULT: "failure",
    WEBKIT_SUITE_SECONDS: "",
    WEBKIT_JOB_SECONDS: "47",
  });

  assert.match(summary, /\| WebKit \| FAIL \| not run \| 47s \|/);
  assert.equal(
    browserSummaryPassed({ ...passingResults, WEBKIT_RESULT: "failure" }),
    false,
  );
  assert.equal(
    browserSummaryPassed({ ...passingResults, CORE_RESULT: "failure" }),
    false,
  );
});

test("timing comparison uses recent medians and labels slower or faster runs", () => {
  const history = [
    {
      engines: {
        chromium: { suiteSeconds: 10, jobSeconds: 40 },
        webkit: { suiteSeconds: 20, jobSeconds: 50 },
        firefox: { suiteSeconds: 30, jobSeconds: 60 },
      },
    },
    {
      engines: {
        chromium: { suiteSeconds: 20, jobSeconds: 60 },
        webkit: { suiteSeconds: 30, jobSeconds: 70 },
        firefox: { suiteSeconds: 40, jobSeconds: 80 },
      },
    },
    {
      engines: {
        chromium: { suiteSeconds: 100, jobSeconds: 100 },
        webkit: { suiteSeconds: null, jobSeconds: null },
        firefox: { suiteSeconds: 50, jobSeconds: 100 },
      },
    },
  ];
  const summary = renderTimingComparison(
    {
      CHROMIUM_SUITE_SECONDS: "25",
      CHROMIUM_JOB_SECONDS: "50",
      WEBKIT_SUITE_SECONDS: "31.2",
      WEBKIT_JOB_SECONDS: "75",
      FIREFOX_SUITE_SECONDS: "40",
      FIREFOX_JOB_SECONDS: "90",
    },
    history,
  );

  assert.match(summary, /\| Chromium \| 25s \| 20s \(3 runs\) \| \+25% slower \| 50s \| 60s \(3 runs\) \| -17% faster \|/);
  assert.match(summary, /\| WebKit \| 31\.2s \| 25s \(2 runs\) \| \+25% slower \| 75s \| 60s \(2 runs\) \| \+25% slower \|/);
  assert.match(summary, /\| Firefox \| 40s \| 40s \(3 runs\) \| 0% \(same\) \| 90s \| 80s \(3 runs\) \| \+13% slower \|/);
});

test("timing comparison limits the baseline to the ten most recent records", () => {
  const history = Array.from({ length: 10 }, (_, index) => ({
    engines: {
      chromium: {
        suiteSeconds: 10 - index,
        jobSeconds: 10 - index,
      },
    },
  }));
  history.push({
    engines: {
      chromium: { suiteSeconds: 1000, jobSeconds: 1000 },
    },
  });
  const summary = renderTimingComparison(
    {
      CHROMIUM_SUITE_SECONDS: "5.5",
      CHROMIUM_JOB_SECONDS: "5.5",
    },
    history,
  );

  assert.match(summary, /\| Chromium \| 5\.5s \| 5\.5s \(10 runs\) \| 0% \(same\) \| 5\.5s \| 5\.5s \(10 runs\) \| 0% \(same\) \|/);
});

test("timing records keep normalized browser outcomes and numeric durations", () => {
  const record = createTimingRecord(passingResults);

  assert.equal(record.schemaVersion, 1);
  assert.equal(record.engines.chromium.result, "PASS");
  assert.equal(record.engines.chromium.suiteSeconds, 18.4);
  assert.equal(record.engines.webkit.jobSeconds, 104);
  assert.equal(record.engines.firefox.result, "PASS");
});

test("mobile summary compares only its browser lane against that lane's records", () => {
  const summary = renderMobileBrowserSummary(
    {
      TIMING_WORKFLOW_FILE: "safari-ios.yml",
      WEBKIT_RESULT: "success",
      WEBKIT_SUITE_SECONDS: "31.2",
      WEBKIT_JOB_SECONDS: "104",
    },
    "webkit",
    [
      {
        engines: {
          webkit: { suiteSeconds: 20, jobSeconds: 80 },
        },
      },
    ],
  );

  assert.match(summary, /WebKit mobile viewport browser test timings/);
  assert.match(summary, /\| WebKit \| 31\.2s \| 20s \(1 runs\) \| \+56% slower \| 104s \| 80s \(1 runs\) \| \+30% slower \|/);
  assert.doesNotMatch(summary, /\| Chromium \|/);
  assert.doesNotMatch(summary, /\| Firefox \|/);
});

test("mobile timing records contain only the selected engine", () => {
  const record = createTimingRecord(
    {
      GITHUB_RUN_ID: "42",
      WEBKIT_RESULT: "success",
      WEBKIT_SUITE_SECONDS: "12.5",
      WEBKIT_JOB_SECONDS: "60",
    },
    ["webkit"],
  );

  assert.deepEqual(Object.keys(record.engines), ["webkit"]);
  assert.equal(record.engines.webkit.suiteSeconds, 12.5);
});

test("mobile summary pass state uses only its selected browser result", () => {
  assert.equal(
    mobileBrowserSummaryPassed({ WEBKIT_RESULT: "success" }, "webkit"),
    true,
  );
  assert.equal(
    mobileBrowserSummaryPassed({ WEBKIT_RESULT: "failure" }, "webkit"),
    false,
  );
  assert.equal(
    mobileBrowserSummaryPassed({ CHROMIUM_RESULT: "success" }, "firefox"),
    false,
  );
});

test("history lookup only considers completed pushes to main", async () => {
  const requestedUrls = [];
  const history = await loadRecentMainTimingRecords(
    {
      GITHUB_TOKEN: "test-token",
      GITHUB_REPOSITORY: "example/project",
      GITHUB_RUN_ID: "999",
      GITHUB_API_URL: "https://api.github.com",
      TIMING_WORKFLOW_FILE: "safari-ios.yml",
      TIMING_ARTIFACT_PREFIX: "webkit-mobile-timing",
    },
    async (url) => {
      requestedUrls.push(String(url));
      if (String(url).includes("/workflows/safari-ios.yml/runs?")) {
        return new Response(
          JSON.stringify({
            workflow_runs: [
              {
                id: 101,
                run_attempt: 1,
                head_branch: "main",
                event: "push",
                status: "completed",
                created_at: "2026-11-01T00:00:00Z",
              },
              {
                id: 102,
                run_attempt: 1,
                head_branch: "feature",
                event: "pull_request",
                status: "completed",
                created_at: "2026-11-02T00:00:00Z",
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ artifacts: [] }), { status: 200 });
    },
  );

  assert.deepEqual(history, { records: [], warning: null });
  assert.equal(requestedUrls.length, 2);
  assert.match(requestedUrls[0], /workflows\/safari-ios\.yml\/runs\?branch=main&event=push&status=completed/);
  assert.match(requestedUrls[1], /actions\/runs\/101\/artifacts/);
});

test("history lookup preserves matrix defaults and supports Android workflow history", async () => {
  for (const [configuration, expectedWorkflow] of [
    [{}, "test.yml"],
    [
      {
        TIMING_WORKFLOW_FILE: "android-chrome.yml",
        TIMING_ARTIFACT_PREFIX: "mobile-android-chrome-timing",
      },
      "android-chrome.yml",
    ],
  ]) {
    const requestedUrls = [];
    const history = await loadRecentMainTimingRecords(
      {
        GITHUB_TOKEN: "test-token",
        GITHUB_REPOSITORY: "example/project",
        ...configuration,
      },
      async (url) => {
        requestedUrls.push(String(url));
        return new Response(JSON.stringify({ workflow_runs: [] }), {
          status: 200,
        });
      },
    );

    assert.deepEqual(history, { records: [], warning: null });
    assert.equal(requestedUrls.length, 1);
    assert.match(
      requestedUrls[0],
      new RegExp(`workflows/${expectedWorkflow.replace(".", "\\.")}/runs`),
    );
  }
});

test("history lookup reports access errors without hiding current timings", async () => {
  const history = await loadRecentMainTimingRecords(
    {
      GITHUB_TOKEN: "test-token",
      GITHUB_REPOSITORY: "example/project",
      GITHUB_RUN_ID: "999",
    },
    async () => new Response("forbidden", { status: 403 }),
  );

  assert.deepEqual(history.records, []);
  assert.match(history.warning, /shown without a baseline/);
});
