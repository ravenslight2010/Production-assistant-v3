import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";

async function retainFailure(page, state, evidence) {
  const engine = process.env.BROWSER ?? process.env.BROWSER_ENGINE ?? "chromium";
  const directory = new URL(`../test-results/accessibility/${engine}/`, import.meta.url);
  const name = state.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await mkdir(directory, { recursive: true });
  await writeFile(new URL(`${name}.json`, directory), JSON.stringify({
    state, engine, viewport: page.viewportSize(), ...evidence,
  }, null, 2));
  if (process.env.V3_BROWSER_CAPTURE_SCREENSHOTS !== "0") {
    await page.screenshot({ path: new URL(`${name}.png`, directory).pathname, fullPage: true });
  }
}

const REGIONAL_RULES = [
  "aria-allowed-attr",
  "aria-conditional-attr",
  "aria-prohibited-attr",
  "label-content-name-mismatch",
  "nested-interactive",
];

async function scanSnapshot(page, configure) {
  const html = await page.evaluate(() => {
    const root = document.documentElement.cloneNode(true);
    root.querySelectorAll("script").forEach((script) => script.remove());
    return `<!doctype html>${root.outerHTML}`;
  });
  const snapshot = await page.context().newPage();
  try {
    await snapshot.route("**/__accessibility_snapshot__", (route) =>
      route.fulfill({ contentType: "text/html", body: html }));
    await snapshot.goto(`${new URL(page.url()).origin}/__accessibility_snapshot__`, { waitUntil: "domcontentloaded" });
    await snapshot.evaluate(() => document.fonts.ready.then(() => undefined));
    const builder = new AxeBuilder({ page: snapshot });
    await configure(snapshot, builder);
    return (await builder.analyze()).violations;
  } finally {
    await snapshot.close();
  }
}

export async function expectNoSeriousAccessibilityViolations(page, state) {
  // Firefox can fail when the regional ARIA rules inspect large forms. Keep
  // those rules enabled, but run them against isolated form snapshots.
  const violations = [];
  violations.push(...await scanSnapshot(page, (_snapshot, builder) => {
    builder.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).disableRules(REGIONAL_RULES);
  }));
  const formCount = await page.locator("form").count();
  for (let index = 0; index < formCount; index += 1) {
    violations.push(...await scanSnapshot(page, async (snapshot, builder) => {
      await snapshot.locator("form").nth(index).evaluate((form) => form.setAttribute("data-accessibility-form", ""));
      builder.withRules(REGIONAL_RULES).include("[data-accessibility-form]");
    }));
  }
  violations.push(...await scanSnapshot(page, async (snapshot, builder) => {
    await snapshot.addStyleTag({ content: "form { display: none !important; }" });
    builder.withRules(REGIONAL_RULES);
  }));
  const blocking = violations
    .filter((violation) => ["serious", "critical"].includes(violation.impact))
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({ target: node.target, failureSummary: node.failureSummary })),
    }));
  if (blocking.length) await retainFailure(page, state, { violations: blocking });
  assert.deepEqual(blocking, [], `${state} must have no serious or critical accessibility violations`);
}

export async function expectKeyboardReachable(page, target, state, maxTabStops = 60) {
  const focusTrail = [];
  // Axe opens and closes sibling snapshot pages. Restore the real page before
  // keyboard input and reset sequential navigation without focusing the target.
  await page.bringToFront();
  await page.evaluate(() => {
    const previous = document.body.getAttribute("tabindex");
    document.body.setAttribute("tabindex", "-1");
    document.body.focus();
    if (previous === null) document.body.removeAttribute("tabindex");
    else document.body.setAttribute("tabindex", previous);
  });
  const engine = process.env.BROWSER ?? process.env.BROWSER_ENGINE ?? "chromium";
  // Safari's default keyboard mode skips buttons and links unless full access
  // is requested with Option+Tab; Playwright spells that modifier "Alt".
  const tabKey = engine === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
  for (let index = 0; index < maxTabStops; index += 1) {
    await page.keyboard.press(tabKey);
    focusTrail.push(await page.evaluate(() => {
      const active = document.activeElement;
      return `${active?.tagName}:${active?.getAttribute("id") ?? active?.getAttribute("aria-label") ?? active?.closest("label")?.textContent?.trim().slice(0, 60) ?? active?.textContent?.trim().slice(0, 60)}`;
    }));
    const focused = await target.evaluate((element) =>
      element === document.activeElement || element.contains(document.activeElement));
    if (focused) {
      const visibleFocus = await target.evaluate((element) => element.matches(":focus-visible"));
      assert.ok(visibleFocus, `${state} must show keyboard focus`);
      return;
    }
  }
  const focusState = await page.evaluate(() => {
    const active = document.activeElement;
    const focusableCount = document.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ).length;
    return {
      tagName: active?.tagName ?? null,
      accessibleName: active?.getAttribute("aria-label") ?? active?.textContent?.trim().slice(0, 80) ?? null,
      focusableCount,
    };
  });
  const targetState = await target.evaluate((element) => ({
    tagName: element.tagName,
    tabIndex: element.tabIndex,
    disabled: "disabled" in element ? element.disabled : null,
    ariaHidden: element.closest('[aria-hidden="true"]') !== null,
  }));
  await retainFailure(page, state, { focusState, targetState, focusTrail });
  assert.fail(`${state} must be reachable within ${maxTabStops} Tab presses; ${JSON.stringify({ focusState, targetState, focusTrail })}`);
}
