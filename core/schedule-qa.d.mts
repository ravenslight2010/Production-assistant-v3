// Type declarations for core/schedule-qa.mjs (house pattern: sibling .d.mts so
// client TS can import the core module directly).

export interface QaRun {
  id: string;
  label: string;
  brand: string;
  flavor: string;
  allergen: string;
  dieType?: string;
}

export interface QaSequenceRule {
  id: string;
  name: string;
  enforcement: string;
  enabled: boolean;
  type: string;
  attribute?: string;
  before?: string;
  after?: string;
}

export interface QaMetrics {
  allergenViolations: number;
  ruleViolations: number;
  changeovers: number;
}

export interface QaOptimizeResult {
  order: string[];
  ordered: QaRun[];
  changed: boolean;
  improved: boolean;
  before: QaMetrics;
  after: QaMetrics;
}

export type AllergenWarningKind = "clean" | "clean-not-advisable";

export interface AllergenTransitionWarning {
  kind: AllergenWarningKind;
  message: string;
}

export interface AllergenSequenceWarning extends AllergenTransitionWarning {
  fromId: string;
  toId: string;
  fromLabel: string;
  toLabel: string;
}

export declare function normalizeAllergen(value: unknown): string;
export declare function allergenLabel(allergen: string): string;
export declare function isAllergen(allergen: string): boolean;
export declare function allergenTransitionWarning(
  prev: string,
  next: string,
): AllergenTransitionWarning | null;
export declare function allergenSequenceWarnings(runs: QaRun[]): AllergenSequenceWarning[];
export declare function countChangeovers(runs: QaRun[]): number;
export declare function sequenceRuleViolations(runs: QaRun[], rules?: QaSequenceRule[]): number;
export declare function scheduleMetrics(runs: QaRun[], rules?: QaSequenceRule[]): QaMetrics;
export declare function optimizeSchedule(runs: QaRun[], rules?: QaSequenceRule[]): QaOptimizeResult;
