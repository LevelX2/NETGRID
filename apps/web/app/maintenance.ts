import type { MatchEventId } from "@netgrid/shared";
import type { AppLocale } from "../i18n/locale";
import { validateServerOrigin } from "../lib/server-endpoint";

export type MaintenanceParticipant = {
  side: "runner" | "corp";
  displayName: string;
  connected: boolean;
  lastSeenAt: string;
};

export type MaintenanceMatchSizes = {
  matchRecordBytes: number;
  gameStateBytes: number;
  eventPayloadBytes: number;
  engineEventBytes: number;
  stateSnapshotBytes: number;
  deckSnapshotBytes: number;
  aiDecisionTraceBytes: number;
  pendingUndoBytes: number;
  startLobbyBytes: number;
  approximateTotalBytes: number;
};

export type MaintenanceMatchEntry = {
  matchId: string;
  status: string;
  terminal: boolean;
  mode: string;
  retentionProtected: boolean;
  retentionProtectedAt?: string;
  matchVersion: number;
  stateVersion?: number;
  stateHash?: string;
  createdAt: string;
  updatedAt: string;
  ageSeconds: number;
  participants: MaintenanceParticipant[];
  eventCount: number;
  snapshotCount: number;
  sizes: MaintenanceMatchSizes;
};

export type MaintenanceTableSize = {
  key: keyof typeof import("../messages/maintenance/de.json").storage.tables;
  label: string;
  rowCount: number;
  approximatePayloadBytes: number;
};

export type MaintenanceSummary = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  database: {
    fileName: string;
    fileSizeBytes: number;
    pageSize: number;
    pageCount: number;
    freelistCount: number;
  };
  schemaVersion: number;
  storageFormat: string;
  matchCount: number;
  terminalCount: number;
  nonTerminalCount: number;
  matchCountsByStatus: Record<string, number>;
  matchCountsByMode: Record<string, number>;
  oldestMatchCreatedAt?: string;
  newestMatchUpdatedAt?: string;
  tableSizes: MaintenanceTableSize[];
  largestMatches: MaintenanceMatchEntry[];
};

export type MaintenanceMatchDetail = MaintenanceMatchEntry & {
  tableRows: {
    events: number;
    stateSnapshots: number;
    actionReceipts: number;
    undoSnapshots: number;
    pendingUndo: number;
    startLobbies: number;
    deckSnapshotsRedacted: number;
    aiDecisionTraces?: number;
  };
  cleanupAssessment: {
    eligibleInReadOnlySlice: false;
    recommendation: "not_active";
    reason: string;
  };
};

export type MaintenanceAiTraceMatchEntry = {
  matchId: string;
  status: string;
  mode: string;
  aiTraceMode: "summary" | "detailed";
  traceCount: number;
  createdAt: string;
  updatedAt: string;
  firstTraceAt?: string;
  lastTraceAt?: string;
};

export type MaintenanceAiTraceIndexEntry = {
  matchId: string;
  eventId: import("@netgrid/shared").MatchEventId;
  stateVersion: number;
  matchVersion: number;
  side: "runner" | "corp";
  turn: number;
  decisionIndex: number;
  selectedActionId?: string;
  selectedActionType?: string;
  planKind?: string;
  score?: number;
  confidence?: number;
  createdAt: string;
  schemaVersion: string;
  meta: Record<string, unknown>;
};

export type MaintenanceAiTraceDetail = MaintenanceAiTraceIndexEntry & {
  detail: Record<string, unknown>;
};

export type AiDecisionDebugTrace = Omit<MaintenanceAiTraceDetail, "eventId"> & {
  eventId?: MatchEventId;
};

export type MaintenanceAiTraceActionRow = {
  key: string;
  actionId: string;
  actionType: string;
  rank: number;
  label: string;
  selected: boolean;
  debugSelected: boolean;
  excluded: boolean;
  source: string;
  score?: string;
  priority: string;
  metrics: string[];
  scoreRows: Array<[string, string]>;
  reason: string;
};

