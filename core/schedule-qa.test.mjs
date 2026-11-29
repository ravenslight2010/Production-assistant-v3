import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  allergenLabel,
  allergenSequenceWarnings,
  allergenTransitionWarning,
  countChangeovers,
  isAllergen,
  normalizeAllergen,
  optimizeSchedule,
  scheduleMetrics,
  sequenceRuleViolations,
} from "./schedule-qa.mjs";

function run(partial) {
  return {
    label: partial.label ?? `Run ${partial.id}`,
    brand: "BrandA",
    flavor: "Cheese",
    allergen: "none",
    dieType: "16in",
    ...partial,
  };
}

describe("allergen tokens (v1 lib/allergen parity)", () => {
  it("normalizes blank and verbose none spellings to none", () => {
    for (const value of ["", "  ", "NONE", "No", "N/A", "no allergen"]) {
      assert.equal(normalizeAllergen(value), "none");
    }
  });

  it("normalizes built-in allergen spellings", () => {
    assert.equal(normalizeAllergen("Egg Allergen"), "egg");
    assert.equal(normalizeAllergen("  SOY   ALLERGENS "), "soy");
    assert.equal(normalizeAllergen("Milk"), "milk");
    assert.equal(normalizeAllergen("Gluten"), "gluten");
  });

  it("treats anything but none as an allergen", () => {
    assert.equal(isAllergen("none"), false);
    assert.equal(isAllergen("egg"), true);
    assert.equal(isAllergen("wheat"), true);
  });

  it("labels tokens for display", () => {
    assert.equal(allergenLabel("none"), "None");
    assert.equal(allergenLabel("egg"), "Egg");
    assert.equal(allergenLabel("tree nuts"), "Tree Nuts");
  });
});

describe("allergenTransitionWarning (v1 semantics)", () => {
  it("same allergen or clean line into anything is safe", () => {
    assert.equal(allergenTransitionWarning("egg", "egg"), null);
    assert.equal(allergenTransitionWarning("none", "egg"), null);
    assert.equal(allergenTransitionWarning("none", "none"), null);
  });

  it("allergen into none is clean-not-advisable", () => {
    const warning = allergenTransitionWarning("egg", "none");
    assert.equal(warning.kind, "clean-not-advisable");
    assert.match(warning.message, /not advisable/);
    assert.match(warning.message, /Egg/);
  });

  it("allergen into a different allergen requires cleaning", () => {
    const warning = allergenTransitionWarning("egg", "soy");
    assert.equal(warning.kind, "clean");
    assert.match(warning.message, /Egg to Soy/);
    assert.match(warning.message, /cross-contamination/);
  });
});

describe("allergenSequenceWarnings", () => {
  it("flags consecutive pairs with run labels", () => {
    const runs = [
      run({ id: "1", allergen: "egg" }),
      run({ id: "2", allergen: "soy" }),
      run({ id: "3", allergen: "none" }),
    ];
    const warnings = allergenSequenceWarnings(runs);
    assert.equal(warnings.length, 2);
    assert.equal(warnings[0].kind, "clean");
    assert.equal(warnings[0].fromId, "1");
    assert.equal(warnings[0].toId, "2");
    assert.equal(warnings[1].kind, "clean-not-advisable");
    assert.equal(warnings[1].fromLabel, "Run 2");
  });

  it("is empty for a clean or single-run order", () => {
    assert.deepEqual(allergenSequenceWarnings([]), []);
    assert.deepEqual(allergenSequenceWarnings([run({ id: "1" })]), []);
    assert.deepEqual(allergenSequenceWarnings([run({ id: "1" }), run({ id: "2" })]), []);
  });
});

describe("countChangeovers", () => {
  it("counts adjacent brand/die changes", () => {
    const runs = [
      run({ id: "1", brand: "A", dieType: "16in" }),
      run({ id: "2", brand: "A", dieType: "16in" }),
      run({ id: "3", brand: "B", dieType: "16in" }),
      run({ id: "4", brand: "B", dieType: "12in" }),
    ];
    assert.equal(countChangeovers(runs), 2);
  });

  it("treats a missing die as a distinct changeover key", () => {
    const runs = [run({ id: "1", dieType: "16in" }), run({ id: "2", dieType: undefined })];
    assert.equal(countChangeovers(runs), 1);
  });

  it("is zero for a single run or empty list", () => {
    assert.equal(countChangeovers([]), 0);
    assert.equal(countChangeovers([run({ id: "1" })]), 0);
  });
});

