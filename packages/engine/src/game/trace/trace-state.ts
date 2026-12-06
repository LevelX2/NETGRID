/**
 * ARCH-12 TraceState-/TracePhase-Guards.
 * Keine Trace-Orchestrierung.
 * Keine Payment-Logik.
 * Keine State-Mutation.
 * Keine PublicPayload-Vertragsaenderung.
 * Kein Import aus index.ts.
 */
import type {
  CardInstanceId,
  GameState,
  TraceId,
  TraceRulesProfile,
  TraceState,
} from "@netgrid/shared";
import { normalizeTraceRulesProfile } from "./trace-rules-profile";

export type CurrentTrace = NonNullable<GameState["trace"]>;
export type TracePhase = CurrentTrace["status"];

export type TraceWindowDescriptor = {
  traceId: TraceId;
  traceRulesProfile: TraceRulesProfile;
  phase: TracePhase;
  sourceCardInstanceId: CardInstanceId;
  traceLimit: number;
  effectiveTraceLimit?: number;
  hasCorpBid: boolean;
  hasRunnerBid: boolean;
  bidsRevealed: boolean;
  corpBid?: number;
  traceValue?: number;
  runnerLink?: number;
  baseLinkSourceId?: CardInstanceId;
  baseLinkValue?: number;
  baseLinkCostPaid?: number;
  runnerBid?: number;
  runnerStrength?: number;
  postBidLinkSourceIds: readonly CardInstanceId[];
  postBidLinkBonus?: number;
};

const TRACE_PHASE_MESSAGES: Record<TracePhase, string> = {
  corp_start_reaction: "Es ist keine Korp-Traceverstärkung offen.",
  start_reaction: "Es ist keine Tracebeginn-Reaktion offen.",
  corp_bid: "Es ist kein Korp-Trace-Bid offen.",
  base_link: "Es ist kein Base-Link-Fenster offen.",
  runner_bid: "Es ist kein Runner-Trace-Bid offen.",
  post_bid_link: "Es ist kein Post-Bid-Link-Fenster offen.",
  trace_success_cancel: "Es ist kein Trace-Erfolg-Cancel-Fenster offen.",
  trace_success_program_trash:
    "Es ist keine Trace-Erfolg-Programmtrash-Wahl offen.",
};

export function currentTrace(state: GameState): CurrentTrace | undefined {
  return state.trace;
}

export function requireCurrentTrace(state: GameState): CurrentTrace {
  const trace = currentTrace(state);
  if (!trace) throw new Error("Kein aktiver Trace.");
  return trace;
}

export function traceIsInPhase(state: GameState, phase: TracePhase): boolean {
  return currentTrace(state)?.status === phase;
}

export function requireTracePhase(
  state: GameState,
  phase: TracePhase,
): CurrentTrace {
  const trace = currentTrace(state);
  if (!trace || trace.status !== phase)
    throw new Error(TRACE_PHASE_MESSAGES[phase]);
  return trace;
}

export function requireTracePhaseOneOf(
  state: GameState,
  phases: readonly TracePhase[],
): CurrentTrace {
  const trace = requireCurrentTrace(state);
  if (!phases.includes(trace.status))
    throw new Error("Es ist kein passendes Trace-Fenster offen.");
  return trace;
}

export function assertTraceBaseLinkUnused(trace: TraceState): void {
  if (trace.baseLinkSourceId)
    throw new Error(
      "Fuer diesen Trace wurde bereits eine Base-Link-Quelle verwendet.",
    );
}

export function tracePostBidLinkSourceUsed(
  trace: TraceState,
  sourceCardInstanceId: CardInstanceId,
): boolean {
  return (trace.postBidLinkSourceIds ?? []).includes(sourceCardInstanceId);
}

export function assertTracePostBidLinkSourceUnused(
  trace: TraceState,
  sourceCardInstanceId: CardInstanceId,
): void {
  if (tracePostBidLinkSourceUsed(trace, sourceCardInstanceId))
    throw new Error("Diese Post-Bid-Link-Quelle ist nicht legal.");
}

export function describeCurrentTraceWindow(
  state: GameState,
): TraceWindowDescriptor | undefined {
  const trace = currentTrace(state);
  if (!trace) return undefined;
  return {
    traceId: trace.traceId,
    traceRulesProfile: normalizeTraceRulesProfile(trace.traceRulesProfile),
    phase: trace.status,
    sourceCardInstanceId: trace.sourceCardInstanceId,
    traceLimit: trace.traceLimit,
    ...(trace.effectiveTraceLimit === undefined
      ? {}
      : { effectiveTraceLimit: trace.effectiveTraceLimit }),
    hasCorpBid: trace.corpBid !== undefined,
    hasRunnerBid: trace.runnerBid !== undefined,
    bidsRevealed: trace.bidsRevealed === true,
    ...(trace.corpBid !== undefined ? { corpBid: trace.corpBid } : {}),
    ...(trace.traceValue !== undefined ? { traceValue: trace.traceValue } : {}),
    ...(trace.runnerLink !== undefined ? { runnerLink: trace.runnerLink } : {}),
    ...(trace.baseLinkSourceId !== undefined
      ? { baseLinkSourceId: trace.baseLinkSourceId }
      : {}),
    ...(trace.baseLinkValue !== undefined
      ? { baseLinkValue: trace.baseLinkValue }
      : {}),
    ...(trace.baseLinkCostPaid !== undefined
      ? { baseLinkCostPaid: trace.baseLinkCostPaid }
      : {}),
    ...(trace.runnerBid !== undefined ? { runnerBid: trace.runnerBid } : {}),
    ...(trace.runnerStrength !== undefined
      ? { runnerStrength: trace.runnerStrength }
      : {}),
    postBidLinkSourceIds: [...(trace.postBidLinkSourceIds ?? [])],
    ...(trace.postBidLinkBonus !== undefined
      ? { postBidLinkBonus: trace.postBidLinkBonus }
      : {}),
  };
}
