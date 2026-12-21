import { createHash } from "node:crypto";
import {
  createGame,
  hashState,
  stateHashRulesContextFingerprint,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import {
  API_USER_ERROR_CODES,
  type GameState,
  type Phase,
  type Side,
} from "@netgrid/shared";
import { createIssueReference, type IssueReference } from "./issue-reporter";
import type {
  AiDecisionTraceRecord,
  MatchMode,
  StoredMatch,
} from "./multiplayer";
import { SERVER_BUILD_INFO } from "./server-build-info";
import { chronicleTurnNumberForEvent } from "./chronicle-turn-context";
import { INITIAL_STATE_SNAPSHOT_ID } from "./state-snapshot-id";

export const PRIVATE_DIAGNOSTIC_CAPTURE_TTL_MS = 15 * 60 * 1000;
const MAX_CAPTURE_BYTES = 1_500_000;
const MAX_CACHED_CAPTURE_BYTES = 12_000_000;
const MAX_CAPTURE_ENTRIES = 64;
const MAX_REPLAY_EVENTS = 4_000;

type Evidence<T> =
  | { source: "stored" | "reconstructed"; value: T }
  | { source: "missing"; reason: string };

export type DiagnosticGameEvidence = {
  compatibility: {
    buildNumber: string | null;
    commit: string | null;
    productVersion: string;
    baseline: string;
    rulesFormatId: string;
    rulesFormatRevision: string;
    traceRulesProfile: string | null;
    rulesFingerprint: string;
  };
  expectedStateHash: string;
  preErrorState: Evidence<GameState>;
  initialState: Evidence<GameState>;
  replayPrefix: Evidence<GameState["eventLog"]>;
  failedAttempt: Evidence<Record<string, unknown>>;
  aiDecision: Evidence<Record<string, unknown>>;
  decks: Evidence<
    Record<
      Side,
      { identity: number; cards: Array<{ id: number; quantity: number }> }
    >
  >;
};

export type DiagnosticCapturedPosition = {
  reference: IssueReference;
  capturedAt: string;
  mode: MatchMode;
  side: Side;
  turn?: number;
  phase: Phase;
  stateVersion: number;
  matchVersion: number;
  lastPublicAction?: string;
  errorClass?:
    | "ai_decision_failed"
    | "ai_engine_action_rejected"
    | "ai_decision_action_not_legal";
  game: DiagnosticGameEvidence;
};

function stored<T>(value: T): Evidence<T> {
  return { source: "stored", value };
}

function missing<T>(reason: string): Evidence<T> {
  return { source: "missing", reason };
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function pick(
  source: Record<string, unknown> | undefined,
  fields: readonly string[],
): Record<string, unknown> {
  return Object.fromEntries(
    fields.flatMap((name) =>
      source && Object.hasOwn(source, name) ? [[name, source[name]]] : [],
    ),
  );
}

function snapshotWithoutJournal(state: GameState): GameState {
  // hashState omits the journal. Keep the two forms separate, with a binding
  // checked independently, rather than duplicating the full journal.
  return { ...state, eventLog: [] };
}

function exactPrefix(state: GameState): boolean {
  const events = state.eventLog;
  return (
    events.length <= MAX_REPLAY_EVENTS &&
    events.length === state.stateVersion + 1 &&
    events[0]?.type === "game_created" &&
    events.every((event, index) => {
      if (event.eventId !== index + 1 || event.stateVersionAfter !== index)
        return false;
      if (index === 0) return true;
      const actor = event.publicPayload.actor;
      return (
        event.stateVersionBefore === index - 1 &&
        (actor === "runner" || actor === "corp") &&
        Boolean(event.privatePayload?.[actor]?.action)
      );
    }) &&
    events.at(-1)?.stateHashAfter === hashState(state)
  );
}

function replayPrefixEvidence(
  state: GameState,
): DiagnosticGameEvidence["replayPrefix"] {
  if (!exactPrefix(state))
    return missing("full_engine_journal_missing_or_unbound");
  // Engine replay ignores HTTP/WS deduplication keys. They can be arbitrary
  // client strings and are not diagnostic content.
  let removed = false;
  const events = state.eventLog.map((event) => {
    const actor = event.publicPayload.actor;
    if (actor !== "corp" && actor !== "runner") return event;
    const payload = event.privatePayload?.[actor];
    const command = recordValue(payload?.action);
    if (!command || !Object.hasOwn(command, "idempotencyKey")) return event;
    const { idempotencyKey: _idempotencyKey, ...action } = command;
    removed = true;
    return {
      ...event,
      privatePayload: {
        ...event.privatePayload,
        [actor]: { ...payload, action },
      },
    };
  });
  return { source: removed ? "reconstructed" : "stored", value: events };
}

function replayIdentity(state: GameState): string | undefined {
  if (state.eventLog.length > MAX_REPLAY_EVENTS) return undefined;
  const serialized = JSON.stringify(state.eventLog);
  return Buffer.byteLength(serialized, "utf8") <= MAX_CAPTURE_BYTES
    ? createHash("sha256").update(serialized).digest("hex")
    : undefined;
}

function assignedDecks(record: StoredMatch) {
  const binding = record.match.deckSetup;
  const pairs = record.privateDeckSnapshots?.participants;
  if (!binding.assignment || !pairs) return;
  const runner = pairs[binding.assignment.runnerPlayer].runner;
  const corp = pairs[binding.assignment.corpPlayer].corp;
  return runner.deckSnapshotId === binding.runnerSnapshotId &&
    corp.deckSnapshotId === binding.corpSnapshotId
    ? { runner, corp }
    : undefined;
}

function matchDecks(record: StoredMatch): DiagnosticGameEvidence["decks"] {
  const assigned = assignedDecks(record);
  if (!assigned) return missing("assigned_deck_records_unavailable_or_unbound");
  const { runner, corp } = assigned;
  const project = (deck: typeof runner) => ({
    identity: deck.identityCardId,
    cards: deck.cards.map(({ cardId, quantity }) => ({ id: cardId, quantity })),
  });
  return stored({ runner: project(runner), corp: project(corp) });
}

// Allow engine codes from their shared presentation contract and named AI
// contract failures only. Do not copy arbitrary codes attached to exceptions.
const diagnosticFailureCodes = new Set<string>([
  ...API_USER_ERROR_CODES,
  "missing_plan_module_coverage",
  "engine_quote_contract_failed",
  "missing_action_semantics",
  "missing_card_definition",
  "invalid_player_view_card_projection",
  "invalid_plan_identity",
  "step_capability_mismatch",
  "step_target_mismatch",
  "no_current_route_head",
  "plan_materialization_failed",
  "priority_claim_rejected",
  "resource_claim_conflict",
  "invalid_support_graph",
  "stale_or_future_action_reference",
  "commitment_invalidated",
  "window_origin_missing",
  "executor_invariant_broken",
  "end_turn_with_usable_capacity",
]);

function failureEvidence(
  trace: AiDecisionTraceRecord | undefined,
): Pick<DiagnosticGameEvidence, "failedAttempt" | "aiDecision"> {
  if (!trace || trace.schemaVersion !== "ai-decision-failure-attempt-v1")
    return {
      failedAttempt: missing("not_a_recorded_failed_attempt"),
      aiDecision: missing("not_recorded_for_position"),
    };
  const raw = recordValue(trace.traceJson.attempt);
  const audit = recordValue(trace.traceJson.historicalAudit);
  const error = recordValue(raw?.error);
  const rawErrorCode = error?.code;
  const safeErrorCode =
    typeof rawErrorCode === "string" && diagnosticFailureCodes.has(rawErrorCode)
      ? rawErrorCode
      : undefined;
  const planContext = recordValue(raw?.planResolution);
  const planResolution =
    planContext && safeErrorCode
      ? pick(planContext, [
          "code",
          "side",
          "stateVersion",
          "timingPoint",
          "owner",
          "legalActionTypes",
          "unresolvedActionIds",
          "planInstanceId",
          "stepId",
          "candidateCount",
          "assessmentCount",
          "routeCount",
          "portfolioBinding",
        ])
      : undefined;
  const selected = pick(recordValue(raw?.decision), [
    "selectionKind",
    "actionId",
    "engineCommand",
    "selectedChoices",
  ]);
  const command = recordValue(selected.engineCommand);
  if (command) {
    const { idempotencyKey: _idempotencyKey, ...safeCommand } = command;
    selected.engineCommand = safeCommand;
  }
  const selectedFields = Object.keys(selected).length > 0;
  const debug = recordValue(trace.traceJson.privateDiagnosticDecision);
  return {
    failedAttempt:
      raw?.outcome === "failed"
        ? stored({
            ...pick(raw, [
              "outcome",
              "phase",
              "code",
              "diagnosticCode",
              "actorSide",
              "stateVersion",
              "matchVersion",
              "eventAnchorId",
              "legalActionTypes",
              "selectedActionId",
              "selectedActionType",
              "plan",
            ]),
            ...(planResolution ? { planResolution } : {}),
            ...(selectedFields ? { decision: selected } : {}),
            ...(safeErrorCode ? { error: { code: safeErrorCode } } : {}),
          })
        : missing("malformed_failed_attempt"),
    aiDecision: audit
      ? stored({
          ...pick(audit, [
            "schemaVersion",
            "capture",
            "actor",
            "legalActions",
            "engineEvidence",
            "analysisSnapshot",
            "checkpointCapture",
            "beliefState",
            "runAndEncounterProjection",
          ]),
          inputSource: audit.checkpointCapture ? "stored" : "missing",
          decisionDebug: debug
            ? stored(debug)
            : missing("no_decision_debug_recorded"),
        })
      : missing("historical_decision_audit_unavailable"),
  };
}

function retainedInitialEvidence(
  record: StoredMatch,
): DiagnosticGameEvidence["initialState"] {
  const initial = record.stateSnapshots.find(
    (item) => item.snapshotId === INITIAL_STATE_SNAPSHOT_ID,
  );
  const target = record.gameState;
  const anchor = target.eventLog[0];
  if (
    !anchor ||
    anchor.type !== "game_created" ||
    anchor.stateVersionAfter !== 0
  )
    return missing("initial_event_missing_or_unbound");
  if (
    initial &&
    hashState(initial.gameState) === initial.stateHash &&
    initial.stateVersion === 0 &&
    initial.gameState.matchId === target.matchId &&
    initial.stateHash === anchor.stateHashAfter
  )
    return stored(initial.gameState);
  const decks = assignedDecks(record);
  const setupStatus = anchor.publicPayload.setupStatus;
  if (
    !decks ||
    !target.deckMetadata ||
    (setupStatus !== "complete" && setupStatus !== "mulligan_runner")
  )
    return missing("initial_snapshot_missing_or_unbound");
  const rebuilt = createGame({
    matchId: target.matchId,
    seed: target.seed,
    baseline: target.baseline,
    rulesFormatId: target.rulesFormatId,
    agendaPointsToWin: target.agendaPointsToWin,
    setupMode: setupStatus === "complete" ? "completed" : "explicit",
    runnerDeck: buildEngineDeck(decks.runner),
    corpDeck: buildEngineDeck(decks.corp),
    runnerDeckMetadata: target.deckMetadata.runner,
    corpDeckMetadata: target.deckMetadata.corp,
    ...(target.traceRulesProfile
      ? { traceRulesProfile: target.traceRulesProfile }
      : {}),
    ...(target.randomAlgorithm
      ? { randomAlgorithm: target.randomAlgorithm }
      : {}),
  });
  return hashState(rebuilt) === anchor.stateHashAfter
    ? { source: "reconstructed", value: rebuilt }
    : missing("initial_state_recreation_mismatch");
}

function gameEvidence(
  record: StoredMatch,
  state: GameState,
  trace?: AiDecisionTraceRecord,
): DiagnosticGameEvidence {
  const expectedStateHash = hashState(state);
  return {
    compatibility: {
      buildNumber: SERVER_BUILD_INFO.buildNumber,
      commit: SERVER_BUILD_INFO.commit,
      productVersion: SERVER_BUILD_INFO.productVersion,
      baseline: state.baseline.rulesVersion,
      rulesFormatId: state.rulesFormatId,
      rulesFormatRevision: state.rulesFormatRevision,
      traceRulesProfile: state.traceRulesProfile ?? null,
      rulesFingerprint: stateHashRulesContextFingerprint(state),
    },
    expectedStateHash,
    preErrorState: stored(snapshotWithoutJournal(state)),
    initialState: retainedInitialEvidence(record),
    replayPrefix: replayPrefixEvidence(state),
    ...failureEvidence(trace),
    decks: matchDecks(record),
  };
}

export type PrivateDiagnosticCaptureEntry = {
  matchId: string;
  reference: IssueReference;
  diagnosticCode?: string;
  expiresAt: number;
  replayIdentity?: string;
  stateVersion: number;
  matchVersion: number;
  stateHash: string;
  matchStatus: StoredMatch["match"]["status"];
  kind: "manual" | "failure";
  // Serialized immediately: mutable gameplay objects cannot become part of the
  // diagnostic later, even when actions share immutable journal entries.
  snapshot: string;
  bytes: number;
};

export class PrivateDiagnosticCaptureStore {
  private readonly entries = new Map<
    IssueReference,
    PrivateDiagnosticCaptureEntry
  >();
  private bytes = 0;

  constructor(private readonly nowMs: () => number = Date.now) {}

  capture(
    record: StoredMatch,
    side: Side,
    capturedAt: string,
    reference = createIssueReference(),
    trace?: AiDecisionTraceRecord,
    errorClass?: DiagnosticCapturedPosition["errorClass"],
  ): DiagnosticCapturedPosition | undefined {
    const state = record.gameState;
    if (!state) return;
    this.prune();
    try {
      const boundTrace =
        trace?.stateVersion === state.stateVersion &&
        trace.matchVersion === record.match.matchVersion
          ? trace
          : undefined;
      const attempt = recordValue(boundTrace?.traceJson.attempt);
      const diagnosticCode = attempt?.diagnosticCode;
      const cursor = replayIdentity(state);
      const last = record.eventLog.at(-1);
      const kind = boundTrace ? "failure" : "manual";
      // Independent human dialogs at the same exact game position converge
      // atomically under MultiplayerService's per-match lock. An opaque
      // failure reference remains separate from this manual shared index.
      if (
        kind === "manual" &&
        record.match.mode === "human_vs_human" &&
        cursor
      ) {
        const stateHash = hashState(state);
        for (const entry of this.entries.values()) {
          if (
            entry.kind === "manual" &&
            entry.matchId === record.match.matchId &&
            entry.matchStatus === record.match.status &&
            entry.matchVersion === record.match.matchVersion &&
            entry.stateVersion === state.stateVersion &&
            entry.stateHash === stateHash &&
            entry.replayIdentity === cursor
          )
            return JSON.parse(entry.snapshot) as DiagnosticCapturedPosition;
        }
      }
      const turn = last
        ? (last.history?.context?.turnNumber ??
          chronicleTurnNumberForEvent(
            record.eventLog.map((event) => event.publicPayload),
            last.eventId,
            record.publicHistoryPrefix?.chronicle,
          ) ??
          (last.publicPayload.type === "game_created" ? 1 : undefined))
        : undefined;
      const capture: DiagnosticCapturedPosition = {
        reference,
        capturedAt,
        mode: record.match.mode,
        side,
        ...(turn !== undefined ? { turn } : {}),
        phase: state.phase,
        stateVersion: state.stateVersion,
        matchVersion: record.match.matchVersion,
        ...(last ? { lastPublicAction: last.publicPayload.type } : {}),
        ...(errorClass ? { errorClass } : {}),
        game: gameEvidence(record, state, boundTrace),
      };
      let snapshot = JSON.stringify(capture);
      for (const section of [
        "replayPrefix",
        "aiDecision",
        "initialState",
        "decks",
        "preErrorState",
        "failedAttempt",
      ] as const) {
        if (Buffer.byteLength(snapshot, "utf8") <= MAX_CAPTURE_BYTES) break;
        capture.game[section] = missing("capture_size_limit");
        snapshot = JSON.stringify(capture);
      }
      const bytes = Buffer.byteLength(snapshot, "utf8");
      if (bytes > MAX_CAPTURE_BYTES) return;
      this.remove(reference);
      while (
        this.entries.size >= MAX_CAPTURE_ENTRIES ||
        this.bytes + bytes > MAX_CACHED_CAPTURE_BYTES
      ) {
        const oldest = this.entries.keys().next();
        if (oldest.done) break;
        this.remove(oldest.value);
      }
      this.entries.set(reference, {
        reference,
        matchId: record.match.matchId,
        ...(typeof diagnosticCode === "string" ? { diagnosticCode } : {}),
        expiresAt: this.nowMs() + PRIVATE_DIAGNOSTIC_CAPTURE_TTL_MS,
        ...(cursor ? { replayIdentity: cursor } : {}),
        stateVersion: state.stateVersion,
        matchVersion: record.match.matchVersion,
        stateHash: capture.game.expectedStateHash,
        matchStatus: record.match.status,
        kind,
        snapshot,
        bytes,
      });
      this.bytes += bytes;
      return JSON.parse(snapshot) as DiagnosticCapturedPosition;
    } catch {
      // Diagnostic capture is not gameplay authority.
      return undefined;
    }
  }

  byReference(
    record: StoredMatch,
    reference: IssueReference,
  ): DiagnosticCapturedPosition | undefined {
    this.prune();
    const entry = this.entries.get(reference);
    if (
      !entry ||
      entry.matchId !== record.match.matchId ||
      !record.gameState ||
      entry.stateVersion !== record.gameState.stateVersion ||
      entry.matchStatus !== record.match.status ||
      (record.match.mode === "human_vs_human" &&
        entry.matchVersion !== record.match.matchVersion) ||
      entry.stateHash !== hashState(record.gameState) ||
      (entry.replayIdentity
        ? entry.replayIdentity !== replayIdentity(record.gameState)
        : entry.matchVersion !== record.match.matchVersion)
    )
      return undefined;
    return JSON.parse(entry.snapshot) as DiagnosticCapturedPosition;
  }

  withRetainedInitial(
    record: StoredMatch,
    reference: IssueReference,
  ): DiagnosticCapturedPosition | undefined {
    const capture = this.byReference(record, reference);
    const entry = this.entries.get(reference);
    if (!capture || !entry || capture.game.initialState.source !== "missing")
      return capture;
    const initial = retainedInitialEvidence(record);
    if (initial.source === "missing") return capture;
    capture.game.initialState = initial;
    const snapshot = JSON.stringify(capture);
    const bytes = Buffer.byteLength(snapshot, "utf8");
    if (
      bytes > MAX_CAPTURE_BYTES ||
      this.bytes - entry.bytes + bytes > MAX_CACHED_CAPTURE_BYTES
    )
      return JSON.parse(entry.snapshot) as DiagnosticCapturedPosition;
    this.bytes += bytes - entry.bytes;
    this.entries.set(reference, { ...entry, bytes, snapshot });
    return capture;
  }

  clearMatch(matchId: string): void {
    for (const [reference, entry] of this.entries)
      if (entry.matchId === matchId) this.remove(reference);
  }

  failureReference(
    matchId: string,
    diagnosticCode: string,
  ): DiagnosticCapturedPosition | undefined {
    this.prune();
    const entry = [...this.entries.values()]
      .reverse()
      .find(
        (item) =>
          item.matchId === matchId && item.diagnosticCode === diagnosticCode,
      );
    return entry
      ? (JSON.parse(entry.snapshot) as DiagnosticCapturedPosition)
      : undefined;
  }

  clear(): void {
    this.entries.clear();
    this.bytes = 0;
  }

  private prune(): void {
    const now = this.nowMs();
    for (const [reference, entry] of this.entries)
      if (entry.expiresAt <= now) this.remove(reference);
  }

  private remove(reference: IssueReference): void {
    const old = this.entries.get(reference);
    if (!old) return;
    this.bytes -= old.bytes;
    this.entries.delete(reference);
  }
}