describe("sequenceRuleViolations (v1 evaluateRules sequence parity)", () => {
  const eggBeforeNone = {
    id: "r1", name: "Egg before none", type: "sequence",
    enforcement: "strict", enabled: true, attribute: "allergen",
    before: "egg", after: "none",
  };

  it("counts one violation per rule, not per pair", () => {
    const runs = [run({ id: "1", allergen: "egg" }), run({ id: "2", allergen: "none" }), run({ id: "3", allergen: "none" })];
    assert.equal(sequenceRuleViolations(runs, [eggBeforeNone]), 1);
    assert.equal(scheduleMetrics(runs, [eggBeforeNone]).ruleViolations, 1);
  });

  it("ignores disabled and non-sequence rules and unknown attributes", () => {
    const runs = [run({ id: "1", allergen: "egg" }), run({ id: "2", allergen: "none" })];
    assert.equal(sequenceRuleViolations(runs, [{ ...eggBeforeNone, enabled: false }]), 0);
    assert.equal(sequenceRuleViolations(runs, [{ ...eggBeforeNone, type: "required-field" }]), 0);
    assert.equal(sequenceRuleViolations(runs, [{ ...eggBeforeNone, attribute: "brand" }]), 0);
  });

  it("normalizes rule values and run allergens before comparing", () => {
    const runs = [run({ id: "1", allergen: "Egg Allergen" }), run({ id: "2", allergen: "NONE" })];
    assert.equal(sequenceRuleViolations(runs, [eggBeforeNone]), 1);
  });

  it("needs at least two runs", () => {
    assert.equal(sequenceRuleViolations([run({ id: "1", allergen: "egg" })], [eggBeforeNone]), 0);
  });
});

describe("optimizeSchedule allergen ordering", () => {
  it("moves allergen runs to the end of the day", () => {
    const runs = [
      run({ id: "egg", brand: "A", allergen: "egg" }),
      run({ id: "none1", brand: "A", allergen: "none" }),
      run({ id: "none2", brand: "A", allergen: "none" }),
    ];
    const result = optimizeSchedule(runs);
    assert.equal(result.order[result.order.length - 1], "egg");
    assert.equal(result.after.allergenViolations, 0);
    assert.equal(result.changed, true);
    assert.equal(result.improved, true);
  });

  it("groups allergens together and after all non-allergen runs", () => {
    const runs = [
      run({ id: "soy", brand: "A", allergen: "soy" }),
      run({ id: "none1", brand: "A", allergen: "none" }),
      run({ id: "egg", brand: "A", allergen: "egg" }),
      run({ id: "none2", brand: "A", allergen: "none" }),
    ];
    const result = optimizeSchedule(runs);
    const tier = result.ordered.map((item) => item.allergen);
    assert.ok(tier.slice(0, 2).every((a) => a === "none"));
    assert.ok(tier.slice(2).every((a) => a !== "none"));
  });
});

describe("optimizeSchedule changeover grouping", () => {
  it("groups same brand together to cut changeovers", () => {
    const runs = [
      run({ id: "1", brand: "A", allergen: "none" }),
      run({ id: "2", brand: "B", allergen: "none" }),
      run({ id: "3", brand: "A", allergen: "none" }),
      run({ id: "4", brand: "B", allergen: "none" }),
    ];
    const before = scheduleMetrics(runs).changeovers;
    const result = optimizeSchedule(runs);
    assert.ok(result.after.changeovers < before);
    assert.equal(result.after.changeovers, 1);
  });

  it("breaks brand ties by die then flavor", () => {
    const runs = [
      run({ id: "1", brand: "A", dieType: "12in", flavor: "Z" }),
      run({ id: "2", brand: "A", dieType: "16in", flavor: "A" }),
      run({ id: "3", brand: "A", dieType: "12in", flavor: "A" }),
    ];
    const result = optimizeSchedule(runs);
    assert.deepEqual(result.order, ["3", "1", "2"]);
  });
});

describe("optimizeSchedule stability / no-op", () => {
  it("returns changed=false and improved=false when already optimal", () => {
    const runs = [
      run({ id: "1", brand: "A", allergen: "none" }),
      run({ id: "2", brand: "A", allergen: "none" }),
      run({ id: "3", brand: "A", allergen: "egg" }),
    ];
    const result = optimizeSchedule(runs);
    assert.equal(result.changed, false);
    assert.equal(result.improved, false);
  });

  it("produces the same order regardless of input permutation", () => {
    const base = [
      run({ id: "egg", brand: "A", allergen: "egg" }),
      run({ id: "b1", brand: "B", allergen: "none" }),
      run({ id: "a1", brand: "A", allergen: "none" }),
    ];
    const forward = optimizeSchedule(base).order;
    const reversed = optimizeSchedule([...base].reverse()).order;
    assert.deepEqual(reversed, forward);
  });

  it("does not mutate the input array", () => {
    const runs = [run({ id: "egg", allergen: "egg" }), run({ id: "none1", allergen: "none" })];
    const snapshot = runs.map((item) => item.id);
    optimizeSchedule(runs);
    assert.deepEqual(runs.map((item) => item.id), snapshot);
  });

  it("handles empty input", () => {
    const result = optimizeSchedule([]);
    assert.deepEqual(result.order, []);
    assert.equal(result.changed, false);
    assert.equal(result.improved, false);
  });
});

describe("optimizeSchedule with production sequence rules", () => {
  const eggBeforeNone = {
    id: "r1", name: "Egg before none", type: "sequence",
    enforcement: "strict", enabled: true, attribute: "allergen",
    before: "egg", after: "none",
  };

  it("counts and resolves a sequence-rule violation by reordering", () => {
    const runs = [run({ id: "egg", allergen: "egg" }), run({ id: "none1", allergen: "none" })];
    assert.equal(scheduleMetrics(runs, [eggBeforeNone]).ruleViolations, 1);
    const result = optimizeSchedule(runs, [eggBeforeNone]);
    assert.equal(result.after.ruleViolations, 0);
  });
});
