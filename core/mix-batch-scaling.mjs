// Mix batch-scaling consistency checks — v1 lib/setup-math-check mix trio port.
//
// v1 (`lib/setup-math-check/src/index.ts`) flags a mix component whose two
// quantity representations disagree:
//
//   expectedReferencePoundsPerBatch = (ouncesPerPizza / totalOuncesPerPizza) × batchSizeLbs
//
// A component may be recorded both ways (per-pizza ounces drive the make-day
// plan; pounds-per-batch is the manager's batch-card reference). These helpers
// detect the mismatch and resolve it in either direction, preserving the
// anchored representation exactly as v1 did.

export const MIX_COMPONENT_TOLERANCE_LBS = 0.05;
const RESOLUTION_DECIMALS = 3;

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

/**
 * Detect components whose referencePoundsPerBatch disagrees with the share of
 * batchSizeLbs implied by their ouncesPerPizza.
 *
 * @param {Array<{ingredient: string, ouncesPerPizza: number, referencePoundsPerBatch: number|null|undefined}>} components
 * @param {number} batchSizeLbs total pounds in one batch of the mix
 * @param {number} [tolerance] pounds of slack before a mismatch is flagged
 * @returns {Array<{componentIdx: number, ingredient: string, ouncesPerPizza: number, referencePoundsPerBatch: number, expectedReferencePoundsPerBatch: number}>}
 */
export function detectMixComponentConflicts(components, batchSizeLbs, tolerance = MIX_COMPONENT_TOLERANCE_LBS) {
  if (!(batchSizeLbs > 0)) return [];
  const totalPerPizza = components.reduce((sum, component) => sum + (Number(component.ouncesPerPizza) || 0), 0);
  if (!(totalPerPizza > 0)) return [];
  const conflicts = [];
  components.forEach((component, componentIdx) => {
    const perPizza = Number(component.ouncesPerPizza) || 0;
    const perBatchLbs = Number(component.referencePoundsPerBatch) || 0;
    if (!(perPizza > 0) || !(perBatchLbs > 0)) return; // skip unset
    const expectedPerBatchLbs = (perPizza / totalPerPizza) * batchSizeLbs;
    if (Math.abs(perBatchLbs - expectedPerBatchLbs) > tolerance) {
      conflicts.push({
        componentIdx,
        ingredient: component.ingredient ?? `Row ${componentIdx + 1}`,
        ouncesPerPizza: perPizza,
        referencePoundsPerBatch: perBatchLbs,
        expectedReferencePoundsPerBatch: expectedPerBatchLbs,
      });
    }
  });
  return conflicts;
}

/**
 * Resolve conflicts by anchoring on ounces/pizza: recalculates each component's
 * referencePoundsPerBatch to match its share of batchSizeLbs. Returns a new
 * array — the input is not mutated.
 */
export function resolveMixByOuncesPerPizza(components, batchSizeLbs) {
  const totalPerPizza = components.reduce((sum, component) => sum + (Number(component.ouncesPerPizza) || 0), 0);
  if (!(totalPerPizza > 0)) {
    return components.map((component) => ({ ...component, referencePoundsPerBatch: Number(component.referencePoundsPerBatch) || 0 }));
  }
  return components.map((component) => ({
    ...component,
    referencePoundsPerBatch: round3(((Number(component.ouncesPerPizza) || 0) / totalPerPizza) * batchSizeLbs),
  }));
}

/**
 * Resolve conflicts by anchoring on pounds/batch: treats the entered
 * referencePoundsPerBatch values as authoritative, adopts their sum as the new
 * batch size, and redistributes each component's ouncesPerPizza proportionally
 * to its share of that batch total (preserving the mix's total oz/pizza).
 *
 * The returned batchSizeLbs MUST be written back alongside the components, or
 * the conflict detector will keep flagging mismatches.
 *
 * @returns {{components: Array, batchSizeLbs: number}}
 */
export function resolveMixByPoundsPerBatch(components, batchSizeLbs) {
  const newBatchSize = components.reduce((sum, component) => sum + (Number(component.referencePoundsPerBatch) || 0), 0);
  const totalPerPizza = components.reduce((sum, component) => sum + (Number(component.ouncesPerPizza) || 0), 0);

  if (!(newBatchSize > 0)) {
    return {
      components: components.map((component) => ({ ...component, referencePoundsPerBatch: Number(component.referencePoundsPerBatch) || 0 })),
      batchSizeLbs,
    };
  }

  return {
    components: components.map((component) => ({
      ...component,
      ouncesPerPizza: round3(((Number(component.referencePoundsPerBatch) || 0) / newBatchSize) * totalPerPizza),
      referencePoundsPerBatch: Number(component.referencePoundsPerBatch) || 0,
    })),
    batchSizeLbs: round3(newBatchSize),
  };
}
