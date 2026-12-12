import type { TraceId } from "./identifiers";
import type { TraceRulesProfile, Side, TimingPointId } from "./game-types";
import type { LegalAction } from "./legal-actions";
import type { EngineError, EngineResult } from "./engine-results";
import type { ServerId } from "./server-ids";
import type { AiTurnPlanRandomDrawRecord } from "./game-state";
import type { RandomDrawRecord } from "./random-purpose";

export const ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION =
  "engine-randomized-ice-install-selection-v1" as const;

export const ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION =
  "engine-randomized-turn-plan-selection-v1" as const;

export const ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION =
  "engine-randomized-trace-bid-selection-v1" as const;

export type TraceBidStakes = "low" | "normal" | "high" | "terminal";

export type TraceBidBehavioralBias =
  | "conservative"
  | "normal"
  | "aggressive"
  | "polarized";

export type EngineRandomizedTraceBidCandidate = {
  optionId: string;
  bid: number;
  weight: number;
  utility: number;
};

export type EngineRandomizedTraceBidAssessment = {
  traceId: TraceId;
  traceRulesProfile: TraceRulesProfile;
  printedTrace: number;
  effectiveTraceLimit: number;
  currentLink: number;
  visibleOpponentBidCapacity: number;
  rationalTarget: number;
  rationalRange: [number, number];
  stakes: TraceBidStakes;
  behavioralBias: TraceBidBehavioralBias;
  reserveTarget: number;
  outcomeValue: number;
};

export type EngineRandomizedSecretGuessAssessment = {
  kind: "secret_guess";
  policy: "uniform_access_denial_v1";
  minimumGuess: number;
  maximumGuess: number;
};

export type EngineRandomizedTraceBidSelectionRequest = {
  schemaVersion: typeof ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION;
  matchId: string;
  side: Side;
  stateVersion: number;
  timingPoint: TimingPointId;
  actionId: string;
  choiceId: string;
  planStepId: string;
  assessment:
    | EngineRandomizedTraceBidAssessment
    | EngineRandomizedSecretGuessAssessment;
  candidates: EngineRandomizedTraceBidCandidate[];
};

export type EngineRandomizedTraceBidSelectionQuote =
  EngineRandomizedTraceBidSelectionRequest & {
    visibility: "private_to_actor";
    complete: true;
    candidateFingerprint: string;
    legalAction: LegalAction;
  };

export type EngineRandomizedTraceBidSelectionQuoteResult =
  | { ok: true; quote: EngineRandomizedTraceBidSelectionQuote }
  | { ok: false; error: EngineError };

export type EngineRandomizedTraceBidSelectionCommand = {
  kind: "engine_randomized_trace_bid_selection";
  quote: EngineRandomizedTraceBidSelectionQuote;
  idempotencyKey?: string;
};

export type EngineRandomizedTurnPlanCandidate = {
  familyKey: string;
  lineId: string;
  actionId: string;
  weight: number;
};

export type EngineRandomizedTurnPlanSelectionRequest = {
  schemaVersion: typeof ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION;
  matchId: string;
  side: Side;
  stateVersion: number;
  timingPoint: TimingPointId;
  opportunityKey: string;
  candidates: EngineRandomizedTurnPlanCandidate[];
};

export type EngineRandomizedTurnPlanSelectionQuote = {
  schemaVersion: typeof ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION;
  visibility: "private_to_actor";
  complete: true;
  matchId: string;
  side: Side;
  stateVersion: number;
  timingPoint: TimingPointId;
  opportunityKey: string;
  candidates: EngineRandomizedTurnPlanCandidate[];
  candidateFingerprint: string;
  legalActions: LegalAction[];
};

export type EngineRandomizedTurnPlanSelectionQuoteResult =
  | { ok: true; quote: EngineRandomizedTurnPlanSelectionQuote }
  | { ok: false; error: EngineError };

export type EngineRandomizedTurnPlanSelectionCommand = {
  kind: "engine_randomized_turn_plan_selection";
  quote: EngineRandomizedTurnPlanSelectionQuote;
  idempotencyKey?: string;
};

