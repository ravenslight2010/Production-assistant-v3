const ANSI_ESCAPE_SEQUENCE = /\u001B\[[0-?]*[ -/]*[@-~]/gu;
const FAILED_TEST_LINE = /^✖\s+(.+?)\s+\(\d+(?:\.\d+)?ms\)$/u;

export function findFirstFailedTestName(output) {
  for (const rawLine of String(output).split(/\r?\n/u)) {
    const line = rawLine.replace(ANSI_ESCAPE_SEQUENCE, "").trim();
    const match = line.match(FAILED_TEST_LINE);
    if (match) return match[1].trim();
  }

  return null;
}
