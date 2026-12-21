import { isDiagnosticTechnical } from "./private-diagnostic-schema";
import { isDeepStrictEqual } from "node:util";
import {
  CURRENT_RULES_BASELINE,
  hashState,
  replayEvents,
  stateHashRulesContextFingerprint,
  validateGameState,
  type GameEvent,
  type GameState,
} from "@netgrid/engine";

type Source = "stored" | "reconstructed" | "missing";
export type DiagnosticBuild = {
  buildNumber: string | null;
  commit: string | null;
  productVersion: string;
};
type RecordValue = Record<string, unknown>;
type Evidence =
  | { source: "stored" | "reconstructed"; value: unknown }
  | { source: "missing" };

function record(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function evidence(value: unknown): Evidence | undefined {
  if (!record(value)) return;
  if (value.source === "missing" && typeof value.reason === "string")
    return { source: "missing" };
  if (
    (value.source === "stored" || value.source === "reconstructed") &&
    Object.hasOwn(value, "value")
  )
    return { source: value.source, value: value.value };
}

const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const stateHash = /^fnv1a:[0-9a-f]{8}$/;
const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const envelopeKeys = new Set([
  "version",
  "reference",
  "deliveryId",
  "recipient",
  "generatedAt",
  "scopes",
  "technical",
  "game",
]);
const formatTime = (input: unknown) =>
  typeof input === "string" &&
  utc.test(input) &&
  Number.isFinite(Date.parse(input)) &&
  new Date(input).toISOString() === input;

const sameBuild = (value: RecordValue, local: DiagnosticBuild | undefined) =>
  !!local &&
  typeof local.buildNumber === "string" &&
  /^\d+$/.test(local.buildNumber) &&
  typeof local.commit === "string" &&
  /^[0-9a-f]{7,40}$/.test(local.commit) &&
  local.buildNumber === value.buildNumber &&
  local.commit === value.commit &&
  typeof value.productVersion === "string" &&
  local.productVersion === value.productVersion;

function state(e: Evidence): GameState | undefined {
  if (e.source === "missing" || !record(e.value)) return;
  if (
    typeof e.value.matchId !== "string" ||
    e.value.matchId.length === 0 ||
    typeof e.value.stateVersion !== "number" ||
    !Number.isSafeInteger(e.value.stateVersion) ||
    e.value.stateVersion < 0 ||
    !Array.isArray(e.value.eventLog)
  )
    return;
  const snapshot = structuredClone(e.value) as unknown as GameState;
  if (!validateGameState(snapshot).ok) return;
  return snapshot;
}

function committedEvents(value: unknown): GameEvent[] | undefined {
  if (!Array.isArray(value)) return;
  if (
    value.some(
      (event) =>
        !record(event) ||
        typeof event.type !== "string" ||
        !Number.isSafeInteger(event.eventId) ||
        !Number.isSafeInteger(event.stateVersionBefore) ||
        !Number.isSafeInteger(event.stateVersionAfter) ||
        !record(event.publicPayload) ||
        typeof event.stateHashAfter !== "string" ||
        !stateHash.test(event.stateHashAfter),
    )
  )
    return;
  return structuredClone(value) as GameEvent[];
}

export type DiagnosticImportResult =
  | { status: "rejected"; code: string }
  | { status: "technical-only"; gameplay: "not-authorized" }
  | {
      status: "incomplete" | "verified";
      code: string;
      provenance: Record<
        | "preErrorState"
        | "initialState"
        | "replayPrefix"
        | "failedAttempt"
        | "aiDecision"
        | "decks",
        Source
      >;
      snapshotHashVerified: boolean;
      boundary?: {
        fromVersion: number;
        toVersion: number;
        verifiedEvents: number;
      };
      failedAttemptExecuted: false;
      failedAttempt?: {
        phaseRecorded: boolean;
        actionSelectionRecorded: boolean;
      };
    };

export function validatePrivateDiagnostic(
  input: unknown,
  recipient: string,
  localBuild?: DiagnosticBuild,
): DiagnosticImportResult {
  try {
    return verify(input, recipient, localBuild);
  } catch {
    // Don't echo data, actions, paths, Engine error strings or stack traces.
    return { status: "rejected", code: "malformed_game_evidence" };
  }
}

function verify(
  input: unknown,
  recipient: string,
  localBuild: DiagnosticBuild | undefined,
): DiagnosticImportResult {
  const fail = (code: string) => ({ status: "rejected" as const, code });
  if (
    !record(input) ||
    input.version !== 1 ||
    Object.keys(input).some((key) => !envelopeKeys.has(key)) ||
    typeof input.reference !== "string" ||
    !uuid.test(input.reference) ||
    typeof input.deliveryId !== "string" ||
    !uuid.test(input.deliveryId) ||
    input.reference === input.deliveryId ||
    !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(recipient) ||
    input.recipient !== recipient ||
    !formatTime(input.generatedAt) ||
    !Array.isArray(input.scopes) ||
    input.scopes.length === 0 ||
    input.scopes.some((scope) => scope !== "technical" && scope !== "full") ||
    new Set(input.scopes).size !== input.scopes.length ||
    Object.hasOwn(input, "technical") !== input.scopes.includes("technical") ||
    (input.scopes.includes("technical") &&
      !isDiagnosticTechnical(input.technical))
  )
    return fail("invalid_envelope");
  if (!input.scopes.includes("full"))
    return Object.hasOwn(input, "game")
      ? fail("game_scope_not_authorized")
      : { status: "technical-only", gameplay: "not-authorized" };
  if (!record(input.game)) return fail("missing_game_evidence");
  const { game } = input;
  const pre = evidence(game.preErrorState);
  const initial = evidence(game.initialState);
  const prefix = evidence(game.replayPrefix);
  const attempt = evidence(game.failedAttempt);
  const ai = evidence(game.aiDecision);
  const decks = evidence(game.decks);
  if (
    !pre ||
    !initial ||
    !prefix ||
    !attempt ||
    !ai ||
    !decks ||
    (decks.source !== "missing" && !record(decks.value)) ||
    (attempt.source !== "missing" && !record(attempt.value)) ||
    (ai.source !== "missing" && !record(ai.value)) ||
    !record(game.compatibility) ||
    typeof game.expectedStateHash !== "string" ||
    !stateHash.test(game.expectedStateHash)
  )
    return fail("invalid_game_evidence");
  const provenance = {
    preErrorState: pre.source,
    initialState: initial.source,
    replayPrefix: prefix.source,
    failedAttempt: attempt.source,
    aiDecision: ai.source,
    decks: decks.source,
  };
  const recordedAttempt =
    attempt.source !== "missing" && record(attempt.value)
      ? attempt.value
      : undefined;
  const failedAttempt = recordedAttempt
    ? {
        phaseRecorded: typeof recordedAttempt.phase === "string",
        actionSelectionRecorded:
          typeof recordedAttempt.selectedActionId === "string" ||
          record(recordedAttempt.decision),
      }
    : undefined;
  const partial = (code: string, snapshotHashVerified: boolean) => ({
    status: "incomplete" as const,
    code,
    provenance,
    snapshotHashVerified,
    failedAttemptExecuted: false as const,
    ...(failedAttempt ? { failedAttempt } : {}),
  });
  const compatibility = game.compatibility;
  if (!sameBuild(compatibility, localBuild))
    return partial("build_unavailable_or_mismatch", false);
  if (pre.source === "missing")
    return partial("missing_pre_error_state", false);
  const target = state(pre);
  if (!target) return fail("invalid_pre_error_state");
  if (
    recordedAttempt &&
    ((Object.hasOwn(recordedAttempt, "stateVersion") &&
      recordedAttempt.stateVersion !== target.stateVersion) ||
      recordedAttempt.outcome !== "failed")
  )
    return fail("failed_attempt_boundary_mismatch");
  if (!rulesMatch(target, compatibility)) return fail("rules_context_mismatch");
  if (hashState(target) !== game.expectedStateHash)
    return fail("pre_error_state_hash_mismatch");
  if (initial.source === "missing" || prefix.source === "missing")
    return partial("missing_replay_input", true);
  const start = state(initial);
  if (!start) return fail("invalid_initial_state");
  if (
    !rulesMatch(start, compatibility) ||
    start.matchId !== target.matchId ||
    start.seed !== target.seed ||
    start.randomAlgorithm !== target.randomAlgorithm ||
    !isDeepStrictEqual(start.deckMetadata, target.deckMetadata)
  )
    return fail("initial_state_binding_mismatch");
  const events = committedEvents(prefix.value);
  if (!events) return fail("invalid_replay_prefix");
  const expectedTransitions = target.stateVersion - start.stateVersion;
  // V1 capture records an actual origin snapshot and the entire committed prefix.
  if (
    start.stateVersion !== 0 ||
    events[0]?.type !== "game_created" ||
    events.length !== expectedTransitions + 1 ||
    (events.length > 0 &&
      events.at(-1)?.stateVersionAfter !== target.stateVersion)
  )
    return fail("replay_boundary_mismatch");
  // Saved eventLog in the incoming snapshot does not direct execution. Only the
  // explicit version-bounded committed journal is replayed; attempt is evidence only.
  const result = replayEvents(start, events);
  if (
    !result.ok ||
    result.actualFinalStateHash !== game.expectedStateHash ||
    result.state.stateVersion !== target.stateVersion ||
    result.state.randomCounter !== target.randomCounter
  )
    return fail("replay_validation_failed");
  return {
    status: "verified",
    code: "committed_replay_to_boundary_verified",
    provenance,
    snapshotHashVerified: true,
    boundary: {
      fromVersion: start.stateVersion,
      toVersion: target.stateVersion,
      verifiedEvents: events.length,
    },
    failedAttemptExecuted: false,
    ...(failedAttempt ? { failedAttempt } : {}),
  };
}

function rulesMatch(snapshot: GameState, compatibility: RecordValue): boolean {
  return (
    snapshot.rulesFormatId === compatibility.rulesFormatId &&
    snapshot.rulesFormatRevision === compatibility.rulesFormatRevision &&
    snapshot.baseline.rulesVersion === compatibility.baseline &&
    isDeepStrictEqual(snapshot.baseline, CURRENT_RULES_BASELINE) &&
    (snapshot.traceRulesProfile ?? null) === compatibility.traceRulesProfile &&
    stateHashRulesContextFingerprint(snapshot) ===
      compatibility.rulesFingerprint
  );
}