export type MaintenanceRecoveryAccess = {
  matchId: string;
  side: "runner" | "corp";
  access: string;
  displayName: string;
  webSocketUrl: string;
  matchStatus: string;
  matchVersion: number;
  issuedAt: string;
};

export type MaintenanceCleanupFilters = {
  statuses: string[];
  olderThanMinutes: string;
  limit: string;
  vacuumAfter: boolean;
  createBackup: boolean;
  includeProtected: boolean;
};

export type MaintenanceCleanupRequest = {
  statuses: string[];
  olderThanMinutes: number;
  limit: number;
  includeProtected: boolean;
};

export type MaintenanceCleanupPolicy = {
  backendOpsVersion: "Backend 0.5";
  enabled: boolean;
  statuses: string[];
  olderThanDays: number;
  limit?: number;
  includeProtected?: boolean;
  vacuumAfter?: boolean;
  createBackup?: boolean;
  intervalMinutes: 60;
  updatedAt?: string;
  lastRun?: {
    startedAt: string;
    finishedAt: string;
    matchedCount: number;
    deletedCount: number;
    approximateBytes: number;
    backupCreated: boolean;
    backupId?: string;
    skippedReason?: string;
    errorCode?: string;
  };
};

export type MaintenanceCleanupPreview = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  previewId: string;
  filters: MaintenanceCleanupRequest;
  matchCount: number;
  statusCounts: Record<string, number>;
  approximateBytes: number;
  oldestUpdatedAt?: string;
  newestUpdatedAt?: string;
  matches: MaintenanceMatchEntry[];
  warnings: string[];
};

export type MaintenanceCleanupApplyResult = {
  backendOpsVersion: "Backend 0.5";
  generatedAt: string;
  previewId: string;
  filters: MaintenanceCleanupRequest;
  deletedCount: number;
  deletedMatchIds: string[];
  approximateBytes: number;
  backup?: {
    backupDir: string;
    backupId: string;
    createdAt: string;
  };
  backupCreated: boolean;
  integrityCheck: "ok";
  vacuum: {
    requested: boolean;
    performed: boolean;
  };
  database: {
    beforeBytes: number;
    afterDeleteBytes: number;
    afterVacuumBytes?: number;
  };
};

export type MaintenanceFilters = {
  status: string;
  terminal: "all" | "true" | "false";
  mode: string;
  olderThanDays: string;
  largerThanMiB: string;
  limit: string;
};

export const EMPTY_MAINTENANCE_FILTERS: MaintenanceFilters = {
  status: "",
  terminal: "all",
  mode: "",
  olderThanDays: "",
  largerThanMiB: "",
  limit: "50",
};

export const DEFAULT_MAINTENANCE_CLEANUP_FILTERS: MaintenanceCleanupFilters = {
  statuses: ["abandoned"],
  olderThanMinutes: "60",
  limit: "100",
  vacuumAfter: false,
  createBackup: false,
  includeProtected: false,
};

export function resolveMaintenanceServerHttp(
  configuredServerHttp: string,
  pageHostname?: string,
): string {
  const configured = validateServerOrigin(configuredServerHttp);
  const hostname = pageHostname?.toLowerCase();
  if (
    hostname === "127.0.0.1" ||
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname === "[::1]"
  ) {
    const localServerUrl = new URL(configured);
    localServerUrl.hostname = "127.0.0.1";
    return localServerUrl.origin;
  }
  return configured;
}

const SENSITIVE_MARKERS = [
  /sessionToken/i,
  /reconnectToken/i,
  /joinToken/i,
  /tokenHash/i,
  /cardInstances/i,
  /aiPrivateHandPreview/i,
  /ai-private-hand-preview/i,
  /privatePayload/i,
  /privateDeckSnapshots/i,
  /decklist/i,
  /fullState/i,
  /game_state_json/i,
  /AIInput/i,
  /DecisionDebug/i,
  /decisionDebug/i,
  /C:\\Users/i,
];

