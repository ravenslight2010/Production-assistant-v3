import test from "node:test";
import assert from "node:assert/strict";
import {
  MIX_COMPONENT_TOLERANCE_LBS,
  detectMixComponentConflicts,
  resolveMixByOuncesPerPizza,
  resolveMixByPoundsPerBatch,
} from "./mix-batch-scaling.mjs";

// Cases ported from v1 lib/setup-math-check/src/index.test.ts (mix trio only).

test("detectMixComponentConflicts returns empty when batch size is 0 or negative", () => {
  const components = [{ ingredient: "Salt", ouncesPerPizza: 0.5, referencePoundsPerBatch: 1.0 }];
  assert.deepEqual(detectMixComponentConflicts(components, 0), []);
  assert.deepEqual(detectMixComponentConflicts(components, -1), []);
});

test("detectMixComponentConflicts returns empty when no component has both values set", () => {
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.5, referencePoundsPerBatch: null },
    { ingredient: "Pepper", ouncesPerPizza: 0, referencePoundsPerBatch: 1.0 },
  ];
  assert.deepEqual(detectMixComponentConflicts(components, 5), []);
});

test("detectMixComponentConflicts returns empty when all components agree within tolerance", () => {
  // batchSize = 5 lbs, total perPizza = 1.0 oz
  // Salt: 0.6 oz/pizza → 0.6/1.0 × 5 = 3.0 lbs/batch
  // Pepper: 0.4 oz/pizza → 0.4/1.0 × 5 = 2.0 lbs/batch
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: 3.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  assert.deepEqual(detectMixComponentConflicts(components, 5), []);
});

test("detectMixComponentConflicts detects a mismatch beyond tolerance", () => {
  // Salt: 0.6 oz/pizza → expected 3.0 lbs/batch, but 4.0 entered.
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: 4.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  const conflicts = detectMixComponentConflicts(components, 5);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].componentIdx, 0);
  assert.equal(conflicts[0].ingredient, "Salt");
  assert.equal(conflicts[0].ouncesPerPizza, 0.6);
  assert.equal(conflicts[0].referencePoundsPerBatch, 4.0);
  assert.ok(Math.abs(conflicts[0].expectedReferencePoundsPerBatch - 3.0) < 1e-9);
});

test("detectMixComponentConflicts skips components with either value unset", () => {
  // A skipped (both zero), B skipped (perPizza = 0). Only C is checked:
  // totalPerPizza = 0.5, C's expected = 0.5/0.5 × 5 = 5.0 → exact match.
  const components = [
    { ingredient: "A", ouncesPerPizza: 0, referencePoundsPerBatch: 0 },
    { ingredient: "B", ouncesPerPizza: 0, referencePoundsPerBatch: 1.0 },
    { ingredient: "C", ouncesPerPizza: 0.5, referencePoundsPerBatch: 5.0 },
  ];
  assert.deepEqual(detectMixComponentConflicts(components, 5), []);
});

test("detectMixComponentConflicts honors a custom tolerance", () => {
  // Salt share = 0.5/1.0 × 6 = 3.0 expected; 3.1 entered → diff 0.1.
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.5, referencePoundsPerBatch: 3.1 },
    { ingredient: "Pepper", ouncesPerPizza: 0.5, referencePoundsPerBatch: 3.0 },
  ];
  assert.equal(detectMixComponentConflicts(components, 6, MIX_COMPONENT_TOLERANCE_LBS).length, 1);
  assert.equal(detectMixComponentConflicts(components, 6, 0.5).length, 0);
});

test("resolveMixByOuncesPerPizza recalculates each component's lbs/batch from its share", () => {
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: 4.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  const resolved = resolveMixByOuncesPerPizza(components, 5);
  assert.ok(Math.abs(resolved[0].referencePoundsPerBatch - 3.0) < 1e-9);
  assert.ok(Math.abs(resolved[1].referencePoundsPerBatch - 2.0) < 1e-9);
  assert.equal(resolved[0].ouncesPerPizza, 0.6);
  assert.equal(resolved[1].ouncesPerPizza, 0.4);
});

