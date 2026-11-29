import { useMemo } from "react";
import { ClipboardCheck } from "lucide-react";
import {
  allergenSequenceWarnings,
  optimizeSchedule,
  type QaRun,
} from "../../../core/schedule-qa.mjs";
import type { ProductionSchedule, ScheduleCatalog } from "../api";
import { scheduleRunTitle } from "./schedule-utils";

/**
 * Resolve confirmed schedule runs onto their run-template QA attributes
 * (brand/flavor/allergen/die). Templates missing from the catalog degrade to
 * "no allergen, no die" so the metrics stay advisory and never block planning.
 */
export function buildScheduleQaRuns(schedule: ProductionSchedule, catalog: ScheduleCatalog): QaRun[] {
  const templates = new Map(catalog.templates.map((template) => [template.code, template]));
  return schedule.runs.map((run) => {
    const template = templates.get(run.runTemplateCode);
    const values = template?.values ?? {};
    return {
      id: run.id,
      label: scheduleRunTitle(run, catalog),
      brand: template?.brand ?? "",
      flavor: template?.flavor ?? "",
      allergen: values.allergen ?? "none",
      dieType: values.dieType ?? "",
    };
  });
}

export function ScheduleQaPanel({
  schedule,
  catalog,
  disabled,
  onReorder,
}: {
  schedule: ProductionSchedule;
  catalog: ScheduleCatalog;
  disabled: boolean;
  onReorder: (order: string[]) => void;
}) {
  const qa = useMemo(() => {
    const runs = buildScheduleQaRuns(schedule, catalog);
    return {
      runs,
      warnings: allergenSequenceWarnings(runs),
      suggestion: optimizeSchedule(runs),
    };
  }, [schedule, catalog]);

  if (qa.runs.length < 2) return null;

  const { suggestion } = qa;
  return (
    <section className="panel" aria-labelledby="schedule-qa-heading">
      <h2 id="schedule-qa-heading" className="text-lg font-semibold">Schedule QA</h2>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Allergen sequencing and brand/die changeovers across the confirmed run order. Advisory only —
        applying a suggestion reorders the plan through a normal schedule command.
      </p>

      <div className="mt-4 space-y-3">
        {qa.warnings.map((warning) => (
          <p
            key={`${warning.fromId}-${warning.toId}`}
            className="border-l-2 border-amber-500 pl-3 text-sm leading-6"
            data-testid="schedule-qa-warning"
          >
            <span className="font-medium">{warning.fromLabel} → {warning.toLabel}:</span>{" "}
            {warning.message}
          </p>
        ))}
        {qa.warnings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No allergen-sequence advisories for this order.</p>
        ) : null}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-center">
        <div>
          <dt className="text-xs text-muted-foreground">Allergen advisories</dt>
          <dd className="text-xl font-semibold">{suggestion.before.allergenViolations}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Brand/die changeovers</dt>
          <dd className="text-xl font-semibold">{suggestion.before.changeovers}</dd>
        </div>
      </dl>

      {suggestion.changed ? (
        <>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Suggested order: {suggestion.ordered.map((run) => run.label).join(" → ")}.
            {suggestion.improved && suggestion.before.changeovers !== suggestion.after.changeovers
              ? ` Changeovers drop from ${suggestion.before.changeovers} to ${suggestion.after.changeovers}.`
              : ""}
          </p>
          <button
            type="button"
            className="button-secondary mt-4"
            disabled={disabled}
            onClick={() => onReorder(suggestion.order)}
          ><ClipboardCheck className="h-4 w-4" />Apply suggested order</button>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          The current order already matches the suggested sequencing.
        </p>
      )}
    </section>
  );
}