export function buildMaintenanceMatchQuery(
  filters: MaintenanceFilters,
): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.terminal !== "all") params.set("terminal", filters.terminal);
  if (filters.mode) params.set("mode", filters.mode);
  const olderThanDays = Number(filters.olderThanDays);
  if (Number.isFinite(olderThanDays) && olderThanDays > 0)
    params.set("olderThanDays", String(Math.floor(olderThanDays)));
  const largerThanMiB = Number(filters.largerThanMiB);
  if (Number.isFinite(largerThanMiB) && largerThanMiB > 0)
    params.set(
      "largerThanBytes",
      String(Math.floor(largerThanMiB * 1024 * 1024)),
    );
  const limitText = filters.limit.trim();
  if (limitText === "") {
    params.set("limit", "all");
  } else {
    const limit = Number(limitText);
    if (Number.isFinite(limit) && limit > 0)
      params.set("limit", String(Math.floor(limit)));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function buildMaintenanceCleanupRequest(
  filters: MaintenanceCleanupFilters,
): MaintenanceCleanupRequest {
  const olderThanMinutes = Number(filters.olderThanMinutes);
  const limit = Number(filters.limit);
  return {
    statuses: [...new Set(filters.statuses)].filter(Boolean),
    olderThanMinutes:
      Number.isFinite(olderThanMinutes) && olderThanMinutes > 0
        ? Math.floor(olderThanMinutes)
        : 60,
    limit:
      Number.isFinite(limit) && limit > 0
        ? Math.min(500, Math.floor(limit))
        : 100,
    includeProtected: filters.includeProtected,
  };
}

export function buildMaintenanceRecoveryLink(
  access: Pick<MaintenanceRecoveryAccess, "matchId" | "side" | "access">,
  webOrigin: string,
): string {
  const url = new URL("/", webOrigin);
  url.searchParams.set("matchId", access.matchId);
  url.searchParams.set("side", access.side);
  url.searchParams.set("reconnectToken", access.access);
  url.searchParams.set("recovery", "1");
  return url.toString();
}

export function buildMaintenanceAiTraceIndexPath(
  matchId: string,
  afterDecisionIndex?: number,
): string {
  const path = `/api/storage/maintenance/ai-decision-traces/matches/${encodeURIComponent(matchId)}`;
  if (afterDecisionIndex === undefined || !Number.isFinite(afterDecisionIndex))
    return path;
  return `${path}?afterDecisionIndex=${Math.max(0, Math.floor(afterDecisionIndex))}`;
}

export function buildMaintenanceAiTraceEnablePath(matchId: string): string {
  return `/api/storage/maintenance/ai-decision-traces/matches/${encodeURIComponent(matchId)}/enable`;
}

export function buildMaintenanceAiTraceDetailPath(
  matchId: string,
  decisionIndex: number,
): string {
  return `${buildMaintenanceAiTraceIndexPath(matchId)}/decisions/${decisionIndex}`;
}

export function mergeMaintenanceAiTraceIndex(
  current: MaintenanceAiTraceIndexEntry[],
  incoming: MaintenanceAiTraceIndexEntry[],
): MaintenanceAiTraceIndexEntry[] {
  const byIndex = new Map<number, MaintenanceAiTraceIndexEntry>();
  for (const trace of current) byIndex.set(trace.decisionIndex, trace);
  for (const trace of incoming) byIndex.set(trace.decisionIndex, trace);
  return Array.from(byIndex.values()).sort(
    (left, right) => left.decisionIndex - right.decisionIndex,
  );
}

export function mergeMaintenanceAiTraceMatches(
  current: MaintenanceAiTraceMatchEntry[],
  incoming: MaintenanceAiTraceMatchEntry[],
): MaintenanceAiTraceMatchEntry[] {
  const byId = new Map<string, MaintenanceAiTraceMatchEntry>();
  for (const match of current) byId.set(match.matchId, match);
  for (const match of incoming) byId.set(match.matchId, match);
  return Array.from(byId.values()).sort((left, right) => {
    const leftDate = Date.parse(
      left.lastTraceAt ?? left.updatedAt ?? left.createdAt,
    );
    const rightDate = Date.parse(
      right.lastTraceAt ?? right.updatedAt ?? right.createdAt,
    );
    return rightDate - leftDate || left.matchId.localeCompare(right.matchId);
  });
}

export function latestMaintenanceAiDecisionIndex(
  traces: MaintenanceAiTraceIndexEntry[],
): number | null {
  return traces.at(-1)?.decisionIndex ?? null;
}

export function buildMaintenanceAiTraceNdjsonExport(input: {
  matchId: string;
  generatedAt: string;
  traces: MaintenanceAiTraceIndexEntry[];
}): string {
  const payload = {
    exportKind: "netgrid-ai-decision-trace-index-export-v2",
    redaction: "maintenance-redacted-index-projection",
    matchId: input.matchId,
    generatedAt: input.generatedAt,
    traceCount: input.traces.length,
  };
  const lines = [payload, ...input.traces].map((entry) =>
    JSON.stringify(entry),
  );
  const output = `${lines.join("\n")}\n`;
  const markers = findForbiddenMaintenanceMarkers(output);
  if (markers.length > 0) throw new Error("ai_trace_export_redaction_failed");
  return output;
}

export function aiTraceTitle(
  trace: Pick<
    MaintenanceAiTraceIndexEntry,
    "decisionIndex" | "side" | "planKind" | "selectedActionType"
  >,
  locale: AppLocale = "de",
): string {
  const side =
    trace.side === "runner"
      ? "Runner"
      : locale === "fr"
        ? "Corpo"
        : locale === "en"
          ? "Corp"
          : "Korp";
  const action =
    trace.selectedActionType ??
    localeText(locale, "Entscheidung", "Decision", "Décision");
  const plan =
    trace.planKind && trace.planKind !== action
      ? ` · ${aiTracePlanLabel(trace.planKind, locale)}`
      : "";
  return `#${trace.decisionIndex} ${side} · ${action}${plan}`;
}

const tracePlans: Record<string, [string, string, string]> = {
  access_trash_steal: [
    "Zugriff / Trash / Steal",
    "Access / trash / steal",
    "Accès / destruction / vol",
  ],
  basic_economy_draw: [
    "Credits / Karten ziehen",
    "Gain credits / draw cards",
    "Gagner des crédits / piocher",
  ],
  basic_install: [
    "Installieren / Aufbau",
    "Install / develop",
    "Installer / développer",
  ],
  board_safety: ["Board-Sicherheit", "Board safety", "Sécuriser le plateau"],
  choice_resolution: [
    "Auswahl auflösen",
    "Resolve a choice",
    "Résoudre un choix",
  ],
  coverage_search: [
    "Coverage-Suche",
    "Find coverage",
    "Chercher une couverture",
  ],
  encounter_survival: [
    "ICE-Begegnung überstehen",
    "Survive an ICE encounter",
    "Survivre à une rencontre avec une glace",
  ],
  end_turn: ["Zug beenden", "End turn", "Terminer le tour"],
  mandatory_draw: [
    "Pflichtkarte ziehen",
    "Mandatory draw",
    "Pioche obligatoire",
  ],
  remote_contest: [
    "Remote angreifen",
    "Attack a remote server",
    "Attaquer un serveur distant",
  ],
  "runner.obtain_breaker_coverage": [
    "Breaker-Abdeckung vorbereiten",
    "Prepare breaker coverage",
    "Préparer les brise-glaces",
  ],
  "runner.contest_remote": [
    "Remote-Run prüfen",
    "Consider a remote run",
    "Évaluer un piratage de serveur distant",
  ],
  "runner.opportunistic_central_run": [
    "Zentralserver-Run prüfen",
    "Consider a central server run",
    "Évaluer un piratage de serveur central",
  ],
  "runner.clear_tags_or_survive": [
    "Tags entfernen / überleben",
    "Remove tags / survive",
    "Retirer des tags / survivre",
  ],
  "runner.convert_success_window": [
    "Run-Erfolg nutzen",
    "Capitalize on a successful run",
    "Exploiter un piratage réussi",
  ],
  "runner.develop_hand_card": [
    "Handkarte entwickeln",
    "Develop a card from hand",
    "Développer une carte de la main",
  ],
  "runner.play_best_hand_card": [
    "Beste Handkarte spielen",
    "Play the best card in hand",
    "Jouer la meilleure carte en main",
  ],
  "runner.build_credit_base": [
    "Credit-Basis aufbauen",
    "Build a credit base",
    "Constituer une base de crédits",
  ],
  "runner.build_credit_bank": [
    "Credit-Bank aufbauen",
    "Build a credit reserve",
    "Constituer une réserve de crédits",
  ],
  "runner.cash_out_credit_bank": [
    "Credit-Bank auszahlen",
    "Collect stored credits",
    "Récupérer les crédits en réserve",
  ],
  "runner.shell_traders_pipeline": [
    "The Shell Traders vorbereiten",
    "Prepare The Shell Traders",
    "Préparer The Shell Traders",
  ],
  "corp.create_score_window": [
    "Score-Fenster schaffen",
    "Create a scoring opportunity",
    "Créer une occasion de marquer",
  ],
  "corp.build_credit_bank": [
    "Credit-Bank aufbauen",
    "Build a credit reserve",
    "Constituer une réserve de crédits",
  ],
  "corp.hand_and_agenda_management": [
    "Hand und Agenden verwalten",
    "Manage hand and agendas",
    "Gérer la main et les projets",
  ],
  "corp.rez_defense": [
    "Verteidigung rezzen",
    "Rez defenses",
    "Activer les défenses",
  ],
  simple_hq_or_rnd_pressure: [
    "HQ/F&E-Druck",
    "Pressure HQ / R&D",
    "Faire pression sur le QG ou la R&D",
  ],
  simple_rez: ["ICE rezzen", "Rez ICE", "Activer une glace"],
  simple_run_choice: [
    "Run fortsetzen",
    "Continue the run",
    "Poursuivre le piratage",
  ],
  simple_score_advance: [
    "Agenda punkten/advancen",
    "Score or advance an agenda",
    "Marquer ou avancer un projet",
  ],
  setup_card_search: [
    "Suchkarte vorbereiten",
    "Prepare a search card",
    "Préparer une carte de recherche",
  ],
  tag_removal: ["Tags entfernen", "Remove tags", "Retirer des tags"],
};

export function aiTracePlanLabel(
  value: string,
  locale: AppLocale = "de",
): string {
  const labels = Object.hasOwn(tracePlans, value)
    ? tracePlans[value]
    : undefined;
  return labels ? localeText(locale, ...labels) : value;
}

export function aiTraceMetaRows(
  trace: AiDecisionDebugTrace | MaintenanceAiTraceIndexEntry,
  locale: AppLocale = "de",
): Array<[string, string]> {
  const detail = "detail" in trace ? trace.detail : trace.meta;
  const debugSelectedActionType =
    typeof detail.debugSelectedActionType === "string"
      ? detail.debugSelectedActionType
      : undefined;
  const debugSelectionMatchesApplied =
    typeof detail.debugSelectionMatchesApplied === "boolean"
      ? detail.debugSelectionMatchesApplied
      : undefined;
  return [
    [
      localeText(locale, "Entscheidung", "Decision", "Décision"),
      String(trace.decisionIndex),
    ],
    [
      localeText(locale, "Seite", "Side", "Côté"),
      trace.side === "runner"
        ? "Runner"
        : localeText(locale, "Korp", "Corp", "Corpo"),
    ],
    ["State", String(trace.stateVersion)],
    [
      localeText(locale, "Match-Version", "Match version", "Version du match"),
      String(trace.matchVersion),
    ],
    [
      localeText(locale, "Ausgeführt", "Executed", "Exécutée"),
      trace.selectedActionType ?? "-",
    ],
    ...(debugSelectedActionType
      ? [
          [
            localeText(
              locale,
              "Debug-Auswahl",
              "Debug selection",
              "Sélection de débogage",
            ),
            debugSelectedActionType,
          ] as [string, string],
        ]
      : []),
    ...(debugSelectionMatchesApplied === false
      ? [
          [
            localeText(
              locale,
              "Debug-Kopplung",
              "Debug binding",
              "Liaison de débogage",
            ),
            localeText(locale, "abweichend", "different", "différente"),
          ] as [string, string],
        ]
      : []),
    [
      localeText(locale, "Plan", "Plan", "Plan"),
      trace.planKind ? aiTracePlanLabel(trace.planKind, locale) : "-",
    ],
    ["Score", typeof trace.score === "number" ? trace.score.toFixed(2) : "-"],
    [
      localeText(locale, "Vertrauen", "Confidence", "Confiance"),
      typeof trace.confidence === "number"
        ? `${Math.round(trace.confidence * 100)}%`
        : "-",
    ],
  ];
}

export function aiTraceActionRows(
  detail: Record<string, unknown>,
  limit = 8,
  locale: AppLocale = "de",
): MaintenanceAiTraceActionRow[] {
  const alternatives = Array.isArray(detail.actionAlternatives)
    ? detail.actionAlternatives
    : [];
  const appliedActionId =
    typeof detail.selectedActionId === "string" ? detail.selectedActionId : "";
  const trustDebugSelected =
    appliedActionId.length === 0 &&
    detail.debugSelectionMatchesApplied !== false;
  return alternatives
    .slice(0, Math.max(0, limit))
    .map((entry, index): MaintenanceAiTraceActionRow | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const action = entry as Record<string, unknown>;
      const rank =
        typeof action.rank === "number" && Number.isFinite(action.rank)
          ? Math.max(1, Math.round(action.rank))
          : index + 1;
      const actionId =
        typeof action.actionId === "string"
          ? action.actionId
          : `action-${rank}`;
      const actionType =
        typeof action.actionType === "string" ? action.actionType : "Aktion";
      const economy =
        action.economy &&
        typeof action.economy === "object" &&
        !Array.isArray(action.economy)
          ? (action.economy as Record<string, unknown>)
          : undefined;
      const sourceTitle =
        typeof action.sourceTitle === "string" ? action.sourceTitle : "";
      const rawLabel =
        typeof action.label === "string" ? action.label : actionType;
      const debugSelected = action.selected === true;
      const excluded = action.excluded === true;
      const selected =
        appliedActionId.length > 0
          ? actionId === appliedActionId
          : trustDebugSelected && debugSelected;
      const debugOnlySelection = debugSelected && !selected;
      return {
        key: `${rank}:${actionId}`,
        actionId,
        actionType,
        rank,
        label: aiTraceActionLabel(
          rawLabel,
          actionType,
          sourceTitle,
          economy,
          locale,
        ),
        selected,
        debugSelected,
        excluded,
        source:
          sourceTitle ||
          (typeof action.source === "string" ? action.source : "-"),
        ...(typeof action.score === "number" && Number.isFinite(action.score)
          ? { score: action.score.toFixed(2) }
          : {}),
        priority: excluded
          ? "-"
          : typeof action.priority === "number" &&
              Number.isFinite(action.priority)
            ? action.priority.toFixed(0)
            : "-",
        metrics: aiTraceActionMetrics(economy, locale),
        scoreRows: aiTraceScoreRows(action, 12),
        reason: excluded
          ? aiTraceExcludedActionReason(action.whyNot, locale)
          : debugOnlySelection
            ? localeText(
                locale,
                "Debug-Auswahl, nicht ausgeführt",
                "Debug selection, not executed",
                "Sélection de débogage non exécutée",
              )
            : aiTraceActionReason(selected ? action.whyChosen : action.whyNot),
      };
    })
    .filter((entry): entry is MaintenanceAiTraceActionRow => Boolean(entry));
}

