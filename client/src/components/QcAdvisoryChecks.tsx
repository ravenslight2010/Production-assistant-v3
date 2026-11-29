import { useMemo, useState, type FormEvent } from "react";
import type {
  QcLabelCheckRequest,
  QcReference,
  QcRunRecord,
} from "../api";

export type QcAdvisorySubmission = {
  kind: "label-check" | "date-code-check";
  details: QcLabelCheckRequest["details"];
};

const reasons: Record<string, string> = {
  missing: "No matching active reference exists",
  withdrawn: "The matching reference is withdrawn",
  stale: "The reference revision changed before this check",
  ambiguous: "More than one active reference matches; select one explicitly",
  inapplicable: "The selected reference has a different kind or subject",
};

function resultText(record: Extract<QcRunRecord, { kind: "label-check" | "date-code-check" }>): string {
  if (record.details.outcome === "pass") return "Literal match only; not a shipping or regulatory decision.";
  if (record.details.outcome === "fail") return "Literal mismatch with the captured reference text.";
  return reasons[record.details.notEvaluatedReason ?? ""] ?? "Not evaluated";
}

export function QcAdvisoryChecks({ runId, records, references, disabled, onSubmit }: {
  runId: string;
  records: QcRunRecord[];
  references: QcReference[];
  disabled: boolean;
  onSubmit: (submission: QcAdvisorySubmission) => Promise<boolean>;
}) {
  const [kind, setKind] = useState<"label-check" | "date-code-check">("label-check");
  const [subject, setSubject] = useState("");
  const [observedText, setObservedText] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [expectedRevision, setExpectedRevision] = useState("");
  const [notes, setNotes] = useState("");
  const referenceKind = kind === "label-check" ? "label" : "date-code";
  const eligible = useMemo(() => references.filter((reference) => reference.kind === referenceKind), [references, referenceKind]);
  const selected = references.find((reference) => reference.referenceId === referenceId) ?? null;
  const recent = records.filter((record): record is Extract<QcRunRecord, { kind: "label-check" | "date-code-check" }> =>
    record.kind === "label-check" || record.kind === "date-code-check").slice(-8).reverse();

  function chooseReference(value: string) {
    setReferenceId(value);
    const reference = references.find((item) => item.referenceId === value);
    if (reference) {
      setSubject(reference.subject);
      setExpectedRevision(String(reference.revision));
    } else setExpectedRevision("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await onSubmit({
      kind,
      details: {
        subject, observedText, referenceId: referenceId || null,
        expectedReferenceRevision: expectedRevision ? Number(expectedRevision) : null,
        notes,
      },
    });
    if (saved) {
      setObservedText("");
      setNotes("");
    }
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
      <section className="panel" aria-labelledby="qc-advisory-form-heading">
        <p className="eyebrow">Run-linked observed text</p>
        <h2 id="qc-advisory-form-heading" className="mt-1 text-lg font-semibold">Record advisory check</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Enter exactly what appears on the shipper label or date code. V3 compares only NFC-normalized, boundary-trimmed text against an applicable active reference. It never generates or decodes dates or infers expected text.</p>
        <form aria-label="QC advisory label and date-code check" className="mt-5" onSubmit={submit}>
          <fieldset disabled={disabled} className="min-w-0">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted-foreground">Check kind
                <select className="field mt-1.5" value={kind} onChange={(event) => {
                  setKind(event.target.value as typeof kind); setReferenceId(""); setExpectedRevision("");
                }}>
                  <option value="label-check">Shipper label</option><option value="date-code-check">Date code</option>
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">Reference selection
                <select className="field mt-1.5" value={referenceId} onChange={(event) => chooseReference(event.target.value)}>
                  <option value="">Automatic subject match</option>
                  {eligible.map((reference) => <option key={reference.referenceId} value={reference.referenceId}>
                    {reference.subject} · revision {reference.revision} · {reference.status}
                  </option>)}
                </select>
              </label>
            </div>
            <label className="mt-4 block text-xs font-medium text-muted-foreground">Subject
              <input className="field mt-1.5" list={`qc-reference-subjects-${runId}`} value={subject}
                onChange={(event) => { setSubject(event.target.value); if (selected && event.target.value !== selected.subject) setReferenceId(""); }}
                required maxLength={160} autoComplete="off" placeholder="For example: Outer shipper" />
              <datalist id={`qc-reference-subjects-${runId}`}>
                {[...new Set(eligible.map((reference) => reference.subject))].map((item) => <option key={item} value={item} />)}
              </datalist>
            </label>
            <label className="mt-4 block text-xs font-medium text-muted-foreground">Observed text
              <textarea className="field mt-1.5 min-h-28 font-mono" value={observedText}
                onChange={(event) => setObservedText(event.target.value)} required maxLength={1000}
                placeholder={kind === "date-code-check" ? "Enter the printed date code literally" : "Enter the printed label text literally"} />
            </label>
            <label className="mt-4 block text-xs font-medium text-muted-foreground">Expected reference revision (optional)
              <input className="field mt-1.5 font-mono" type="number" min="1" step="1" inputMode="numeric"
                value={expectedRevision} onChange={(event) => setExpectedRevision(event.target.value)}
                aria-describedby="qc-reference-revision-help" />
            </label>
            <p id="qc-reference-revision-help" className="mt-2 text-xs leading-5 text-muted-foreground">Selecting a reference fills its current revision. If it changes before the write, the result is not evaluated as stale. Leave blank for automatic selection without a revision fence.</p>
            {selected ? (
              <div className="mt-4 rounded-lg border border-border/70 bg-background/40 p-3 text-xs">
                <strong>Selected reference · revision {selected.revision} · {selected.status}</strong>
                <p className="mt-2 whitespace-pre-wrap break-words font-mono">{selected.text}</p>
              </div>
            ) : null}
            <label className="mt-4 block text-xs font-medium text-muted-foreground">Notes (optional)
              <textarea className="field mt-1.5 min-h-20" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} />
            </label>
            <button type="submit" className="button-primary mt-4">Record literal check</button>
            {disabled ? <p className="mt-3 text-xs leading-5 text-muted-foreground" role="status">Recording is unavailable while offline, loading, or confirming another request. No offline write is queued.</p> : null}
          </fieldset>
        </form>
      </section>

      <section className="panel min-w-0" aria-labelledby="qc-advisory-recent-heading">
        <p className="eyebrow">Immutable run evidence</p>
        <h2 id="qc-advisory-recent-heading" className="mt-1 text-lg font-semibold">Recent advisory checks</h2>
        {recent.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">No label or date-code checks are recorded for this run. Missing evidence is not a pass.</div>
        ) : (
          <ol className="mt-5 space-y-3">
            {recent.map((record) => (
              <li key={record.recordId} className="rounded-lg border border-border/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="text-xs text-muted-foreground">Sequence {record.sequence} · {record.kind === "label-check" ? "Shipper label" : "Date code"}</p><h3 className="mt-1 font-medium">{record.details.subject}</h3></div>
                  <span className={`status-pill ${record.details.outcome === "pass" ? "status-running" : record.details.outcome === "fail" ? "border-destructive/40 bg-destructive/10 text-destructive" : "status-paused"}`}>
                    {record.details.outcome === "not-evaluated" ? "Not evaluated" : record.details.outcome}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 font-mono text-xs">{record.details.observedText}</p>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">{resultText(record)}</p>
                {record.details.reference ? <p className="mt-2 text-xs text-muted-foreground">Captured reference {record.details.reference.referenceId} · revision {record.details.reference.revision} · {record.details.reference.status}</p> : <p className="mt-2 text-xs text-muted-foreground">No reference version was captured.</p>}
                {record.details.notes ? <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{record.details.notes}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
