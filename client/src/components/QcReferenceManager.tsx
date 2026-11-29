import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import type {
  QcReference,
  QcReferencePublishRequest,
  QcReferenceStatusRequest,
} from "../api";

export type QcReferenceResult =
  | { status: "saved" }
  | { status: "conflict"; references: QcReference[] }
  | { status: "failed" };

type Editor = {
  referenceId: string;
  expectedRevision: number;
  kind: "label" | "date-code";
  subject: string;
  text: string;
};

const emptyEditor = (): Editor => ({
  referenceId: crypto.randomUUID(), expectedRevision: 0, kind: "label", subject: "", text: "",
});

function fromReference(reference: QcReference): Editor {
  return {
    referenceId: reference.referenceId, expectedRevision: reference.revision,
    kind: reference.kind, subject: reference.subject, text: reference.text,
  };
}

export function QcReferenceManager({ references, canManage, disabled, onPublish, onStatus }: {
  references: QcReference[];
  canManage: boolean;
  disabled: boolean;
  onPublish: (request: Omit<QcReferencePublishRequest, "requestId">) => Promise<QcReferenceResult>;
  onStatus: (referenceId: string, request: Omit<QcReferenceStatusRequest, "requestId">) => Promise<QcReferenceResult>;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [conflict, setConflict] = useState<{ attempted: Editor; current: QcReference } | null>(null);
  const [statusConflict, setStatusConflict] = useState<QcReference | null>(null);

  useEffect(() => {
    if (!canManage) {
      setEditor(null);
      setConflict(null);
      setStatusConflict(null);
    }
  }, [canManage]);

  function change<K extends keyof Editor>(key: K, value: Editor[K]) {
    setEditor((current) => current ? { ...current, [key]: value } : current);
    setConflict(null);
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const attempted = { ...editor };
    const result = await onPublish({
      referenceId: editor.referenceId, expectedRevision: editor.expectedRevision,
      details: { kind: editor.kind, subject: editor.subject, text: editor.text },
    });
    if (result.status === "saved") {
      setEditor(null);
      setConflict(null);
    } else if (result.status === "conflict") {
      const current = result.references.find((reference) => reference.referenceId === attempted.referenceId);
      if (current) setConflict({ attempted, current });
    }
  }

  async function changeStatus(reference: QcReference, status: "active" | "withdrawn") {
    setStatusConflict(null);
    const result = await onStatus(reference.referenceId, { expectedRevision: reference.revision, status });
    if (result.status === "conflict") {
      setStatusConflict(result.references.find((item) => item.referenceId === reference.referenceId) ?? null);
    }
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(20rem,0.75fr)]">
      <section className="panel min-w-0" aria-labelledby="qc-reference-list-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Versioned exact-text references</p>
            <h2 id="qc-reference-list-heading" className="mt-1 text-lg font-semibold">Advisory references</h2>
          </div>
          {canManage ? (
            <button type="button" className="button-secondary" disabled={disabled}
              onClick={() => { setEditor(emptyEditor()); setConflict(null); setStatusConflict(null); }}>
              <Plus className="h-4 w-4" />New reference
            </button>
          ) : <span className="status-pill">Read only</span>}
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">Managers publish the exact text to compare. Revisions, withdrawal, and reactivation add immutable versions; earlier run evidence keeps its captured reference version.</p>
        {statusConflict ? (
          <div className="error-banner mt-4" role="alert">Reference {statusConflict.subject} changed before the status command. Canonical revision {statusConflict.revision} is now {statusConflict.status}; no status change was applied.</div>
        ) : null}
        {references.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">No label or date-code references are available. Checks remain not evaluated until an applicable active reference exists.</div>
        ) : (
          <div className="mt-5 space-y-3">
            {references.map((reference) => (
              <article key={reference.referenceId} className="rounded-lg border border-border/70 bg-background/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{reference.kind === "label" ? "Shipper label" : "Date code"} · revision {reference.revision}</p>
                    <h3 className="mt-1 break-words font-semibold">{reference.subject}</h3>
                  </div>
                  <span className={`status-pill ${reference.status === "active" ? "status-running" : "status-paused"}`}>{reference.status}</span>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 font-mono text-sm">{reference.text}</p>
                <dl className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <div><dt className="inline">Reference ID: </dt><dd className="inline break-all font-mono">{reference.referenceId}</dd></div>
                  <div><dt className="inline">Updated: </dt><dd className="inline"><time dateTime={reference.updatedAt}>{new Date(reference.updatedAt).toLocaleString()}</time></dd></div>
                </dl>
                {canManage ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="button-secondary px-3" disabled={disabled}
                      onClick={() => { setEditor(fromReference(reference)); setConflict(null); setStatusConflict(null); }}
                      aria-label={`Revise exact text for ${reference.subject}`}>Revise exact text</button>
                    <button type="button" className="button-secondary px-3" disabled={disabled}
                      onClick={() => void changeStatus(reference, reference.status === "active" ? "withdrawn" : "active")}>
                      {reference.status === "active" ? "Withdraw" : "Reactivate"}
                    </button>
                  </div>
                ) : null}
                <details className="mt-3 border-t border-border/60 pt-3">
                  <summary className="cursor-pointer text-xs font-medium">Immutable version history ({reference.versions.length})</summary>
                  <ol className="mt-3 space-y-3">
                    {reference.versions.map((version) => (
                      <li key={version.revision} className="rounded-md border border-border/50 p-3 text-xs">
                        <div className="flex flex-wrap justify-between gap-2"><strong>Revision {version.revision}</strong><span>{version.status} · {new Date(version.updatedAt).toLocaleString()}</span></div>
                        <p className="mt-2 whitespace-pre-wrap break-words font-mono">{version.text}</p>
                      </li>
                    ))}
                  </ol>
                </details>
              </article>
            ))}
          </div>
        )}
        {!canManage ? <p className="mt-5 border-t border-border/70 pt-4 text-xs leading-5 text-muted-foreground">Your role can record observed text and review references. Publishing and status changes require manage-qc.</p> : null}
      </section>

      {canManage && editor ? (
        <section className="panel" aria-labelledby="qc-reference-editor-heading">
          <p className="eyebrow">Revision-fenced editor</p>
          <h2 id="qc-reference-editor-heading" className="mt-1 text-lg font-semibold">{editor.expectedRevision === 0 ? "Publish reference" : `Revise ${editor.subject}`}</h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Expected revision {editor.expectedRevision}. Only Unicode NFC normalization and boundary-whitespace trimming apply; case, punctuation, and internal spacing remain meaningful.</p>
          {conflict ? (
            <div className="error-banner mt-4" role="alert">
              <div className="min-w-0 flex-1">
                <strong className="block">Reference changed before this save</strong>
                <p className="mt-1 text-xs leading-5">Your revision {conflict.attempted.expectedRevision} was not applied. Canonical revision {conflict.current.revision} is shown below.</p>
                <p className="mt-2 whitespace-pre-wrap font-mono text-xs">{conflict.current.text}</p>
                <p className="mt-2 text-xs leading-5">Your unapplied text: {conflict.attempted.text}</p>
                <button type="button" className="button-secondary mt-3" onClick={() => { setEditor(fromReference(conflict.current)); setConflict(null); }}>Load canonical revision for review</button>
              </div>
            </div>
          ) : null}
          <form aria-label="QC reference editor" className="mt-5" onSubmit={publish}>
            <fieldset disabled={disabled || conflict !== null} className="min-w-0">
              <label className="block text-xs font-medium text-muted-foreground">Reference kind
                <select className="field mt-1.5" value={editor.kind} disabled={editor.expectedRevision > 0}
                  onChange={(event) => change("kind", event.target.value as Editor["kind"])}>
                  <option value="label">Shipper label</option><option value="date-code">Date code</option>
                </select>
              </label>
              <label className="mt-4 block text-xs font-medium text-muted-foreground">Subject
                <input className="field mt-1.5" value={editor.subject} readOnly={editor.expectedRevision > 0}
                  onChange={(event) => change("subject", event.target.value)} required maxLength={160} autoComplete="off" />
              </label>
              <label className="mt-4 block text-xs font-medium text-muted-foreground">Exact reference text
                <textarea className="field mt-1.5 min-h-32 font-mono" value={editor.text}
                  onChange={(event) => change("text", event.target.value)} required maxLength={1000} />
              </label>
              <p className="mt-2 text-xs text-muted-foreground">This is an authored comparison string. V3 does not infer it from recipes, shipping guides, dates, or AI.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="submit" className="button-primary">{editor.expectedRevision === 0 ? "Publish reference" : "Publish new revision"}</button>
                <button type="button" className="button-secondary" onClick={() => { setEditor(null); setConflict(null); }}>Cancel</button>
              </div>
            </fieldset>
          </form>
        </section>
      ) : (
        <section className="panel border-dashed bg-background/30" aria-label="Reference editing guidance">
          <p className="eyebrow">Advisory boundary</p>
          <h2 className="mt-1 text-lg font-semibold">Literal comparison only</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">A pass means the observed text literally matches the captured active reference. It is not a regulatory, Hold/Release, production-eligibility, or shipping decision.</p>
        </section>
      )}
    </div>
  );
}
