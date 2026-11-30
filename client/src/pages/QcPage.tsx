import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  ApiError,
  getQcPlanning,
  getQcReferences,
  getQcRunDashboard,
  getQcTargets,
  listRuns,
  recordQcAllergenReview,
  recordQcBrixCheck,
  recordQcCleaning,
  recordQcComponentCheck,
  recordQcDateCodeCheck,
  recordQcLabelCheck,
  recordQcLot,
  recordQcWeightCheck,
  publishQcReference,
  reviewQcPlanningItem,
  saveQcPlanningList,
  saveQcTarget,
  setQcReferenceStatus,
  signOffQcRun,
  verifyQcCleaning,
  type AuthSession,
  type QcDashboard,
  type QcPlanning,
  type QcPlanningListSaveRequest,
  type QcPlanningReviewRequest,
  type QcRecordResult,
  type QcReference,
  type QcReferencePublishRequest,
  type QcReferenceStatusRequest,
  type QcRunRecord,
  type QcTarget,
  type QcTargetSaveRequest,
  type Run,
} from "../api";
import { QcAdvisoryChecks, type QcAdvisorySubmission } from "../components/QcAdvisoryChecks";
import { QcRecordForms, type QcRecordSubmission } from "../components/QcRecordForms";
import { QcPlanningManager, type QcPlanningResult } from "../components/QcPlanningManager";
import { QcReferenceManager, type QcReferenceResult } from "../components/QcReferenceManager";
import { QcRunVerification, type QcVerificationSubmission } from "../components/QcRunVerification";
import { QcTargetManager } from "../components/QcTargetManager";
import {
  clearPendingQcCommand,
  readPendingQcCommand,
  readQcCache,
  readQcPlanningCache,
  readQcSelection,
  writePendingQcCommand,
  writeQcCache,
  writeQcPlanningCache,
  writeQcSelection,
  type PendingQcCommand,
} from "../components/qc-storage";

type Section = "run" | "verification" | "records" | "advisory" | "planning" | "references" | "targets";
type RecordCommand = Extract<PendingQcCommand, { channel: "lot" | "weight-check" | "brix-check" }>;
type VerificationCommand = Extract<PendingQcCommand, { channel: "component-check" | "allergen-review" | "cleaning" | "cleaning-verification" }>;
type SignOffCommand = Extract<PendingQcCommand, { channel: "sign-off" }>;
type AdvisoryCommand = Extract<PendingQcCommand, { channel: "label-check" | "date-code-check" }>;
type EvidenceCommand = RecordCommand | VerificationCommand | SignOffCommand | AdvisoryCommand;
type ReferenceCommand = Extract<PendingQcCommand, { channel: "reference" | "reference-status" }>;
type TargetCommand = Extract<PendingQcCommand, { channel: "target" }>;
type PlanningCommand = Extract<PendingQcCommand, { channel: "planning" | "planning-review" }>;

const reasonLabels: Record<string, string> = {
  "no-reviewed-target": "No reviewed target selected",
  "target-unavailable": "Selected target is unavailable",
  "target-kind-mismatch": "Target kind does not match this measurement",
  "target-inactive": "Captured target is inactive",
  "unit-mismatch": "Measurement and target units differ",
  missing: "No matching active reference exists",
  withdrawn: "The matching reference is withdrawn",
  stale: "The captured reference revision is stale",
  ambiguous: "Multiple active references match; explicit selection is required",
  inapplicable: "Reference kind or subject does not apply",
};

