import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type {
  QcPlanning,
  QcPlanningItem,
  QcPlanningList,
  QcPlanningListSaveRequest,
  QcPlanningReviewRequest,
  QcPlanningReviewState,
} from "../api";

export type QcPlanningResult =
  | { status: "saved" }
  | { status: "conflict"; list: QcPlanningList | null }
  | { status: "failed" };

type DraftItem = QcPlanningListSaveRequest["details"]["items"][number];
type Draft = {
  listId: string;
  expectedRevision: number;
  notes: string;
  items: DraftItem[];
};
type ReviewItem = QcPlanningItem & {
  listId: string;
  kind: "label" | "date-code";
  listRevision: number;
};
type ReviewDraft = { state: QcPlanningReviewState; notes: string };

function emptyDraft(): Draft {
  return { listId: crypto.randomUUID(), expectedRevision: 0, notes: "", items: [] };
}

function fromList(list: QcPlanningList): Draft {
  return {
    listId: list.listId,
    expectedRevision: list.revision,
    notes: list.notes,
    items: list.items.filter((item) => item.active).map((item) => ({
      itemId: item.itemId,
      sourceKind: item.sourceKind,
      scheduleRunId: item.scheduleRunId,
      recipeCode: item.recipeCode,
      importId: item.importId,
      notes: item.notes,
    })),
  };
}

function sourceKey(item: Pick<DraftItem, "sourceKind" | "scheduleRunId" | "recipeCode" | "importId">): string {
  return item.sourceKind === "applied-recipe"
    ? `recipe:${item.scheduleRunId}:${item.recipeCode}`.toLowerCase()
    : `import:${item.importId}`.toLowerCase();
}

function stateLabel(state: QcPlanningReviewState): string {
  return state === "needs-attention" ? "Needs attention" : state === "reviewed" ? "Reviewed" : "Pending";
}

