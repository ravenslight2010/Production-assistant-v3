import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Blocks, Download, Droplets, FileUp, RefreshCw, RotateCcw, Wheat } from "lucide-react";
import { parseSetupCatalogCsv, setupCatalogCsvTemplates } from "../../../core/setup-catalog-csv.mjs";
import { renderImportCsvTemplate } from "../../../core/import-csv-templates.mjs";
import {
  actOnSetupCatalogImport,
  actOnSetupImport,
  ApiError,
  createCombinedSetupReview,
  getCombinedSetupReview,
  getScheduleCatalog,
  getSetupCatalogImport,
  getSetupImport,
  listCombinedSetupReviews,
  listSetupCatalogRecords,
  listSetupCatalogImports,
  listSetupImports,
  saveReviewedDieDefault,
  stageSetupCatalogEdit,
  stageSetupCatalogImport,
  stageSetupMasterEdit,
  type AuthSession,
  type CombinedSetupReview,
  type CombinedSetupReviewSummary,
  type SetupCatalogActionResult,
  type SetupCatalogDetail,
  type SetupCatalogFamily,
  type SetupCatalogHistoryItem,
  type SetupCatalogListedRecord,
  type SetupCatalogStageRequest,
  type SetupImportActionResult,
  type SetupImportDetail,
  type SetupImportHistoryItem,
} from "../api";
import {
  clearPendingSetupCatalogImport,
  type PendingSetupCatalogRequest,
  readPendingSetupCatalogImport,
  writePendingSetupCatalogImport,
} from "../components/setup-catalog-storage";
import { SourceWorkbookImport } from "../components/SourceWorkbookImport";
import { CombinedSetupReviewPanel } from "../components/CombinedSetupReview";
import { CatalogRecordEditor, MasterRecordEditor } from "../components/CatalogRecordEditor";
import { ReviewedDieDefaults } from "../components/ReviewedDieDefaults";
import {
  describeRecipeTemplateReference,
  findRecipeTemplateReferences,
  removedRecipeNames,
  RECIPE_PRESET_KEYS,
  type RecipeTemplateReference,
} from "../recipe-template-links";

const FAMILY_LABELS: Record<SetupCatalogFamily, string> = {
  ingredients: "Ingredients and allergens",
  mixes: "Premixes and mixes",
  "die-types": "Die types",
  "die-line-defaults": "Die line defaults",
  "production-rules": "Production rules",
  "freezer-pull-items": "Freezer pull items",
  "run-templates": "Production and shipping guides",
  "manager-lists": "Named recipes and directories",
  aliases: "Aliases",
};

const MASTER_KIND_LABELS: Record<SetupImportHistoryItem["kind"], string> = {
  products: "Products",
  recipes: "Product dough yield",
  "production-setups": "Shipping case capacity",
};

type CsvTemplate = { fileName: string; headers: readonly string[]; rows: readonly (readonly string[])[] };
const templates = setupCatalogCsvTemplates as Record<SetupCatalogFamily, CsvTemplate>;