export function aiTraceScoreRows(
  detail: Record<string, unknown>,
  limit = 8,
): Array<[string, string]> {
  return recordList(detail.scoreBreakdown)
    .slice(0, Math.max(0, limit))
    .map((component): [string, string] => {
      const label = String(component.label ?? component.key ?? "Komponente");
      const value =
        typeof component.value === "number" && Number.isFinite(component.value)
          ? component.value.toFixed(2)
          : "-";
      return [label, value];
    });
}

export function aiTraceDebugGapNotes(
  detail: Record<string, unknown>,
): string[] {
  const notes: string[] = [];
  const actionRows = aiTraceActionRows(detail);
  if (detail.debugSelectionMatchesApplied === false) {
    notes.push(
      "Debug-Auswahl weicht von der ausgeführten Action ab; Semantic- und Legacy-/Plan-Diagnose getrennt prüfen.",
    );
  }
  if (
    typeof detail.selectedActionId === "string" &&
    actionRows.length > 0 &&
    !actionRows.some((row) => row.selected)
  ) {
    notes.push(
      "Ausgeführte Action ist nicht im Action-Level-Ranking des Trace enthalten.",
    );
  }
  if (
    actionRows.length === 0 &&
    recordList(detail.rankedAlternatives).length === 0
  ) {
    notes.push("Keine Top-Alternativen im aktuellen Trace.");
  }
  if (aiTraceScoreRows(detail).length === 0) {
    notes.push("Keine Score-Komponenten im aktuellen Trace.");
  }
  if (
    safeStringList(detail.longTermPlan, 1).length === 0 &&
    typeof detail.planKind !== "string"
  ) {
    notes.push("Keine Planbeiträge im aktuellen Trace.");
  }
  return notes;
}