export function QcPlanningManager({
  planning,
  cachedAt,
  loading,
  productionDate,
  canManage,
  disabled,
  onDateChange,
  onSave,
  onReview,
}: {
  planning: QcPlanning | null;
  cachedAt: string | null;
  loading: boolean;
  productionDate: string;
  canManage: boolean;
  disabled: boolean;
  onDateChange: (date: string) => void;
  onSave: (request: Omit<QcPlanningListSaveRequest, "requestId">) => Promise<QcPlanningResult>;
  onReview: (request: Omit<QcPlanningReviewRequest, "requestId">) => Promise<QcPlanningResult>;
}) {
  const [kind, setKind] = useState<"label" | "date-code">("label");
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [conflict, setConflict] = useState<{ attempted: Draft; current: QcPlanningList | null } | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, ReviewDraft>>({});
  const [reviewKind, setReviewKind] = useState("");
  const [reviewState, setReviewState] = useState("");
  const [reviewQuery, setReviewQuery] = useState("");
  const pendingSave = useRef<Draft | null>(null);

  const lists = useMemo(() => planning?.lists.filter((list) => list.kind === kind) ?? [], [planning, kind]);
  const selectedList = selectedListId === "new" ? null : lists.find((list) => list.listId === selectedListId) ?? lists[0] ?? null;
  const selectedRevision = selectedList?.revision ?? 0;
  const selectedId = selectedList?.listId ?? null;

  useEffect(() => {
    if (pendingSave.current || conflict) return;
    setDraft(selectedList ? fromList(selectedList) : emptyDraft());
    setConflict(null);
  }, [selectedId, selectedRevision, productionDate, kind, conflict]);

  useEffect(() => {
    if (!canManage) setConflict(null);
  }, [canManage]);

  function sourceLabel(item: DraftItem): string {
    if (item.sourceKind === "committed-import") {
      const source = planning?.committedImports.find((candidate) => candidate.importId === item.importId);
      return source ? `${source.fileName} · ${source.rowCount} aggregate rows` : "Committed import";
    }
    const run = planning?.schedule.runs.find((candidate) => candidate.runId === item.scheduleRunId);
    const recipe = run?.recipes.find((candidate) => candidate.code === item.recipeCode);
    return run && recipe
      ? `${run.productCode} · ${run.productionSetupCode} · ${recipe.code} — ${recipe.name}`
      : "Applied recipe";
  }

  function addSource(item: Omit<DraftItem, "itemId" | "notes">) {
    setDraft((current) => current.items.some((candidate) => sourceKey(candidate) === sourceKey(item))
      ? current
      : { ...current, items: [...current.items, { ...item, itemId: crypto.randomUUID(), notes: "" }] });
    setConflict(null);
  }

  function moveItem(index: number, offset: number) {
    setDraft((current) => {
      const destination = index + offset;
      if (destination < 0 || destination >= current.items.length) return current;
      const items = [...current.items];
      [items[index], items[destination]] = [items[destination]!, items[index]!];
      return { ...current, items };
    });
    setConflict(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const attempted = { ...draft, items: [...draft.items] };
    pendingSave.current = attempted;
    let result: QcPlanningResult;
    try {
      result = await onSave({
        listId: attempted.listId,
        expectedRevision: attempted.expectedRevision,
        details: { productionDate, kind, notes: attempted.notes.trim(), items: attempted.items },
      });
    } finally {
      pendingSave.current = null;
    }
    if (result.status === "conflict") setConflict({ attempted, current: result.list });
    else if (result.status === "saved") {
      setDraft({ ...attempted, expectedRevision: attempted.expectedRevision + 1, notes: attempted.notes.trim() });
      setSelectedListId(attempted.listId);
      setConflict(null);
    }
  }

  const allReviewItems = useMemo<ReviewItem[]>(() => (planning?.lists ?? []).flatMap((list) =>
    list.items.map((item) => ({
      ...item, listId: list.listId, kind: list.kind, listRevision: list.revision,
    }))), [planning]);
  const filteredReviewItems = allReviewItems.filter((item) => {
    const state = item.currentReview?.state ?? "pending";
    const query = reviewQuery.trim().toLowerCase();
    return (!reviewKind || item.kind === reviewKind)
      && (!reviewState || state === reviewState)
      && (!query || `${item.sourceLabel} ${item.notes} ${item.currentReview?.notes ?? ""}`.toLowerCase().includes(query));
  });

  async function review(item: ReviewItem) {
    const details = reviewDrafts[item.itemId] ?? {
      state: item.currentReview?.state ?? "pending",
      notes: item.currentReview?.notes ?? "",
    };
    const result = await onReview({
      listId: item.listId,
      itemId: item.itemId,
      expectedRevision: item.listRevision,
      details: { state: details.state, notes: details.notes.trim() },
    });
    if (result.status === "saved") {
      setReviewDrafts((current) => {
        const next = { ...current };
        delete next[item.itemId];
        return next;
      });
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel" aria-labelledby="qc-planning-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Canonical upcoming work</p>
            <h2 id="qc-planning-heading" className="mt-1 text-lg font-semibold">Upcoming QC planning</h2>
          </div>
          <label className="text-xs font-medium text-muted-foreground">Production date
            <input type="date" className="field mt-1.5" value={productionDate} required
              onChange={(event) => onDateChange(event.target.value)} />
          </label>
        </div>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Build separate shipper-label and date-code lists from applied schedule recipes and aggregate committed imports. Saving a list never edits the schedule or import.</p>
        <p className="mt-2 text-xs text-muted-foreground">{loading ? "Reading confirmed planning state…" : cachedAt ? `Confirmed on this device ${new Date(cachedAt).toLocaleString()}.` : "No confirmed planning view is cached for this date."}</p>

        <div className="mt-5 flex flex-wrap gap-1" role="tablist" aria-label="Planning list kind">
          {([{ id: "label", label: "Shipper labels" }, { id: "date-code", label: "Date codes" }] as const).map((tab) => (
            <button key={tab.id} type="button" role="tab" aria-selected={kind === tab.id}
              className={`nav-tab ${kind === tab.id ? "nav-tab-active" : ""}`}
              onClick={() => { setKind(tab.id); setSelectedListId(null); }}>{tab.label}</button>
          ))}
        </div>

        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">Available committed sources</h3>
            {planning?.schedule.runs.length ? (
              <div className="mt-3 space-y-3">
                {planning.schedule.runs.map((run) => (
                  <article key={run.runId} className="border-b border-border/60 pb-3">
                    <p className="text-sm font-medium">{run.productCode} · {run.productionSetupCode}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{run.targetCases} target cases · schedule revision {planning.schedule.revision}</p>
                    <div className="mt-2 space-y-2">
                      {run.recipes.map((recipe) => {
                        const item = { sourceKind: "applied-recipe" as const, scheduleRunId: run.runId, recipeCode: recipe.code, importId: null };
                        const added = draft.items.some((candidate) => sourceKey(candidate) === sourceKey(item));
                        return <div key={recipe.code} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span>{recipe.code} — {recipe.name}</span>
                          <button type="button" className="button-secondary px-3" disabled={disabled || !canManage || added}
                            onClick={() => addSource(item)} aria-label={`Add ${recipe.code} to ${kind} planning`}>
                            <Plus className="h-3.5 w-3.5" />{added ? "Added" : "Add"}
                          </button>
                        </div>;
                      })}
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-muted-foreground">No applied schedule recipes are available for this date.</p>}
            <h3 className="mt-5 text-sm font-semibold">Committed imports</h3>
            {planning?.committedImports.length ? <div className="mt-3 space-y-3">
              {planning.committedImports.map((source) => {
                const item = { sourceKind: "committed-import" as const, scheduleRunId: null, recipeCode: null, importId: source.importId };
                const added = draft.items.some((candidate) => sourceKey(candidate) === sourceKey(item));
                return <article key={source.importId} className="border-b border-border/60 pb-3">
                  <p className="break-words text-sm font-medium">{source.fileName}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{source.rowCount} aggregate rows · {source.status} · <time dateTime={source.createdAt}>{new Date(source.createdAt).toLocaleString()}</time></p>
                  <button type="button" className="button-secondary mt-2 px-3" disabled={disabled || !canManage || added}
                    onClick={() => addSource(item)} aria-label={`Add ${source.fileName} to ${kind} planning`}>
                    <Plus className="h-3.5 w-3.5" />{added ? "Added" : "Add"}
                  </button>
                </article>;
              })}
            </div> : <p className="mt-3 text-sm text-muted-foreground">No committed imports are available for this date.</p>}
          </div>

          <form aria-label={`${kind} QC planning editor`} onSubmit={save} className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">{kind === "label" ? "Shipper-label" : "Date-code"} list</h3>
                <p className="mt-1 text-xs text-muted-foreground">Expected revision {draft.expectedRevision}. Item source identities stay fixed.</p>
              </div>
              {lists.length > 1 || selectedList ? (
                <label className="text-xs font-medium text-muted-foreground">Saved list
                  <select className="field mt-1.5" value={selectedListId === "new" ? "new" : selectedList?.listId ?? "new"} disabled={disabled}
                    onChange={(event) => setSelectedListId(event.target.value)}>
                    {lists.map((list) => <option key={list.listId} value={list.listId}>Revision {list.revision} · {list.items.filter((item) => item.active).length} items</option>)}
                    <option value="new">New separate list</option>
                  </select>
                </label>
              ) : null}
            </div>
            {conflict ? <div className="error-banner mt-4" role="alert">
              <div>
                <strong className="block">Planning list changed before this save</strong>
                <p className="mt-1 text-xs leading-5">Your revision {conflict.attempted.expectedRevision} and {conflict.attempted.items.length} items were not applied. Canonical revision {conflict.current?.revision ?? "not found"} is available.</p>
                {conflict.current ? <button type="button" className="button-secondary mt-3" onClick={() => {
                  setDraft(fromList(conflict.current!)); setSelectedListId(conflict.current!.listId); setConflict(null);
                }}>Load canonical list for review</button> : null}
              </div>
            </div> : null}
            <fieldset disabled={disabled || !canManage || conflict !== null} className="min-w-0">
              <label className="mt-4 block text-xs font-medium text-muted-foreground">Reviewer list notes
                <textarea className="field mt-1.5 min-h-20" value={draft.notes} maxLength={1000}
                  onChange={(event) => { setDraft((current) => ({ ...current, notes: event.target.value })); setConflict(null); }} />
              </label>
              <div className="mt-4 space-y-3">
                {draft.items.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No items in this draft. Add an applied recipe or aggregate committed import.</p> : null}
                {draft.items.map((item, index) => <article key={item.itemId} className="rounded-lg border border-border/70 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0"><p className="text-xs text-muted-foreground">Position {index + 1} · {item.sourceKind === "applied-recipe" ? "Applied recipe" : "Committed import"}</p><p className="mt-1 break-words text-sm font-medium">{sourceLabel(item)}</p></div>
                    <div className="flex gap-1">
                      <button type="button" className="button-secondary px-3" disabled={index === 0} onClick={() => moveItem(index, -1)} aria-label={`Move item ${index + 1} up`}><ArrowUp className="h-4 w-4" /></button>
                      <button type="button" className="button-secondary px-3" disabled={index === draft.items.length - 1} onClick={() => moveItem(index, 1)} aria-label={`Move item ${index + 1} down`}><ArrowDown className="h-4 w-4" /></button>
                      <button type="button" className="button-secondary px-3" onClick={() => {
                        setDraft((current) => ({ ...current, items: current.items.filter((candidate) => candidate.itemId !== item.itemId) })); setConflict(null);
                      }} aria-label={`Remove item ${index + 1}`}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <label className="mt-3 block text-xs font-medium text-muted-foreground">Item notes
                    <input className="field mt-1.5" value={item.notes} maxLength={1000} onChange={(event) => {
                      const notes = event.target.value;
                      setDraft((current) => ({ ...current, items: current.items.map((candidate) => candidate.itemId === item.itemId ? { ...candidate, notes } : candidate) }));
                      setConflict(null);
                    }} />
                  </label>
                </article>)}
              </div>
              <button type="submit" className="button-primary mt-4">Save {kind === "label" ? "label" : "date-code"} list</button>
            </fieldset>
            {!canManage ? <p className="mt-4 text-xs text-muted-foreground">Your role can read confirmed planning state. Saving and reviewing require manage-qc.</p> : null}
          </form>
        </div>
      </section>

      <section className="panel" aria-labelledby="qc-planning-review-heading">
        <p className="eyebrow">Advisory reviewer evidence</p>
        <h2 id="qc-planning-review-heading" className="mt-1 text-lg font-semibold">Planning review and history</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Review states are neutral QC evidence only. They do not undo imports, change recipes or runs, infer shelf life, or determine production eligibility or shipping authority.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <label className="text-xs font-medium text-muted-foreground">List kind
            <select className="field mt-1.5" value={reviewKind} onChange={(event) => setReviewKind(event.target.value)}>
              <option value="">All kinds</option><option value="label">Shipper labels</option><option value="date-code">Date codes</option>
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">Current state
            <select className="field mt-1.5" value={reviewState} onChange={(event) => setReviewState(event.target.value)}>
              <option value="">All states</option><option value="pending">Pending</option><option value="reviewed">Reviewed</option><option value="needs-attention">Needs attention</option>
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">Search source or notes
            <input className="field mt-1.5" value={reviewQuery} maxLength={160} onChange={(event) => setReviewQuery(event.target.value)} />
          </label>
        </div>
        <div className="mt-5 space-y-4" aria-live="polite">
          {filteredReviewItems.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No planning items match these filters. Historical reviews remain attached to their items.</p> : null}
          {filteredReviewItems.map((item) => {
            const currentState = item.currentReview?.state ?? "pending";
            const reviewDraft = reviewDrafts[item.itemId] ?? { state: currentState, notes: item.currentReview?.notes ?? "" };
            return <article key={`${item.listId}:${item.itemId}`} className="border-t border-border/70 pt-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0"><p className="text-xs text-muted-foreground">{item.kind === "label" ? "Shipper label" : "Date code"}{item.active ? "" : " · removed from current list"}</p><h3 className="mt-1 break-words text-sm font-semibold">{item.sourceLabel}</h3></div>
                <span className={`status-pill ${currentState === "reviewed" ? "status-running" : currentState === "needs-attention" ? "status-paused" : ""}`}>{stateLabel(currentState)}</span>
              </div>
              {item.currentReview ? <p className="mt-2 text-xs text-muted-foreground">Review revision {item.currentReview.revision} · actor <span className="font-mono">{item.currentReview.actorId}</span> · <time dateTime={item.currentReview.reviewedAt}>{new Date(item.currentReview.reviewedAt).toLocaleString()}</time></p> : <p className="mt-2 text-xs text-muted-foreground">No reviewer decision recorded.</p>}
              {item.active && canManage ? <div className="mt-3 grid items-end gap-3 md:grid-cols-[minmax(10rem,0.35fr)_minmax(0,0.65fr)_auto]">
                <label className="text-xs font-medium text-muted-foreground">Review state
                  <select className="field mt-1.5" value={reviewDraft.state} disabled={disabled} onChange={(event) => setReviewDrafts((current) => ({
                    ...current, [item.itemId]: { ...reviewDraft, state: event.target.value as QcPlanningReviewState },
                  }))}><option value="pending">Pending</option><option value="reviewed">Reviewed</option><option value="needs-attention">Needs attention</option></select>
                </label>
                <label className="text-xs font-medium text-muted-foreground">Reviewer notes
                  <input className="field mt-1.5" value={reviewDraft.notes} maxLength={1000} disabled={disabled} onChange={(event) => setReviewDrafts((current) => ({
                    ...current, [item.itemId]: { ...reviewDraft, notes: event.target.value },
                  }))} />
                </label>
                <button type="button" className="button-secondary" disabled={disabled} onClick={() => void review(item)}>Record review</button>
              </div> : null}
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-medium">Full review history ({item.reviews.length})</summary>
                {item.reviews.length ? <ol className="mt-3 space-y-2">
                  {item.reviews.map((entry) => <li key={entry.revision} className="rounded-md border border-border/50 p-3 text-xs">
                    <div className="flex flex-wrap justify-between gap-2"><strong>Revision {entry.revision} · {stateLabel(entry.state)}</strong><time dateTime={entry.reviewedAt}>{new Date(entry.reviewedAt).toLocaleString()}</time></div>
                    <p className="mt-1 text-muted-foreground">Actor <span className="font-mono">{entry.actorId}</span></p>
                    {entry.notes ? <p className="mt-2 whitespace-pre-wrap break-words">{entry.notes}</p> : null}
                  </li>)}
                </ol> : <p className="mt-2 text-xs text-muted-foreground">No review history has been recorded.</p>}
              </details>
            </article>;
          })}
        </div>
      </section>
    </div>
  );
}