function message(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

function recordName(record: QcRunRecord): string {
  const names = {
    lot: "Lot", "weight-check": "Weight check", "brix-check": "Brix check",
    "component-check": "Component check", "allergen-review": "Allergen review",
    cleaning: "Cleaning", "cleaning-verification": "Cleaning verification", "sign-off": "QC sign-off",
    "label-check": "Shipper label check", "date-code-check": "Date-code check",
  } as const;
  return names[record.kind];
}

function observation(record: QcRunRecord): string {
  if (record.kind === "lot") return `${record.details.productCode} · ${record.details.lotNumber}`;
  if (record.kind === "weight-check" || record.kind === "brix-check") {
    const phase = record.kind === "weight-check" ? `${record.details.phase === "pre-run" ? "Pre-run" : "30-minute"} · ` : "";
    return `${phase}${record.details.value} ${record.details.unit}`;
  }
  if (record.kind === "component-check") return `${record.details.component.productName} · ${record.details.presence === "unknown" ? "Unknown / not checked" : record.details.presence}`;
  if (record.kind === "allergen-review") return `${record.details.component.productName} · ${record.details.stagingStatus === "unknown" ? "Unknown / not checked" : record.details.stagingStatus}`;
  if (record.kind === "cleaning") return `${record.details.area} · ${record.details.status === "unknown" ? "Unknown / not checked" : record.details.status}`;
  if (record.kind === "cleaning-verification") return `Cleaning · ${record.details.status}`;
  if (record.kind === "label-check" || record.kind === "date-code-check") {
    return `${record.details.subject} · ${record.details.observedText}`;
  }
  return `Evidence through ${record.details.highWaterMark}`;
}

function Evaluation({ record }: { record: QcRunRecord }) {
  if (record.kind === "lot") return <span className="status-pill">Recorded</span>;
  if (record.kind === "component-check" || record.kind === "allergen-review" || record.kind === "cleaning"
    || record.kind === "cleaning-verification" || record.kind === "sign-off") {
    const label = record.kind === "component-check" ? record.details.presence
      : record.kind === "allergen-review" ? record.details.stagingStatus
        : record.kind === "cleaning" ? record.details.status
          : record.kind === "cleaning-verification" ? record.details.status : "Signed";
    return <span className={`status-pill ${label === "unknown" ? "status-paused" : ""}`}>{label === "unknown" ? "Unknown / not checked" : label}</span>;
  }
  const outcome = record.details.outcome;
  return (
    <div>
      <span className={`status-pill ${outcome === "pass" ? "status-running" : outcome === "fail" ? "border-destructive/40 bg-destructive/10 text-destructive" : "status-paused"}`}>
        {outcome === "not-evaluated" ? "Not evaluated" : outcome}
      </span>
      {record.details.notEvaluatedReason ? <span className="mt-2 block max-w-48 text-[11px] leading-4 text-muted-foreground">{reasonLabels[record.details.notEvaluatedReason]}</span> : null}
      {(record.kind === "weight-check" || record.kind === "brix-check") && record.details.target ? <span className="mt-2 block font-mono text-[10px] text-muted-foreground">{record.details.target.targetKey} · revision {record.details.target.revision}</span> : null}
      {(record.kind === "label-check" || record.kind === "date-code-check") && record.details.reference ? <span className="mt-2 block font-mono text-[10px] text-muted-foreground">Reference revision {record.details.reference.revision}</span> : null}
    </div>
  );
}

function evidenceOutcome(record: QcRunRecord): string {
  if (record.kind === "lot") return "Lot evidence recorded.";
  if (record.kind === "weight-check" || record.kind === "brix-check") {
    return `${recordName(record)} recorded with outcome ${record.details.outcome.replace("-", " ")}${record.details.notEvaluatedReason ? `: ${reasonLabels[record.details.notEvaluatedReason]}` : ""}.`;
  }
  if (record.kind === "sign-off") return `QC evidence signed off through high-water mark ${record.details.highWaterMark}.`;
  if (record.kind === "label-check" || record.kind === "date-code-check") {
    return `${recordName(record)} recorded with outcome ${record.details.outcome.replace("-", " ")}${record.details.notEvaluatedReason ? `: ${reasonLabels[record.details.notEvaluatedReason]}` : ""}. Literal comparison only; no shipping or regulatory decision.`;
  }
  return `${recordName(record)} recorded.`;
}

export function QcPage({ session, online }: { session: AuthSession; online: boolean }) {
  const userId = session.staff.userId;
  const canRecord = session.staff.capabilities.includes("record-qc");
  const canManage = session.staff.capabilities.includes("manage-qc");
  const [section, setSection] = useState<Section>("run");
  const [runs, setRuns] = useState<Run[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(() => readQcSelection(userId));
  const [dashboard, setDashboard] = useState<QcDashboard | null>(null);
  const [targets, setTargets] = useState<QcTarget[]>([]);
  const [references, setReferences] = useState<QcReference[]>([]);
  const [nextReferenceCursor, setNextReferenceCursor] = useState<string | null>(null);
  const [planningDate, setPlanningDate] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const [planning, setPlanning] = useState<QcPlanning | null>(null);
  const [planningCachedAt, setPlanningCachedAt] = useState<string | null>(null);
  const [planningLoading, setPlanningLoading] = useState(false);
  const [pending, setPending] = useState<PendingQcCommand | null>(() => readPendingQcCommand(userId));
  const [loading, setLoading] = useState(canRecord && online);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastConfirmed, setLastConfirmed] = useState<string | null>(null);
  const generation = useRef(0);
  const writeLock = useRef(false);
  const dashboardRef = useRef<QcDashboard | null>(null);
  dashboardRef.current = dashboard;
  const planningRef = useRef<QcPlanning | null>(null);
  planningRef.current = planning;
  const planningGeneration = useRef(0);

  const cacheConfirmed = useCallback((nextDashboard: QcDashboard, nextTargets: QcTarget[],
    nextReferences: QcReference[], referenceCursor: string | null): string | null => {
    try {
      const cachedAt = writeQcCache(userId, nextDashboard, nextTargets, nextReferences, referenceCursor);
      setLastConfirmed(cachedAt);
      return null;
    } catch {
      setLastConfirmed(new Date().toISOString());
      return "The confirmed QC view loaded, but this device could not retain it for offline reading.";
    }
  }, [userId]);

  const confirmPlanning = useCallback((next: QcPlanning): string | null => {
    setPlanning(next);
    try {
      const cachedAt = writeQcPlanningCache(userId, next);
      setPlanningCachedAt(cachedAt);
      return null;
    } catch {
      setPlanningCachedAt(new Date().toISOString());
      return "The confirmed planning view loaded, but this device could not retain it for offline reading.";
    }
  }, [userId]);

  const loadPlanning = useCallback(async (): Promise<boolean> => {
    const requestGeneration = ++planningGeneration.current;
    const cached = readQcPlanningCache(userId, planningDate);
    setPlanning(cached?.planning ?? null);
    setPlanningCachedAt(cached?.cachedAt ?? null);
    if (!online || !canRecord) {
      setPlanningLoading(false);
      setError(cached
        ? "Offline read-only planning. Showing the last confirmed view retained on this device; no writes are queued."
        : "Offline read-only planning. No confirmed planning view is cached for this date; reconnect to load server state.");
      return false;
    }
    setPlanningLoading(true);
    setError(null);
    try {
      const next = await getQcPlanning(planningDate);
      if (requestGeneration !== planningGeneration.current) return false;
      const cacheWarning = confirmPlanning(next);
      setError(cacheWarning);
      setPlanningLoading(false);
      return true;
    } catch (cause) {
      if (requestGeneration !== planningGeneration.current) return false;
      setError(`${message(cause, "QC planning could not be loaded.")}${cached || planningRef.current
        ? " Showing the last confirmed planning view retained on this device; it is not current server truth."
        : " No confirmed planning view is available for this date."}`);
      setPlanningLoading(false);
      return false;
    }
  }, [online, canRecord, planningDate, userId, confirmPlanning]);

  const refresh = useCallback(async (quiet = false): Promise<boolean> => {
    if (!online || !canRecord) return false;
    const requestGeneration = generation.current;
    if (!quiet) {
      setLoading(true);
      setError(null);
      setNotice(null);
    }
    try {
      const [nextRuns, nextTargets, referencePage] = await Promise.all([listRuns(100), getQcTargets(), getQcReferences()]);
      const chosen = nextRuns.find((run) => run.id === selectedId)
        ?? nextRuns.find((run) => run.status !== "completed") ?? nextRuns[0] ?? null;
      const nextDashboard = chosen ? await getQcRunDashboard(chosen.id) : null;
      if (requestGeneration !== generation.current) return false;
      setRuns(nextRuns);
      setTargets(nextTargets);
      setReferences(referencePage.references);
      setNextReferenceCursor(referencePage.nextCursor);
      if (chosen) {
        if (chosen.id !== selectedId) {
          setSelectedId(chosen.id);
          try { writeQcSelection(userId, chosen.id); } catch { /* Selection remains valid for this session. */ }
        }
        setDashboard(nextDashboard);
      } else {
        setSelectedId(null);
        setDashboard(null);
      }
      const cacheWarning = nextDashboard ? cacheConfirmed(nextDashboard, nextTargets, referencePage.references, referencePage.nextCursor) : null;
      setLastConfirmed(new Date().toISOString());
      setError(cacheWarning);
      if (!quiet) setNotice(nextDashboard ? "QC server state confirmed." : "No facility runs are available for QC.");
      setLoading(false);
      return true;
    } catch (cause) {
      if (requestGeneration !== generation.current) return false;
      const cached = selectedId ? readQcCache(userId, selectedId) : null;
      if (cached && !dashboardRef.current) {
        setDashboard(cached.dashboard);
        setTargets(cached.targets);
        setReferences(cached.references);
        setNextReferenceCursor(cached.nextReferenceCursor);
        setRuns([cached.dashboard.run]);
        setLastConfirmed(cached.cachedAt);
      }
      setError(`${message(cause, "QC server state could not be loaded.")}${cached || dashboardRef.current ? " Showing the last confirmed QC view retained on this device; it is not current server truth." : " No confirmed QC view is available."}`);
      setLoading(false);
      return false;
    }
  }, [online, canRecord, selectedId, userId, cacheConfirmed]);

  useEffect(() => {
    generation.current += 1;
    setPending(readPendingQcCommand(userId));
    setNotice(null);
    if (!canRecord) {
      setRuns([]);
      setDashboard(null);
      setTargets([]);
      setReferences([]);
      setNextReferenceCursor(null);
      setLoading(false);
      setError(null);
      return;
    }
    if (!online) {
      const cached = selectedId ? readQcCache(userId, selectedId) : null;
      setDashboard(cached?.dashboard ?? null);
      setTargets(cached?.targets ?? []);
      setReferences(cached?.references ?? []);
      setNextReferenceCursor(cached?.nextReferenceCursor ?? null);
      setRuns(cached ? [cached.dashboard.run] : []);
      setLastConfirmed(cached?.cachedAt ?? null);
      setLoading(false);
      setError(cached
        ? "Offline read-only view. Showing QC values confirmed on this device at the labeled time; no writes are queued."
        : "Offline read-only mode. No confirmed QC view is cached for this run; reconnect to load server state.");
      return;
    }
    setError(null);
    void refresh();
  }, [online, canRecord, selectedId, userId, refresh]);

  useEffect(() => {
    if (section !== "planning" || !canRecord) {
      planningGeneration.current += 1;
      if (!canRecord) {
        setPlanning(null);
        setPlanningCachedAt(null);
        setPlanningLoading(false);
      }
      return;
    }
    void loadPlanning();
    return () => { planningGeneration.current += 1; };
  }, [section, canRecord, loadPlanning]);

  function selectRun(runId: string) {
    if (runId === selectedId) return;
    setSelectedId(runId);
    setDashboard(null);
    setLastConfirmed(null);
    setNotice(null);
    try { writeQcSelection(userId, runId); } catch {
      setError("This device could not retain the selected run for offline reading. The server selection is unchanged.");
    }
  }

  function begin(command: PendingQcCommand): boolean {
    if (writeLock.current || pending || !online) return false;
    try {
      writePendingQcCommand(userId, command);
      setPending(command);
      return true;
    } catch {
      setError("This device could not retain the exact request for safe retry. Nothing was sent; check browser storage and try again.");
      setNotice(null);
      return false;
    }
  }

  function resolvePending() {
    try { clearPendingQcCommand(userId); } catch { /* The in-memory lock is still released. */ }
    setPending(null);
  }

  async function executeRecord(command: EvidenceCommand): Promise<boolean> {
    if (!online || writeLock.current) return false;
    writeLock.current = true;
    setSaving(true);
    setError(null);
    const requestGeneration = generation.current;
    try {
      let result: QcRecordResult;
      if (command.channel === "lot") result = await recordQcLot(command.request);
      else if (command.channel === "weight-check") result = await recordQcWeightCheck(command.request);
      else if (command.channel === "brix-check") result = await recordQcBrixCheck(command.request);
      else if (command.channel === "component-check") result = await recordQcComponentCheck(command.request);
      else if (command.channel === "allergen-review") result = await recordQcAllergenReview(command.request);
      else if (command.channel === "cleaning") result = await recordQcCleaning(command.request);
      else if (command.channel === "label-check") result = await recordQcLabelCheck(command.request);
      else if (command.channel === "date-code-check") result = await recordQcDateCodeCheck(command.request);
      else if (command.channel === "cleaning-verification") result = await verifyQcCleaning(command.recordId, command.request);
      else {
        const signed = await signOffQcRun(command.runId, command.request);
        if (requestGeneration !== generation.current) return false;
        if (signed.outcome === "conflict") {
          resolvePending();
          setRuns((current) => current.some((run) => run.id === signed.run.id)
            ? current.map((run) => run.id === signed.run.id ? signed.run : run) : [signed.run, ...current]);
          const cacheWarning = cacheConfirmed(signed, targets, references, nextReferenceCursor);
          if (signed.run.id === selectedId) setDashboard(signed);
          setNotice(null);
          setError(`${cacheWarning ? `${cacheWarning} ` : ""}QC evidence changed before sign-off. The canonical dashboard is now shown at high-water mark ${signed.highWaterMark}; review it before signing again. No sign-off was written.`);
          return false;
        }
        result = signed;
      }
      if (requestGeneration !== generation.current) return false;
      resolvePending();
      setRuns((current) => current.some((run) => run.id === result.run.id)
        ? current.map((run) => run.id === result.run.id ? result.run : run) : [result.run, ...current]);
      const cacheWarning = cacheConfirmed(result, targets, references, nextReferenceCursor);
      if (result.run.id === selectedId) setDashboard(result);
      setError(cacheWarning);
      setNotice(`${result.replayed ? "Previous request confirmed by exact retry. " : ""}${evidenceOutcome(result.record)}`);
      return result.run.id === selectedId;
    } catch (cause) {
      if (requestGeneration !== generation.current) return false;
      const status = cause instanceof ApiError ? cause.status : 0;
      if (!(status === 0 || status === 401 || status === 403 || status === 429 || status >= 500)) resolvePending();
      if (status === 409) await refresh(true);
      setNotice(null);
      if (status === 0 || status === 429 || status >= 500) {
        setError(`${message(cause, "The QC record was not confirmed.")} Retry the same request; its request ID prevents duplicate evidence.`);
      } else if (status === 401) setError("Your session expired. Sign in again, then retry the retained request.");
      else if (status === 403) setError("Your session no longer authorizes this QC record. Refresh your session before retrying.");
      else setError(message(cause, "The QC record was rejected. Review the values and submit a new request."));
      return false;
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  }

  async function submitRecord(submission: QcRecordSubmission): Promise<boolean> {
    if (!selectedId || !dashboard || loading || saving || pending || !online) return false;
    const common = { requestId: crypto.randomUUID(), runId: selectedId };
    const command: RecordCommand = submission.kind === "lot"
      ? { channel: "lot", request: { ...common, details: submission.details } }
      : submission.kind === "weight-check"
        ? { channel: "weight-check", request: { ...common, details: submission.details } }
        : { channel: "brix-check", request: { ...common, details: submission.details } };
    return begin(command) ? executeRecord(command) : false;
  }

  async function submitVerification(submission: QcVerificationSubmission): Promise<boolean> {
    if (!selectedId || !dashboard || loading || saving || pending || !online) return false;
    const requestId = crypto.randomUUID();
    let command: VerificationCommand;
    if (submission.kind === "cleaning-verification") {
      command = { channel: submission.kind, recordId: submission.recordId, request: { requestId, details: submission.details } };
    } else if (submission.kind === "component-check") {
      command = { channel: submission.kind, request: { requestId, runId: selectedId, details: submission.details } };
    } else if (submission.kind === "allergen-review") {
      command = { channel: submission.kind, request: { requestId, runId: selectedId, details: submission.details } };
    } else {
      command = { channel: submission.kind, request: { requestId, runId: selectedId, details: submission.details } };
    }
    return begin(command) ? executeRecord(command) : false;
  }

  async function submitAdvisory(submission: QcAdvisorySubmission): Promise<boolean> {
    if (!selectedId || !dashboard || loading || saving || pending || !online) return false;
    const command: AdvisoryCommand = {
      channel: submission.kind,
      request: { requestId: crypto.randomUUID(), runId: selectedId, details: submission.details },
    };
    return begin(command) ? executeRecord(command) : false;
  }

  async function submitSignOff(): Promise<boolean> {
    if (!selectedId || !dashboard || loading || saving || pending || !online || !canManage) return false;
    const command: SignOffCommand = {
      channel: "sign-off", runId: selectedId,
      request: { requestId: crypto.randomUUID(), expectedHighWaterMark: dashboard.highWaterMark },
    };
    return begin(command) ? executeRecord(command) : false;
  }

  async function executeTarget(command: TargetCommand): Promise<{ status: "saved" } | { status: "conflict"; targets: QcTarget[] } | { status: "failed" }> {
    if (!online || writeLock.current) return { status: "failed" };
    writeLock.current = true;
    setSaving(true);
    setError(null);
    const requestGeneration = generation.current;
    try {
      const result = await saveQcTarget(command.request);
      if (requestGeneration !== generation.current) return { status: "failed" };
      resolvePending();
      setTargets(result.targets);
      if (result.outcome === "conflict") {
        if (dashboard) cacheConfirmed(dashboard, result.targets, references, nextReferenceCursor);
        setNotice(null);
        setError("This target changed before your save. The unapplied values and canonical revision are shown for review; nothing was overwritten.");
        return { status: "conflict", targets: result.targets };
      }
      if (dashboard) {
        const cacheWarning = cacheConfirmed(dashboard, result.targets, references, nextReferenceCursor);
        setError(cacheWarning);
      }
      setNotice(`${result.replayed ? "Previous request confirmed by exact retry. " : ""}Target ${result.target.targetKey} saved at revision ${result.target.revision}. Historical measurements keep their captured target.`);
      return { status: "saved" };
    } catch (cause) {
      if (requestGeneration !== generation.current) return { status: "failed" };
      const status = cause instanceof ApiError ? cause.status : 0;
      if (!(status === 0 || status === 401 || status === 403 || status === 429 || status >= 500)) resolvePending();
      if (status === 409) await refresh(true);
      setNotice(null);
      if (status === 0 || status === 429 || status >= 500) {
        setError(`${message(cause, "The target save was not confirmed.")} Retry the same request; its request ID prevents duplicate target writes.`);
      } else if (status === 401) setError("Your session expired. Sign in again, then retry the retained request.");
      else if (status === 403) setError("Your session no longer authorizes target management. Refresh your session before retrying.");
      else setError(message(cause, "The target was rejected. Review the values and submit a new request."));
      return { status: "failed" };
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  }

  async function executeReference(command: ReferenceCommand): Promise<QcReferenceResult> {
    if (!online || writeLock.current) return { status: "failed" };
    writeLock.current = true;
    setSaving(true);
    setError(null);
    const requestGeneration = generation.current;
    try {
      const result = command.channel === "reference"
        ? await publishQcReference(command.request)
        : await setQcReferenceStatus(command.referenceId, command.request);
      if (requestGeneration !== generation.current) return { status: "failed" };
      resolvePending();
      setReferences(result.references);
      setNextReferenceCursor(result.nextCursor);
      const cacheWarning = dashboard
        ? cacheConfirmed(dashboard, targets, result.references, result.nextCursor) : null;
      if (result.outcome === "conflict") {
        setNotice(null);
        setError(`${cacheWarning ? `${cacheWarning} ` : ""}This reference changed before your save. The canonical reference and revision are shown for review; nothing was overwritten.`);
        return { status: "conflict", references: result.references };
      }
      setError(cacheWarning);
      setNotice(`${result.replayed ? "Previous request confirmed by exact retry. " : ""}Reference ${result.reference.subject} saved at revision ${result.reference.revision}; status ${result.reference.status}. Historical checks keep their captured version.`);
      return { status: "saved" };
    } catch (cause) {
      if (requestGeneration !== generation.current) return { status: "failed" };
      const status = cause instanceof ApiError ? cause.status : 0;
      if (!(status === 0 || status === 401 || status === 403 || status === 429 || status >= 500)) resolvePending();
      setNotice(null);
      if (status === 0 || status === 429 || status >= 500) {
        setError(`${message(cause, "The reference change was not confirmed.")} Retry the same request; its request ID prevents duplicate reference writes.`);
      } else if (status === 401) setError("Your session expired. Sign in again, then retry the retained request.");
      else if (status === 403) setError("Your session no longer authorizes reference management. Refresh your session before retrying.");
      else setError(message(cause, "The reference was rejected. Review the values and submit a new request."));
      return { status: "failed" };
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  }

  function submitReference(request: Omit<QcReferencePublishRequest, "requestId">): Promise<QcReferenceResult> {
    if (loading || saving || pending || !online || !canManage) return Promise.resolve({ status: "failed" });
    const command: ReferenceCommand = { channel: "reference", request: { ...request, requestId: crypto.randomUUID() } };
    return begin(command) ? executeReference(command) : Promise.resolve({ status: "failed" });
  }

  function submitReferenceStatus(referenceId: string,
    request: Omit<QcReferenceStatusRequest, "requestId">): Promise<QcReferenceResult> {
    if (loading || saving || pending || !online || !canManage) return Promise.resolve({ status: "failed" });
    const command: ReferenceCommand = {
      channel: "reference-status", referenceId,
      request: { ...request, requestId: crypto.randomUUID() },
    };
    return begin(command) ? executeReference(command) : Promise.resolve({ status: "failed" });
  }

  async function loadMoreReferences() {
    if (!nextReferenceCursor || loading || saving || !online) return;
    setLoading(true);
    setError(null);
    try {
      const page = await getQcReferences(nextReferenceCursor);
      const merged = [...references, ...page.references.filter((incoming) =>
        !references.some((current) => current.referenceId === incoming.referenceId))];
      setReferences(merged);
      setNextReferenceCursor(page.nextCursor);
      if (dashboard) setError(cacheConfirmed(dashboard, targets, merged, page.nextCursor));
      setNotice(`Loaded ${page.references.length} more references.`);
    } catch (cause) {
      setError(message(cause, "More QC references could not be loaded. Retry while online."));
    } finally {
      setLoading(false);
    }
  }

  async function executePlanning(command: PlanningCommand): Promise<QcPlanningResult> {
    if (!online || writeLock.current) return { status: "failed" };
    writeLock.current = true;
    setSaving(true);
    setError(null);
    const requestGeneration = generation.current;
    try {
      const result = command.channel === "planning"
        ? await saveQcPlanningList(command.request)
        : await reviewQcPlanningItem(command.request);
      if (requestGeneration !== generation.current) return { status: "failed" };
      resolvePending();
      let cacheWarning: string | null = null;
      if (result.list) {
        const current = planningRef.current;
        if (current && current.productionDate === result.list.productionDate) {
          const lists = current.lists.some((list) => list.listId === result.list!.listId)
            ? current.lists.map((list) => list.listId === result.list!.listId ? result.list! : list)
            : [...current.lists, result.list];
          cacheWarning = confirmPlanning({ ...current, lists });
        }
      }
      if (result.outcome === "conflict") {
        setNotice(null);
        setError(`${cacheWarning ? `${cacheWarning} ` : ""}This planning list changed before your command. The canonical revision is shown for review; nothing was overwritten.`);
        return { status: "conflict", list: result.list };
      }
      setError(cacheWarning);
      setNotice(`${result.replayed ? "Previous request confirmed by exact retry. " : ""}${command.channel === "planning"
        ? `Planning list saved at revision ${result.list.revision}.`
        : `Advisory review recorded at list revision ${result.list.revision}; full history is retained.`}`);
      return { status: "saved" };
    } catch (cause) {
      if (requestGeneration !== generation.current) return { status: "failed" };
      const status = cause instanceof ApiError ? cause.status : 0;
      if (!(status === 0 || status === 401 || status === 403 || status === 429 || status >= 500)) resolvePending();
      setNotice(null);
      if (status === 0 || status === 429 || status >= 500) {
        setError(`${message(cause, "The planning change was not confirmed.")} Retry the same request; its request ID prevents duplicate planning writes.`);
      } else if (status === 401) setError("Your session expired. Sign in again, then retry the retained request.");
      else if (status === 403) setError("Your session no longer authorizes QC planning management. Refresh your session before retrying.");
      else setError(message(cause, "The planning change was rejected. Review the values and submit a new request."));
      return { status: "failed" };
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  }

  function submitPlanning(request: Omit<QcPlanningListSaveRequest, "requestId">): Promise<QcPlanningResult> {
    if (!planning || planningLoading || saving || pending || !online || !canManage) {
      return Promise.resolve({ status: "failed" });
    }
    const command: PlanningCommand = { channel: "planning", request: { ...request, requestId: crypto.randomUUID() } };
    return begin(command) ? executePlanning(command) : Promise.resolve({ status: "failed" });
  }

  function submitPlanningReview(request: Omit<QcPlanningReviewRequest, "requestId">): Promise<QcPlanningResult> {
    if (!planning || planningLoading || saving || pending || !online || !canManage) {
      return Promise.resolve({ status: "failed" });
    }
    const command: PlanningCommand = { channel: "planning-review", request: { ...request, requestId: crypto.randomUUID() } };
    return begin(command) ? executePlanning(command) : Promise.resolve({ status: "failed" });
  }

  function submitTarget(request: Omit<QcTargetSaveRequest, "requestId">) {
    if (loading || saving || pending || !online || !canManage) return Promise.resolve({ status: "failed" as const });
    const command: TargetCommand = { channel: "target", request: { ...request, requestId: crypto.randomUUID() } };
    return begin(command) ? executeTarget(command) : Promise.resolve({ status: "failed" as const });
  }

  function retryPending() {
    if (!pending || saving || !online) return;
    if (pending.channel === "target") void executeTarget(pending);
    else if (pending.channel === "reference" || pending.channel === "reference-status") void executeReference(pending);
    else if (pending.channel === "planning" || pending.channel === "planning-review") void executePlanning(pending);
    else void executeRecord(pending);
  }

  const recordDisabled = !online || loading || saving || pending !== null || !dashboard;
  const targetDisabled = !online || loading || saving || pending !== null;
  const referenceDisabled = targetDisabled;
  const planningDisabled = !online || loading || planningLoading || saving || pending !== null;
  const lots = dashboard?.records.filter((record) => record.kind === "lot").length ?? 0;
  const weights = dashboard?.records.filter((record) => record.kind === "weight-check").length ?? 0;
  const brixChecks = dashboard?.records.filter((record) => record.kind === "brix-check").length ?? 0;

  return (
    <div>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Run evidence · server confirmed</p>
          <h1>Quality control</h1>
          <p>Record run evidence, plan upcoming label/date-code review, compare literal text, verify effective components and cleaning, and retain exact-boundary QC sign-off. Every measurement retains its reviewed target snapshot.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-right text-xs text-muted-foreground sm:block">Confirmed read<br /><strong className="font-medium text-foreground">{section === "planning"
            ? planningCachedAt ? new Date(planningCachedAt).toLocaleString() : "Not yet"
            : lastConfirmed ? new Date(lastConfirmed).toLocaleString() : "Not yet"}</strong></span>
          <button type="button" className="button-secondary px-3" onClick={() => section === "planning" ? void loadPlanning() : void refresh()}
            disabled={!online || (section === "planning" ? planningLoading : loading) || !canRecord} aria-label="Refresh QC server state">
            <RefreshCw className={`h-4 w-4 ${(section === "planning" ? planningLoading : loading) ? "animate-spin" : ""}`} />Refresh
          </button>
        </div>
      </div>

      {!canRecord ? (
        <section className="panel mt-6 max-w-3xl" aria-labelledby="qc-access-heading">
          <p className="eyebrow">Restricted runtime access</p>
          <h2 id="qc-access-heading" className="mt-2 text-xl font-semibold">QC access required</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">This account does not have the record-qc capability. QC run evidence and targets were not requested. A manager can assign the reviewed QC role without changing production permissions.</p>
        </section>
      ) : (
        <>
          {error ? <div className="error-banner" role="alert">{error}</div> : null}
          {notice ? <div className="notice-banner" role="status">{notice}<button type="button" className="ml-auto underline" onClick={() => setNotice(null)}>Dismiss</button></div> : null}
          {!online ? <div className="error-banner border-amber-500/40 bg-amber-500/10 text-amber-300" role="status">Read-only offline. All QC recording, planning, reference, and target writes are disabled; reconnect before retrying an unconfirmed request.</div> : null}
          {pending ? (
            <div className="error-banner border-amber-500/40 bg-amber-500/10 text-amber-300" role="status">
              <span className="min-w-0 flex-1">One {pending.channel === "target" ? "target change"
                : pending.channel === "sign-off" ? "QC sign-off"
                  : pending.channel === "planning" ? "planning-list change"
                    : pending.channel === "planning-review" ? "planning review" : `${pending.channel} record`} has not been confirmed. Retry the exact request instead of creating another.</span>
              <button type="button" className="button-secondary" onClick={retryPending} disabled={!online || saving}>{saving ? "Confirming…" : "Retry same request"}</button>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-b border-border/70 pb-3">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="QC workspace">
              {([{ id: "run", label: "Run" }, { id: "verification", label: "Run verification" }, { id: "records", label: `Records${dashboard ? ` (${dashboard.records.length})` : ""}` }, { id: "advisory", label: "Advisory checks" }, { id: "planning", label: "Upcoming & review" }, { id: "references", label: `References (${references.length})` }, { id: "targets", label: `Targets (${targets.length})` }] as { id: Section; label: string }[]).map((item) => (
                <button key={item.id} type="button" role="tab" aria-selected={section === item.id} className={`nav-tab ${section === item.id ? "nav-tab-active" : ""}`} onClick={() => setSection(item.id)}>{item.label}</button>
              ))}
            </div>
            {(runs.length > 0 || selectedId) && section !== "targets" && section !== "references" && section !== "planning" ? (
              <label className="w-full text-xs font-medium text-muted-foreground sm:w-auto sm:min-w-72" htmlFor="qc-run-selector">QC run
                <select id="qc-run-selector" className="field mt-1.5" value={selectedId ?? ""} onChange={(event) => selectRun(event.target.value)} disabled={loading && runs.length === 0}>
                  {!selectedId ? <option value="">Select a run</option> : null}
                  {runs.map((run) => <option key={run.id} value={run.id}>{run.setupSnapshot.label} · {run.productionDate} · {run.status}</option>)}
                </select>
              </label>
            ) : null}
          </div>

          {section === "run" ? (
            dashboard ? (
              <section className="panel mt-5" aria-labelledby="qc-run-heading">
                <div className="panel-heading">
                  <div><p className="eyebrow">Immutable run context</p><h2 id="qc-run-heading" className="mt-1 text-xl font-bold">{dashboard.run.setupSnapshot.label}</h2></div>
                  <span className={`status-pill status-${dashboard.run.status}`}>{dashboard.run.status}</span>
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="metric"><dt>Production date</dt><dd>{dashboard.run.productionDate}</dd></div>
                  <div className="metric"><dt>Product</dt><dd>{dashboard.run.setupSnapshot.productCode ?? "Not specified"}</dd></div>
                  <div className="metric"><dt>Setup</dt><dd>{dashboard.run.setupSnapshot.productionSetupCode ?? "Not specified"}</dd></div>
                  <div className="metric"><dt>Target cases</dt><dd>{dashboard.run.setupSnapshot.targetCases}</dd></div>
                  <div className="metric"><dt>QC high-water mark</dt><dd className="font-mono">{dashboard.highWaterMark}</dd></div>
                  <div className="metric"><dt>Run revision</dt><dd className="font-mono">{dashboard.run.revision}</dd></div>
                </dl>
                <div className="mt-5 grid gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 sm:grid-cols-3" aria-label="Recorded QC evidence totals">
                  <div className="bg-background/70 p-4"><span className="font-mono text-2xl">{lots}</span><span className="ml-2 text-xs text-muted-foreground">separate lots</span></div>
                  <div className="bg-background/70 p-4"><span className="font-mono text-2xl">{weights}</span><span className="ml-2 text-xs text-muted-foreground">weight checks</span></div>
                  <div className="bg-background/70 p-4"><span className="font-mono text-2xl">{brixChecks}</span><span className="ml-2 text-xs text-muted-foreground">Brix checks</span></div>
                </div>
                <p className="mt-5 border-t border-border/70 pt-4 text-xs leading-5 text-muted-foreground">The high-water mark is the highest confirmed facility QC sequence linked to this run. Zero means no run evidence. It is not a count, a cadence-compliance claim, or a run-progress revision.</p>
              </section>
            ) : (
              <section className="panel mt-5"><p className="eyebrow">Current run</p><h2 className="mt-2 text-xl font-semibold">{loading ? "Reading confirmed QC state…" : runs.length === 0 && online ? "No production runs are available for QC" : "No confirmed run view available"}</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Select a facility-owned run when connected. Empty QC evidence is shown explicitly and is never treated as a pass.</p></section>
            )
          ) : null}

          {section === "verification" ? (
            dashboard ? <QcRunVerification key={dashboard.run.id} dashboard={dashboard} canManage={canManage}
              disabled={recordDisabled} onSubmit={submitVerification} onSignOff={submitSignOff} />
              : <section className="panel mt-5"><h2 className="text-lg font-semibold">Select a confirmed run</h2><p className="mt-2 text-sm text-muted-foreground">Run verification requires a facility-owned run loaded from the server or a labeled confirmed offline view. Offline views remain read-only.</p></section>
          ) : null}

          {section === "records" && dashboard ? (
            <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(22rem,0.8fr)]">
              <section className="panel min-w-0" aria-labelledby="qc-records-heading">
                <div className="panel-heading"><div><p className="eyebrow">Append-only run evidence</p><h2 id="qc-records-heading" className="mt-1 text-lg font-semibold">Ordered records</h2></div><span className="status-pill">High-water {dashboard.highWaterMark}</span></div>
                {dashboard.records.length === 0 ? (
                  <div className="mt-5 rounded-lg border border-dashed border-border p-5"><p className="text-sm font-medium">No QC checks recorded for this run.</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Record a lot, weight, or Brix observation using the adjacent form. Missing evidence is not evaluated as compliant.</p></div>
                ) : (
                  <div className="mt-5 overflow-x-auto" role="region" aria-label="QC evidence records; scroll horizontally for all columns" tabIndex={0}>
                    <table className="w-full min-w-[46rem] border-collapse text-left text-xs">
                      <caption className="sr-only">QC records for {dashboard.run.setupSnapshot.label}, ordered by facility QC sequence</caption>
                      <thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 pr-3 font-medium">Sequence</th><th className="py-2 pr-3 font-medium">Evidence</th><th className="py-2 pr-3 font-medium">Observation</th><th className="py-2 pr-3 font-medium">Evaluation</th><th className="py-2 font-medium">Recorded</th></tr></thead>
                      <tbody>
                        {dashboard.records.map((record) => (
                          <tr key={record.recordId} className="border-b border-border/50 align-top last:border-0">
                            <td className="py-3 pr-3 font-mono text-muted-foreground">{record.sequence}</td>
                            <th scope="row" className="py-3 pr-3 font-medium">{recordName(record)}</th>
                            <td className="py-3 pr-3"><span className="font-mono text-foreground">{observation(record)}</span>{"notes" in record.details && record.details.notes ? <span className="mt-1 block max-w-64 whitespace-pre-wrap text-[11px] leading-4 text-muted-foreground">{record.details.notes}</span> : null}</td>
                            <td className="py-3 pr-3"><Evaluation record={record} /></td>
                            <td className="py-3 text-muted-foreground"><time dateTime={record.recordedAt}>{new Date(record.recordedAt).toLocaleString()}</time></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              <QcRecordForms key={dashboard.run.id} runId={dashboard.run.id} targets={targets} disabled={recordDisabled} onSubmit={submitRecord} />
            </div>
          ) : null}
          {section === "records" && !dashboard ? <section className="panel mt-5"><h2 className="text-lg font-semibold">Select a confirmed run</h2><p className="mt-2 text-sm text-muted-foreground">QC records can only be entered against a facility-owned run loaded from the server or a labeled confirmed offline view.</p></section> : null}

          {section === "advisory" ? (
            dashboard ? <div className="mt-5"><QcAdvisoryChecks key={dashboard.run.id} runId={dashboard.run.id}
              records={dashboard.records} references={references} disabled={recordDisabled} onSubmit={submitAdvisory} /></div>
              : <section className="panel mt-5"><h2 className="text-lg font-semibold">Select a confirmed run</h2><p className="mt-2 text-sm text-muted-foreground">Advisory checks require a facility-owned run loaded from the server or a labeled confirmed offline view. Offline views remain read-only.</p></section>
          ) : null}

          {section === "planning" ? <div className="mt-5">
            <QcPlanningManager planning={planning} cachedAt={planningCachedAt} loading={planningLoading}
              productionDate={planningDate} canManage={canManage} disabled={planningDisabled}
              onDateChange={(date) => { if (date) setPlanningDate(date); }}
              onSave={submitPlanning} onReview={submitPlanningReview} />
          </div> : null}
          {section === "references" ? (
            <div className="mt-5">
              <QcReferenceManager references={references} canManage={canManage} disabled={referenceDisabled}
                onPublish={submitReference} onStatus={submitReferenceStatus} />
              {nextReferenceCursor ? <button type="button" className="button-secondary mt-4" onClick={() => void loadMoreReferences()}
                disabled={!online || loading || saving}>Load more references</button> : null}
            </div>
          ) : null}

          {section === "targets" ? <div className="mt-5"><QcTargetManager targets={targets} canManage={canManage} disabled={targetDisabled} onSave={submitTarget} /></div> : null}
        </>
      )}
    </div>
  );
}