test("resolveMixByOuncesPerPizza does not mutate the input", () => {
  const components = [{ ingredient: "X", ouncesPerPizza: 1.0, referencePoundsPerBatch: 99 }];
  resolveMixByOuncesPerPizza(components, 5);
  assert.equal(components[0].referencePoundsPerBatch, 99);
});

test("resolveMixByOuncesPerPizza keeps entered lbs/batch when total oz/pizza is zero", () => {
  const components = [{ ingredient: "X", ouncesPerPizza: 0, referencePoundsPerBatch: 1.0 }];
  const resolved = resolveMixByOuncesPerPizza(components, 5);
  assert.equal(resolved[0].referencePoundsPerBatch, 1.0);
});

test("resolveMixByPoundsPerBatch redistributes oz/pizza by lbs share and adopts the new batch size", () => {
  // Salt 0.3 + Pepper 0.7 oz/pizza (total 1.0); entered 2.0 + 3.0 lbs/batch (sum 5).
  // Salt share 2/5 → 0.4 oz/pizza; Pepper 3/5 → 0.6 oz/pizza.
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.3, referencePoundsPerBatch: 2.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.7, referencePoundsPerBatch: 3.0 },
  ];
  const { components: resolved, batchSizeLbs } = resolveMixByPoundsPerBatch(components, 5);
  assert.ok(Math.abs(resolved[0].ouncesPerPizza - 0.4) < 1e-9);
  assert.ok(Math.abs(resolved[1].ouncesPerPizza - 0.6) < 1e-9);
  assert.equal(resolved[0].referencePoundsPerBatch, 2.0);
  assert.equal(resolved[1].referencePoundsPerBatch, 3.0);
  assert.ok(Math.abs(batchSizeLbs - 5.0) < 1e-9);
});

test("resolveMixByPoundsPerBatch adopts sum(perBatchLbs) even when it differs from the old batch size", () => {
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: 4.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  const { batchSizeLbs } = resolveMixByPoundsPerBatch(components, 5);
  assert.ok(Math.abs(batchSizeLbs - 6.0) < 1e-9);
});

test("lbs/batch resolution clears the conflict only when the new batch size is written back", () => {
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: 4.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  assert.equal(detectMixComponentConflicts(components, 5).length, 1);
  const { components: resolved, batchSizeLbs } = resolveMixByPoundsPerBatch(components, 5);
  assert.equal(detectMixComponentConflicts(resolved, batchSizeLbs).length, 0);
});

test("oz/pizza resolution clears the conflict at the original batch size", () => {
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: 4.0 },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  assert.equal(detectMixComponentConflicts(components, 5).length, 1);
  const resolved = resolveMixByOuncesPerPizza(components, 5);
  assert.equal(detectMixComponentConflicts(resolved, 5).length, 0);
});

test("resolveMixByPoundsPerBatch does not mutate the input", () => {
  const components = [{ ingredient: "X", ouncesPerPizza: 1.0, referencePoundsPerBatch: 99 }];
  resolveMixByPoundsPerBatch(components, 5);
  assert.equal(components[0].referencePoundsPerBatch, 99);
});

test("resolveMixByPoundsPerBatch keeps the original batch size when total lbs/batch is zero", () => {
  const components = [{ ingredient: "X", ouncesPerPizza: 1.0, referencePoundsPerBatch: 0 }];
  const { components: resolved, batchSizeLbs } = resolveMixByPoundsPerBatch(components, 5);
  assert.equal(resolved[0].referencePoundsPerBatch, 0);
  assert.equal(batchSizeLbs, 5);
});

test("null referencePoundsPerBatch is treated as unset in all three helpers", () => {
  const components = [
    { ingredient: "Salt", ouncesPerPizza: 0.6, referencePoundsPerBatch: null },
    { ingredient: "Pepper", ouncesPerPizza: 0.4, referencePoundsPerBatch: 2.0 },
  ];
  assert.deepEqual(detectMixComponentConflicts(components, 5), []);
  const byPizza = resolveMixByOuncesPerPizza(components, 5);
  assert.ok(Math.abs(byPizza[0].referencePoundsPerBatch - 3.0) < 1e-9);
  assert.equal(byPizza[1].referencePoundsPerBatch, 2.0);
});