function aiTraceActionLabel(
  rawLabel: string,
  actionType: string,
  sourceTitle: string,
  economy: Record<string, unknown> | undefined,
  locale: AppLocale,
): string {
  const economyKind =
    typeof economy?.economyKind === "string" ? economy.economyKind : "";
  if (economyKind === "basic_credit")
    return localeText(
      locale,
      "Credit nehmen",
      "Gain a credit",
      "Gagner un crédit",
    );
  if (sourceTitle && economyKind === "pool_build")
    return localeText(
      locale,
      `${sourceTitle} laden`,
      `Load ${sourceTitle}`,
      `Charger ${sourceTitle}`,
    );
  if (sourceTitle && economyKind === "pool_payout")
    return localeText(
      locale,
      `${sourceTitle} auszahlen`,
      `Collect credits from ${sourceTitle}`,
      `Récupérer les crédits de ${sourceTitle}`,
    );
  return rawLabel || actionType;
}

function aiTraceActionMetrics(
  economy: Record<string, unknown> | undefined,
  locale: AppLocale,
): string[] {
  if (!economy) return [];
  const metrics: string[] = [];
  const immediateGain = numberField(economy, "immediateGain");
  const netCredits = numberField(economy, "netCredits");
  const storedCredits = numberField(economy, "storedCredits");
  const futurePoolAfter = numberField(economy, "futurePoolAfter");
  if (immediateGain !== undefined)
    metrics.push(
      `${localeText(locale, "jetzt", "now", "maintenant")} ${formatSignedCredits(immediateGain)}`,
    );
  if (netCredits !== undefined && netCredits !== immediateGain)
    metrics.push(
      `${localeText(locale, "netto", "net", "net")} ${formatSignedCredits(netCredits)}`,
    );
  if (storedCredits !== undefined && storedCredits > 0)
    metrics.push(
      `${localeText(locale, "gespeichert", "stored", "en réserve")} ${storedCredits}`,
    );
  if (futurePoolAfter !== undefined)
    metrics.push(
      `${localeText(locale, "Pool nachher", "pool afterwards", "réserve après")} ${futurePoolAfter}`,
    );
  if (typeof economy.economyNeed === "string")
    metrics.push(
      `${localeText(locale, "Bedarf", "need", "besoin")} ${economy.economyNeed}`,
    );
  return metrics;
}

