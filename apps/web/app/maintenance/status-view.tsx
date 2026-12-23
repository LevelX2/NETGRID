"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "use-intl/react";
import type { CSSProperties } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  ListFilter,
  LoaderCircle,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  aiTraceMetaRows,
  aiTraceActionRows,
  buildMaintenanceAiTraceEnablePath,
  aiTraceTitle,
  buildMaintenanceAiTraceDetailPath,
  buildMaintenanceAiTraceIndexPath,
  buildMaintenanceAiTraceNdjsonExport,
  buildMaintenanceCleanupRequest,
  buildMaintenanceMatchQuery,
  buildMaintenanceRecoveryLink,
  DEFAULT_MAINTENANCE_CLEANUP_FILTERS,
  EMPTY_MAINTENANCE_FILTERS,
  findForbiddenMaintenanceMarkers,
  formatAge,
  formatBytes,
  latestMaintenanceAiDecisionIndex,
  mergeMaintenanceAiTraceIndex,
  mergeMaintenanceAiTraceMatches,
  modeLabel,
  participantsLabel,
  safeStringList,
  statusLabel,
  type MaintenanceAiTraceDetail,
  type MaintenanceAiTraceIndexEntry,
  type MaintenanceAiTraceMatchEntry,
  type MaintenanceCleanupApplyResult,
  type MaintenanceCleanupFilters,
  type MaintenanceCleanupPolicy,
  type MaintenanceCleanupPreview,
  type MaintenanceFilters,
  type MaintenanceMatchDetail,
  type MaintenanceMatchEntry,
  type MaintenanceRecoveryAccess,
  type MaintenanceSummary,
} from "../maintenance";
import {
  MaintenanceReauthenticationDialog,
  useMaintenanceSession,
} from "../maintenance-auth-ui";
import { copyTextToClipboard } from "../../lib/clipboard";
import { formatAppDateTime } from "../../i18n/format";
import { normalizeAppLocale } from "../../i18n/locale";
import { buildMaintenanceFilterOptions } from "./maintenance-filter-options";

type StorageKey = Parameters<
  ReturnType<typeof useTranslations<"Maintenance.storage">>
>[0];

class LoadStepError extends Error {
  constructor(
    readonly key: StorageKey,
    readonly code?: string,
  ) {
    super(key);
  }
}

function checkLoadResponse(response: Response, payload: unknown) {
  if (!response.ok) {
    const code = (payload as { error?: { code?: unknown } } | null)?.error
      ?.code;
    if (typeof code === "string" && /^[a-zA-Z0-9_-]+$/.test(code))
      throw new LoadStepError("loadDiagnosis", code);
    throw new LoadStepError("loadRequestFailed", String(response.status));
  }
  if (findForbiddenMaintenanceMarkers(payload).length > 0)
    throw new LoadStepError("loadBlocked");
}

type MaintenanceLoadStepId = "summary" | "matches" | "aiTraces" | "policy";

type MaintenanceLoadStep = {
  id: MaintenanceLoadStepId;
  label: StorageKey;
  status: "pending" | "loading" | "done" | "error";
  error?: LoadStepError | undefined;
};

type OperationNotice = {
  tone: "working" | "success" | "error";
  message: StorageKey;
  values?: { count: number } | { matchId: string };
};

type CleanupPolicyDraft = {
  enabled: boolean;
  statuses: string[];
  olderThanDays: string;
  limit: string;
  includeProtected: boolean;
  vacuumAfter: boolean;
  createBackup: boolean;
};