export type EngineRandomizedIceInstallCandidate = {
  actionId: string;
  targetServerId: ServerId;
};

/**
 * Actor-private request for an Engine-certified choice among ICE installs that
 * the caller has already rated as a genuine near tie. Candidate order carries
 * no meaning; the Engine canonicalizes it before quoting.
 */
export type EngineRandomizedIceInstallSelectionRequest = {
  schemaVersion: typeof ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION;
  matchId: string;
  side: "corp";
  stateVersion: number;
  timingPoint: TimingPointId;
  planStepId: string;
  candidates: EngineRandomizedIceInstallCandidate[];
};

/**
 * Actor-private and state-bound. `candidateFingerprint` is a collision-free,
 * versioned canonical serialization rather than a lossy hash.
 */
export type EngineRandomizedIceInstallSelectionQuote = {
  schemaVersion: typeof ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION;
  visibility: "private_to_actor";
  complete: true;
  matchId: string;
  side: "corp";
  stateVersion: number;
  timingPoint: TimingPointId;
  planStepId: string;
  candidates: EngineRandomizedIceInstallCandidate[];
  candidateFingerprint: string;
  legalActions: LegalAction[];
};

export type EngineRandomizedIceInstallSelectionQuoteResult =
  | {
      ok: true;
      quote: EngineRandomizedIceInstallSelectionQuote;
    }
  | {
      ok: false;
      error: EngineError;
    };

/**
 * Replayable command. Applying it must re-quote every candidate before the
 * Engine consumes randomness.
 */
export type EngineRandomizedIceInstallSelectionCommand = {
  kind: "engine_randomized_ice_install_selection";
  quote: EngineRandomizedIceInstallSelectionQuote;
  idempotencyKey?: string;
};

export type EngineRandomizedTurnPlanSelectionReceipt = {
  schemaVersion: typeof ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION;
  visibility: "private_to_actor";
  matchId: string;
  side: Side;
  stateVersionBefore: number;
  stateVersionAfter: number;
  timingPoint: TimingPointId;
  opportunityKey: string;
  candidateFingerprint: string;
  selectedCandidate: EngineRandomizedTurnPlanCandidate;
  selectedLegalAction: LegalAction;
  randomDraw: AiTurnPlanRandomDrawRecord;
};

export type EngineRandomizedIceInstallSelectionReceipt = {
  schemaVersion: typeof ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION;
  visibility: "private_to_actor";
  matchId: string;
  side: "corp";
  stateVersionBefore: number;
  stateVersionAfter: number;
  timingPoint: TimingPointId;
  planStepId: string;
  candidateFingerprint: string;
  selectedCandidate: EngineRandomizedIceInstallCandidate;
  selectedLegalAction: LegalAction;
  randomDraw: RandomDrawRecord;
};

export type EngineRandomizedTraceBidSelectionReceipt = {
  schemaVersion: typeof ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION;
  visibility: "private_to_actor";
  matchId: string;
  side: Side;
  stateVersionBefore: number;
  stateVersionAfter: number;
  timingPoint: TimingPointId;
  actionId: string;
  choiceId: string;
  planStepId: string;
  assessment: EngineRandomizedTraceBidSelectionRequest["assessment"];
  candidateFingerprint: string;
  selectedCandidate: EngineRandomizedTraceBidCandidate;
  selectedLegalAction: LegalAction;
  randomDraw: RandomDrawRecord | AiTurnPlanRandomDrawRecord;
};

export type EngineRandomizedIceInstallSelectionResult =
  | (Extract<EngineResult, { ok: true }> & {
      receipt: EngineRandomizedIceInstallSelectionReceipt;
    })
  | Extract<EngineResult, { ok: false }>;

export type EngineRandomizedTurnPlanSelectionResult =
  | (Extract<EngineResult, { ok: true }> & {
      receipt: EngineRandomizedTurnPlanSelectionReceipt;
    })
  | Extract<EngineResult, { ok: false }>;

export type EngineRandomizedTraceBidSelectionResult =
  | (Extract<EngineResult, { ok: true }> & {
      receipt: EngineRandomizedTraceBidSelectionReceipt;
    })
  | Extract<EngineResult, { ok: false }>;