function aiTraceActionReason(value: unknown): string {
  if (!Array.isArray(value)) return "-";
  return (
    value.find((entry): entry is string => typeof entry === "string") ?? "-"
  );
}

function aiTraceExcludedActionReason(
  value: unknown,
  locale: AppLocale,
): string {
  const excluded = localeText(locale, "Ausgeschlossen", "Excluded", "Exclue");
  if (!Array.isArray(value)) return excluded;
  const readable = value.find(
    (entry): entry is string =>
      typeof entry === "string" && !entry.startsWith("semantic_excluded:"),
  );
  const marker = value.find(
    (entry): entry is string =>
      typeof entry === "string" && entry.startsWith("semantic_excluded:"),
  );
  if (readable) return `${excluded} · ${readable}`;
  if (marker)
    return `${excluded} · ${marker.slice("semantic_excluded:".length)}`;
  return excluded;
}

function numberField(
  record: Record<string, unknown>,
  key: string,
): number | undefined {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function recordList(value: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is Record<string, unknown> =>
    Boolean(entry && typeof entry === "object" && !Array.isArray(entry)),
  );
}

function formatSignedCredits(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export function safeStringList(value: unknown, limit = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .slice(0, limit);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KiB", "MiB", "GiB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

export function formatAge(seconds: number, locale: AppLocale = "de"): string {
  if (!Number.isFinite(seconds) || seconds < 60)
    return localeText(locale, "gerade eben", "just now", "à l’instant");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

export function modeLabel(mode: string, locale: AppLocale = "de"): string {
  if (mode === "human_vs_human")
    return localeText(
      locale,
      "Mensch gegen Mensch",
      "Human vs Human",
      "Humain contre humain",
    );
  if (mode === "human_runner_vs_corp_ai")
    return localeText(
      locale,
      "Runner gegen Korp-Bot",
      "Runner vs Corp bot",
      "Runner contre bot de la Corpo",
    );
  if (mode === "human_corp_vs_runner_ai")
    return localeText(
      locale,
      "Korp gegen Runner-Bot",
      "Corp vs Runner bot",
      "Corpo contre bot du Runner",
    );
  if (mode === "ai_vs_ai")
    return localeText(locale, "Computer gegen Computer", "Computer vs Computer", "Ordinateur contre ordinateur");
  return mode || "-";
}

export function statusLabel(status: string, locale: AppLocale = "de"): string {
  const labels: Record<AppLocale, Record<string, string>> = {
    de: {
      pending: "Lobby offen",
      waiting_for_runner: "Wartet auf Runner",
      waiting_for_corp: "Wartet auf Korp",
      waiting_for_joiner_decks: "Wartet auf Deckwahl",
      ready_check: "Bereitschaft",
      countdown: "Countdown",
      active: "Aktiv",
      cancelled: "Abgebrochen",
      abandoned: "Verlassen",
      forfeited: "Aufgegeben",
      finished: "Beendet",
    },
    en: {
      pending: "Lobby open",
      waiting_for_runner: "Waiting for Runner",
      waiting_for_corp: "Waiting for Corp",
      waiting_for_joiner_decks: "Waiting for deck selection",
      ready_check: "Ready check",
      countdown: "Countdown",
      active: "Active",
      cancelled: "Cancelled",
      abandoned: "Abandoned",
      forfeited: "Forfeited",
      finished: "Finished",
    },
    fr: {
      pending: "Salon ouvert",
      waiting_for_runner: "En attente du Runner",
      waiting_for_corp: "En attente de la Corpo",
      waiting_for_joiner_decks: "En attente du choix des decks",
      ready_check: "Vérification de disponibilité",
      countdown: "Compte à rebours",
      active: "Actif",
      cancelled: "Annulé",
      abandoned: "Abandonné",
      forfeited: "Concédé",
      finished: "Terminé",
    },
  };
  return labels[locale][status] ?? status;
}

export function participantsLabel(
  participants: MaintenanceParticipant[],
  locale: AppLocale = "de",
): string {
  if (participants.length === 0) return "-";
  return participants
    .map(
      (participant) =>
        `${participant.side === "runner" ? "Runner" : locale === "fr" ? "Corpo" : locale === "en" ? "Corp" : "Korp"}: ${participant.displayName}`,
    )
    .join(" · ");
}

function localeText(
  locale: AppLocale,
  de: string,
  en: string,
  fr: string,
): string {
  return locale === "en" ? en : locale === "fr" ? fr : de;
}

export function findForbiddenMaintenanceMarkers(value: unknown): string[] {
  const text = JSON.stringify(value);
  return SENSITIVE_MARKERS.filter((marker) => marker.test(text)).map(
    (marker) => marker.source,
  );
}