function message(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

async function listAllSetupCatalogRecords(family: SetupCatalogFamily): Promise<SetupCatalogListedRecord[]> {
  const records: SetupCatalogListedRecord[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;
  while (true) {
    const page = await listSetupCatalogRecords(family, cursor);
    records.push(...page.records);
    if (page.nextCursor === null) return records;
    if (seenCursors.has(page.nextCursor)) {
      throw new Error("The canonical recipe list could not be fully loaded. Refresh setup records and retry.");
    }
    seenCursors.add(page.nextCursor);
    cursor = page.nextCursor;
  }
}

async function findBlockedRecipeTemplateReferences(
  review: SetupCatalogDetail,
): Promise<RecipeTemplateReference[]> {
  const recipeRecords = review.records.filter((record) => RECIPE_PRESET_KEYS.has(record.code));
  if (review.family !== "manager-lists" || recipeRecords.length === 0) return [];
  const currentRecords = await listAllSetupCatalogRecords("manager-lists");
  const currentByCode = new Map(currentRecords.map((record) => [record.code, record]));
  const removedByPreset = recipeRecords.map((record) => {
    const before = currentByCode.get(record.code);
    const isRecipeCollection = (value: unknown) => value !== null && typeof value === "object" && !Array.isArray(value);
    if (!isRecipeCollection(record.data.value) || (before && !isRecipeCollection(before.data.value))) {
      throw new Error(`The canonical ${record.code} recipe collection could not be compared safely.`);
    }
    return { code: record.code, names: removedRecipeNames(before?.data.value, record.data.value) };
  }).filter((item) => item.names.length > 0);
  if (removedByPreset.length === 0) return [];
  const scheduleCatalog = await getScheduleCatalog();
  return removedByPreset.flatMap((item) =>
    findRecipeTemplateReferences(item.code, item.names, scheduleCatalog.templates));
}

function recipeTemplateBlockMessage(references: RecipeTemplateReference[]): string {
  const exactReferences = references.map(describeRecipeTemplateReference).join("; ");
  return `Cannot apply this recipe rename while published templates use the old name: ${exactReferences}. Next: add and Apply the replacement recipe first, then edit and Apply each listed template in “Production and shipping guides”; only after that, remove the old recipe. Template changes use their own review, and existing run snapshots remain unchanged.`;
}

function reviewLabel(status: SetupCatalogHistoryItem["status"]): string {
  if (status === "staged") return "Staged setup · review before applying";
  if (status === "applied") return "Applied setup · imported values";
  return "Undone setup · prior import values";
}

const RECIPE_DESTINATIONS = [
  { id: "run-calc-dough-recipe-presets", label: "Dough", icon: Wheat, hint: "Doughball variants supported" },
  { id: "run-calc-frontline-recipe-presets", label: "Sauce", icon: Droplets, hint: "Ingredient pounds per batch" },
  { id: "run-calc-cheese-recipe-presets", label: "Cheese", icon: Blocks, hint: "Ingredient pounds per batch" },
] as const;

export function SetupPage({ session, online, onOpenMixRecipes }: {
  session: AuthSession;
  online: boolean;
  onOpenMixRecipes: () => void;
}) {
  const userId = session.staff.userId;
  const canManage = session.staff.capabilities.includes("manage-inventory");
  const [family, setFamily] = useState<SetupCatalogFamily>("ingredients");
  const [recipeWorkspace, setRecipeWorkspace] = useState(false);
  const [recipeFocus, setRecipeFocus] = useState<(typeof RECIPE_DESTINATIONS)[number]["id"]>("run-calc-dough-recipe-presets");
  const [history, setHistory] = useState<SetupCatalogHistoryItem[]>([]);
  const [review, setReview] = useState<SetupCatalogDetail | null>(null);
  const [masterHistory, setMasterHistory] = useState<SetupImportHistoryItem[]>([]);
  const [masterReview, setMasterReview] = useState<SetupImportDetail | null>(null);
  const [combinedHistory, setCombinedHistory] = useState<CombinedSetupReviewSummary[]>([]);
  const [combinedReview, setCombinedReview] = useState<CombinedSetupReview | null>(null);
  const [confirmedSourceRequestId, setConfirmedSourceRequestId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingSetupCatalogRequest | null>(null);
  const [busy, setBusy] = useState<"history" | "stage" | "apply" | "undo" | "reopen" | "combined" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const loadGeneration = useRef(0);
  const template = templates[family];
  const templateCsv = useMemo(() => renderImportCsvTemplate(template), [template]);
  const templateUrl = useMemo(() => URL.createObjectURL(new Blob([templateCsv], { type: "text/csv;charset=utf-8" })), [templateCsv]);
  const writeDisabled = !online || !canManage || busy !== null || pending !== null;

  useEffect(() => () => URL.revokeObjectURL(templateUrl), [templateUrl]);

  async function loadCanonical(importId?: string, quiet = false, store: "catalog" | "master" | "combined" = "catalog"): Promise<boolean> {
    if (!online || !canManage) return false;
    const generation = ++loadGeneration.current;
    if (!quiet) {
      setBusy(importId ? "reopen" : "history");
      setError(null);
    }
    try {
      const [nextHistory, nextMasterHistory, nextCombinedHistory, nextReview] = await Promise.all([
        listSetupCatalogImports(),
        listSetupImports(),
        listCombinedSetupReviews(),
        importId ? store === "catalog" ? getSetupCatalogImport(importId)
          : store === "master" ? getSetupImport(importId) : getCombinedSetupReview(importId) : Promise.resolve(null),
      ]);
      if (generation !== loadGeneration.current) return false;
      setHistory(nextHistory);
      setMasterHistory(nextMasterHistory);
      setCombinedHistory(nextCombinedHistory);
      setHistoryLoaded(true);
      if (nextReview) {
        if (store === "catalog") setReview(nextReview as SetupCatalogDetail);
        else if (store === "master") setMasterReview(nextReview as SetupImportDetail);
        else setCombinedReview(nextReview as CombinedSetupReview);
      } else if (!importId) {
        if (review && !nextHistory.some((item) => item.id === review.id)) setReview(null);
        if (masterReview && !nextMasterHistory.some((item) => item.id === masterReview.id)) setMasterReview(null);
        if (combinedReview && !nextCombinedHistory.some((item) => item.id === combinedReview.id)) setCombinedReview(null);
      }
      return true;
    } catch (cause) {
      if (generation !== loadGeneration.current) return false;
      setError(message(cause, "Setup import history could not be loaded."));
      return false;
    } finally {
      if (generation === loadGeneration.current) setBusy(null);
    }
  }

  useEffect(() => {
    loadGeneration.current += 1;
    setPending(readPendingSetupCatalogImport(userId));
    setConfirmedSourceRequestId(null);
    setError(null);
    setNotice(null);
    setBusy(null);
    if (!online && fileInput.current) fileInput.current.value = "";
    if (!canManage) {
      setHistory([]);
      setReview(null);
      setMasterHistory([]);
      setMasterReview(null);
      setCombinedHistory([]);
      setCombinedReview(null);
      setHistoryLoaded(false);
      return;
    }
    if (online) void loadCanonical();
    else if (!historyLoaded) setError("Offline read-only view. Reconnect to load setup import history; no setup writes are available.");
  }, [online, canManage, userId]);

  function changeFamily(next: SetupCatalogFamily) {
    if (pending || busy) return;
    setFamily(next);
    setRecipeWorkspace(false);
    setReview(null);
    setError(null);
    setNotice(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function clearFile() {
    if (fileInput.current) fileInput.current.value = "";
  }

  function persistPending(request: PendingSetupCatalogRequest): boolean {
    try {
      writePendingSetupCatalogImport(userId, request);
      setPending(request);
      return true;
    } catch {
      setError("This device could not retain the pending request. Nothing was sent; check browser storage and try again.");
      setNotice(null);
      return false;
    }
  }

  async function stage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file || writeDisabled) return;
    if (file.size > 1024 * 1024) {
      setError("CSV files must be 1 MiB or smaller. Nothing was staged.");
      return;
    }
    setBusy("stage");
    setError(null);
    setNotice("Validating and staging the CSV. Nothing will be applied yet.");
    try {
      const csv = await file.text();
      parseSetupCatalogCsv(family, csv);
      const request: SetupCatalogStageRequest = { requestId: crypto.randomUUID(), family, csv };
      if (!persistPending(request)) return;
      await sendPending(request);
    } catch (cause) {
      setError(message(cause, "The CSV could not be validated. Nothing was staged."));
      setNotice(null);
    } finally {
      setBusy(null);
    }
  }

  async function sendPending(request: PendingSetupCatalogRequest): Promise<boolean> {
    if (!online || !canManage) return false;
    setBusy("stage");
    setError(null);
    setNotice("dieCode" in request
      ? "Saving the reviewed die defaults with its current revision…"
      : "importIds" in request
        ? "Creating the pinned combined review. No setup values are being written."
        : "Staging the reviewed setup records. Nothing will be applied yet.");
    try {
      if ("importIds" in request) {
        const result = await createCombinedSetupReview(request);
        clearPendingSetupCatalogImport(userId);
        setPending(null);
        const reloaded = await loadCanonical(result.id, true, "combined");
        setNotice(`${result.replayed ? "Previous combined-review request confirmed. " : "Combined review saved. "}${reloaded ? "Canonical projection reloaded; no setup values were written." : "Canonical projection reload failed; reopen it from combined history."}`);
        return true;
      }
      if ("dieCode" in request) {
        const saved = await saveReviewedDieDefault(request);
        clearPendingSetupCatalogImport(userId);
        setPending(null);
        window.dispatchEvent(new Event("fieldline:v3:die-defaults-changed"));
        setNotice(`${saved.replayed ? "Previous die-default save confirmed. " : ""}Reviewed defaults for ${saved.dieCode} are now ${saved.status} at revision ${saved.revision}.`);
        return true;
      }
      const isMasterEdit = "kind" in request;
      const result = isMasterEdit
        ? await stageSetupMasterEdit(request)
        : "csv" in request
          ? await stageSetupCatalogImport(request)
          : await stageSetupCatalogEdit(request);
      clearPendingSetupCatalogImport(userId);
      setPending(null);
      clearFile();
      const unchanged = !isMasterEdit && "csv" in request && "unchanged" in result && result.unchanged === true;
      if (!isMasterEdit && !unchanged && "csv" in request && request.sourceSummary) setConfirmedSourceRequestId(request.requestId);
      const reloaded = await loadCanonical(result.importId, true, isMasterEdit ? "master" : "catalog");
      const stagedDescription = isMasterEdit ? "Typed product capacity edit"
        : "csv" in request ? (request.sourceSummary ? "Reviewed source records" : "CSV") : "Typed edit";
      setNotice(result.replayed
        ? `The previous staging request was confirmed. ${reloaded ? "The canonical setup review has been reloaded." : "Canonical review reload failed; refresh before applying."}`
        : unchanged
          ? `This exact workbook content was already imported; its canonical review is shown. Nothing changed.${reloaded ? "" : " Canonical review reload failed; refresh before applying."}`
          : `${stagedDescription} staged. Review the stored records; no setup values have been applied.${reloaded ? "" : " Canonical review reload failed; refresh before applying."}`);
      return true;
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      if (status >= 400 && status < 500 && ![401, 403, 429].includes(status)) {
        clearPendingSetupCatalogImport(userId);
        setPending(null);
      }
      setNotice(null);
      if (status === 401) setError("Your manager session expired. Sign in again; the same staging request is retained for safe retry.");
      else if (status === 403) setError("Your session could not authorize staging. Refresh your session; the same request is retained.");
      else if (status === 429 || status >= 500 || status === 0) {
        setError(`${message(cause, "Staging was not confirmed.")} Retry the same request; its request ID prevents duplicate imports.`);
      } else setError(message(cause, "The setup records were rejected. Nothing was staged."));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function reopen(item: SetupCatalogHistoryItem) {
    if (!online || !canManage || busy) return;
    setError(null);
    setNotice(null);
    const loaded = await loadCanonical(item.id);
    if (loaded) setNotice("Canonical import details reloaded. Review the preserved values before acting.");
  }

  async function act(action: "apply" | "undo") {
    if (!review || !online || !canManage || busy || pending) return;
    if (action === "apply" && review.status !== "staged") return;
    if (action === "undo" && review.status !== "applied") return;
    if (action === "undo" && !window.confirm("Undo this setup import? Later edits or dependent records may block it.")) return;
    const importId = review.id;
    const checkRecipeLinks = action === "apply" && review.family === "manager-lists"
      && review.records.some((record) => RECIPE_PRESET_KEYS.has(record.code));
    setBusy(action);
    setError(null);
    setNotice(checkRecipeLinks ? "Checking published template links before applying…" : action === "apply" ? "Applying the reviewed setup import…" : "Undoing the applied setup import…");
    let result: SetupCatalogActionResult;
    try {
      if (checkRecipeLinks) {
        let references: RecipeTemplateReference[];
        try {
          references = await findBlockedRecipeTemplateReferences(review);
        } catch (cause) {
          setNotice(null);
          setError(`Recipe links could not be verified, so this import was not applied. Refresh setup records and retry. ${message(cause, "The published template catalog could not be checked.")}`);
          return;
        }
        if (references.length > 0) {
          setNotice(null);
          setError(recipeTemplateBlockMessage(references));
          return;
        }
      }
      result = await actOnSetupCatalogImport(importId, action);
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      setNotice(null);
      if (status === 409) {
        const reloaded = await loadCanonical(importId, true);
        setError(`${message(cause, "The setup changed before this action.")} ${reloaded ? "Canonical details were reloaded; review them before retrying." : "Canonical reload also failed; refresh history before retrying."}`);
      } else {
        setError(`${message(cause, "The setup action was not confirmed.")} Reload the canonical import before retrying.`);
      }
      return;
    } finally {
      setBusy(null);
    }
    const reloaded = await loadCanonical(importId, true);
    if (combinedReview) await loadCanonical(combinedReview.id, true, "combined");
    window.dispatchEvent(new Event("fieldline:v3:setup-catalog-changed"));
    setNotice(action === "apply"
      ? `${result.replayed ? "Previous Apply confirmed. " : ""}${result.createdCount ?? 0} setup rows created and ${result.updatedCount ?? 0} updated. ${reloaded ? "Canonical history reloaded." : "Canonical reload failed; refresh history."}`
      : `${result.replayed ? "Previous Undo confirmed. " : ""}Setup import undone. Server dependency and later-edit rules were enforced. ${reloaded ? "Canonical history reloaded." : "Canonical reload failed; refresh history."}`);
  }

  async function reopenMaster(item: SetupImportHistoryItem) {
    if (!online || !canManage || busy) return;
    setError(null);
    setNotice(null);
    const loaded = await loadCanonical(item.id, false, "master");
    if (loaded) setNotice("Canonical product setup details reloaded. Review the preserved values before acting.");
  }

  async function actMaster(action: "apply" | "undo") {
    if (!masterReview || !online || !canManage || busy || pending) return;
    if (action === "apply" && masterReview.status !== "staged") return;
    if (action === "undo" && masterReview.status !== "applied") return;
    if (action === "undo" && !window.confirm("Undo this product setup import? Later edits or dependent records may block it.")) return;
    const importId = masterReview.id;
    setBusy(action);
    setError(null);
    setNotice(action === "apply" ? "Applying the reviewed product setup import…" : "Undoing the applied product setup import…");
    let result: SetupImportActionResult;
    try {
      result = await actOnSetupImport(importId, action);
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      setNotice(null);
      if (status === 409) {
        const reloaded = await loadCanonical(importId, true, "master");
        setError(`${message(cause, "The product setup changed before this action.")} ${reloaded ? "Canonical details were reloaded; review them before retrying." : "Canonical reload also failed; refresh history before retrying."}`);
      } else {
        setError(`${message(cause, "The product setup action was not confirmed.")} Reload the canonical import before retrying.`);
      }
      return;
    } finally {
      setBusy(null);
    }
    const reloaded = await loadCanonical(importId, true, "master");
    window.dispatchEvent(new Event("fieldline:v3:setup-master-changed"));
    setNotice(action === "apply"
      ? `${result.replayed ? "Previous Apply confirmed. " : ""}Product setup import applied. Catalog records were not changed by this action. ${reloaded ? "Canonical history reloaded." : "Canonical reload failed; refresh history."}`
      : `${result.replayed ? "Previous Undo confirmed. " : ""}Product setup import undone. Server dependency and later-edit rules were enforced. ${reloaded ? "Canonical history reloaded." : "Canonical reload failed; refresh history."}`);
  }

  if (!canManage) {
    return (
      <div>
        <div className="page-heading">
          <div><p className="eyebrow">Manager configuration</p><h1>Setup and master data</h1><p>Manager-only reviewed setup imports.</p></div>
        </div>
        <section className="panel mt-6 max-w-3xl" role="alert">
          <h2 className="text-lg font-semibold">Manager access required</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Your account does not have the manage-inventory capability required to read or change setup catalog imports.</p>
        </section>
      </div>
    );
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Manager configuration · server reviewed</p>
          <h1>Setup and master data</h1>
          <p>Stage strict CSV records, review their stored values, then explicitly apply or undo them. Staging alone changes no setup catalog.</p>
        </div>
        <button type="button" className="button-secondary" disabled={!online || busy !== null} onClick={() => void (async () => {
          await loadCanonical(review?.id);
          if (masterReview) await loadCanonical(masterReview.id, true, "master");
          if (combinedReview) await loadCanonical(combinedReview.id, true, "combined");
        })()}>
          <RefreshCw className={`h-4 w-4 ${busy === "history" || busy === "reopen" ? "animate-spin" : ""}`} />Refresh history
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground" role="status">
        <span className="status-pill">{online ? "Connected" : "Read-only offline"}</span>
        <span>{online ? "Server-owned import lifecycle · manage-inventory" : "Loaded values only · no file retained or writes queued"}</span>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-amber-500/30 bg-[linear-gradient(115deg,hsl(205_22%_16%),hsl(209_22%_13%)_62%,hsl(34_28%_16%))] p-4 sm:p-6" aria-labelledby="recipe-workspace-heading">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Recipe workspace · manager setup</p>
            <h2 id="recipe-workspace-heading" className="mt-2 font-display text-2xl font-bold tracking-tight">Trusted recipes. Reviewed before they become setup.</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Edit named Dough, Sauce, and Cheese recipes through the existing staged Setup review. Operators continue to rely on their already-created run snapshots.</p>
          </div>
          <div className="rounded-lg border border-border/70 bg-background/40 p-3 text-xs leading-5 text-muted-foreground xl:max-w-xs">
            <span className="font-semibold text-foreground">Save boundary</span>
            <p className="mt-1">Recipe edits are staged, not live-written. Review stored values, then explicitly Apply or Undo in Setup history.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {RECIPE_DESTINATIONS.map((destination) => {
            const Icon = destination.icon;
            const active = recipeWorkspace && recipeFocus === destination.id;
            return <button key={destination.id} type="button" disabled={pending !== null || busy !== null} className={`group flex min-h-16 items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors ${active ? "border-amber-400/60 bg-amber-400/10" : "border-border/70 bg-background/30 hover:border-amber-400/40 hover:bg-background/50"}`}
              aria-pressed={active} onClick={() => {
                if (pending || busy) return;
                setRecipeFocus(destination.id);
                setRecipeWorkspace(true);
                setFamily("manager-lists");
                setReview(null);
                setError(null);
                setNotice(null);
              }}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${active ? "bg-amber-400/15 text-amber-300" : "bg-muted text-muted-foreground"}`}><Icon className="h-5 w-5" /></span>
              <span className="min-w-0"><span className="block text-sm font-semibold">{destination.label} recipes</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{destination.hint}</span></span>
            </button>;
          })}
          <button type="button" className="flex min-h-16 items-center gap-3 rounded-lg border border-teal-500/30 bg-teal-500/5 px-3 py-3 text-left transition-colors hover:border-teal-400/60 hover:bg-teal-500/10" onClick={onOpenMixRecipes}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-teal-500/10 text-teal-300"><Blocks className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Mix recipes</span><span className="mt-0.5 block text-[11px] text-muted-foreground">Open Mix Plan recipe editor</span></span><ArrowUpRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
        {recipeWorkspace ? <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
          <span>Selected collection: <strong className="text-foreground">{RECIPE_DESTINATIONS.find((destination) => destination.id === recipeFocus)?.label}</strong> · canonical manager-list values</span>
          <span>{online ? canManage ? "Manager editing enabled" : "Read-only · manager access required" : "Read-only offline"}</span>
        </div> : null}
      </section>

      {error ? <div className="error-banner" role="alert">{error}</div> : null}
      {notice ? <div className="notice-banner" role="status">{notice}<button type="button" className="ml-auto underline" onClick={() => setNotice(null)}>Dismiss</button></div> : null}
      {pending ? (
        <div className="notice-banner" role="status">
          <span>{"importIds" in pending
            ? "A combined-review response is unresolved. Other setup writes are paused until the exact pinned request succeeds or is rejected."
            : "A setup staging response is unresolved. Other setup writes are paused until the exact request succeeds or is rejected."}</span>
          <button type="button" className="button-secondary ml-auto" disabled={!online || busy !== null} onClick={() => void sendPending(pending)}>{"importIds" in pending ? "Retry the same combined review request" : "Retry the same staging request"}</button>
        </div>
      ) : null}

      <section className="panel mt-6" aria-labelledby="setup-family-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="eyebrow">Shared setup family</p><h2 id="setup-family-heading" className="mt-1 text-lg font-semibold">Choose records to edit or import</h2></div>
          <label className="block min-w-0 text-xs font-medium sm:w-80" htmlFor="setup-catalog-family">Setup family
            <select id="setup-catalog-family" className="field mt-1.5" value={family} disabled={!canManage || busy !== null || pending !== null} onChange={(event) => changeFamily(event.target.value as SetupCatalogFamily)}>
              {Object.entries(FAMILY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </section>

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(20rem,1fr)]">
        <div className="min-w-0 space-y-5">
          <CatalogRecordEditor family={family} recipeFocus={recipeWorkspace ? recipeFocus : null} online={online} disabled={writeDisabled} onStage={async (request) => {
            if (writeDisabled || !persistPending(request)) return false;
            return sendPending(request);
          }} />
          <MasterRecordEditor online={online} disabled={writeDisabled} onStage={async (request) => {
            if (writeDisabled || !persistPending(request)) return false;
            return sendPending(request);
          }} />
          <ReviewedDieDefaults online={online} disabled={writeDisabled} onSave={async (request) => {
            if (writeDisabled || !persistPending(request)) return false;
            return sendPending(request);
          }} />
          <section className="panel" aria-labelledby="setup-stage-heading">
            <div className="panel-heading">
              <div><p className="eyebrow">Deterministic CSV import</p><h2 id="setup-stage-heading" className="mt-1 text-lg font-semibold">Stage records for review</h2></div>
              <span className="status-pill">CSV · 1 MiB · 2,000 rows maximum</span>
            </div>
            <form className="mt-5 space-y-4" onSubmit={(event) => void stage(event)}>
              <div className="rounded-lg border border-border/70 bg-background/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium">Required columns, in order</p>
                  <a className="button-secondary min-h-9 px-3 py-1.5 text-xs" href={templateUrl} download={template.fileName}><Download className="h-4 w-4" />Download CSV template</a>
                </div>
                <p className="mt-3 break-words font-mono text-[11px] leading-5 text-muted-foreground">{template.headers.join(", ")}</p>
              </div>
              <label className="block text-xs font-medium" htmlFor="setup-catalog-file">Setup CSV file
                <input ref={fileInput} id="setup-catalog-file" className="field mt-1.5" type="file" accept=".csv,text/csv" disabled={writeDisabled} required onChange={() => { setError(null); setNotice(null); }} />
              </label>
              <button type="submit" className="button-primary" disabled={writeDisabled}><FileUp className="h-4 w-4" />{busy === "stage" ? "Staging…" : "Review and stage CSV"}</button>
            </form>
          </section>

          <SourceWorkbookImport
            online={online}
            disabled={writeDisabled}
            confirmedRequestId={confirmedSourceRequestId}
            onStage={async (request) => {
              if (writeDisabled || !persistPending(request)) return false;
              return sendPending(request);
            }}
          />

          <CombinedSetupReviewPanel
            online={online}
            disabled={writeDisabled}
            busy={busy !== null}
            imports={history}
            history={combinedHistory}
            review={combinedReview}
            onCreate={async (request) => {
              if (writeDisabled || !persistPending(request)) return false;
              return sendPending(request);
            }}
            onReopen={async (reviewId) => { await loadCanonical(reviewId, false, "combined"); }}
            onOpenImport={(importId) => { void loadCanonical(importId, false, "catalog"); }}
          />

          {review ? (
            <section className="panel" aria-labelledby="setup-review-heading">
              <div className="panel-heading">
                <div><p className="eyebrow">Canonical stored records</p><h2 id="setup-review-heading" className="mt-1 text-lg font-semibold">Setup import review</h2></div>
                <span className={`status-pill ${review.status === "applied" ? "status-running" : review.status === "staged" ? "status-paused" : ""}`}>{review.status}</span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{reviewLabel(review.status)} · {FAMILY_LABELS[review.family as SetupCatalogFamily] ?? review.family} · {review.rowCount} row(s)</p>
              {review.sourceSummary ? <p className="mt-2 text-xs text-muted-foreground">Source {review.sourceSummary.sourceFamily} · {review.sourceSummary.sourceRows} source row(s) · {review.sourceSummary.importedRows} imported · {review.sourceSummary.skippedRows} skipped · {review.sourceSummary.unresolvedRows} still unresolved · SHA-256 {review.sourceSummary.sourceSha256.slice(0, 12)}…</p> : null}
              {review.editorBefore ? <div className="mt-5 rounded-lg border border-border/70 bg-background/40 p-4">
                <p className="eyebrow">Typed edit · canonical before</p>
                <h3 className="mt-1 text-sm font-semibold">{review.editorBefore.name}</h3>
                <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border/60 bg-background/70 p-3 font-mono text-[11px] leading-5 text-muted-foreground" aria-label={`Before values for ${review.editorBefore.code}`}>{JSON.stringify(review.editorBefore.data, null, 2)}</pre>
              </div> : null}
              <div className="mt-5 space-y-4">
                {review.records.map((record, index) => (
                  <article key={`${record.code}-${index}`} className="rounded-lg border border-border/70 bg-background/40 p-4" aria-label={`Setup record ${index + 1}`}>
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0"><h3 className="break-words text-sm font-semibold">{record.name}</h3><p className="mt-1 break-all font-mono text-xs text-amber-300">{record.code}</p></div>
                      <span className="status-pill">Record {index + 1}</span>
                    </div>
                    <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border/60 bg-background/70 p-3 font-mono text-[11px] leading-5 text-muted-foreground" aria-label={`Values for ${record.code}`}>{JSON.stringify(record.data, null, 2)}</pre>
                  </article>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-3 border-t border-border/70 pt-5">
                {review.status === "staged" ? <button type="button" className="button-primary" disabled={writeDisabled} onClick={() => void act("apply")}>Apply reviewed import</button> : null}
                {review.status === "applied" ? <button type="button" className="button-secondary" disabled={writeDisabled} onClick={() => void act("undo")}><RotateCcw className="h-4 w-4" />Undo applied import</button> : null}
                {review.status === "undone" ? <p className="text-xs leading-5 text-muted-foreground">This import is undone. Its preserved values are read-only; stage a new CSV for another change.</p> : null}
              </div>
            </section>
          ) : null}

          {masterReview ? (
            <section className="panel" aria-labelledby="product-setup-review-heading">
              <div className="panel-heading">
                <div><p className="eyebrow">Independent product setup review</p><h2 id="product-setup-review-heading" className="mt-1 text-lg font-semibold">Product setup review</h2></div>
                <span className={`status-pill ${masterReview.status === "applied" ? "status-running" : masterReview.status === "staged" ? "status-paused" : ""}`}>{masterReview.status}</span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{reviewLabel(masterReview.status)} · {MASTER_KIND_LABELS[masterReview.kind]} · {masterReview.rowCount} row(s)</p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">This Apply changes only the product setup store. Catalog records, packaging guides, and other capacity records require their own review.</p>
              {masterReview.editorBefore ? <div className="mt-5 rounded-lg border border-border/70 bg-background/40 p-4">
                <p className="eyebrow">Typed capacity edit · canonical before</p>
                <h3 className="mt-1 text-sm font-semibold">{masterReview.editorBefore.name}</h3>
                <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border/60 bg-background/70 p-3 font-mono text-[11px] leading-5 text-muted-foreground" aria-label={`Before product values for ${masterReview.editorBefore.code}`}>{JSON.stringify(masterReview.editorBefore.data, null, 2)}</pre>
              </div> : null}
              <div className="mt-5 space-y-4">
                {masterReview.records.map((record, index) => (
                  <article key={`${record.code}-${index}`} className="rounded-lg border border-border/70 bg-background/40 p-4" aria-label={`Product setup record ${index + 1}`}>
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0"><h3 className="break-words text-sm font-semibold">{record.name}</h3><p className="mt-1 break-all font-mono text-xs text-amber-300">{record.code}</p>{("productCode" in record) ? <p className="mt-1 text-xs text-muted-foreground">Product {record.productCode}</p> : null}</div>
                      <span className="status-pill">Record {index + 1}</span>
                    </div>
                    <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border/60 bg-background/70 p-3 font-mono text-[11px] leading-5 text-muted-foreground" aria-label={`Product values for ${record.code}`}>{JSON.stringify("data" in record ? record.data : { unit: record.unit }, null, 2)}</pre>
                  </article>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-3 border-t border-border/70 pt-5">
                {masterReview.status === "staged" ? <button type="button" className="button-primary" disabled={writeDisabled} onClick={() => void actMaster("apply")}>Apply reviewed product setup</button> : null}
                {masterReview.status === "applied" ? <button type="button" className="button-secondary" disabled={writeDisabled} onClick={() => void actMaster("undo")}><RotateCcw className="h-4 w-4" />Undo applied product setup</button> : null}
                {masterReview.status === "undone" ? <p className="text-xs leading-5 text-muted-foreground">This product setup import is undone. Its preserved values are read-only; stage a new edit for another change.</p> : null}
              </div>
            </section>
          ) : null}
        </div>

        <div className="min-w-0 space-y-5">
        <section className="panel min-w-0" aria-labelledby="setup-history-heading">
          <div className="panel-heading">
            <div><p className="eyebrow">Persisted server history</p><h2 id="setup-history-heading" className="mt-1 text-lg font-semibold">Import history</h2></div>
            <span className="status-pill">Latest {history.length}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Reopen any staged, applied, or undone import. Apply and Undo always use its canonical import ID.</p>
          <div className="mt-5 space-y-3">
            {history.map((item, index) => (
              <article key={item.id} className="rounded-lg border border-border/70 bg-background/40 p-4" aria-label={`Setup import history ${index + 1}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><h3 className="text-sm font-semibold">{FAMILY_LABELS[item.family as SetupCatalogFamily] ?? item.family}</h3><p className="mt-1 text-xs text-muted-foreground">{item.rowCount} row(s) · {new Date(item.createdAt).toLocaleString()}</p></div>
                  <span className={`status-pill ${item.status === "applied" ? "status-running" : item.status === "staged" ? "status-paused" : ""}`}>{item.status}</span>
                </div>
                {item.sourceSummary ? <p className="mt-3 text-xs text-muted-foreground">Source {item.sourceSummary.sourceFamily} · {item.sourceSummary.importedRows} imported · {item.sourceSummary.skippedRows} skipped · {item.sourceSummary.unresolvedRows} unresolved</p> : null}
                {item.createdCount != null || item.updatedCount != null ? <p className="mt-3 text-xs text-muted-foreground">{item.createdCount ?? 0} created · {item.updatedCount ?? 0} updated</p> : null}
                <button type="button" className="button-secondary mt-4 w-full" disabled={!online || busy !== null} onClick={() => void reopen(item)}>{review?.id === item.id ? "Reload canonical review" : `Reopen import ${index + 1}`}</button>
              </article>
            ))}
            {history.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm leading-6 text-muted-foreground">{busy === "history" ? "Loading canonical import history…" : online ? "No setup catalog imports have been staged." : "Reconnect to load setup import history."}</p> : null}
          </div>
        </section>

        <section className="panel min-w-0" aria-labelledby="product-setup-history-heading">
          <div className="panel-heading">
            <div><p className="eyebrow">Independent product history</p><h2 id="product-setup-history-heading" className="mt-1 text-lg font-semibold">Product setup history</h2></div>
            <span className="status-pill">Latest {masterHistory.length}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Reopen product, dough-yield, or shipping-capacity imports. Their Apply and Undo actions never apply a catalog review.</p>
          <div className="mt-5 space-y-3">
            {masterHistory.map((item, index) => (
              <article key={item.id} className="rounded-lg border border-border/70 bg-background/40 p-4" aria-label={`Product setup history ${index + 1}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><h3 className="text-sm font-semibold">{MASTER_KIND_LABELS[item.kind]}</h3><p className="mt-1 text-xs text-muted-foreground">{item.rowCount} row(s) · {new Date(item.createdAt).toLocaleString()}</p></div>
                  <span className={`status-pill ${item.status === "applied" ? "status-running" : item.status === "staged" ? "status-paused" : ""}`}>{item.status}</span>
                </div>
                <button type="button" className="button-secondary mt-4 w-full" disabled={!online || busy !== null} onClick={() => void reopenMaster(item)}>{masterReview?.id === item.id ? "Reload canonical product review" : `Reopen product import ${index + 1}`}</button>
              </article>
            ))}
            {masterHistory.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm leading-6 text-muted-foreground">{busy === "history" ? "Loading canonical product history…" : online ? "No product setup imports have been staged." : "Reconnect to load product setup history."}</p> : null}
          </div>
        </section>
        </div>
      </div>
    </div>
  );
}
