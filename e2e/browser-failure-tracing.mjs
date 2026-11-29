import { mkdir } from "node:fs/promises";
import { join } from "node:path";

// Opt-in failure diagnostics for the existing hosted evidence wrapper. No
// tracing is installed unless the caller supplies an evidence directory.
export async function installBrowserFailureTracing({
  browserTypes,
  evidenceDirectory = process.env.V3_BROWSER_FAILURE_EVIDENCE_DIR,
}) {
  if (!evidenceDirectory) return;
  const traceDirectory = join(evidenceDirectory, "traces");
  await mkdir(traceDirectory, { recursive: true });
  let sequence = 0;

  for (const browserType of browserTypes) {
    const engineName = browserType.name();
    const originalLaunch = browserType.launch.bind(browserType);
    browserType.launch = async (...args) => {
      const browser = await originalLaunch(...args);
      const contexts = new Set();

      const instrument = async (context) => {
        if (contexts.has(context)) return context;
        contexts.add(context);
        let closed = false;
        await context.tracing.start({
          name: `${engineName} browser suite`,
          screenshots: true,
          snapshots: true,
          sources: false,
        });
        const originalContextClose = context.close.bind(context);
        context.close = async () => {
          if (closed) return;
          closed = true;
          try {
            sequence += 1;
            await context.tracing.stop({
              path: join(traceDirectory, `${engineName}-${Date.now()}-${String(sequence).padStart(3, "0")}.zip`),
            });
          } finally {
            contexts.delete(context);
            await originalContextClose();
          }
        };
        return context;
      };

      const originalNewContext = browser.newContext.bind(browser);
      browser.newContext = async (...contextArgs) => instrument(await originalNewContext(...contextArgs));
      const originalNewPage = browser.newPage.bind(browser);
      browser.newPage = async (...pageArgs) => {
        const page = await originalNewPage(...pageArgs);
        await instrument(page.context());
        return page;
      };
      const originalBrowserClose = browser.close.bind(browser);
      browser.close = async () => {
        for (const context of [...contexts]) await context.close();
        await originalBrowserClose();
      };
      return browser;
    };
  }
}