export default function MaintenancePage() {
  const t = useTranslations("Maintenance.storage");
  const locale = normalizeAppLocale(useLocale());
  const { statusOptions, terminalOptions, modeOptions } =
    buildMaintenanceFilterOptions(locale, {
      allOption: t("allOption"),
      nonTerminalOption: t("nonTerminalOption"),
      terminalOption: t("terminalOption"),
    });
  const initialLoadSteps = (): MaintenanceLoadStep[] => [
    { id: "summary", label: "loadStepSummary", status: "pending" },
    { id: "matches", label: "loadStepMatches", status: "pending" },
    { id: "aiTraces", label: "loadStepAiTraces", status: "pending" },
    { id: "policy", label: "loadStepPolicy", status: "pending" },
  ];
  const auth = useMaintenanceSession();
  const [summary, setSummary] = useState<MaintenanceSummary | null>(null);
  const [matches, setMatches] = useState<MaintenanceMatchEntry[]>([]);
  const [detail, setDetail] = useState<MaintenanceMatchDetail | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [matchSearch, setMatchSearch] = useState("");
  const detailAnchor = useRef<HTMLElement>(null);
  const visibleMatches = useMemo(() => {
    const query = matchSearch.trim().toLocaleLowerCase(locale);
    if (!query) return matches;
    return matches.filter((match) =>
      [
        match.matchId,
        ...match.participants.map((player) => player.displayName),
      ].some((value) => value.toLocaleLowerCase(locale).includes(query)),
    );
  }, [matches, matchSearch, locale]);

  function openMatch(matchId: string) {
    setSelectedMatchId(matchId);
    window.requestAnimationFrame(() => detailAnchor.current?.focus());
  }
  const [filters, setFilters] = useState<MaintenanceFilters>(
    EMPTY_MAINTENANCE_FILTERS,
  );
  const [loading, setLoading] = useState(false);
  const [loadSteps, setLoadSteps] =
    useState<MaintenanceLoadStep[]>(initialLoadSteps);
  const [detailLoading, setDetailLoading] = useState(false);
  const [aiTraceMatches, setAiTraceMatches] = useState<
    MaintenanceAiTraceMatchEntry[]
  >([]);
  const [selectedAiTraceMatchId, setSelectedAiTraceMatchId] = useState("");
  const [aiTraceIndex, setAiTraceIndex] = useState<
    MaintenanceAiTraceIndexEntry[]
  >([]);
  const [selectedAiDecisionIndex, setSelectedAiDecisionIndex] = useState<
    number | null
  >(null);
  const [aiTraceDetail, setAiTraceDetail] =
    useState<MaintenanceAiTraceDetail | null>(null);
  const [aiTraceLoading, setAiTraceLoading] = useState(false);
  const [aiTraceEnableLoading, setAiTraceEnableLoading] = useState(false);
  const [activatedMatchId, setActivatedMatchId] = useState("");
  const [aiTraceActivationError, setAiTraceActivationError] = useState(false);
  const [aiTraceLiveFollow, setAiTraceLiveFollow] = useState(true);
  const [aiTraceFollowPaused, setAiTraceFollowPaused] = useState(false);
  const [clientHydrated, setClientHydrated] = useState(false);
  const [operationNotice, setOperationNotice] =
    useState<OperationNotice | null>(null);
  const [error, setError] = useState<StorageKey | "">("");
  const [cleanupFilters, setCleanupFilters] =
    useState<MaintenanceCleanupFilters>(DEFAULT_MAINTENANCE_CLEANUP_FILTERS);
  const [cleanupPreview, setCleanupPreview] =
    useState<MaintenanceCleanupPreview | null>(null);
  const [cleanupResult, setCleanupResult] =
    useState<MaintenanceCleanupApplyResult | null>(null);
  const [cleanupConfirmed, setCleanupConfirmed] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [recoverySide, setRecoverySide] = useState<"runner" | "corp">("runner");
  const [recoveryAccess, setRecoveryAccess] =
    useState<MaintenanceRecoveryAccess | null>(null);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [cleanupPolicy, setCleanupPolicy] =
    useState<MaintenanceCleanupPolicy | null>(null);
  const [policyDraft, setPolicyDraft] = useState<CleanupPolicyDraft>({
    enabled: false,
    statuses: [...automaticCleanupStatusValues],
    olderThanDays: "3",
    limit: "500",
    includeProtected: false,
    vacuumAfter: false,
    createBackup: false,
  });
  const [policyLoading, setPolicyLoading] = useState(false);
  const [sensitiveAction, setSensitiveAction] = useState<{
    label: (translate: typeof t) => string;
    run: () => Promise<void>;
  } | null>(null);

  const loadSummary = async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await auth.request("/api/storage/maintenance/summary", {
        signal: controller.signal,
      });
      const payload = (await response.json()) as
        MaintenanceSummary | { error?: { message?: string } };
      checkLoadResponse(response, payload);
      setSummary(payload as MaintenanceSummary);
    } catch (loadError) {
      if (controller.signal.aborted) throw new LoadStepError("summaryTimeout");
      throw loadError;
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const loadMatches = async (nextFilters = filters) => {
    const response = await auth.request(
      `/api/storage/maintenance/matches${buildMaintenanceMatchQuery(nextFilters)}`,
    );
    const payload = (await response.json()) as {
      matches?: MaintenanceMatchEntry[];
      error?: { message?: string };
    };
    checkLoadResponse(response, payload);
    const nextMatches = payload.matches ?? [];
    setMatches(nextMatches);
    setSelectedMatchId((current) =>
      current && nextMatches.some((match) => match.matchId === current)
        ? current
        : "",
    );
  };

  const loadAiTraceMatches = async (
    preserveMatch?: MaintenanceAiTraceMatchEntry,
    selectTraceMatch = true,
  ) => {
    const response = await auth.request(
      "/api/storage/maintenance/ai-decision-traces/matches",
    );
    const payload = (await response.json()) as {
      matches?: MaintenanceAiTraceMatchEntry[];
      error?: { message?: string };
    };
    checkLoadResponse(response, payload);
    const nextMatches = preserveMatch
      ? mergeMaintenanceAiTraceMatches(payload.matches ?? [], [preserveMatch])
      : (payload.matches ?? []);
    setAiTraceMatches(nextMatches);
    setSelectedAiTraceMatchId((current) => {
      if (current && nextMatches.some((match) => match.matchId === current))
        return current;
      return selectTraceMatch ? (nextMatches[0]?.matchId ?? "") : "";
    });
  };

  const enableAiTracingForSelectedMatch = async () => {
    if (!selectedMatchId) return;
    const matchId = selectedMatchId;
    setAiTraceEnableLoading(true);
    setActivatedMatchId("");
    setAiTraceActivationError(false);
    setOperationNotice({ tone: "working", message: "m001" });
    setError("");
    try {
      const response = await auth.request(
        buildMaintenanceAiTraceEnablePath(matchId),
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "detailed" }),
        },
      );
      const payload = (await response.json()) as {
        match?: MaintenanceAiTraceMatchEntry;
        error?: { message?: string };
      };
      if (!response.ok)
        throw new Error(
          payload.error?.message ?? "KI-Tracing konnte nicht aktiviert werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error(
          "KI-Trace-Aktivierung wurde wegen Redaktionsprüfung blockiert.",
        );
      if (!payload.match)
        throw new Error(
          "KI-Tracing wurde aktiviert, aber die Wartungsantwort enthielt keinen Matchstatus.",
        );
      const activatedMatch = payload.match;
      setAiTraceMatches((current) =>
        mergeMaintenanceAiTraceMatches(current, [activatedMatch]),
      );
      setSelectedAiTraceMatchId(activatedMatch.matchId);
      setActivatedMatchId(matchId);
      setOperationNotice({
        tone: "success",
        message: "tracingEnabled",
        values: { matchId },
      });
      await Promise.allSettled([
        loadAiTraceMatches(activatedMatch),
        loadAiTraceIndex(activatedMatch.matchId),
        loadMatches(filters),
        loadDetail(matchId),
      ]);
      setSelectedAiTraceMatchId(activatedMatch.matchId);
    } catch (traceError) {
      setAiTraceActivationError(true);
      setError("tracingActivationFailed");
      setOperationNotice(null);
    } finally {
      setAiTraceEnableLoading(false);
    }
  };

  const loadAiTraceIndex = async (matchId: string) => {
    if (!matchId) {
      setAiTraceIndex([]);
      setSelectedAiDecisionIndex(null);
      setAiTraceDetail(null);
      return;
    }
    const response = await auth.request(
      buildMaintenanceAiTraceIndexPath(matchId),
    );
    const payload = (await response.json()) as {
      traces?: MaintenanceAiTraceIndexEntry[];
      error?: { message?: string };
    };
    if (!response.ok)
      throw new Error(
        payload.error?.message ??
          "KI-Trace-Timeline konnte nicht geladen werden.",
      );
    const markers = findForbiddenMaintenanceMarkers(payload);
    if (markers.length > 0)
      throw new Error(
        "KI-Trace-Timeline wurde wegen Redaktionsprüfung blockiert.",
      );
    const traces = payload.traces ?? [];
    setAiTraceIndex(traces);
    setSelectedAiDecisionIndex((current) =>
      current && traces.some((trace) => trace.decisionIndex === current)
        ? current
        : (traces[0]?.decisionIndex ?? null),
    );
  };

  const pollAiTraceUpdates = async (matchId: string) => {
    if (!matchId) return;
    const afterDecisionIndex = aiTraceIndex.at(-1)?.decisionIndex;
    const response = await auth.request(
      buildMaintenanceAiTraceIndexPath(matchId, afterDecisionIndex),
    );
    const payload = (await response.json()) as {
      traces?: MaintenanceAiTraceIndexEntry[];
      error?: { message?: string };
    };
    if (!response.ok)
      throw new Error(
        payload.error?.message ??
          "KI-Trace-Live-Follow konnte nicht geladen werden.",
      );
    const markers = findForbiddenMaintenanceMarkers(payload);
    if (markers.length > 0)
      throw new Error(
        "KI-Trace-Live-Follow wurde wegen Redaktionsprüfung blockiert.",
      );
    const incoming = payload.traces ?? [];
    if (incoming.length === 0) return;
    setAiTraceIndex((current) =>
      mergeMaintenanceAiTraceIndex(current, incoming),
    );
    setSelectedAiDecisionIndex(latestMaintenanceAiDecisionIndex(incoming));
    await loadAiTraceMatches();
  };

  const loadAiTraceDetail = async (
    matchId: string,
    decisionIndex: number,
    signal: AbortSignal,
  ) => {
    const response = await auth.request(
      buildMaintenanceAiTraceDetailPath(matchId, decisionIndex),
      { cache: "no-store", signal },
    );
    const payload = (await response.json()) as
      MaintenanceAiTraceDetail | { error?: { message?: string } };
    if (!response.ok)
      throw new Error(
        "error" in payload
          ? (payload.error?.message ??
              "KI-Trace-Detail konnte nicht geladen werden.")
          : "KI-Trace-Detail konnte nicht geladen werden.",
      );
    const markers = findForbiddenMaintenanceMarkers(payload);
    if (markers.length > 0)
      throw new Error(
        "KI-Trace-Detail wurde wegen Redaktionsprüfung blockiert.",
      );
    if (!signal.aborted) setAiTraceDetail(payload as MaintenanceAiTraceDetail);
  };

  const loadDetail = async (matchId: string, isCurrent = () => true) => {
    if (!matchId) {
      setDetail(null);
      return;
    }
    const response = await auth.request(
      `/api/storage/maintenance/matches/${encodeURIComponent(matchId)}`,
    );
    const payload = (await response.json()) as
      MaintenanceMatchDetail | { error?: { message?: string } };
    if (!response.ok)
      throw new Error(
        "error" in payload
          ? (payload.error?.message ??
              "Matchdetail konnte nicht geladen werden.")
          : "Matchdetail konnte nicht geladen werden.",
      );
    const markers = findForbiddenMaintenanceMarkers(payload);
    if (markers.length > 0)
      throw new Error("Matchdetail wurde wegen Redaktionsprüfung blockiert.");
    if (!isCurrent()) return;
    const nextDetail = payload as MaintenanceMatchDetail;
    setDetail(nextDetail);
    setRecoveryAccess(null);
    setRecoverySide((current) => {
      if (
        nextDetail.participants.some(
          (participant) => participant.side === current,
        )
      )
        return current;
      const firstSide = nextDetail.participants[0]?.side;
      return firstSide === "runner" || firstSide === "corp"
        ? firstSide
        : current;
    });
  };

  const loadCleanupPolicy = async () => {
    setCleanupPolicy(null);
    const response = await auth.request(
      "/api/storage/maintenance/cleanup/policy",
    );
    const payload = (await response.json()) as
      MaintenanceCleanupPolicy | { error?: { message?: string } };
    checkLoadResponse(response, payload);
    showCleanupPolicy(payload as MaintenanceCleanupPolicy);
  };

  const showCleanupPolicy = (policy: MaintenanceCleanupPolicy) => {
    setCleanupPolicy(policy);
    setPolicyDraft({
      enabled: policy.enabled,
      statuses: policy.statuses,
      olderThanDays: String(policy.olderThanDays),
      limit: String(policy.limit ?? 500),
      includeProtected: policy.includeProtected === true,
      vacuumAfter: policy.vacuumAfter === true,
      createBackup: policy.createBackup === true,
    });
  };

  const loadCleanupPreview = async () => {
    setCleanupLoading(true);
    setOperationNotice({ tone: "working", message: "m002" });
    setCleanupResult(null);
    setCleanupConfirmed(false);
    setError("");
    try {
      const response = await auth.request(
        "/api/storage/maintenance/cleanup/preview",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(buildMaintenanceCleanupRequest(cleanupFilters)),
        },
      );
      const payload = (await response.json()) as
        MaintenanceCleanupPreview | { error?: { message?: string } };
      if (!response.ok)
        throw new Error(
          "error" in payload
            ? (payload.error?.message ??
                "Cleanup-Vorschau konnte nicht geladen werden.")
            : "Cleanup-Vorschau konnte nicht geladen werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error(
          "Cleanup-Vorschau wurde wegen Redaktionsprüfung blockiert.",
        );
      const preview = payload as MaintenanceCleanupPreview;
      setCleanupPreview(preview);
      setOperationNotice({
        tone: "success",
        message: "previewLoaded",
        values: { count: preview.matchCount },
      });
    } catch (previewError) {
      setError("m003");
      setOperationNotice(null);
    } finally {
      setCleanupLoading(false);
    }
  };

  const applyCleanup = async () => {
    if (!cleanupPreview || !cleanupConfirmed) return;
    setCleanupLoading(true);
    setOperationNotice({
      tone: "working",
      message: "deletionRunning",
      values: { count: cleanupPreview.matchCount },
    });
    setError("");
    try {
      const response = await auth.request(
        "/api/storage/maintenance/cleanup/apply",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...buildMaintenanceCleanupRequest(cleanupFilters),
            previewId: cleanupPreview.previewId,
            createBackup: cleanupFilters.createBackup,
            vacuumAfter: cleanupFilters.vacuumAfter,
          }),
        },
      );
      const payload = (await response.json()) as
        MaintenanceCleanupApplyResult | { error?: { message?: string } };
      if (!response.ok)
        throw new Error(
          "error" in payload
            ? (payload.error?.message ??
                "Cleanup konnte nicht abgeschlossen werden.")
            : "Cleanup konnte nicht abgeschlossen werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error(
          "Cleanup-Ergebnis wurde wegen Redaktionsprüfung blockiert.",
        );
      const result = payload as MaintenanceCleanupApplyResult;
      setCleanupResult(result);
      setCleanupPreview(null);
      setCleanupConfirmed(false);
      if (
        cleanupPreview.matches.some(
          (match) => match.matchId === selectedMatchId,
        )
      )
        setSelectedMatchId("");
      setOperationNotice({
        tone: "success",
        message: "deletionComplete",
        values: { count: result.deletedCount },
      });
      await refresh(undefined, "cleanup");
    } catch (applyError) {
      setError("m004");
      setOperationNotice(null);
    } finally {
      setCleanupLoading(false);
    }
  };

  const toggleCleanupStatus = (status: string) => {
    setCleanupPreview(null);
    setCleanupResult(null);
    setCleanupConfirmed(false);
    setCleanupFilters((current) => ({
      ...current,
      statuses: current.statuses.includes(status)
        ? current.statuses.filter((candidate) => candidate !== status)
        : [...current.statuses, status],
    }));
  };

  const togglePolicyStatus = (status: string) => {
    setPolicyDraft((current) => ({
      ...current,
      statuses: current.statuses.includes(status)
        ? current.statuses.filter((candidate) => candidate !== status)
        : [...current.statuses, status],
    }));
  };

  const setDetailRetentionProtection = async (protectedValue: boolean) => {
    if (!detail) return;
    setOperationNotice({
      tone: "working",
      message: protectedValue ? "m005" : "m006",
    });
    setError("");
    try {
      const response = await auth.request(
        `/api/storage/maintenance/matches/${encodeURIComponent(detail.matchId)}/retention-protection`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ protected: protectedValue }),
        },
      );
      const payload = (await response.json()) as
        MaintenanceMatchDetail | { error?: { message?: string } };
      if (!response.ok)
        throw new Error(
          "error" in payload
            ? (payload.error?.message ??
                "Löschschutz konnte nicht geändert werden.")
            : "Löschschutz konnte nicht geändert werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error("Matchdetail wurde wegen Redaktionsprüfung blockiert.");
      setDetail(payload as MaintenanceMatchDetail);
      await loadMatches(filters);
      setOperationNotice({
        tone: "success",
        message: protectedValue ? "m007" : "m008",
      });
    } catch (protectionError) {
      setError("m009");
      setOperationNotice(null);
    }
  };

  const issueRecoveryAccess = async () => {
    if (!detail) return;
    setRecoveryLoading(true);
    setOperationNotice({ tone: "working", message: "m010" });
    setRecoveryAccess(null);
    setError("");
    try {
      const response = await auth.request(
        `/api/storage/maintenance/matches/${encodeURIComponent(detail.matchId)}/recovery-access`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ side: recoverySide }),
        },
      );
      const payload = (await response.json()) as
        MaintenanceRecoveryAccess | { error?: { message?: string } };
      if (!response.ok)
        throw new Error(
          "error" in payload
            ? (payload.error?.message ??
                "Fortsetzungszugang konnte nicht erstellt werden.")
            : "Fortsetzungszugang konnte nicht erstellt werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error(
          "Fortsetzungszugang wurde wegen Redaktionsprüfung blockiert.",
        );
      await loadDetail(detail.matchId);
      await loadMatches(filters);
      setRecoveryAccess(payload as MaintenanceRecoveryAccess);
      setOperationNotice({ tone: "success", message: "m011" });
    } catch (recoveryError) {
      setError("m012");
      setOperationNotice(null);
    } finally {
      setRecoveryLoading(false);
    }
  };

  const recoveryLink = recoveryAccess
    ? buildMaintenanceRecoveryLink(
        recoveryAccess,
        typeof window === "undefined"
          ? "http://127.0.0.1:3000"
          : window.location.origin,
      )
    : "";
  const copyRecoveryLink = async () => {
    if (!recoveryLink) return;
    await copyTextToClipboard(recoveryLink);
  };

  const copyMatchId = async () => {
    if (!detail) return;
    const copied = await copyTextToClipboard(detail.matchId);
    if (copied) {
      setOperationNotice({ tone: "success", message: "m013" });
    } else {
      setError("m014");
    }
  };

  const exportAiTraceIndex = () => {
    if (!selectedAiTraceMatchId || aiTraceIndex.length === 0) return;
    const output = buildMaintenanceAiTraceNdjsonExport({
      matchId: selectedAiTraceMatchId,
      generatedAt: new Date().toISOString(),
      traces: aiTraceIndex,
    });
    const blob = new Blob([output], { type: "application/x-ndjson" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `netgrid-ai-traces-${selectedAiTraceMatchId}.ndjson`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const saveCleanupPolicy = async () => {
    setPolicyLoading(true);
    setOperationNotice({ tone: "working", message: "m015" });
    setError("");
    try {
      const response = await auth.request(
        "/api/storage/maintenance/cleanup/policy",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            enabled: policyDraft.enabled,
            statuses: policyDraft.statuses,
            olderThanDays: Number(policyDraft.olderThanDays),
            limit: Number(policyDraft.limit),
            includeProtected: policyDraft.includeProtected,
            vacuumAfter: policyDraft.vacuumAfter,
            createBackup: policyDraft.createBackup,
          }),
        },
      );
      const payload = (await response.json()) as
        MaintenanceCleanupPolicy | { error?: { message?: string } };
      if (!response.ok)
        throw new Error(
          "error" in payload
            ? (payload.error?.message ??
                "Cleanup-Policy konnte nicht gespeichert werden.")
            : "Cleanup-Policy konnte nicht gespeichert werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error(
          "Cleanup-Policy wurde wegen Redaktionsprüfung blockiert.",
        );
      showCleanupPolicy(payload as MaintenanceCleanupPolicy);
      setOperationNotice({ tone: "success", message: "m016" });
    } catch (policyError) {
      setError("m017");
      setOperationNotice(null);
    } finally {
      setPolicyLoading(false);
    }
  };

  const runCleanupPolicy = async () => {
    setPolicyLoading(true);
    setOperationNotice({ tone: "working", message: "m018" });
    setError("");
    try {
      const response = await auth.request(
        "/api/storage/maintenance/cleanup/policy/run",
        { method: "POST" },
      );
      const payload = (await response.json()) as {
        policy?: MaintenanceCleanupPolicy;
        error?: { message?: string };
      };
      if (!response.ok)
        throw new Error(
          payload.error?.message ??
            "Auto-Cleanup konnte nicht ausgeführt werden.",
        );
      const markers = findForbiddenMaintenanceMarkers(payload);
      if (markers.length > 0)
        throw new Error(
          "Auto-Cleanup-Ergebnis wurde wegen Redaktionsprüfung blockiert.",
        );
      if (payload.policy) setCleanupPolicy(payload.policy);
      setOperationNotice({ tone: "success", message: "m019" });
      await refresh(undefined, "cleanup");
    } catch (policyError) {
      setError("m020");
      setOperationNotice(null);
    } finally {
      setPolicyLoading(false);
    }
  };

  const markLoadStep = (
    id: MaintenanceLoadStepId,
    status: MaintenanceLoadStep["status"],
    error?: LoadStepError,
  ) => {
    setLoadSteps((current) =>
      current.map((step) =>
        step.id === id ? { ...step, status, error } : step,
      ),
    );
  };

  const refresh = async (
    nextFilters = filters,
    reason: "initial" | "refresh" | "filters" | "cleanup" = "refresh",
  ) => {
    setLoading(true);
    setLoadSteps((current) =>
      reason === "filters"
        ? current.map((step) =>
            step.id === "matches"
              ? { ...step, status: "pending", error: undefined }
              : step,
          )
        : initialLoadSteps(),
    );
    setOperationNotice({
      tone: "working",
      message: reason === "filters" ? "m021" : "m022",
    });
    setError("");
    try {
      let firstLoadError: unknown = null;
      await runLoadStep(
        "matches",
        () => loadMatches(nextFilters),
        (loadError) => {
          firstLoadError ??= loadError;
        },
      );
      if (reason !== "filters") {
        await runLoadStep(
          "aiTraces",
          () => loadAiTraceMatches(undefined, false),
          (loadError) => {
            firstLoadError ??= loadError;
          },
        );
        await runLoadStep(
          "policy",
          () => loadCleanupPolicy(),
          (loadError) => {
            firstLoadError ??= loadError;
          },
        );
        await runLoadStep(
          "summary",
          () => loadSummary(),
          (loadError) => {
            firstLoadError ??= loadError;
          },
        );
      }
      if (firstLoadError) {
        setError("m023");
        setOperationNotice({ tone: "error", message: "loadFailedHint" });
        return;
      }
      setOperationNotice({
        tone: "success",
        message: reason === "filters" ? "m025" : "m026",
      });
    } catch (loadError) {
      setError("m027");
      setOperationNotice(null);
    } finally {
      setLoading(false);
    }
  };

  const runLoadStep = async (
    id: MaintenanceLoadStepId,
    load: () => Promise<void>,
    onError?: (loadError: unknown) => void,
  ) => {
    markLoadStep(id, "loading");
    try {
      await load();
      markLoadStep(id, "done");
    } catch (loadError) {
      markLoadStep(
        id,
        "error",
        loadError instanceof LoadStepError
          ? loadError
          : new LoadStepError("m027"),
      );
      onError?.(loadError);
    }
  };

  useEffect(() => {
    setClientHydrated(true);
  }, []);

  useEffect(() => {
    if (auth.status === "authenticated") void refresh(filters, "initial");
  }, [auth.status]);

  useEffect(() => {
    let closed = false;
    if (auth.status !== "authenticated") return;
    if (!selectedMatchId) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    setError("");
    loadDetail(selectedMatchId, () => !closed)
      .catch((detailError) => {
        if (!closed) setError("m028");
      })
      .finally(() => {
        if (!closed) setDetailLoading(false);
      });
    return () => {
      closed = true;
    };
  }, [selectedMatchId, auth.status]);

  useEffect(() => {
    let closed = false;
    if (auth.status !== "authenticated") return;
    setAiTraceFollowPaused(false);
    setAiTraceLoading(true);
    setError("");
    loadAiTraceIndex(selectedAiTraceMatchId)
      .catch((traceError) => {
        if (!closed) setError("m029");
      })
      .finally(() => {
        if (!closed) setAiTraceLoading(false);
      });
    return () => {
      closed = true;
    };
  }, [selectedAiTraceMatchId, auth.status]);

  useEffect(() => {
    if (
      auth.status !== "authenticated" ||
      !selectedAiTraceMatchId ||
      !aiTraceLiveFollow ||
      aiTraceFollowPaused
    )
      return;
    let closed = false;
    const poll = () => {
      pollAiTraceUpdates(selectedAiTraceMatchId).catch((traceError) => {
        if (!closed) setError("m030");
      });
    };
    const timer = window.setInterval(poll, 1500);
    return () => {
      closed = true;
      window.clearInterval(timer);
    };
  }, [
    selectedAiTraceMatchId,
    aiTraceLiveFollow,
    aiTraceFollowPaused,
    aiTraceIndex,
    auth.status,
  ]);

  const activeAiDecisionIndex = aiTraceIndex.find(
    (trace) =>
      trace.matchId === selectedAiTraceMatchId &&
      trace.decisionIndex === selectedAiDecisionIndex,
  )?.decisionIndex;

  useEffect(() => {
    setAiTraceDetail(null);
    if (auth.status !== "authenticated" || activeAiDecisionIndex === undefined)
      return;
    const controller = new AbortController();
    setAiTraceLoading(true);
    setError("");
    void loadAiTraceDetail(
      selectedAiTraceMatchId,
      activeAiDecisionIndex,
      controller.signal,
    )
      .catch(() => {
        if (!controller.signal.aborted) setError("m031");
      })
      .finally(() => {
        if (!controller.signal.aborted) setAiTraceLoading(false);
      });
    return () => controller.abort();
  }, [activeAiDecisionIndex, selectedAiTraceMatchId, auth.status]);

  const statusRows = useMemo(
    () =>
      Object.entries(summary?.matchCountsByStatus ?? {}).sort(([a], [b]) =>
        a.localeCompare(b),
      ),
    [summary],
  );
  const modeRows = useMemo(
    () =>
      Object.entries(summary?.matchCountsByMode ?? {}).sort(([a], [b]) =>
        a.localeCompare(b),
      ),
    [summary],
  );
  const aiTraceMatchesById = useMemo(
    () => new Map(aiTraceMatches.map((match) => [match.matchId, match])),
    [aiTraceMatches],
  );
  const selectedAiTraceMatch = aiTraceMatches.find(
    (match) => match.matchId === selectedAiTraceMatchId,
  );
  const selectedMatchTraceEntry = aiTraceMatchesById.get(selectedMatchId);
  const selectedMatchCanEnableAiTrace = Boolean(
    detail &&
    selectedMatchId &&
    !detail.terminal &&
    detail.mode !== "human_vs_human" &&
    !selectedMatchTraceEntry,
  );
  const selectedAiTracePageHref = selectedMatchId
    ? `/maintenance/ai-traces?matchId=${encodeURIComponent(selectedMatchId)}`
    : "/maintenance/ai-traces";
  const hydratedDisabled = (disabled: boolean) =>
    clientHydrated && disabled ? true : undefined;
  const aiTraceEmptyHint = selectedMatchId
    ? selectedMatchCanEnableAiTrace
      ? t("traceHintCanEnable")
      : selectedMatchTraceEntry
        ? t("traceHintActive")
        : t("traceHintUnavailable")
    : t("traceHintSelect");

  const policyError = loadSteps.find((step) => step.id === "policy")?.error;
  const applyFilters = () => void refresh(filters, "filters");

  const queueSensitiveAction = (
    label: (translate: typeof t) => string,
    run: () => Promise<void>,
  ) => setSensitiveAction({ label, run });

  return (
    <main style={pageShell} className="maintenanceStatusPage">
      <div style={page}>
        <div style={panelHeader}>
          <h1 style={h1}>{t("statusTab")}</h1>
          <button
            type="button"
            style={button}
            onClick={() => void refresh(filters, "refresh")}
            disabled={loading}
            title={t("m036")}
          >
            {loading ? (
              <LoaderCircle size={16} aria-hidden="true" style={spinIcon} />
            ) : (
              <RefreshCcw size={16} aria-hidden="true" />
            )}
            {loading ? t("m037") : t("m036")}
          </button>
        </div>

        {sensitiveAction ? (
          <MaintenanceReauthenticationDialog
            label={sensitiveAction.label(t)}
            onCancel={() => setSensitiveAction(null)}
            onConfirm={async (password) => {
              await auth.reauthenticate(password);
              const action = sensitiveAction;
              setSensitiveAction(null);
              await action.run();
            }}
          />
        ) : null}

        <LoadStatus
          steps={loadSteps}
          active={loading}
          notice={operationNotice}
        />

        {error ? <p style={errorBox}>{t(error)}</p> : null}

        {summary ? (
          <>
            <section
              className="maintenanceStatusOverview"
              aria-label={t("operationalSummary")}
            >
              <p>
                {t("summaryAsOf", {
                  time: formatAppDateTime(summary.generatedAt, locale, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                })}{" "}
                · {summary.backendOpsVersion}
              </p>
              {loadSteps.find((step) => step.id === "summary")?.status ===
                "error" && <p role="status">{t("summaryStale")}</p>}
              <div style={grid4}>
                <Metric
                  label={t("m038")}
                  value={formatBytes(summary.database.fileSizeBytes)}
                />
                <Metric label={t("m039")} value={String(summary.matchCount)} />
                <Metric
                  label={t("m040")}
                  value={String(summary.terminalCount)}
                />
                <Metric
                  label={t("m041")}
                  value={String(summary.nonTerminalCount)}
                />
              </div>
            </section>
          </>
        ) : loading ? (
          <SkeletonDashboard />
        ) : (
          <p style={infoBox}>{t("summaryUnavailable")}</p>
        )}

        <CollapsiblePanel
          initiallyOpen
          title={t("m049")}
          icon={<ListFilter size={18} aria-hidden="true" />}
        >
          <div style={matchListBody}>
            <div style={panelHeader}>
              <p style={subtle}>
                {loading
                  ? t("m050")
                  : t("loadedCount", { count: matches.length })}{" "}
                {t("m051")}
              </p>
              <button
                type="button"
                style={button}
                onClick={applyFilters}
                disabled={loading}
                title={t("m052")}
              >
                {loading ? (
                  <LoaderCircle size={16} aria-hidden="true" style={spinIcon} />
                ) : (
                  <Eye size={16} aria-hidden="true" />
                )}
                {loading ? t("m037") : t("m053")}
              </button>
            </div>
            <div style={filtersGrid}>
              <label style={field}>
                <span>{t("matchSearch")}</span>
                <input
                  type="search"
                  value={matchSearch}
                  onChange={(event) => setMatchSearch(event.target.value)}
                  style={input}
                />
              </label>
              <Select
                label={t("m054")}
                value={filters.status}
                onChange={(status) =>
                  setFilters((current) => ({ ...current, status }))
                }
                options={statusOptions}
              />
              <Select
                label={t("m040")}
                value={filters.terminal}
                onChange={(terminal) =>
                  setFilters((current) => ({
                    ...current,
                    terminal: terminal as MaintenanceFilters["terminal"],
                  }))
                }
                options={terminalOptions}
              />
              <Select
                label={t("m055")}
                value={filters.mode}
                onChange={(mode) =>
                  setFilters((current) => ({ ...current, mode }))
                }
                options={modeOptions}
              />
              <Input
                label={t("m056")}
                value={filters.olderThanDays}
                onChange={(olderThanDays) =>
                  setFilters((current) => ({ ...current, olderThanDays }))
                }
              />
              <Input
                label={t("m057")}
                value={filters.largerThanMiB}
                onChange={(largerThanMiB) =>
                  setFilters((current) => ({ ...current, largerThanMiB }))
                }
              />
              <Input
                label={t("m058")}
                value={filters.limit}
                onChange={(limit) =>
                  setFilters((current) => ({ ...current, limit }))
                }
              />
            </div>
            <div className="maintenanceStatusMatchList">
              <table role="table" className="maintenanceStatusMatches">
                <thead role="rowgroup">
                  <tr role="row">
                    {(
                      [
                        "m059",
                        "m054",
                        "m055",
                        "m060",
                        "m061",
                        "m047",
                        "matchAction",
                      ] as const
                    ).map((key) => (
                      <th role="columnheader" scope="col" key={key}>
                        {t(key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {visibleMatches.length === 0 && (
                    <tr role="row">
                      <td role="cell" style={loadingCell} colSpan={7}>
                        {loading && matches.length === 0
                          ? t("m067")
                          : matchSearch.trim()
                            ? t("noMatchSearchResults")
                            : t("m068")}
                      </td>
                    </tr>
                  )}
                  {visibleMatches.map((match) => {
                    const trace = aiTraceMatchesById.get(match.matchId);
                    return (
                      <tr
                        role="row"
                        className="maintenanceStatusMatch"
                        key={match.matchId}
                        style={
                          selectedMatchId === match.matchId
                            ? selectedRow
                            : undefined
                        }
                      >
                        <td role="cell">
                          <code>{match.matchId}</code>
                        </td>
                        <td role="cell">
                          <span
                            className="maintenanceStatusCellLabel"
                            aria-hidden="true"
                          >
                            {t("m054")}
                          </span>
                          {statusLabel(match.status, locale)}
                          {match.retentionProtected && (
                            <small>{t("m069")}</small>
                          )}
                          {trace && (
                            <small>
                              {t("matchTraceCount", {
                                count: trace.traceCount,
                              })}
                            </small>
                          )}
                        </td>
                        <td role="cell">
                          <span
                            className="maintenanceStatusCellLabel"
                            aria-hidden="true"
                          >
                            {t("m055")}
                          </span>
                          {modeLabel(match.mode, locale)}
                        </td>
                        <td role="cell">
                          <span
                            className="maintenanceStatusCellLabel"
                            aria-hidden="true"
                          >
                            {t("m060")}
                          </span>
                          {participantsLabel(match.participants, locale)}
                        </td>
                        <td role="cell">
                          <span
                            className="maintenanceStatusCellLabel"
                            aria-hidden="true"
                          >
                            {t("m061")}
                          </span>
                          {formatAge(match.ageSeconds, locale)}
                        </td>
                        <td role="cell">
                          <span
                            className="maintenanceStatusCellLabel"
                            aria-hidden="true"
                          >
                            {t("m047")}
                          </span>
                          {formatBytes(match.sizes.approximateTotalBytes)}
                        </td>
                        <td role="cell">
                          <button
                            style={button}
                            type="button"
                            onClick={() => openMatch(match.matchId)}
                            aria-label={t("openNamedMatch", {
                              id: match.matchId,
                            })}
                            aria-controls="maintenance-status-match-detail"
                          >
                            {t("openMatch")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </CollapsiblePanel>

        <section
          id="maintenance-status-match-detail"
          ref={detailAnchor}
          tabIndex={-1}
          aria-label={t("m071")}
          hidden={!selectedMatchId}
        >
          {detailLoading && selectedMatchId ? (
            <p style={infoBox}>
              {t("m070")}
              <code>{selectedMatchId}</code>
            </p>
          ) : null}

          {detail && detail.matchId === selectedMatchId ? (
            <CollapsiblePanel
              initiallyOpen
              title={t("m071")}
              icon={<ShieldCheck size={18} aria-hidden="true" />}
            >
              <div style={panelHeader}>
                <p style={subtle}>
                  {detail.retentionProtected ? t("m072") : t("m073")}
                </p>
                <div style={buttonRow}>
                  <button
                    type="button"
                    style={button}
                    onClick={() =>
                      void setDetailRetentionProtection(
                        !detail.retentionProtected,
                      )
                    }
                    disabled={detailLoading || loading}
                  >
                    {detail.retentionProtected ? t("m074") : t("m075")}
                  </button>
                  <button
                    type="button"
                    style={button}
                    onClick={() => void copyMatchId()}
                    title={t("m076")}
                  >
                    <Copy size={16} aria-hidden="true" />
                    {t("m077")}
                  </button>
                  <code>{detail.matchId}</code>
                </div>
              </div>
              <div style={detailGrid}>
                <Metric
                  label={t("m054")}
                  value={statusLabel(detail.status, locale)}
                />
                <Metric
                  label={t("m055")}
                  value={modeLabel(detail.mode, locale)}
                />
                <Metric
                  label={t("m078")}
                  value={`${detail.stateVersion ?? "-"} / ${detail.matchVersion}`}
                />
                <Metric
                  label={t("m047")}
                  value={formatBytes(detail.sizes.approximateTotalBytes)}
                />
                <Metric label={t("m063")} value={String(detail.eventCount)} />
                <Metric
                  label={t("m064")}
                  value={String(detail.snapshotCount)}
                />
              </div>
              <MiniRows
                rows={[
                  [
                    t("m079"),
                    formatAppDateTime(detail.createdAt, locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  ],
                  [
                    t("m080"),
                    formatAppDateTime(detail.updatedAt, locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  ],
                  [t("m060"), participantsLabel(detail.participants, locale)],
                  [t("m081"), formatBytes(detail.sizes.matchRecordBytes)],
                  [t("m082"), formatBytes(detail.sizes.gameStateBytes)],
                  [t("m063"), formatBytes(detail.sizes.eventPayloadBytes)],
                  [t("m083"), formatBytes(detail.sizes.engineEventBytes)],
                  [t("m064"), formatBytes(detail.sizes.stateSnapshotBytes)],
                  [t("m084"), formatBytes(detail.sizes.deckSnapshotBytes)],
                  [t("m085"), formatBytes(detail.sizes.aiDecisionTraceBytes)],
                  [t("m086"), formatBytes(detail.sizes.pendingUndoBytes)],
                  [t("m087"), formatBytes(detail.sizes.startLobbyBytes)],
                  [
                    t("m088"),
                    detail.retentionProtected
                      ? t("retentionActive", {
                          date: detail.retentionProtectedAt
                            ? formatAppDateTime(
                                detail.retentionProtectedAt,
                                locale,
                                { dateStyle: "medium", timeStyle: "short" },
                              )
                            : "",
                        })
                      : t("m089"),
                  ],
                  [t("m090"), detail.cleanupAssessment.reason],
                ]}
              />
              <div style={recoveryBox}>
                <div style={panelHeader}>
                  <div style={headerTitle}>
                    <KeyRound size={18} aria-hidden="true" />
                    <div>
                      <h3 style={h3}>{t("m091")}</h3>
                      <p style={subtle}>{t("m092")}</p>
                    </div>
                  </div>
                  <div style={buttonRow}>
                    <select
                      value={recoverySide}
                      onChange={(event) =>
                        setRecoverySide(
                          event.target.value === "corp" ? "corp" : "runner",
                        )
                      }
                      style={input}
                      disabled={
                        recoveryLoading || detail.participants.length === 0
                      }
                    >
                      {detail.participants.map((participant) => (
                        <option key={participant.side} value={participant.side}>
                          {participant.side === "runner"
                            ? t("m093")
                            : t("m094")}{" "}
                          · {participant.displayName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      style={button}
                      onClick={() =>
                        queueSensitiveAction(
                          (t) => t("m095"),
                          issueRecoveryAccess,
                        )
                      }
                      disabled={
                        recoveryLoading ||
                        detail.terminal ||
                        detail.participants.length === 0
                      }
                    >
                      {recoveryLoading ? (
                        <LoaderCircle
                          size={16}
                          aria-hidden="true"
                          style={spinIcon}
                        />
                      ) : (
                        <KeyRound size={16} aria-hidden="true" />
                      )}
                      {recoveryLoading ? t("m079") : t("m096")}
                    </button>
                  </div>
                </div>
                {recoveryAccess ? (
                  <div style={recoveryLinkRow}>
                    <input
                      value={recoveryLink}
                      readOnly
                      style={wideInput}
                      aria-label={t("m097")}
                    />
                    <button
                      type="button"
                      style={button}
                      onClick={() => void copyRecoveryLink()}
                      title={t("m098")}
                    >
                      <Copy size={16} aria-hidden="true" />
                      {t("m099")}
                    </button>
                    <a href={recoveryLink} style={linkButton} title={t("m100")}>
                      <ExternalLink size={16} aria-hidden="true" />
                      {t("m101")}
                    </a>
                  </div>
                ) : null}
              </div>
            </CollapsiblePanel>
          ) : null}
        </section>

        {summary && (
          <CollapsiblePanel title={t("storageDiagnostics")}>
            <div className="maintenanceStatusDiagnostics">
              <section style={twoCols}>
                <CollapsiblePanel title={t("m042")}>
                  <MiniRows
                    rows={statusRows.map(([key, value]) => [
                      statusLabel(key, locale),
                      String(value),
                    ])}
                  />
                </CollapsiblePanel>
                <CollapsiblePanel title={t("m043")}>
                  <MiniRows
                    rows={modeRows.map(([key, value]) => [
                      modeLabel(key, locale),
                      String(value),
                    ])}
                  />
                </CollapsiblePanel>
              </section>

              <section style={twoCols}>
                <CollapsiblePanel title={t("m044")}>
                  <div style={tableWrap}>
                    <table style={table}>
                      <thead>
                        <tr>
                          <th style={th}>{t("m045")}</th>
                          <th style={th}>{t("m046")}</th>
                          <th style={th}>{t("m047")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.tableSizes.map((row) => (
                          <tr key={row.key}>
                            <td style={td}>{t(`tables.${row.key}`)}</td>
                            <td style={td}>{row.rowCount}</td>
                            <td style={td}>
                              {formatBytes(row.approximatePayloadBytes)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CollapsiblePanel>
                <CollapsiblePanel title={t("m048")}>
                  <MiniRows
                    rows={summary.largestMatches
                      .slice(0, 6)
                      .map((match) => [
                        match.matchId,
                        formatBytes(match.sizes.approximateTotalBytes),
                      ])}
                  />
                </CollapsiblePanel>
              </section>
            </div>
          </CollapsiblePanel>
        )}

        <CollapsiblePanel
          title={t("m102")}
          icon={<Bot size={18} aria-hidden="true" />}
        >
          <div style={panelHeader}>
            <p style={subtle}>
              {aiTraceMatches.length === 0
                ? t("m103")
                : `${aiTraceMatches.length} Matches mit aktivierter KI-Trace-Aufzeichnung.`}
              {aiTraceLiveFollow && !aiTraceFollowPaused ? t("m104") : ""}
            </p>
            <div style={buttonRow}>
              <Link
                href={selectedAiTracePageHref}
                prefetch={false}
                style={linkButton}
                title={t("m105")}
              >
                <ExternalLink size={16} aria-hidden="true" />
                {t("m106")}
              </Link>
              <button
                type="button"
                style={button}
                onClick={() => void enableAiTracingForSelectedMatch()}
                disabled={hydratedDisabled(
                  !selectedMatchCanEnableAiTrace || aiTraceEnableLoading,
                )}
                title={t("m107")}
              >
                {aiTraceEnableLoading ? (
                  <LoaderCircle size={16} aria-hidden="true" style={spinIcon} />
                ) : (
                  <Bot size={16} aria-hidden="true" />
                )}
                {aiTraceEnableLoading ? t("m108") : t("m109")}
              </button>
              <button
                type="button"
                style={button}
                onClick={() => void loadAiTraceMatches()}
                disabled={hydratedDisabled(aiTraceLoading)}
                title={t("m110")}
              >
                {aiTraceLoading ? (
                  <LoaderCircle size={16} aria-hidden="true" style={spinIcon} />
                ) : (
                  <RefreshCcw size={16} aria-hidden="true" />
                )}
                {aiTraceLoading ? t("m037") : t("m036")}
              </button>
              <button
                type="button"
                style={button}
                onClick={() => setAiTraceLiveFollow((current) => !current)}
                title={t("m111")}
              >
                <Bot size={16} aria-hidden="true" />
                {aiTraceLiveFollow ? t("m112") : t("m113")}
              </button>
              <button
                type="button"
                style={button}
                onClick={() => setAiTraceFollowPaused((current) => !current)}
                disabled={hydratedDisabled(!aiTraceLiveFollow)}
                title={t("m114")}
              >
                {aiTraceFollowPaused ? t("m115") : t("m116")}
              </button>
              <button
                type="button"
                style={button}
                onClick={() => {
                  setSelectedAiDecisionIndex(
                    latestMaintenanceAiDecisionIndex(aiTraceIndex),
                  );
                  setAiTraceFollowPaused(false);
                }}
                disabled={hydratedDisabled(aiTraceIndex.length === 0)}
                title={t("m117")}
              >
                {t("m118")}
              </button>
              <button
                type="button"
                style={button}
                onClick={exportAiTraceIndex}
                disabled={hydratedDisabled(
                  !selectedAiTraceMatchId || aiTraceIndex.length === 0,
                )}
                title={t("m119")}
              >
                <Download size={16} aria-hidden="true" />
                {t("m120")}
              </button>
            </div>
          </div>
          {activatedMatchId ? (
            <p style={successBox} role="status" aria-live="polite">
              <CheckCircle2 size={16} aria-hidden="true" />
              {t("tracingEnabled", { matchId: activatedMatchId })}
            </p>
          ) : null}
          {aiTraceActivationError ? (
            <p style={errorBox} role="alert">
              {t("tracingActivationFailed")}
            </p>
          ) : null}
          {aiTraceMatches.length === 0 ? (
            <p style={infoBox}>{aiTraceEmptyHint}</p>
          ) : null}
          {aiTraceMatches.length > 0 ? (
            <div style={twoCols}>
              <div style={cleanupBox}>
                <h3 style={h3}>{t("m121")}</h3>
                <p style={subtle}>{t("m122")}</p>
                <div style={traceList}>
                  {aiTraceMatches.map((match) => (
                    <button
                      key={match.matchId}
                      type="button"
                      style={
                        selectedAiTraceMatchId === match.matchId
                          ? traceItemSelected
                          : traceItem
                      }
                      onClick={() => setSelectedAiTraceMatchId(match.matchId)}
                    >
                      <span>
                        <code>{match.matchId}</code> ·{" "}
                        {modeLabel(match.mode, locale)}
                      </span>
                      <strong>{match.traceCount}</strong>
                      <small>
                        {match.lastTraceAt
                          ? formatAppDateTime(match.lastTraceAt, locale, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : t("traceActiveMode", { mode: match.aiTraceMode })}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
              <div style={cleanupBox}>
                <h3 style={h3}>{t("m123")}</h3>
                {selectedAiTraceMatchId && aiTraceIndex.length === 0 ? (
                  <p style={subtle}>
                    {selectedAiTraceMatch?.traceCount === 0
                      ? t("m124")
                      : t("m125")}
                  </p>
                ) : null}
                <div style={traceList}>
                  {aiTraceIndex.map((trace) => (
                    <button
                      key={trace.decisionIndex}
                      type="button"
                      style={
                        selectedAiDecisionIndex === trace.decisionIndex
                          ? traceItemSelected
                          : traceItem
                      }
                      onClick={() => {
                        setSelectedAiDecisionIndex(trace.decisionIndex);
                        if (
                          trace.decisionIndex !==
                          latestMaintenanceAiDecisionIndex(aiTraceIndex)
                        )
                          setAiTraceFollowPaused(true);
                      }}
                    >
                      <span>{aiTraceTitle(trace, locale)}</span>
                      <small>
                        {t("m126")}
                        {trace.stateVersion} ·{" "}
                        {trace.confidence === undefined
                          ? t("m127")
                          : `${Math.round(trace.confidence * 100)}%`}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          {aiTraceDetail ? <AiTraceDetailView trace={aiTraceDetail} /> : null}
        </CollapsiblePanel>

        <CollapsiblePanel
          title={t("m090")}
          icon={<Trash2 size={18} aria-hidden="true" />}
        >
          <p style={subtle}>{t("advancedCleanup")}</p>
          <div style={panelHeader}>
            <p style={subtle}>{t("m128")}</p>
            <div style={buttonRow}>
              <button
                type="button"
                style={button}
                onClick={() => void loadCleanupPreview()}
                disabled={cleanupLoading}
                title={t("m129")}
              >
                {cleanupLoading ? (
                  <LoaderCircle size={16} aria-hidden="true" style={spinIcon} />
                ) : (
                  <Eye size={16} aria-hidden="true" />
                )}
                {cleanupLoading ? t("m037") : t("m130")}
              </button>
              <button
                type="button"
                style={buttonDanger}
                onClick={() =>
                  queueSensitiveAction(
                    (t) =>
                      cleanupPreview?.statusCounts.active
                        ? t("cleanupConfirmActive", {
                            count: cleanupPreview.matchCount,
                            activeCount: cleanupPreview.statusCounts.active,
                          })
                        : t("cleanupConfirm", {
                            count: cleanupPreview?.matchCount ?? 0,
                          }),
                    applyCleanup,
                  )
                }
                disabled={
                  cleanupLoading ||
                  !cleanupPreview ||
                  cleanupPreview.matchCount === 0 ||
                  !cleanupConfirmed
                }
                title={t("m131")}
              >
                {cleanupLoading ? (
                  <LoaderCircle size={16} aria-hidden="true" style={spinIcon} />
                ) : (
                  <Trash2 size={16} aria-hidden="true" />
                )}
                {cleanupLoading ? t("m132") : t("m133")}
              </button>
            </div>
          </div>
          <div style={warningBox}>
            <AlertTriangle size={18} aria-hidden="true" />
            <p style={subtle}>{t("m134")}</p>
          </div>
          <div style={filtersGrid}>
            <Input
              label={t("m135")}
              value={cleanupFilters.olderThanMinutes}
              onChange={(olderThanMinutes) =>
                setCleanupFilters((current) => ({
                  ...current,
                  olderThanMinutes,
                }))
              }
            />
            <Input
              label={t("m058")}
              value={cleanupFilters.limit}
              onChange={(limit) =>
                setCleanupFilters((current) => ({ ...current, limit }))
              }
            />
            <label style={checkField}>
              <input
                type="checkbox"
                checked={cleanupFilters.createBackup}
                onChange={(event) =>
                  setCleanupFilters((current) => ({
                    ...current,
                    createBackup: event.target.checked,
                  }))
                }
              />
              {t("m136")}
            </label>
            <label style={checkField}>
              <input
                type="checkbox"
                checked={cleanupFilters.includeProtected}
                onChange={(event) =>
                  setCleanupFilters((current) => ({
                    ...current,
                    includeProtected: event.target.checked,
                  }))
                }
              />
              {t("m137")}
            </label>
            <label style={checkField}>
              <input
                type="checkbox"
                checked={cleanupFilters.vacuumAfter}
                onChange={(event) =>
                  setCleanupFilters((current) => ({
                    ...current,
                    vacuumAfter: event.target.checked,
                  }))
                }
              />
              {t("m138")}
            </label>
          </div>
          <div style={checkboxGrid}>
            {manualCleanupStatusValues.map((status) => (
              <label key={status} style={checkField}>
                <input
                  type="checkbox"
                  checked={cleanupFilters.statuses.includes(status)}
                  onChange={() => toggleCleanupStatus(status)}
                />
                {statusLabel(status, locale)}
              </label>
            ))}
          </div>
          {cleanupFilters.statuses.includes("active") ? (
            <div style={warningBox}>
              <AlertTriangle size={18} aria-hidden="true" />
              <p style={subtle}>{t("m139")}</p>
            </div>
          ) : null}
          {cleanupLoading ? <p style={infoBox}>{t("m140")}</p> : null}
          {cleanupPreview ? (
            <div style={cleanupBox}>
              <MiniRows
                rows={[
                  [t("m141"), cleanupPreview.previewId],
                  [t("m142"), String(cleanupPreview.matchCount)],
                  [t("m143"), formatBytes(cleanupPreview.approximateBytes)],
                  [
                    t("m144"),
                    cleanupPreview.oldestUpdatedAt
                      ? formatAppDateTime(
                          cleanupPreview.oldestUpdatedAt,
                          locale,
                          {
                            dateStyle: "medium",
                            timeStyle: "short",
                          },
                        )
                      : "-",
                  ],
                ]}
              />
              {cleanupPreview.warnings.map((warning) => (
                <p key={warning} style={warningText}>
                  {warning}
                </p>
              ))}
              <label style={checkField}>
                <input
                  type="checkbox"
                  checked={cleanupConfirmed}
                  onChange={(event) =>
                    setCleanupConfirmed(event.target.checked)
                  }
                />
                {t("m145")}
              </label>
              <div style={tableWrap}>
                <table style={table}>
                  <thead>
                    <tr>
                      <th style={th}>{t("m059")}</th>
                      <th style={th}>{t("m054")}</th>
                      <th style={th}>{t("m055")}</th>
                      <th style={th}>{t("m061")}</th>
                      <th style={th}>{t("m063")}</th>
                      <th style={th}>{t("m064")}</th>
                      <th style={th}>{t("m047")}</th>
                      <th style={th}>{t("m066")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cleanupPreview.matches.map((match) => (
                      <tr key={match.matchId}>
                        <td style={td}>
                          <code>{match.matchId}</code>
                        </td>
                        <td style={td}>{statusLabel(match.status, locale)}</td>
                        <td style={td}>{modeLabel(match.mode, locale)}</td>
                        <td style={td}>
                          {formatAge(match.ageSeconds, locale)}
                        </td>
                        <td style={td}>{match.eventCount}</td>
                        <td style={td}>{match.snapshotCount}</td>
                        <td style={td}>
                          {formatBytes(match.sizes.approximateTotalBytes)}
                        </td>
                        <td style={td}>
                          {match.retentionProtected ? t("m069") : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
          {cleanupResult ? (
            <div style={cleanupBox}>
              <MiniRows
                rows={[
                  [t("m146"), String(cleanupResult.deletedCount)],
                  [
                    t("m147"),
                    cleanupResult.backup
                      ? cleanupResult.backup.backupId
                      : t("m148"),
                  ],
                  [t("m149"), cleanupResult.integrityCheck],
                  [t("m150"), formatBytes(cleanupResult.database.beforeBytes)],
                  [
                    t("m151"),
                    formatBytes(cleanupResult.database.afterDeleteBytes),
                  ],
                  [
                    t("m152"),
                    cleanupResult.database.afterVacuumBytes === undefined
                      ? "-"
                      : formatBytes(cleanupResult.database.afterVacuumBytes),
                  ],
                ]}
              />
              {cleanupResult.backup ? (
                <p style={subtle}>
                  {t("m153")}
                  {cleanupResult.backup.backupDir}
                </p>
              ) : null}
            </div>
          ) : null}
          {cleanupPolicy ? (
            <fieldset style={cleanupBox} disabled={policyLoading}>
              <div style={panelHeader}>
                <h3 style={h3}>{t("m154")}</h3>
                <div style={buttonRow}>
                  <button
                    type="button"
                    style={button}
                    onClick={() =>
                      queueSensitiveAction((t) => t("m155"), saveCleanupPolicy)
                    }
                    disabled={policyLoading}
                  >
                    {policyLoading ? t("m156") : t("m157")}
                  </button>
                  <button
                    type="button"
                    style={button}
                    onClick={() =>
                      queueSensitiveAction((t) => t("m158"), runCleanupPolicy)
                    }
                    disabled={policyLoading}
                  >
                    {policyLoading ? t("m159") : t("m160")}
                  </button>
                </div>
              </div>
              <div style={filtersGrid}>
                <label style={checkField}>
                  <input
                    type="checkbox"
                    checked={policyDraft.enabled}
                    onChange={(event) =>
                      setPolicyDraft((current) => ({
                        ...current,
                        enabled: event.target.checked,
                      }))
                    }
                  />
                  {t("m161")}
                </label>
                <Input
                  label={t("m056")}
                  value={policyDraft.olderThanDays}
                  onChange={(olderThanDays) =>
                    setPolicyDraft((current) => ({ ...current, olderThanDays }))
                  }
                />
                <Input
                  label={t("m162")}
                  value={policyDraft.limit}
                  onChange={(limit) =>
                    setPolicyDraft((current) => ({ ...current, limit }))
                  }
                />
                <label style={checkField}>
                  <input
                    type="checkbox"
                    checked={policyDraft.createBackup}
                    onChange={(event) =>
                      setPolicyDraft((current) => ({
                        ...current,
                        createBackup: event.target.checked,
                      }))
                    }
                  />
                  {t("m163")}
                </label>
                <label style={checkField}>
                  <input
                    type="checkbox"
                    checked={policyDraft.includeProtected}
                    onChange={(event) =>
                      setPolicyDraft((current) => ({
                        ...current,
                        includeProtected: event.target.checked,
                      }))
                    }
                  />
                  {t("m164")}
                </label>
                <label style={checkField}>
                  <input
                    type="checkbox"
                    checked={policyDraft.vacuumAfter}
                    onChange={(event) =>
                      setPolicyDraft((current) => ({
                        ...current,
                        vacuumAfter: event.target.checked,
                      }))
                    }
                  />
                  {t("m165")}
                </label>
              </div>
              <div style={checkboxGrid}>
                {automaticCleanupStatusValues.map((status) => (
                  <label key={`policy-${status}`} style={checkField}>
                    <input
                      type="checkbox"
                      checked={policyDraft.statuses.includes(status)}
                      onChange={() => togglePolicyStatus(status)}
                    />
                    {statusLabel(status, locale)}
                  </label>
                ))}
              </div>
              <MiniRows
                rows={[
                  [t("m054"), cleanupPolicy.enabled ? t("m166") : t("m089")],
                  [t("m167"), `${cleanupPolicy.intervalMinutes} min`],
                  [t("m061"), `${cleanupPolicy.olderThanDays} d`],
                  [
                    t("m066"),
                    cleanupPolicy.includeProtected ? t("m168") : t("m169"),
                  ],
                  [
                    t("m147"),
                    cleanupPolicy.createBackup ? t("m166") : t("m089"),
                  ],
                  [
                    t("m170"),
                    cleanupPolicy.lastRun
                      ? formatAppDateTime(
                          cleanupPolicy.lastRun.finishedAt,
                          locale,
                          {
                            dateStyle: "medium",
                            timeStyle: "short",
                          },
                        )
                      : "-",
                  ],
                  [
                    t("m171"),
                    cleanupPolicy.lastRun
                      ? String(cleanupPolicy.lastRun.deletedCount)
                      : "-",
                  ],
                ]}
              />
            </fieldset>
          ) : (
            <p role="status">
              {t("m154")} ·{" "}
              {policyError
                ? t(policyError.key, { code: policyError.code ?? "" })
                : t("m022")}
            </p>
          )}
        </CollapsiblePanel>
      </div>
    </main>
  );
}

function LoadStatus({
  steps,
  active,
  notice,
}: {
  steps: MaintenanceLoadStep[];
  active: boolean;
  notice: OperationNotice | null;
}) {
  const t = useTranslations("Maintenance.storage");
  const hasProgress =
    active || notice || steps.some((step) => step.status !== "pending");
  if (!hasProgress) return null;
  const isWorking = active || notice?.tone === "working";
  const hasErrors = steps.some((step) => step.status === "error");
  const doneCount = steps.filter(
    (step) => step.status === "done" || step.status === "error",
  ).length;
  const progressValue =
    steps.length === 0 ? 0 : Math.round((doneCount / steps.length) * 100);
  const noticeStyle =
    hasErrors || notice?.tone === "error"
      ? errorBox
      : notice?.tone === "success"
        ? successNotice
        : workingNotice;
  return (
    <section style={loadStatusBox} aria-live="polite" aria-busy={isWorking}>
      <div style={panelHeader}>
        <div>
          <h2 style={h2}>{t("m172")}</h2>
          <p style={subtle}>
            {notice ? t(notice.message, notice.values) : t("m173")}
          </p>
        </div>
        <strong style={noticeStyle}>
          {active
            ? `${progressValue}%`
            : isWorking
              ? t("m174")
              : hasErrors
                ? t("loadIncomplete")
                : t("m175")}
        </strong>
      </div>
      <div style={progressTrack} aria-hidden="true">
        <div
          style={{
            ...progressFill,
            width: `${active ? Math.max(progressValue, 8) : isWorking ? 100 : progressValue}%`,
          }}
        />
      </div>
      <div style={loadStepGrid}>
        {steps.map((step) => (
          <span key={step.id} style={loadStep}>
            {step.status === "loading" ? (
              <LoaderCircle size={15} aria-hidden="true" style={spinIcon} />
            ) : null}
            {step.status === "done" ? (
              <CheckCircle2 size={15} aria-hidden="true" />
            ) : null}
            {step.status === "error" ? (
              <XCircle size={15} aria-hidden="true" />
            ) : null}
            {step.status === "pending" ? (
              <span style={pendingDot} aria-hidden="true" />
            ) : null}
            {t(step.label)}
            {step.error ? (
              <span role="alert">
                : {t(step.error.key, { code: step.error.code ?? "" })}
              </span>
            ) : null}
          </span>
        ))}
      </div>
    </section>
  );
}

function SkeletonDashboard() {
  return (
    <section style={grid4} aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} style={skeletonMetric}>
          <span style={skeletonLineSmall} />
          <span style={skeletonLineLarge} />
        </div>
      ))}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div style={metric}>
      <span style={metricLabel}>{label}</span>
      <strong style={metricValue}>{value}</strong>
    </div>
  );
}

function CollapsiblePanel({
  title,
  icon,
  children,
  initiallyOpen,
}: {
  title: string;
  initiallyOpen?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <details style={collapsiblePanel} open={initiallyOpen}>
      <summary style={summaryHeader}>
        <h2 style={h2}>
          {icon}
          {title}
        </h2>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div style={panelBody}>{children}</div>
    </details>
  );
}

function MiniRows({ rows }: { rows: Array<[string, string]> }) {
  const t = useTranslations("Maintenance.storage");
  return (
    <div style={miniRows}>
      {rows.length === 0 ? <span style={subtle}>{t("m176")}</span> : null}
      {rows.map(([label, value]) => (
        <div key={`${label}:${value}`} style={miniRow}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

function AiTraceDetailView({ trace }: { trace: MaintenanceAiTraceDetail }) {
  const t = useTranslations("Maintenance.storage");
  const locale = normalizeAppLocale(useLocale());
  const detail = trace.detail;
  const alternatives = recordList(detail.rankedAlternatives).slice(0, 5);
  const actionRows = aiTraceActionRows(detail, 8, locale);
  const scoreBreakdown = recordList(detail.scoreBreakdown).slice(0, 16);
  const detailSections = recordList(detail.detailSections).slice(0, 8);
  return (
    <div style={cleanupBox}>
      <div style={panelHeader}>
        <div>
          <h3 style={h3}>{aiTraceTitle(trace, locale)}</h3>
          <p style={subtle}>
            {typeof detail.summary === "string"
              ? detail.summary
              : trace.eventId}
          </p>
        </div>
        <code>{trace.decisionIndex}</code>
      </div>
      <div style={detailGrid}>
        {aiTraceMetaRows(trace, locale).map(([label, value]) => (
          <Metric key={label} label={label} value={value} />
        ))}
      </div>
      <TraceSection
        title={t("m177")}
        items={[
          ...safeStringList(detail.warnings),
          ...(detail.fallbackUsed === true ? ["fallback"] : []),
          ...(detail.timeoutUsed === true ? ["timeout"] : []),
        ]}
      />
      <TraceSection
        title={t("m178")}
        items={safeStringList(detail.visibleReasons)}
      />
      <TraceSection
        title={t("m179")}
        items={safeStringList(detail.longTermPlan)}
      />
      {actionRows.length > 0 ? (
        <details style={traceDetails} open>
          <summary>{t("m180")}</summary>
          <div style={traceCardGrid}>
            {actionRows.map((action) => (
              <div
                key={action.key}
                style={
                  action.selected ? traceActionCardSelected : traceActionCard
                }
              >
                <div style={traceActionHeader}>
                  <strong>
                    #{action.rank} · {action.label}
                  </strong>
                  <span
                    style={action.selected ? traceSelectedPill : traceMutedPill}
                  >
                    {action.selected
                      ? t("m181")
                      : action.debugSelected
                        ? t("m182")
                        : t("m183")}
                  </span>
                </div>
                <MiniRows
                  rows={[
                    [t("m184"), action.source],
                    [t("m185"), action.priority],
                    [t("m186"), action.reason],
                  ]}
                />
                {action.metrics.length > 0 ? (
                  <TraceSection
                    title={t("m187")}
                    items={action.metrics}
                    compact
                  />
                ) : null}
              </div>
            ))}
          </div>
        </details>
      ) : null}
      <details style={traceDetails} open>
        <summary>{t("m188")}</summary>
        {alternatives.length === 0 ? <p style={subtle}>{t("m189")}</p> : null}
        <div style={traceCardGrid}>
          {alternatives.map((alternative, index) => (
            <div
              key={`${String(alternative.planId ?? "alt")}-${index}`}
              style={traceCard}
            >
              <strong>
                #{String(alternative.rank ?? index + 1)} ·{" "}
                {String(
                  alternative.planKind ??
                    alternative.selectedActionType ??
                    t("m183"),
                )}
              </strong>
              <span>
                {typeof alternative.score === "number"
                  ? `Score ${alternative.score}`
                  : t("m190")}
              </span>
              <TraceSection
                title={t("m191")}
                items={safeStringList(alternative.whyNot, 4)}
                compact
              />
            </div>
          ))}
        </div>
      </details>
      <details style={traceDetails}>
        <summary>{t("m192")}</summary>
        {scoreBreakdown.length === 0 ? <p style={subtle}>{t("m193")}</p> : null}
        <MiniRows
          rows={scoreBreakdown.map((component) => [
            String(component.label ?? component.key ?? t("m194")),
            typeof component.value === "number"
              ? component.value.toFixed(2)
              : String(component.value ?? "-"),
          ])}
        />
      </details>
      {detailSections.map((section) => (
        <TraceSection
          key={String(section.id ?? section.title)}
          title={String(section.title ?? section.id ?? t("m195"))}
          items={safeStringList(section.items, 12)}
          collapsible
        />
      ))}
      <details style={traceDetails}>
        <summary>{t("m196")}</summary>
        <MiniRows
          rows={[
            [t("m197"), String(trace.decisionIndex)],
            [t("m198"), String(trace.eventId)],
            [t("m059"), trace.matchId],
            [t("m199"), trace.schemaVersion],
          ]}
        />
      </details>
    </div>
  );
}

function TraceSection({
  title,
  items,
  compact = false,
  collapsible = false,
}: {
  title: string;
  items: string[];
  compact?: boolean;
  collapsible?: boolean;
}) {
  if (items.length === 0) return null;
  const content = (
    <div style={compact ? traceChipsCompact : traceChips}>
      {items.map((item) => (
        <span key={item} style={traceChip}>
          {item}
        </span>
      ))}
    </div>
  );
  if (collapsible) {
    return (
      <details style={traceDetails}>
        <summary>{title}</summary>
        {content}
      </details>
    );
  }
  return (
    <div style={traceSection}>
      <strong>{title}</strong>
      {content}
    </div>
  );
}

function recordList(value: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is Record<string, unknown> =>
    Boolean(entry && typeof entry === "object" && !Array.isArray(entry)),
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (value: string) => void;
}) {
  return (
    <label style={field}>
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={input}
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function Input({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label style={field}>
      <span>{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="numeric"
        style={input}
      />
    </label>
  );
}

const automaticCleanupStatusValues = [
  "cancelled",
  "abandoned",
  "forfeited",
  "finished",
] as const;

const manualCleanupStatusValues = [
  "active",
  ...automaticCleanupStatusValues,
] as const;

const pageShell: CSSProperties = { color: "var(--text)" };
const page: CSSProperties = { display: "grid", gap: "1rem", minWidth: 0 };
const headerTitle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.75rem",
};
const h1: CSSProperties = { margin: 0, fontSize: "1.55rem", letterSpacing: 0 };
const h2: CSSProperties = {
  margin: 0,
  fontSize: "1rem",
  display: "flex",
  alignItems: "center",
  gap: "0.4rem",
  letterSpacing: 0,
  color: "var(--text)",
};
const h3: CSSProperties = {
  margin: 0,
  fontSize: "0.95rem",
  letterSpacing: 0,
  color: "var(--text)",
};
const subtle: CSSProperties = {
  margin: 0,
  color: "var(--muted)",
  fontSize: "0.92rem",
};
const button: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.4rem",
  border: "1px solid var(--line)",
  background: "var(--panel)",
  color: "var(--text)",
  borderRadius: 6,
  padding: "0.5rem 0.7rem",
  cursor: "pointer",
};
const buttonDanger: CSSProperties = {
  ...button,
  border: "1px solid var(--danger)",
  background: "var(--status-danger-bg)",
  color: "var(--danger)",
};
const buttonRow: CSSProperties = {
  display: "flex",
  gap: "0.5rem",
  flexWrap: "wrap",
};
const grid4: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 142px), 1fr))",
  gap: "0.75rem",
};
const twoCols: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
  gap: "0.75rem",
};
const panel: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "0.85rem",
  background: "var(--panel)",
  display: "grid",
  gap: "0.75rem",
  color: "var(--text)",
};
const collapsiblePanel: CSSProperties = {
  ...panel,
  display: "block",
  gap: 0,
  padding: 0,
  overflow: "hidden",
};
const summaryHeader: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.75rem",
  alignItems: "center",
  padding: "0.85rem",
  cursor: "pointer",
  listStyle: "none",
  background: "var(--panel-soft)",
  color: "var(--text)",
};
const panelBody: CSSProperties = { padding: "0 0.85rem 0.85rem" };
const matchListBody: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "0.75rem",
  paddingTop: "0.85rem",
};
const panelHeader: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.75rem",
  alignItems: "center",
  flexWrap: "wrap",
};
const metric: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "0.75rem",
  background: "var(--panel)",
  display: "grid",
  gap: "0.25rem",
  minWidth: 0,
  color: "var(--text)",
};
const metricLabel: CSSProperties = {
  color: "var(--muted)",
  fontSize: "0.8rem",
};
const metricValue: CSSProperties = {
  fontSize: "1.15rem",
  overflowWrap: "anywhere",
  color: "var(--text)",
};
const miniRows: CSSProperties = { display: "grid", gap: "0.35rem" };
const miniRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "1rem",
  borderBottom: "1px solid var(--line)",
  padding: "0.2rem 0",
};
const tableWrap: CSSProperties = { overflowX: "auto" };
const table: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 820,
};
const th: CSSProperties = {
  textAlign: "left",
  fontSize: "0.8rem",
  color: "var(--muted)",
  borderBottom: "1px solid var(--line)",
  padding: "0.45rem 0.5rem",
  whiteSpace: "nowrap",
};
const td: CSSProperties = {
  borderBottom: "1px solid var(--line)",
  padding: "0.45rem 0.5rem",
  verticalAlign: "top",
  fontSize: "0.86rem",
};
const selectedRow: CSSProperties = { background: "var(--primary-bg)" };
const filtersGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))",
  gap: "0.6rem",
};
const field: CSSProperties = {
  display: "grid",
  gap: "0.25rem",
  fontSize: "0.82rem",
  color: "var(--muted)",
};
const checkField: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45rem",
  fontSize: "0.86rem",
  color: "var(--text)",
  minHeight: 34,
};
const checkboxGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
  gap: "0.35rem 0.65rem",
};
const input: CSSProperties = {
  minHeight: 34,
  border: "1px solid var(--line)",
  borderRadius: 6,
  padding: "0.35rem 0.45rem",
  background: "var(--panel)",
  color: "var(--text)",
};
const wideInput: CSSProperties = { ...input, width: "100%", minWidth: 0 };
const detailGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))",
  gap: "0.6rem",
};
const errorBox: CSSProperties = {
  margin: 0,
  border: "1px solid var(--danger)",
  background: "var(--status-danger-bg)",
  color: "var(--danger)",
  borderRadius: 8,
  padding: "0.7rem",
};
const warningBox: CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  gap: "0.55rem",
  border: "1px solid var(--cue)",
  background: "var(--cue-soft)",
  borderRadius: 8,
  padding: "0.7rem",
  color: "var(--cue)",
};
const warningText: CSSProperties = {
  margin: 0,
  color: "var(--cue)",
  fontSize: "0.86rem",
};
const infoBox: CSSProperties = {
  margin: 0,
  border: "1px solid var(--line)",
  background: "var(--panel-soft)",
  color: "var(--primary-text)",
  borderRadius: 8,
  padding: "0.7rem",
  fontSize: "0.9rem",
};
const successBox: CSSProperties = {
  margin: 0,
  border: "1px solid var(--ok)",
  background: "var(--status-ok-bg)",
  color: "var(--ok)",
  borderRadius: 8,
  padding: "0.7rem",
  fontSize: "0.9rem",
  display: "flex",
  alignItems: "center",
  gap: "0.45rem",
};
const loadStatusBox: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "0.85rem",
  background: "var(--panel-soft)",
  display: "grid",
  gap: "0.65rem",
  color: "var(--text)",
};
const progressTrack: CSSProperties = {
  height: 8,
  borderRadius: 999,
  overflow: "hidden",
  background: "var(--panel-soft)",
};
const progressFill: CSSProperties = {
  height: "100%",
  borderRadius: 999,
  background: "var(--primary-bg)",
  transition: "width 180ms ease",
};
const loadStepGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
  gap: "0.45rem",
};
const loadStep: CSSProperties = {
  minHeight: 30,
  display: "inline-flex",
  alignItems: "center",
  gap: "0.4rem",
  border: "1px solid var(--line)",
  borderRadius: 6,
  background: "var(--panel)",
  padding: "0.35rem 0.5rem",
  color: "var(--text)",
  fontSize: "0.86rem",
};
const pendingDot: CSSProperties = {
  width: 9,
  height: 9,
  borderRadius: 999,
  border: "1px solid var(--line)",
  background: "var(--panel)",
};
const workingNotice: CSSProperties = {
  color: "var(--primary-text)",
  fontSize: "0.86rem",
};
const successNotice: CSSProperties = {
  color: "var(--ok)",
  fontSize: "0.86rem",
};
const spinIcon: CSSProperties = { flex: "0 0 auto" };
const loadingCell: CSSProperties = {
  ...td,
  color: "var(--muted)",
  textAlign: "center",
  padding: "1rem",
  verticalAlign: "middle",
};
const skeletonMetric: CSSProperties = { ...metric, minHeight: 82 };
const skeletonLineSmall: CSSProperties = {
  display: "block",
  width: "42%",
  height: 10,
  borderRadius: 999,
  background: "var(--panel-soft)",
};
const skeletonLineLarge: CSSProperties = {
  display: "block",
  width: "68%",
  height: 24,
  borderRadius: 6,
  background: "var(--panel-soft)",
};
const cleanupBox: CSSProperties = {
  display: "grid",
  gap: "0.55rem",
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "0.75rem",
  background: "var(--panel-soft)",
};
const traceList: CSSProperties = {
  display: "grid",
  gap: "0.45rem",
  maxHeight: 340,
  overflowY: "auto",
};
const traceItem: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto",
  gap: "0.2rem 0.75rem",
  textAlign: "left",
  border: "1px solid var(--line)",
  background: "var(--panel)",
  color: "var(--text)",
  borderRadius: 6,
  padding: "0.55rem",
  cursor: "pointer",
};
const traceItemSelected: CSSProperties = {
  ...traceItem,
  border: "1px solid var(--primary-bg)",
  background: "var(--primary-bg)",
};
const traceDetails: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 6,
  padding: "0.55rem",
  background: "var(--panel)",
};
const traceSection: CSSProperties = { display: "grid", gap: "0.35rem" };
const traceChips: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.35rem",
};
const traceChipsCompact: CSSProperties = { ...traceChips, gap: "0.25rem" };
const traceChip: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 999,
  padding: "0.15rem 0.45rem",
  background: "var(--panel-soft)",
  fontSize: "0.78rem",
  color: "var(--text)",
};
const traceCardGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
  gap: "0.5rem",
  marginTop: "0.5rem",
};
const traceCard: CSSProperties = {
  display: "grid",
  gap: "0.35rem",
  border: "1px solid var(--line)",
  borderRadius: 6,
  padding: "0.55rem",
  background: "var(--panel-soft)",
};
const traceActionCard: CSSProperties = { ...traceCard, minWidth: 0 };
const traceActionCardSelected: CSSProperties = {
  ...traceActionCard,
  border: "1px solid var(--primary-bg)",
  background: "var(--primary-bg)",
};
const traceActionHeader: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "0.5rem",
  minWidth: 0,
};
const traceSelectedPill: CSSProperties = {
  border: "1px solid var(--primary-bg)",
  borderRadius: 999,
  padding: "0.1rem 0.45rem",
  background: "var(--primary-bg)",
  color: "var(--primary-text)",
  fontSize: "0.74rem",
  fontWeight: 700,
};
const traceMutedPill: CSSProperties = {
  ...traceSelectedPill,
  border: "1px solid var(--line)",
  background: "var(--panel-soft)",
  color: "var(--muted)",
};
const recoveryBox: CSSProperties = { ...cleanupBox, marginTop: "0.75rem" };
const recoveryLinkRow: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(280px, 1fr) auto auto",
  gap: "0.5rem",
  alignItems: "center",
};
const linkButton: CSSProperties = { ...button, textDecoration: "none" };
