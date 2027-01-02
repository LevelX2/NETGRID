import {
  observeCorpRanking,
  type CorpRankingProbe,
} from "./corp-ranking-probe";
import {
  getLegalActions,
  getPlayerView,
  quoteAgendaPurgeArchivesProtection,
  quoteCorpRestrictedCreditRoute,
  quoteCorpAgendaInstallRisks,
  quoteCorpAgendaInstallReviews,
  quoteCorpScoreDevelopment,
  quoteCorpVirusRemovals,
  quoteCorpActionRisk,
  quoteCorpTurnCompletion,
  quoteRunnerAccessAgendaImpact,
  quoteRunnerInstalledAgendaScores,
  selectRunnerReserveInstallations,
  quoteRunnerDelayedInstallHardware,
  quoteRunnerTraceExit,
  withEngineFactFrame,
  withEngineFactFrameForState,
} from "@netgrid/engine";
import { reserveRunFacts } from "../runner/hand-development/reserve-run-follow-up";
import { deferredNormalAdvanceActions } from "../actions/normal-advance-actions";
import { collectCorpAgendaInstallRiskQuotes } from "./corp-agenda-risk-quote-input";
import { sanitizeLegalAction } from "../input-dto/player-view";
import { collectCorpRestrictedCreditInstalledQuotes } from "./corp-restricted-credit-quote-input";
import {
  type AiPublicEvent,
  type AiDifficulty,
  type PlayerView,
  type GameState,
  type LegalAction,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import { buildDeckCapabilityProfile } from "../deck-capabilities";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input-types";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { buildDoctrineForValidatedDeck } from "../deck-doctrine-runtime-context";
import {
  assertValidAiDeckSnapshotForRuntime,
  type AiDeckSnapshotRuntimeExpectation,
} from "../deck-strategy-snapshot-validation";
import { buildCorpStrategicIntentProfile } from "../corp-strategic-intent";
import { buildRunnerStrategicIntentProfile } from "../runner-strategic-intent";
import { buildStrategicIntentState } from "../strategic-intent-state";
import { getStrategicIntentMemorySnapshot } from "../strategic-intent-memory";
import {
  buildAiDecisionInputDto,
  type AiDecisionChronicle,
} from "../input-dto";
import {
  strategicIntentRevalidationFromCurrentPublicEvents,
  strategicIntentRevalidationPublicEventFacts,
} from "./strategic-intent-live-revalidation";
import { buildStrategicRuntimeContext } from "./strategic-runtime-context";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "../plans/turn-planning-contracts";
import {
  observeRandomizedRunnerRunStart,
  observeTurnPlanAction,
} from "./turn-plan-observation";
import { buildRemoteDoctrineProfile } from "../remote-doctrine-profile";

export type AiDecisionSideSelection =
  | {
      side: Side;
      legalActions: LegalAction[];
      activeSideLegalActions: LegalAction[];
      inactiveSideLegalActions: LegalAction[];
      terminal: false;
    }
  | {
      side: undefined;
      legalActions: [];
      activeSideLegalActions: LegalAction[];
      inactiveSideLegalActions: LegalAction[];
      terminal: boolean;
      error?: string;
    };

export type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input-types";

export const FORBIDDEN_AI_INPUT_FIELDS = [
  "cardInstances",
  "privatePayload",
  "sessionToken",
  "reconnectToken",
  "joinToken",
  "tokenHash",
  "fullGameState",
];

/** Field names that carry the match seed or a hash over the hidden state.
 * They are matched as object keys only, since both words occur in texts. */
export const FORBIDDEN_AI_INPUT_KEYS: readonly string[] = [
  "seed",
  "stateHashAfter",
];

export const AI_DECISION_EVENT_TAIL_LIMIT = 80;

export function aiDecisionEventTail(
  publicEvents: PublicGameEvent[],
): PublicGameEvent[] {
  if (publicEvents.length <= AI_DECISION_EVENT_TAIL_LIMIT) return publicEvents;
  return publicEvents.slice(-AI_DECISION_EVENT_TAIL_LIMIT);
}

export type AiDecisionInputOptions = {
  corpRankingProbe?: CorpRankingProbe;
  difficulty?: AiDifficulty;
  decisionId?: string;
  actionNumber?: number;
  profileId?: string;
  eventTail?: AiPublicEvent[];
  chronicle?: AiDecisionChronicle;
  ownDeckSnapshot: AiDeckStrategyDeckSnapshot;
  expectedDeckSnapshot?: Omit<AiDeckSnapshotRuntimeExpectation, "side">;
};

export function buildAiDecisionInput(
  state: GameState,
  side: Side,
  options: AiDecisionInputOptions,
): AiDecisionInputWithDeckCapabilities {
  return buildForDecision(state, side, options);
}

function buildForDecision(
  state: GameState,
  side: Side,
  options: AiDecisionInputOptions,
  reviewActions?: Map<string, LegalAction>,
) {
  assertValidAiDeckSnapshotForRuntime(options?.ownDeckSnapshot, {
    ...options?.expectedDeckSnapshot,
    side,
  });
  return buildWithValidatedDeck(state, side, options, reviewActions);
}

// Only the forecast issuer holds the native actions. The reduced input
// cannot start a turn plan: it has no full planning identity.
export function buildCorpReview(
  state: GameState,
  options: AiDecisionInputOptions,
) {
  const actions = new Map<string, LegalAction>();
  const input = buildForDecision(state, "corp", options, actions);
  return {
    input,
    pending: [...actions.keys()],
    risk(actionId: string, version: number) {
      const action = actions.get(actionId);
      if (
        !action ||
        state.stateVersion !== version ||
        action.expiresAtStateVersion !== version
      )
        throw Error("maestro:risk_binding");
      return withEngineFactFrameForState(decisionState(state), (source) => {
        const native = actionRisk(source, action);
        if (!native) throw Error("corp_action_risk_quote_missing");
        const clean = sanitizeLegalAction({
          ...action,
          payload: {
            ...action.payload,
            corpActionRiskProjectionJson: JSON.stringify(native),
          },
        });
        const json = clean.payload?.corpActionRiskProjectionJson;
        if (typeof json !== "string") throw Error("maestro:risk_quote");
        return json;
      });
    },
  };
}

function actionRisk(state: GameState, action: LegalAction) {
  return quoteCorpActionRisk(state, action, {
    includeAgendaContinuations: true,
  });
}

// A simulation owns both fixed decks for its entire action loop.
export function createSimulationInputBuilder(
  decks: Record<Side, AiDeckStrategyDeckSnapshot>,
) {
  for (const side of ["runner", "corp"] as const) {
    assertValidAiDeckSnapshotForRuntime(decks[side], { side });
  }
  return (
    state: GameState,
    side: Side,
    options: Omit<
      AiDecisionInputOptions,
      "ownDeckSnapshot" | "expectedDeckSnapshot"
    >,
  ) =>
    buildWithValidatedDeck(state, side, {
      ...options,
      ownDeckSnapshot: decks[side],
    });
}

function decisionState(state: GameState) {
  // Human pacing is not part of strategic simulation. The server selects the
  // real decision owner before building an AI job; materialized choices remain.
  if (state.reinforcedWindowHold === undefined) return state;
  const { reinforcedWindowHold: _humanPacing, ...automaticState } = state;
  return automaticState;
}

function buildWithValidatedDeck(
  state: GameState,
  side: Side,
  options: AiDecisionInputOptions,
  reviewActions?: Map<string, LegalAction>,
): AiDecisionInputWithDeckCapabilities {
  state = decisionState(state);
  const build = (source: GameState) =>
    buildAiDecisionInputInFrame(source, side, options, reviewActions);
  // Corp main-action quotes can project many successive states sharing the journal.
  if (side === "corp" && state.timingPoint === "corp_action.main")
    return withEngineFactFrameForState(state, build);
  return withEngineFactFrame(() => build(state));
}

function buildAiDecisionInputInFrame(
  state: GameState,
  side: Side,
  options: AiDecisionInputOptions,
  reviewActions?: Map<string, LegalAction>,
): AiDecisionInputWithDeckCapabilities {
  const { ownDeckSnapshot } = options;
  const playerView = getPlayerView(state, side, {
    ...(options.chronicle ? { publicEventLimit: 0 } : {}),
    ...(side === "corp"
      ? { includeCorpRemotePlanning: true }
      : { includeRunnerRootObservations: true }),
  });
  if (options.chronicle)
    playerView.publicEvents = options.chronicle.project(state, side);
  playerView.legalActions = deferredNormalAdvanceActions(
    playerView.legalActions,
  );
  const { actions: riskQuotedActions, nativeInstalls } = collectCorpAgendaInstallRiskQuotes(
    playerView,
    {
      action: (action) => actionRisk(state, action),
      agendas: (actions) =>
        reviewActions && options.profileId === "corp-maestro-v0.1-hard"
          ? quoteCorpAgendaInstallReviews(state, actions)
          : quoteCorpAgendaInstallRisks(state, actions),
      score: (action) => quoteCorpScoreDevelopment(state, action),
    },
    reviewActions,
  );
  const legalActions =
    side === "corp" && playerView.own.clicks === 0
      ? riskQuotedActions.map((action) =>
          action.type === "end_turn" &&
          action.source === "game_rule" &&
          action.timingPoint === "corp_action.main"
            ? {
                ...action,
                corpTurnCompletionQuote: quoteCorpTurnCompletion(
                  state, action,
                  riskQuotedActions.length === 2
                    ? riskQuotedActions.find((a) => a.payload?.restrictedCreditGainComplete === true)?.actionId
                    : undefined,
                ),
              }
            : action,
        )
      : riskQuotedActions;
  playerView.legalActions = legalActions;
  if (playerView.run) {
    const agendaImpactQuote = quoteRunnerAccessAgendaImpact(state, playerView);
    if (agendaImpactQuote) playerView.run.agendaImpactQuote = agendaImpactQuote;
  }
  if (playerView.trace) {
    const exitBidQuote = quoteRunnerTraceExit(state, playerView);
    if (exitBidQuote) playerView.trace.runnerExitBidQuote = exitBidQuote;
  }
  if (side === "corp" && playerView.pendingChoice) {
    const choice = playerView.pendingChoice;
    const resolution = legalActions.find(
      (action) =>
        action.type === "resolve_choice" &&
        action.choiceRequirements?.[0]?.choiceId === choice.choiceId,
    );
    const quote = quoteAgendaPurgeArchivesProtection(
      state,
      playerView,
      resolution,
    );
    if (quote) choice.agendaPurgeArchivesProtectionQuote = quote;
  }
  const difficulty = options?.difficulty ?? "normal";
  const decisionId =
    options?.decisionId ?? `${state.matchId}:${state.stateVersion}:${side}`;
  const actionNumber = options?.actionNumber ?? state.stateVersion;
  const profileId = options?.profileId ?? `${side}-ai-v0.9-${difficulty}`;
  const deckDoctrineRuntimeContext =
    buildDoctrineForValidatedDeck(ownDeckSnapshot);
  const reserveFrame = (view: PlayerView) =>
    buildAiDecisionInputDto({
      matchId: state.matchId,
      side,
      playerView: { ...view, publicEvents: playerView.publicEvents },
      eventTail:
        options?.eventTail ?? aiDecisionEventTail(playerView.publicEvents),
      legalActions: view.legalActions,
      difficulty,
      seed: state.seed,
      decisionId,
      actionNumber,
      profileId,
    });
  const input = buildAiDecisionInputDto({
    matchId: state.matchId,
    side,
    playerView,
    eventTail:
      options?.eventTail ?? aiDecisionEventTail(playerView.publicEvents),
    legalActions,
    runnerReserveRunQuotes: selectRunnerReserveInstallations(
      state,
      playerView,
      (after, kept) =>
        reserveRunFacts(reserveFrame(after), kept && reserveFrame(kept)),
    ),
    runnerDelayedInstallHardwareQuotes: quoteRunnerDelayedInstallHardware(
      state,
      playerView,
    ),
    runnerInstalledAgendaScoreQuotes: quoteRunnerInstalledAgendaScores(
      state,
      playerView,
    ),
    ...(side === "corp"
      ? { corpVirusRemovalQuotes: quoteCorpVirusRemovals(state) }
      : {}),
    corpRestrictedCreditRouteQuotes: collectCorpRestrictedCreditInstalledQuotes(
      { matchId: state.matchId, side, playerView, legalActions },
      (request) => quoteCorpRestrictedCreditRoute(state, request),
    ),
    difficulty,
    seed: state.seed,
    decisionId,
    actionNumber,
    profileId,
  }, nativeInstalls);
  const ownDeckCapabilities = buildDeckCapabilityProfile({
    side,
    playerView,
    legalActions,
    deckSnapshot: ownDeckSnapshot,
  });
  const ownDeckStrategyProfile = deckDoctrineRuntimeContext.strategyProfile;
  const ownDeckDoctrineV2Diagnostic = deckDoctrineRuntimeContext.v2Diagnostic;
  const previousStrategicIntentState = getStrategicIntentMemorySnapshot(
    input,
    ownDeckSnapshot.deckSnapshotId,
  )?.state;
  const strategicIntentRevalidation = previousStrategicIntentState
    ? strategicIntentRevalidationFromCurrentPublicEvents({
        side,
        stateVersion: playerView.stateVersion,
        eventTail: strategicIntentRevalidationPublicEventFacts(
          aiDecisionEventTail(state.eventLog),
        ),
      })
    : undefined;
  const strategicRuntimeContext = buildStrategicRuntimeContext({
    side,
    playerView,
    legalActions,
    strategyProfile: ownDeckStrategyProfile,
    deckCapabilities: ownDeckCapabilities,
    deckSnapshot: ownDeckSnapshot,
  });
  if (options.corpRankingProbe) {
    if (side !== "corp" || options.corpRankingProbe.before)
      throw Error("corp_strategy:invalid_ranking_probe");
    options.corpRankingProbe.before = observeCorpRanking(
      playerView.stateVersion,
      strategicRuntimeContext.strategyPortfolio,
      previousStrategicIntentState,
      strategicIntentRevalidation,
    );
  }
  const ownStrategicIntentState = buildStrategicIntentState({
    side,
    stateVersion: playerView.stateVersion,
    strategyProfile: ownDeckStrategyProfile,
    deckCapabilities: ownDeckCapabilities,
    ...(previousStrategicIntentState
      ? { previousState: previousStrategicIntentState }
      : {}),
    ...(strategicIntentRevalidation
      ? { revalidation: strategicIntentRevalidation }
      : {}),
    availableCredits: playerView.own.credits,
    ...(strategicRuntimeContext.strategyPortfolio.activeStrategyId
      ? {
          preferredStrategyId:
            strategicRuntimeContext.strategyPortfolio.activeStrategyId,
        }
      : {}),
    strategyPortfolio: strategicRuntimeContext.strategyPortfolio,
    roleStatuses: strategicRuntimeContext.roleStatuses,
    targetVector: strategicRuntimeContext.targetVector,
    reserveRequirement: strategicRuntimeContext.reserveRequirement,
  });
  const ownRemoteDoctrineProfile =
    side === "corp"
      ? buildRemoteDoctrineProfile({
          strategyProfile: ownDeckStrategyProfile,
          deckCapabilities: ownDeckCapabilities,
          strategicIntentState: ownStrategicIntentState,
          plannerEffect: "plan_portfolio",
        })
      : undefined;
  const ownRunnerStrategicIntent =
    side === "runner"
      ? buildRunnerStrategicIntentProfile({
          strategyProfile: ownDeckStrategyProfile,
          deckCapabilities: ownDeckCapabilities,
        })
      : undefined;
  const ownCorpStrategicIntent =
    side === "corp"
      ? buildCorpStrategicIntentProfile({
          strategyProfile: ownDeckStrategyProfile,
          deckCapabilities: ownDeckCapabilities,
          strategicIntentState: ownStrategicIntentState,
        })
      : undefined;
  const observedTurnPlanAction = observeTurnPlanAction({
    matchId: state.matchId,
    side,
    stateVersion: state.stateVersion,
    event: state.eventLog.at(-1),
  });
  const observedRandomizedRunnerRunStart = observeRandomizedRunnerRunStart(
    state,
    side,
  );
  const enriched: AiDecisionInputWithDeckCapabilities = {
    ...input,
    planningRulesContext: buildPlanningRulesContext({
      rulesBaseline: state.baseline,
      formatProfileId: state.rulesFormatId,
      formatProfileVersion: state.rulesFormatRevision,
      cardPoolSnapshotId:
        playerView.deckMetadata?.own.cardPoolSnapshotId ??
        ownDeckSnapshot.cardPoolSnapshotId ??
        "unknown-card-pool",
    }),
    ...(!reviewActions
      ? { planningStateIdentity: buildPlanningStateIdentity(input) }
      : {}),
    ...(observedTurnPlanAction ? { observedTurnPlanAction } : {}),
    ...(observedRandomizedRunnerRunStart
      ? { observedRandomizedRunnerRunStart }
      : {}),
    ownDeckSnapshot,
    ownDeckCapabilities,
    ownDeckStrategyProfile,
    ownDeckDoctrineV2Diagnostic,
    ownStrategicIntentState,
    ...(ownRemoteDoctrineProfile ? { ownRemoteDoctrineProfile } : {}),
    ...(ownCorpStrategicIntent ? { ownCorpStrategicIntent } : {}),
    ...(ownRunnerStrategicIntent ? { ownRunnerStrategicIntent } : {}),
  };
  return enriched;
}

export function selectAiDecisionSideForState(
  state: GameState,
): AiDecisionSideSelection {
  const activeSide = state.activeSide;
  const inactiveSide = oppositeSide(activeSide);
  const activeSideLegalActions = getLegalActions(state, activeSide);
  const inactiveSideLegalActions = getLegalActions(state, inactiveSide);
  if (activeSideLegalActions.length > 0) {
    return {
      side: activeSide,
      legalActions: activeSideLegalActions,
      activeSideLegalActions,
      inactiveSideLegalActions,
      terminal: false,
    };
  }
  if (inactiveSideLegalActions.length > 0) {
    return {
      side: inactiveSide,
      legalActions: inactiveSideLegalActions,
      activeSideLegalActions,
      inactiveSideLegalActions,
      terminal: false,
    };
  }
  const terminal = Boolean(state.winner) || state.phase === "game_over";
  return {
    side: undefined,
    legalActions: [],
    activeSideLegalActions,
    inactiveSideLegalActions,
    terminal,
    ...(terminal
      ? {}
      : {
          error: `No legal actions for either side at ${state.stateVersion} (activeSide ${state.activeSide}, phase ${state.phase}, timingPoint ${state.timingPoint}, runPhase ${state.run?.phase ?? "none"}, pendingChoice ${state.pendingChoice ? "yes" : "no"}, costPenaltyWindow ${state.runnerCostPenaltySupportWindow ? "yes" : "no"}).`,
        }),
  };
}

function oppositeSide(side: Side): Side {
  return side === "runner" ? "corp" : "runner";
}
