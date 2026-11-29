// Schedule QA + suggested ordering — ported from v1 lib/schedule-optimize and
// lib/allergen (prc-main). v1 header, kept for parity:
//
//   Pure schedule-ordering logic for a single production day. Given the runs
//   planned for a day, this proposes an ordering that:
//     1. Schedules allergen runs at the END of the day (so the line can be
//        cleaned before a non-allergen product runs again).
//     2. Groups same brand + same die together to minimize line CHANGEOVERS.
//     3. Honors factory-wide sequence PRODUCTION RULES as a metric, surfacing
//        any that remain.
//   It is purely advisory: a SUGGESTED order plus before/after metrics so a
//   human can review and apply it. Nothing here mutates input or writes data.
//
// The module takes runs already resolved to their QA attributes
// ({ id, label, brand, flavor, allergen, dieType }); resolving schedule runs
// onto catalog templates is the caller's job (client/schedule-qa-resolution).
// Type declarations live in the sibling schedule-qa.d.mts.

// ---------------------------------------------------------------------------
// Allergen tokens (v1 lib/allergen semantics: `none` plus free-form allergens)
// ---------------------------------------------------------------------------

// "No allergen" spellings that must collapse to the neutral `none`.
const NONE_ALIASES = new Set(["", "none", "no", "na", "n/a", "no allergen"]);

// Verbose spellings of a built-in allergen collapse onto canonical tokens.
const BUILTIN_ALIASES = {
  "egg allergen": "egg",
  "egg allergens": "egg",
  "soy allergen": "soy",
  "soy allergens": "soy",
};

/** Coerce any value onto a clean allergen token (`none` when blank/aliased). */
export function normalizeAllergen(value) {
  const text = typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";
  if (NONE_ALIASES.has(text)) return "none";
  return BUILTIN_ALIASES[text] ?? text;
}

function titleCaseAllergen(value) {
  return value.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Human label for an allergen token (`egg` → "Egg", `milk` → "Milk"). */
export function allergenLabel(allergen) {
  const token = normalizeAllergen(allergen);
  if (token === "none") return "None";
  return titleCaseAllergen(token);
}

/** An actual allergen is anything that did not normalize to `none`. */
export function isAllergen(allergen) {
  return normalizeAllergen(allergen) !== "none";
}

/** Food-safety verdict for running `next` immediately after `prev` on the line. */
export function allergenTransitionWarning(
  prev,
  next,
) {
  const p = normalizeAllergen(prev);
  const n = normalizeAllergen(next);
  if (p === n) return null;
  // Going from a clean/non-allergen line into anything is the recommended order.
  if (!isAllergen(p)) return null;
  if (n === "none") {
    return {
      kind: "clean-not-advisable",
      message:
        `Running a non-allergen product after ${allergenLabel(p)} is not advisable — ` +
        `thoroughly clean the line first. Allergen runs should be scheduled at the end of the day.`,
    };
  }
  return {
    kind: "clean",
    message:
      `Switching from ${allergenLabel(p)} to ${allergenLabel(n)} — ` +
      `thoroughly clean the line to avoid allergen cross-contamination.`,
  };
}

/** Allergen-sequence advisories across consecutive runs. */
export function allergenSequenceWarnings(runs) {
  const out = [];
  for (let i = 1; i < runs.length; i += 1) {
    const prev = runs[i - 1];
    const next = runs[i];
    const warning = allergenTransitionWarning(prev.allergen, next.allergen);
    if (warning) {
      out.push({
        ...warning,
        fromId: prev.id,
        toId: next.id,
        fromLabel: prev.label,
        toLabel: next.label,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Metrics
// ---------------------------------------------------------------------------

/** Changeover key — a change in brand OR die between adjacent runs is a setup. */
function changeoverKey(run) {
  return `${run.brand.trim().toLowerCase()}|||${(run.dieType ?? "").trim().toLowerCase()}`;
}

/** Count adjacent brand/die changeovers in the given order. */
export function countChangeovers(runs) {
  let count = 0;
  for (let i = 1; i < runs.length; i += 1) {
    if (changeoverKey(runs[i]) !== changeoverKey(runs[i - 1])) count += 1;
  }
  return count;
}

/**
 * Sequence-rule violations across the ordered runs. v1 semantics: a sequence
 * rule with (before, after) is violated when any adjacent pair is
 * (before → after) on the rule's attribute (only "allergen" is defined); at
 * most one violation per rule is counted, and disabled rules are ignored.
 */
export function sequenceRuleViolations(runs, rules = []) {
  const sequenceRules = rules.filter((rule) => rule.type === "sequence" && rule.enabled);
  if (sequenceRules.length === 0 || runs.length < 2) return 0;
  let violations = 0;
  for (const rule of sequenceRules) {
    if (rule.attribute !== "allergen" || typeof rule.before !== "string" || typeof rule.after !== "string") continue;
    const before = normalizeAllergen(rule.before);
    const after = normalizeAllergen(rule.after);
    for (let i = 1; i < runs.length; i += 1) {
      const prevVal = normalizeAllergen(runs[i - 1].allergen);
      const nextVal = normalizeAllergen(runs[i].allergen);
      if (prevVal === before && nextVal === after) {
        violations += 1;
        break;
      }
    }
  }
  return violations;
}

/** Deterministic metrics for one ordering — what the UI compares. */
export function scheduleMetrics(runs, rules = []) {
  return {
    allergenViolations: allergenSequenceWarnings(runs).length,
    ruleViolations: sequenceRuleViolations(runs, rules),
    changeovers: countChangeovers(runs),
  };
}

// ---------------------------------------------------------------------------
// Suggested order (deterministic, stable)
// ---------------------------------------------------------------------------

/** Allergen ordering rank: non-allergen first (0), allergen runs last. */
function allergenRank(allergen) {
  return isAllergen(allergen) ? 1 : 0;
}

/** A single comparable score; lower is better. Violations dominate changeovers. */
function score(metrics) {
  return (metrics.allergenViolations + metrics.ruleViolations) * 1000 + metrics.changeovers;
}

function compareText(left, right) {
  return left.trim().toLowerCase().localeCompare(right.trim().toLowerCase());
}

/**
 * Propose an ordering. Deterministic and stable: non-allergen runs first then
 * allergen runs (allergen end-of-day), grouped by brand then die then flavor to
 * minimize changeovers. Ties broken by original index so the result is stable.
 */
export function optimizeSchedule(runs, rules = []) {
  const before = scheduleMetrics(runs, rules);

  const indexed = runs.map((run, index) => ({ run, index }));
  indexed.sort((a, b) => {
    const rank = allergenRank(a.run.allergen) - allergenRank(b.run.allergen);
    if (rank !== 0) return rank;
    // Within the same allergen tier, group same allergen together (egg vs soy).
    const allergen = compareText(normalizeAllergen(a.run.allergen), normalizeAllergen(b.run.allergen));
    if (allergen !== 0) return allergen;
    const brand = compareText(a.run.brand, b.run.brand);
    if (brand !== 0) return brand;
    const die = compareText(a.run.dieType ?? "", b.run.dieType ?? "");
    if (die !== 0) return die;
    const flavor = compareText(a.run.flavor, b.run.flavor);
    if (flavor !== 0) return flavor;
    return a.index - b.index;
  });

  const ordered = indexed.map((item) => item.run);
  const after = scheduleMetrics(ordered, rules);

  const order = ordered.map((run) => run.id);
  const changed = order.some((id, i) => id !== runs[i]?.id);
  const improved = score(after) < score(before);

  return { order, ordered, changed, improved, before, after };
}
