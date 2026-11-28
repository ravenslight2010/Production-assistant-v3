export const MIX_COMPONENT_TOLERANCE_LBS: number;

export interface MixScalingComponentInput {
  ingredient?: string;
  ouncesPerPizza: number;
  referencePoundsPerBatch: number | null | undefined;
}

export interface MixComponentConflict {
  componentIdx: number;
  ingredient: string;
  ouncesPerPizza: number;
  referencePoundsPerBatch: number;
  expectedReferencePoundsPerBatch: number;
}

export function detectMixComponentConflicts(
  components: MixScalingComponentInput[],
  batchSizeLbs: number,
  tolerance?: number,
): MixComponentConflict[];

export function resolveMixByOuncesPerPizza<T extends MixScalingComponentInput>(
  components: T[],
  batchSizeLbs: number,
): Array<T & { referencePoundsPerBatch: number }>;

export function resolveMixByPoundsPerBatch<T extends MixScalingComponentInput>(
  components: T[],
  batchSizeLbs: number,
): { components: Array<T & { referencePoundsPerBatch: number }>; batchSizeLbs: number };
