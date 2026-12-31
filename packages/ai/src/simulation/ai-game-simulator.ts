import { CorpPositionPlan } from "../plans/corp-position-plan";
import { CorpScoreContinuation } from "./corp-score-continuation";
import { comparisonForecast } from "./corp-first-click";
import { drawFundingReview } from "./corp-draw-funding";
import { createPerformanceObserver, type PerformancePlayer } from "../deck-performance";
import { simulationPerformanceSink } from "./simulation-performance";
import { reportPerformanceFailure } from "../deck-performance-local";
import {
  applyAction,
  createGame,
  createCorpTurnForecast,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  CURRENT_RULES_BASELINE,
  DEMO_DECKS,
  ORIGINALSET_DEFAULT_DECKS,
  aiVariationKey,
  type AiDecision,
  type AiDecisionInput,
  type DeckDefinition,
  type GameState,
  type LegalAction,
  type PublicGameEvent,
  type PlayerAction,
  type Side,
} from "@netgrid/shared";

import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { AiDecisionChronicle } from "../input-dto";
import {
  createSimulationInputBuilder,
  selectAiDecisionSideForState,
} from "../runtime/ai-decision-input";
import { assessDecisionOpportunity } from "../runtime/decision-opportunity";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { fnv1a } from "../runtime/stable-hash";
import { sortedUniqueProgressionCardTargetTypes } from "../runtime/progression-card-target";
import { advancementChangesForSimulationAction } from "../runtime/simulation-action-event";
import {
  advancedAgendaStealSourceForAction,
  cardTargetTypeForInstance,
} from "../runtime/simulation-card-target";
import {
  targetCardIdsForSimulationAction,
  simulationActionLocation,
} from "../runtime/simulation-action-target";
import type {
  AiSimulationConfig,
  AiSimulationAppliedActionCapture,
} from "./ai-simulation-config";
import type { AiSimulationSummary } from "./ai-simulation-summary";
import { actionCapacityDiagnosticsForSimulationDecision } from "./action-capacity-simulation-diagnostics";
import { validateSimulationDeckSupport } from "./deck-support";
import {
  finalAdvanceAssessmentForSimulationAction,
  isProtectBeforeAdvanceSimulationAction,
} from "./final-advance-assessment";
import { createAgendaProgressionObserver } from "./agenda-progression-observation";
import { createCorpAgendaRecorder } from "./corp-agenda-recorder";
import { prepareBoundCorpDeck } from "./corp-deck-preparation";
import {
  createCorpStrategyRecorder,
  createCorpOrderTrial,
} from "./corp-strategy-recorder";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import {
  assertCorpStudyReplay,
  checkCorpStudyDecks,
  createCorpPositionRecorder,
} from "./corp-position-recorder";
import { isHoldoutSeed } from "./holdout-seed";
import {
  safeEvidenceForSimulationDecision,
  selfplayTraceFactsForSimulationDecision,
} from "./selfplay-trace-facts-adapter";
import { simulationSafeSelectedActionId } from "./selected-action-id";
import {
  bindPlanForecast,
  maestroPlanCompetition,
  prepareMaestroSearch,
} from "../runtime/maestro";
import { createForecastQuote } from "../runtime/maestro-forecast";
import {
  bindSimulationDecks,
  deckSnapshotForSimulation,
} from "./simulation-config-helpers";
import { createSimulationRng, type SimulationRng } from "./simulation-rng";
import {
  classifiedSimulationRuntimeFailure,
  classifySimulationRuntimeFailure,
  simulationRuntimeFailureToken,
  type AiSimulationRuntimeFailure,
} from "./ai-simulation-runtime-failure";
import {
  simulationEngineRuntimeOptions,
  applySimulationEngineSelection,
} from "./engine-selection";
import { metricsFor } from "./simulation-quality-adapters";
import { simulateOpeningTurn, type OpeningTrace } from "./corp-opening-turn";
import { CorpTurnUnavailable } from "./corp-opening-projection";
import {
  prepareIceDestinationTrial,
  type IcePreview,
} from "./corp-ice-destination";
import { createIceDestinationTrace } from "./corp-ice-destination-trace";
import {
  createPlanExecutionTrace,
  preparePlanCompetition,
} from "./corp-plan-competition";
import { SOAK_SEEDS } from "./soak-seed-data";

type ActionSequenceEntryDiagnostics = Partial<
  AiSimulationSummary["actionSequence"][number]
>;

export type AiGameSimulatorDependencies = {
  chooseDecisionForSimulation: (
    side: Side,
    input: AiDecisionInput,
    config: AiSimulationConfig,
    simulationRng: SimulationRng,
  ) => AiDecision;
  simulationSideUsesSemanticRuntime: (
    side: Side,
    config: AiSimulationConfig,
  ) => boolean;
  runnerHandUseDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    decision: AiDecision,
    action: LegalAction,
    targetServerId: string | undefined,
  ) => ActionSequenceEntryDiagnostics;
  runnerReserveDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    action: LegalAction,
    targetServerId: string | undefined,
    stateAfterAction: GameState,
    runStarted: boolean,
  ) => ActionSequenceEntryDiagnostics;
  runnerCentralPressureDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    action: LegalAction,
    targetServerId: string | undefined,
  ) => ActionSequenceEntryDiagnostics;
  runnerBreakerCoverageDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    action: LegalAction,
    targetServerId: string | undefined,
    runStarted: boolean,
  ) => ActionSequenceEntryDiagnostics;
  runnerEconomySetupDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    action: LegalAction,
    targetServerId: string | undefined,
    stateAfterAction: GameState,
    runStarted: boolean,
  ) => ActionSequenceEntryDiagnostics;
  tagPunishWindowDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    action: LegalAction,
    decision: AiDecision,
    stateBeforeAction: GameState,
    stateAfterAction: GameState,
    publicResult: PublicGameEvent["publicPayload"],
  ) => ActionSequenceEntryDiagnostics;
  corpFutureRunIceDiagnosticsForSimulationAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => ActionSequenceEntryDiagnostics;
  qualityTagsForAction: (
    input: AiDecisionInput,
    action: LegalAction,
    decision: AiDecision,
  ) => string[];
};

function inReplaySample(seed: string, matchId: string, rngSeed?: string) {
  const key = JSON.stringify([seed, matchId, rngSeed ?? seed + ":sim-rng"]);
  return Number.parseInt(fnv1a(key), 16) < 0x100000000 / 100;
}

// Private paired studies may permute entire rows before the Engine shuffles.
// Keep the original validated snapshot for each actor and every diagnostic.
function setupDeck(deck: DeckDefinition, rows: readonly number[] | undefined) {
  if (rows === undefined) return deck;
  if (
    rows.length !== deck.cards.length ||
    new Set(rows).size !== rows.length ||
    Array.from(rows).some((i) => !Number.isSafeInteger(i) || i < 0 || i >= rows.length)
  )
    throw Error("simulation:invalid_setup_permutation");
  return { ...deck, cards: rows.map((i) => deck.cards[i]!) };
}

export function createAiGameSimulator(
  dependencies: AiGameSimulatorDependencies,
  setupRows?: Partial<Record<Side, readonly number[]>>,
): {
  simulateAiGame: (config?: AiSimulationConfig) => AiSimulationSummary;
} {
  const {
    chooseDecisionForSimulation,
    simulationSideUsesSemanticRuntime,
    runnerHandUseDiagnosticsForSimulationAction,
    runnerReserveDiagnosticsForSimulationAction,
    runnerCentralPressureDiagnosticsForSimulationAction,
    runnerBreakerCoverageDiagnosticsForSimulationAction,
    runnerEconomySetupDiagnosticsForSimulationAction,
    tagPunishWindowDiagnosticsForSimulationAction,
    corpFutureRunIceDiagnosticsForSimulationAction,
    qualityTagsForAction,
  } = dependencies;

  function simulateAiGame(
    config: AiSimulationConfig = {},
  ): AiSimulationSummary {
    const trial = config.corpDefenseTrial ?? config.corpTurnTrial;
    if (trial) return simulateOpeningTurn(config, trial, runIsolated);
    return runIsolated(config);
  }

  function runIsolated(
    config: AiSimulationConfig,
    trace?: OpeningTrace,
  ): AiSimulationSummary {
    config = bindSimulationDecks(config);
    const deckSupportErrors = validateSimulationDeckSupport(config);
    if (deckSupportErrors.length > 0) {
      const runtimeFailures = deckSupportErrors.map(() =>
        classifiedSimulationRuntimeFailure({
          code: "simulation_deck_support_invalid",
          owner: "rules_contract",
          side: "runner",
          stateVersion: 0,
          timingPoint: "game.setup",
        }),
      );
      return {
        seed: config.seed ?? "ai-vs-ai-smoke",
        terminationKind: "runtime_failure",
        winner: "runtime_failure",
        actions: 0,
        turns: 0,
        finalAgendaPoints: { runner: 0, corp: 0 },
        finalStateHash: "fnv1a:00000000",
        eventLogLength: 0,
        replayOk: null,
        replayErrors: [],
        actionSequence: [],
        errors: runtimeFailures.map(simulationRuntimeFailureToken),
        runtimeFailures,
        cardPoolVersion: CURRENT_RULES_BASELINE.engineSchemaVersion,
        metrics: metricsFor(
          [],
          runtimeFailures,
          isHoldoutSeed(
            config.seed ?? "ai-vs-ai-smoke",
            SOAK_SEEDS.holdoutSeeds,
          ),
        ),
      };
    }

    const seed = config.seed ?? "ai-vs-ai-smoke";
    const simulationRng = createSimulationRng(
      config.simulationRngSeed ?? `${seed}:sim-rng`,
    );
    const runnerDeckDefinition =
      config.runnerDeck ??
      (config.runnerDeckId
        ? DEMO_DECKS[config.runnerDeckId]
        : ORIGINALSET_DEFAULT_DECKS.runner);
    const corpDeckDefinition =
      config.corpDeck ??
      (config.corpDeckId
        ? DEMO_DECKS[config.corpDeckId]
        : ORIGINALSET_DEFAULT_DECKS.corp);
    const deckIds = [runnerDeckDefinition.id, corpDeckDefinition.id];
    // A seed-bearing label is private. Use the same ID as for an unnamed
    // match, even when a short seed occurs inside the generated ID itself.
    const matchId =
      config.matchId !== undefined && !config.matchId.includes(seed)
        ? config.matchId
        : `ai-sim_${aiVariationKey(
            JSON.stringify(["simulation.match.v1", seed, ...deckIds]),
          )}`;
    const simulationScopeId = `ai-sim_${aiVariationKey(
      JSON.stringify(["simulation.scope.v1", matchId, ...deckIds]),
    )}`;
    const releaseRuntime = () => releaseAiMatchRuntime(simulationScopeId);
    releaseRuntime();
    try {
      return runSimulation(
        config,
        {
          seed,
          simulationRng,
          matchId,
          simulationScopeId,
          runnerDeckDefinition,
          corpDeckDefinition,
        },
        trace,
      );
    } finally {
      releaseRuntime();
    }
  }

  function runSimulation(
    settings: AiSimulationConfig,
    {
      seed,
      simulationRng,
      matchId,
      simulationScopeId,
      runnerDeckDefinition,
      corpDeckDefinition,
    }: {
      seed: string;
      simulationRng: SimulationRng;
      matchId: string;
      simulationScopeId: string;
      runnerDeckDefinition: DeckDefinition;
      corpDeckDefinition: DeckDefinition;
    },
    trace?: OpeningTrace,
  ): AiSimulationSummary {
    const {
      corpPositionCapture,
      corpStudyCapture: agendaCapture,
      corpDeckPreparationCapture,
      corpStrategyAdvice,
      corpStrategyCapture,
      corpDecisionDetails,
      corpOrderTrial,
      corpProjectTrial,
      corpScoreTrial,
      corpStrategyExperiment,
      ...config
    } = settings;
    const choosePlans = corpOrderTrial?.mode === "plan_competition";
    const chooseIce = choosePlans || corpOrderTrial?.mode === "ice_destination";
    if (
      corpDecisionDetails !== undefined &&
      (corpDecisionDetails !== true ||
        !corpStrategyCapture ||
        corpStrategyExperiment ||
        corpProjectTrial ||
        (corpOrderTrial && (!choosePlans || corpOrderTrial.actionIndex !== undefined)))
    )
      throw Error("corp_strategy:detail_config");
    const trialIndex =
      corpStrategyExperiment?.mode === "evaluate"
        ? corpStrategyExperiment.measuredAt ??
          corpStrategyExperiment.endingsAt ??
          corpStrategyExperiment.agendaAfterIceAt
        : undefined;
    const trialCount = corpStrategyExperiment
      ? Number("measuredAt" in corpStrategyExperiment) +
        Number("endingsAt" in corpStrategyExperiment) +
        Number("agendaAfterIceAt" in corpStrategyExperiment)
      : 0;
    if (
      corpStrategyExperiment &&
      (!corpStrategyCapture ||
        corpOrderTrial ||
        corpProjectTrial ||
        (corpStrategyExperiment.scope !== undefined &&
          corpStrategyExperiment.scope !== "tasks" &&
          corpStrategyExperiment.scope !== "midgame" &&
          corpStrategyExperiment.scope !== "portfolio") ||
        ("fundingPurposes" in corpStrategyExperiment &&
          corpStrategyExperiment.mode !== "evaluate") ||
        ("drawFunding" in corpStrategyExperiment &&
          (corpStrategyExperiment.mode !== "evaluate" ||
            corpStrategyExperiment.drawFunding !== true ||
            corpStrategyExperiment.firstClick !== true)) ||
        ("firstClick" in corpStrategyExperiment &&
          (corpStrategyExperiment.mode !== "evaluate" ||
            corpStrategyExperiment.firstClick !== true ||
            corpStrategyExperiment.scope !== "portfolio" ||
            corpStrategyExperiment.positionPlanning !== true ||
            corpStrategyExperiment.planReview !== true ||
            corpStrategyExperiment.fundingPurposes !== undefined ||
            trialCount > 0)) ||
        (trialCount > 0 &&
          (corpStrategyExperiment.mode !== "evaluate" ||
            trialCount > 1 ||
            trialIndex === undefined ||
            !Number.isSafeInteger(trialIndex) ||
            trialIndex < 0 ||
            trialIndex >= (config.maxActions ?? 120) ||
            corpStrategyExperiment.planReview !== true ||
            corpStrategyExperiment.continuation !== "bind" ||
            corpStrategyExperiment.scope !== "portfolio" ||
            corpStrategyExperiment.goalPressure !== true ||
            corpStrategyExperiment.defenseVariants !== true ||
            corpStrategyExperiment.resolveTies !== true ||
            corpStrategyExperiment.fundingPurposes !== undefined ||
            corpStrategyExperiment.actionIndex !== undefined)) ||
        (corpStrategyExperiment.mode !== "observe" &&
          corpStrategyExperiment.mode !== "evaluate" &&
          corpStrategyExperiment.mode !== "protection" &&
          corpStrategyExperiment.mode !== "opening") ||
        ((corpStrategyExperiment.mode === "protection" ||
          corpStrategyExperiment.mode === "opening") &&
          (corpStrategyExperiment.scope !== "tasks" ||
            (corpStrategyExperiment.mode === "protection"
              ? typeof corpStrategyExperiment.evaluateProtection !== "function"
              : typeof corpStrategyExperiment.evaluateOpening !== "function") ||
            !Number.isSafeInteger(corpStrategyExperiment.actionIndex) ||
            corpStrategyExperiment.actionIndex < 0 ||
            corpStrategyExperiment.actionIndex >=
              (config.maxActions ?? 120))) ||
        (corpStrategyExperiment.mode === "evaluate" &&
          ((corpStrategyExperiment.fundedInstallations !== undefined &&
            (corpStrategyExperiment.fundedInstallations !== true ||
              corpStrategyExperiment.fundingPurposes !== true)) ||
            (corpStrategyExperiment.fundingPurposes !== undefined &&
              (corpStrategyExperiment.fundingPurposes !== true ||
                corpStrategyExperiment.planReview !== true)) ||
            (corpStrategyExperiment.defenseVariants !== undefined &&
              (corpStrategyExperiment.defenseVariants !== true ||
                corpStrategyExperiment.scope !== "portfolio" ||
                corpStrategyExperiment.earlyDefense !== true)) ||
            ((corpStrategyExperiment.planReview !== undefined ||
              corpStrategyExperiment.goalPressure !== undefined) &&
              (corpStrategyExperiment.earlyDefense !== true ||
                corpStrategyExperiment.planReview !== true ||
                (corpStrategyExperiment.goalPressure !== undefined &&
                  corpStrategyExperiment.goalPressure !== true))) ||
            ((corpStrategyExperiment.incomeActions !== undefined ||
              corpStrategyExperiment.earlyDefense !== undefined) &&
              (corpStrategyExperiment.incomeActions !== true ||
                corpStrategyExperiment.resolveTies !== true ||
                corpStrategyExperiment.purposeCredits !== true ||
                (corpStrategyExperiment.earlyDefense !== undefined &&
                  corpStrategyExperiment.earlyDefense !== true))) ||
            ((corpStrategyExperiment.followUpOffers !== undefined ||
              corpStrategyExperiment.resolveTies !== undefined) &&
              (corpStrategyExperiment.continuation !== "bind" ||
                corpStrategyExperiment.followUpOffers !== true ||
                (corpStrategyExperiment.resolveTies !== undefined &&
                  corpStrategyExperiment.resolveTies !== true))) ||
            ((corpStrategyExperiment.continuation !== undefined ||
              corpStrategyExperiment.purposeCredits !== undefined) &&
              (corpStrategyExperiment.positionPlanning !== true ||
                corpStrategyExperiment.actionIndex !== undefined ||
                (corpStrategyExperiment.continuation !== undefined &&
                  !["observe", "bind"].includes(
                    corpStrategyExperiment.continuation,
                  )) ||
                (corpStrategyExperiment.purposeCredits !== undefined &&
                  corpStrategyExperiment.purposeCredits !== true))) ||
            (corpStrategyExperiment.positionPlanning &&
              corpStrategyExperiment.scope !== "portfolio") ||
            typeof corpStrategyExperiment.evaluate !== "function" ||
            (corpStrategyExperiment.actionIndex !== undefined &&
              (!Number.isSafeInteger(corpStrategyExperiment.actionIndex) ||
                corpStrategyExperiment.actionIndex < 0 ||
                corpStrategyExperiment.actionIndex >=
                  (config.maxActions ?? 120))))))
    )
      throw Error("corp_strategy:experiment_config");
    if (
      corpOrderTrial &&
      (!corpStrategyCapture ||
        (chooseIce && config.corpControllerMode === "random_legal_bot") ||
        ("searchMethod" in corpOrderTrial &&
          (!choosePlans ||
            !["pre_stage_2", "reference", "uniform", "guided"].includes(
              corpOrderTrial.searchMethod,
            ) ||
            config.corpDifficulty !== "hard" ||
            config.corpProfileId !== "corp-maestro-v0.1-hard" ||
            "plannedHqDraw" in corpOrderTrial ||
            "earlierAgenda" in corpOrderTrial ||
            Object.entries(maestroPlanCompetition).some(
              ([key, value]) => Reflect.get(corpOrderTrial, key) !== value,
            ))) ||
        (("plannedHqDraw" in corpOrderTrial || "earlierAgenda" in corpOrderTrial) &&
          (("plannedHqDraw" in corpOrderTrial && "earlierAgenda" in corpOrderTrial) ||
            ("plannedHqDraw" in corpOrderTrial
              ? corpOrderTrial.plannedHqDraw !== true
              : corpOrderTrial.earlierAgenda !== true) ||
            Object.entries(maestroPlanCompetition).some(
              ([key, value]) => Reflect.get(corpOrderTrial, key) !== value,
            ))) ||
        ("scoreHorizon" in corpOrderTrial &&
          (!choosePlans || corpOrderTrial.scoreHorizon !== true || corpOrderTrial.hqHold !== true)) ||
        ("earlyFort" in corpOrderTrial &&
          (!choosePlans || corpOrderTrial.earlyFort !== true)) ||
        ("centralDefense" in corpOrderTrial &&
          (!choosePlans || corpOrderTrial.centralDefense !== true)) ||
        ("contestedInstall" in corpOrderTrial &&
          (!choosePlans ||
            corpOrderTrial.contestedInstall !== true ||
            corpOrderTrial.hqHold !== true)) ||
        ("hqHold" in corpOrderTrial &&
          (!choosePlans ||
            corpOrderTrial.hqHold !== true ||
            corpOrderTrial.developmentDiscount === undefined)) ||
        ("developmentDiscount" in corpOrderTrial &&
          (!choosePlans ||
            !Number.isFinite(corpOrderTrial.developmentDiscount) ||
            corpOrderTrial.developmentDiscount < 0 ||
            corpOrderTrial.developmentDiscount > 1)) ||
        (corpOrderTrial.actionIndex === undefined
          ? !chooseIce
          : !Number.isSafeInteger(corpOrderTrial.actionIndex) ||
            corpOrderTrial.actionIndex < 0 ||
            corpOrderTrial.actionIndex >= (config.maxActions ?? 120)) ||
        !["reference", "deadline", "ice_destination", "plan_competition"].includes(
          corpOrderTrial.mode,
        ))
    )
      throw Error("corp_order:config");
    if (
      corpProjectTrial &&
      (!corpStrategyCapture ||
        corpOrderTrial ||
        !Number.isSafeInteger(corpProjectTrial.actionIndex) ||
        corpProjectTrial.actionIndex < 0 ||
        corpProjectTrial.actionIndex >= (config.maxActions ?? 120) ||
        ![
          "reference",
          "finance",
          "install",
          "budget",
          "risk",
          "progress",
          "sequence",
          "horizon",
        ].includes(corpProjectTrial.mode))
    )
      throw Error("corp_project:config");
    if (corpStrategyAdvice !== undefined && !corpStrategyCapture)
      throw Error("corp_offers:advice_without_capture");
    if (corpStrategyCapture && (agendaCapture || corpDeckPreparationCapture))
      throw Error("corp_strategy:duplicate_capture");
    const withStudy = !!(agendaCapture || corpStrategyCapture);
    if (
      corpScoreTrial &&
      (corpOrderTrial ||
        corpStrategyExperiment ||
        corpProjectTrial ||
        withStudy ||
        config.aiDecisionRuntimeOptions ||
        config.corpControllerMode === "random_legal_bot" ||
        config.runnerControllerMode === "random_legal_bot")
    )
      throw Error("corp_continuation:incompatible_controller");
    const continuation = corpScoreTrial
      ? new CorpScoreContinuation(corpScoreTrial)
      : undefined;
    if (
      withStudy &&
      (corpPositionCapture ||
        config.aiDecisionRuntimeOptions ||
        config.corpControllerMode === "random_legal_bot" ||
        config.runnerControllerMode === "random_legal_bot")
    )
      throw Error("corp_study:incompatible_controller_or_capture");
    const agendaStudy = withStudy ? createCorpAgendaRecorder() : undefined;
    const iceTrace = chooseIce ? createIceDestinationTrace() : undefined;
    const planTrace = choosePlans ? createPlanExecutionTrace() : undefined;
    if (corpPositionCapture || withStudy || corpDeckPreparationCapture)
      checkCorpStudyDecks(corpDeckDefinition, runnerDeckDefinition);
    const source = config.deckSnapshots?.corp;
    if ((corpDeckPreparationCapture || corpStrategyCapture) && !source)
      throw Error("corp_preparation:missing_corp_snapshot");
    const preparation =
      (corpDeckPreparationCapture || corpStrategyCapture) && source
        ? prepareBoundCorpDeck(source)
        : undefined;
    const positionPlan =
      corpStrategyExperiment?.mode === "evaluate" &&
      corpStrategyExperiment.continuation
        ? new CorpPositionPlan(
            corpStrategyExperiment.continuation === "bind",
            corpStrategyExperiment.measuredAt,
          )
        : undefined;
    const strategy =
      corpStrategyCapture && preparation
        ? createCorpStrategyRecorder(
            preparation,
            corpStrategyAdvice,
            corpStrategyExperiment,
            corpDecisionDetails
              ? choosePlans
                ? "plan_competition"
                : "reference"
              : undefined,
          )
        : undefined;
    let state = createGame({
      matchId,
      ...(config.rulesFormatId !== undefined
        ? { rulesFormatId: config.rulesFormatId }
        : {}),
      seed,
      agendaPointsToWin: config.agendaPointsToWin ?? 7,
      runnerDeck: setupDeck(runnerDeckDefinition, setupRows?.runner),
      corpDeck: setupDeck(corpDeckDefinition, setupRows?.corp),
      ...(config.runnerDeckMetadata
        ? { runnerDeckMetadata: config.runnerDeckMetadata }
        : {}),
      ...(config.corpDeckMetadata
        ? { corpDeckMetadata: config.corpDeckMetadata }
        : {}),
      controllers: {
        runner: {
          controllerId: "runner-ai",
          side: "runner",
          type: "ai",
          displayName: "Runner KI",
          difficulty: config.runnerDifficulty ?? "normal",
          profileId:
            config.runnerProfileId ??
            `runner-ai-v0.9-${config.runnerDifficulty ?? "normal"}`,
        },
        corp: {
          controllerId: "corp-ai",
          side: "corp",
          type: "ai",
          displayName: "Corp KI",
          difficulty: config.corpDifficulty ?? "normal",
          profileId:
            config.corpProfileId ??
            `corp-ai-v0.9-${config.corpDifficulty ?? "normal"}`,
        },
      },
    });
    const initial = structuredClone(state);
    const performanceSink = trace ? undefined : simulationPerformanceSink(settings);
    let performance = performanceSink ? createPerformanceObserver() : undefined;
    const positions =
      corpPositionCapture || withStudy
        ? createCorpPositionRecorder(state.matchId)
        : undefined;
    const deckSnapshots: Record<Side, AiDeckStrategyDeckSnapshot> = {
      runner: deckSnapshotForSimulation(
        runnerDeckDefinition,
        state.deckMetadata?.runner ?? config.runnerDeckMetadata,
        config.deckSnapshots?.runner,
      ),
      corp: deckSnapshotForSimulation(
        corpDeckDefinition,
        state.deckMetadata?.corp ?? config.corpDeckMetadata,
        config.deckSnapshots?.corp,
      ),
    };
    const buildAiDecisionInput = createSimulationInputBuilder(deckSnapshots);
    // This side-aware history belongs only to the current simulation run.
    const chronicle = new AiDecisionChronicle();
    const actionSequence: AiSimulationSummary["actionSequence"] = [];
    const agendaProgression = createAgendaProgressionObserver();
    const errors: string[] = [];
    const runtimeFailures: AiSimulationRuntimeFailure[] = [];
    const maxActions = config.maxActions ?? 120;
    let completedTurns = 0;
    let followUp:
      | import("../plans/corp-project-sequence").CorpScoreHandoff
      | undefined;

    for (let index = 0; index < maxActions && !state.winner; index += 1) {
      const sideSelection = selectAiDecisionSideForState(state);
      if (!sideSelection.side) {
        if (sideSelection.terminal) break;
        const failure = classifiedSimulationRuntimeFailure({
          code: "simulation_no_decision_side",
          owner: "rules_contract",
          side: state.activeSide,
          stateVersion: state.stateVersion,
          timingPoint: state.timingPoint,
        });
        runtimeFailures.push(failure);
        errors.push(simulationRuntimeFailureToken(failure));
        break;
      }
      const side = sideSelection.side;
      const ranking: CorpRankingProbe | undefined =
        strategy && side === "corp" ? {} : undefined;
      const input = buildAiDecisionInput(state, side, {
        chronicle,
        ...(ranking ? { corpRankingProbe: ranking } : {}),
        difficulty:
          side === "runner"
            ? (config.runnerDifficulty ?? "normal")
            : (config.corpDifficulty ?? "normal"),
        actionNumber: index,
        decisionId: `${simulationScopeId}:${index}:${side}`,
        profileId:
          side === "runner"
            ? (config.runnerProfileId ??
              `runner-ai-v0.9-${config.runnerDifficulty ?? "normal"}`)
            : (config.corpProfileId ??
              `corp-ai-v0.9-${config.corpDifficulty ?? "normal"}`),
      });
      const decisionStart = config.diagnosticDecisionTime
        ? globalThis.performance.now()
        : undefined;
      if (positions && side === "corp") positions.beforeChoice(input);
      const measurement =
        side === "corp" ? agendaStudy?.before(input) : undefined;
      const projectTrial =
        followUp &&
        measurement &&
        side === "corp" &&
        followUp.turn === input.playerView.turnSerial
          ? {
              index,
              version: input.playerView.stateVersion,
              decisionId: input.decisionId,
              mode:
                corpProjectTrial?.mode === "horizon"
                  ? ("horizon" as const)
                  : ("sequence" as const),
              followUp,
            }
          : corpProjectTrial?.actionIndex === index
            ? {
                index,
                version: input.playerView.stateVersion,
                decisionId: input.decisionId,
                mode: corpProjectTrial.mode,
              }
            : undefined;
      if (choosePlans && corpOrderTrial.actionIndex === index && !measurement)
        throw Error("corp_order:main_window");
      let corpProtectionOrder;
      let maestro: ReturnType<typeof prepareMaestroSearch> | undefined;
      if (
        corpOrderTrial?.mode === "ice_destination" ||
        corpOrderTrial?.mode === "plan_competition"
      ) {
        if (measurement && side === "corp" && iceTrace) {
          const preview: IcePreview = (probe) =>
            chooseDecisionForSimulation(
              side,
              input,
              {
                ...config,
                aiDecisionRuntimeOptions: {
                  ...config.aiDecisionRuntimeOptions,
                  ...simulationEngineRuntimeOptions(state, side),
                  persistTacticalPlanMemory: false,
                  corpAgendaProbe: probe,
                },
              },
              simulationRng,
            );
          const trialHere =
            corpOrderTrial.actionIndex === undefined ||
            corpOrderTrial.actionIndex === index;
          if (choosePlans && corpOrderTrial.searchMethod && trialHere) {
            maestro = prepareMaestroSearch(
              input,
              bindPlanForecast(
                input,
                createForecastQuote(state, input, deckSnapshots.corp, true),
              ),
              preview,
              corpOrderTrial.searchMethod,
              corpDecisionDetails === true,
            );
            corpProtectionOrder = maestro.order;
          } else if (input.playerView.own.clicks === 2 && trialHere)
            corpProtectionOrder = prepareIceDestinationTrial(
              input,
              createCorpTurnForecast(state, true),
              preview,
            );
          else if (!choosePlans && input.playerView.own.clicks === 1)
            corpProtectionOrder = iceTrace.followUp(
              input,
              createCorpTurnForecast(state, true),
              preview,
            );
        }
      } else if (corpOrderTrial?.actionIndex === index) {
        if (!ranking?.before || !measurement || !preparation || side !== "corp")
          throw Error("corp_order:main_window");
        corpProtectionOrder = createCorpOrderTrial(
          input,
          ranking.before,
          measurement.features,
          preparation,
          corpOrderTrial.mode,
        );
      }
      // A released P3 central is a conditional exchange of the same ICE.
      // Only a genuinely free decision enters the ordinary portfolio vote.
      const compete =
        choosePlans &&
        !maestro &&
        measurement &&
        !corpProtectionOrder &&
        (corpOrderTrial.actionIndex === undefined ||
          corpOrderTrial.actionIndex === index);
      const competition = compete
        ? bindPlanForecast(input, createForecastQuote(state, input, deckSnapshots.corp, true))
        : undefined;
      const strategyRequest =
        strategy && ranking
          ? strategy.beforeChoice(
              input,
              ranking,
              measurement,
              maestro?.competition ??
                (compete && competition
                  ? preparePlanCompetition(
                      competition.forecast,
                      competition.review(
                        false,
                        corpOrderTrial.contestedInstall
                          ? corpOrderTrial.developmentDiscount
                          : undefined,
                      ),
                      corpOrderTrial,
                    )
                  : undefined),
            )
          : undefined;
      if (maestro) {
        if (!measurement?.probe.strategy || !strategyRequest)
          throw Error("corp_order:missing_maestro_comparison");
        Object.assign(measurement.probe.strategy, maestro.strategy);
      }
      if (
        projectTrial &&
        (!measurement || side !== "corp" || !measurement.probe.strategy)
      )
        throw Error("corp_project:main_window");
      const checkpoint = config.testOnlyDecisionCheckpointCapture;
      let captureRejected: (() => void) | undefined;
      if (checkpoint) {
        const capture = () => checkpoint.capture({
          seed,
          actionIndex: index,
          side,
          state: structuredClone(state),
          input: structuredClone(input),
          deckSnapshot: structuredClone(deckSnapshots[side]),
        });
        if ("actionIndices" in checkpoint) {
          if (checkpoint.actionIndices.includes(index)) capture();
        } else if (checkpoint.select({
          actionIndex: index,
          stateVersion: input.playerView.stateVersion,
          choiceSource: input.playerView.pendingChoice?.source,
        })) {
          capture();
        } else if (checkpoint.captureOnFailure) {
          captureRejected = capture;
        }
      }
      const scoreReview = continuation?.prepare(input);
      const evaluation = strategyRequest && corpStrategyExperiment?.mode === "evaluate" &&
        corpStrategyExperiment.positionPlanning && corpStrategyExperiment.planReview
        ? bindPlanForecast(input, createForecastQuote(
            state, input, deckSnapshots.corp, corpStrategyExperiment.incomeActions === true,
          ))
        : undefined;
      let decision: AiDecision;
      try {
        decision = chooseDecisionForSimulation(
          side,
          input,
          {
            ...config,
            aiDecisionRuntimeOptions: {
              ...config.aiDecisionRuntimeOptions,
              ...simulationEngineRuntimeOptions(state, side),
              ...(measurement ? { corpAgendaProbe: measurement.probe } : {}),
              ...(strategyRequest
                ? {
                    corpStrategyRequest:
                      corpStrategyExperiment?.mode === "evaluate" &&
                      corpStrategyExperiment.positionPlanning
                        ? {
                            ...strategyRequest,
                            ...comparisonForecast(
                              evaluation?.forecast ?? createCorpTurnForecast(
                                state,
                                corpStrategyExperiment.incomeActions === true,
                              ),
                              corpStrategyExperiment.firstClick,
                              corpStrategyExperiment.drawFunding
                                ? drawFundingReview(
                                    state,
                                    strategy?.recordDrawComparison,
                                  )
                                : undefined,
                            ),
                            ...(corpStrategyExperiment.incomeActions
                              ? { incomeActions: true as const }
                              : {}),
                            ...(corpStrategyExperiment.earlyDefense
                              ? { earlyDefense: true as const }
                              : {}),
                            ...(corpStrategyExperiment.defenseVariants
                              ? { defenseVariants: true as const }
                              : {}),
                            ...(corpStrategyExperiment.fundingPurposes
                              ? { fundingPurposes: true as const }
                              : {}),
                            ...(corpStrategyExperiment.fundedInstallations
                              ? { fundedInstallations: true as const }
                              : {}),
                            ...(corpStrategyExperiment.endingsAt === index
                              ? { collectEndings: true as const }
                              : {}),
                            ...(corpStrategyExperiment.agendaAfterIceAt === index
                              ? { agendaAfterIce: true as const }
                              : {}),
                            ...(evaluation
                              ? {
                                  planCheck: evaluation.review(
                                    corpStrategyExperiment.defenseVariants ===
                                      true,
                                  ),
                                }
                              : {}),
                            ...(corpStrategyExperiment.goalPressure
                              ? { goalPressure: true as const }
                              : {}),
                            ...(positionPlan ? { plan: positionPlan } : {}),
                            ...(corpStrategyExperiment.followUpOffers
                              ? { followUpOffers: true as const }
                              : {}),
                            ...(corpStrategyExperiment.resolveTies
                              ? { resolveTies: true as const }
                              : {}),
                            ...(corpStrategyExperiment.purposeCredits
                              ? { purposeCredits: true as const }
                              : {}),
                          }
                        : strategyRequest,
                  }
                : {}),
              ...(scoreReview ? { corpScoreReview: scoreReview } : {}),
              ...(projectTrial ? { corpProjectTrial: projectTrial } : {}),
              ...(corpProtectionOrder ? { corpProtectionOrder } : {}),
            },
          },
          simulationRng,
        );
      } catch (error) {
        if (projectTrial || strategyRequest || chooseIce || continuation)
          throw error;
        const failure = classifySimulationRuntimeFailure(error, {
          side,
          stateVersion: state.stateVersion,
          timingPoint: state.timingPoint,
        });
        captureRejected?.();
        runtimeFailures.push(failure);
        errors.push(simulationRuntimeFailureToken(failure));
        break;
      }
      if (decisionStart !== undefined)
        config.diagnosticDecisionTime!(
          index,
          side,
          globalThis.performance.now() - decisionStart,
        );
      if (projectTrial) {
        const search = measurement?.probe.strategy?.search;
        const next = search?.sequence;
        // A released priority decision still belongs to the Engine. Never
        // apply a changed line via randomized selection.
        const released =
          followUp &&
          next &&
          next.reason === "protected_priority" &&
          next.reference === next.selected &&
          ["P0", "P1", "P2", "P3"].includes(next.priority) &&
          decision.selectionKind === "engine_randomized_ice_install_selection";
        if (
          !(followUp ? next : search?.projectTrial) ||
          (decision.selectionKind !== "direct" && !released)
        )
          throw Error("corp_project:protected_execution");
      }
      if (
        trace &&
        index >= 3 &&
        index <= 6 &&
        decision.selectionKind !== undefined &&
        decision.selectionKind !== "direct"
      )
        throw new CorpTurnUnavailable("random");
      const randomizedResult = applySimulationEngineSelection(
        state,
        side,
        decision,
        `ai-sim-${index}`,
      );
      const action =
        decision.selectionKind === undefined ||
        decision.selectionKind === "direct"
          ? input.legalActions.find(
              (candidate) => candidate.actionId === decision.actionId,
            )
          : randomizedResult?.ok
            ? randomizedResult.receipt.selectedLegalAction
            : undefined;
      if (!action) {
        const failure = classifiedSimulationRuntimeFailure({
          code:
            randomizedResult && !randomizedResult.ok
              ? `engine_apply_${decision.selectionKind}_rejected:${randomizedResult.error.code}`
              : "simulation_selected_action_not_legal",
          illegalAction: true,
          owner: randomizedResult ? "rules_contract" : "scheduler",
          side,
          stateVersion: state.stateVersion,
          timingPoint: state.timingPoint,
        });
        captureRejected?.();
        runtimeFailures.push(failure);
        errors.push(simulationRuntimeFailureToken(failure));
        break;
      }
      if (trace && index >= 3 && index <= 6) trace.step(input, action);
      const stateBeforeAction = state;
      const directCommand: PlayerAction = {
        matchId: state.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
        idempotencyKey: `ai-sim-${index}`,
      };
      const result =
        randomizedResult ??
        applyAction(state, directCommand, { publicEventsMode: "latest" });
      if (!result.ok) {
        const failure = classifiedSimulationRuntimeFailure({
          code: `engine_apply_action_rejected:${result.error.code}`,
          illegalAction: true,
          owner: "rules_contract",
          side,
          stateVersion: state.stateVersion,
          timingPoint: action.timingPoint,
        });
        captureRejected?.();
        runtimeFailures.push(failure);
        errors.push(simulationRuntimeFailureToken(failure));
        break;
      }
      if (performance) {
        try {
          performance.observe(stateBeforeAction, result.state, result.event);
        } catch (error) {
          performance = undefined;
          reportPerformanceFailure(error);
        }
      }
      measurement?.applied(
        action,
        decision.selectionKind ?? "direct",
        result.event.stateVersionBefore,
        result.stateHash,
      );
      iceTrace?.applied(
        input,
        action,
        (decision.selectionKind ?? "direct") === "direct",
        corpProtectionOrder?.mode === "ice_destination"
          ? corpProtectionOrder
          : undefined,
        measurement?.probe.iceRecommendation,
        maestro ? strategyRequest?.observation : measurement?.probe.iceObservation,
      );
      planTrace?.applied(
        input,
        action,
        (decision.selectionKind ?? "direct") === "direct",
        measurement?.probe.strategy?.search?.strategicChoice,
        strategyRequest?.observation,
      );
      continuation?.applied(
        input,
        action,
        (decision.selectionKind ?? "direct") === "direct",
        scoreReview,
      );
      positionPlan?.applied(
        input,
        action,
        result.state.corp.credits,
        result.state.corp.clicks,
        (decision.selectionKind ?? "direct") === "direct",
        measurement?.probe.strategy?.search?.strategicChoice?.block,
      );
      // Only a confirmed delegation can open the immediately following comparison.
      followUp = measurement?.probe.strategy?.search?.projectTrial?.handoff;
      if (config.diagnosticAppliedActionCapture) {
        let application: AiSimulationAppliedActionCapture["application"] = {
          kind: "direct",
          command: directCommand,
        };
        if (decision.selectionKind && decision.selectionKind !== "direct") {
          if (!decision.engineCommand || !randomizedResult?.ok)
            throw new Error("simulation_capture_randomized_receipt_missing");
          application = {
            kind: decision.selectionKind,
            command: {
              ...decision.engineCommand,
              idempotencyKey: `ai-sim-${index}`,
            },
            receipt: randomizedResult.receipt,
          };
        }
        config.diagnosticAppliedActionCapture(
          structuredClone({
            seed,
            actionIndex: index,
            side,
            stateBefore: stateBeforeAction,
            stateAfter: result.state,
            input,
            decision,
            legalAction: action,
            application,
          }),
        );
      }
      const { targetServerId, corpNewRemoteCreated, runnerRunStarted } =
        simulationActionLocation(
          action,
          result.event,
          stateBeforeAction,
          result.state,
        );
      if (
        measurement && (corpDecisionDetails || strategyRequest?.observation) &&
        action.type === "install_card" && action.payload?.placement === "ice"
      ) {
        const receipt = randomizedResult?.ok ? randomizedResult.receipt : undefined;
        strategy?.recordIce(index, {
          action: action.actionId,
          version: result.event.stateVersionBefore,
          ...(corpNewRemoteCreated && targetServerId ? { created: targetServerId } : {}),
          source: action.source,
          installed: result.state.corp.servers.find((s) => s.ice.includes(action.source))?.id ?? null,
          draw: receipt && "planStepId" in receipt && !("choiceId" in receipt)
            ? {
                version: receipt.stateVersionBefore,
                step: receipt.planStepId,
                action: receipt.selectedCandidate.actionId,
                target: receipt.selectedCandidate.targetServerId,
              }
            : null,
        });
      }
      const targetCardIds = targetCardIdsForSimulationAction(
        input,
        decision,
        action,
        result.event,
        stateBeforeAction,
      );
      const targetCardType = targetCardIds[0]
        ? cardTargetTypeForInstance(stateBeforeAction, targetCardIds[0])
        : undefined;
      const { added: advancementCountersAdded, advancedCardIds } =
        advancementChangesForSimulationAction(stateBeforeAction, result.state);
      const advancementTargetTypes = sortedUniqueProgressionCardTargetTypes(
        advancedCardIds.map((cardId) =>
          cardTargetTypeForInstance(result.state, cardId),
        ),
      );
      const scoreActionsAvailable =
        side === "corp"
          ? input.legalActions.filter(
              (candidate) => candidate.type === "score_agenda",
            ).length
          : 0;
      const advancedAgendaStealSource = advancedAgendaStealSourceForAction(
        stateBeforeAction,
        action,
        targetCardIds,
      );
      const finalAdvance = finalAdvanceAssessmentForSimulationAction(
        stateBeforeAction,
        result.state,
        input,
        action,
        targetServerId,
        advancedCardIds,
        advancementCountersAdded,
      );
      agendaProgression.observe({
        before: stateBeforeAction,
        after: result.state,
        actionIndex: index,
        turn: completedTurns + 1,
        targetCardIds,
        ...(finalAdvance.targetCardId
          ? { finalAdvanceTargetId: finalAdvance.targetCardId }
          : {}),
      });
      const protectBeforeAdvance = isProtectBeforeAdvanceSimulationAction(
        stateBeforeAction,
        result.state,
        input,
        action,
        targetServerId,
      );
      const runnerHandUse = runnerHandUseDiagnosticsForSimulationAction(
        input,
        decision,
        action,
        targetServerId,
      );
      const runnerReserve = runnerReserveDiagnosticsForSimulationAction(
        input,
        action,
        targetServerId,
        result.state,
        runnerRunStarted === true,
      );
      const runnerCentralPressure =
        runnerCentralPressureDiagnosticsForSimulationAction(
          input,
          action,
          targetServerId,
        );
      const runnerCoverage =
        runnerBreakerCoverageDiagnosticsForSimulationAction(
          input,
          action,
          targetServerId,
          runnerRunStarted === true,
        );
      const runnerEconomySetup =
        runnerEconomySetupDiagnosticsForSimulationAction(
          input,
          action,
          targetServerId,
          result.state,
          runnerRunStarted === true,
        );
      const tagPunishDiagnostics =
        tagPunishWindowDiagnosticsForSimulationAction(
          input,
          action,
          decision,
          stateBeforeAction,
          result.state,
          result.event.publicPayload,
        );
      const corpFutureRunIce = corpFutureRunIceDiagnosticsForSimulationAction(
        input,
        action,
      );
      const runnerArchivesVisibility =
        runnerArchivesVisibilityDiagnosticsForSimulationAction(
          input,
          action,
          targetServerId,
        );
      const decisionOpportunity = assessDecisionOpportunity(input, action);
      const actionCapacityDiagnostics =
        actionCapacityDiagnosticsForSimulationDecision(decision);
      actionSequence.push({
        side,
        stateVersionBefore: result.event.stateVersionBefore,
        decisionOpportunity: decisionOpportunity.kind,
        legalActionCount: decisionOpportunity.legalActionCount,
        actionableAlternativeCount:
          decisionOpportunity.actionableAlternativeCount,
        selectedActionId: simulationSafeSelectedActionId(
          action,
          targetServerId,
        ),
        actionType: action.type,
        eventType: result.event.type,
        timingPoint: action.timingPoint,
        actionsRemainingBefore: input.playerView.own.clicks,
        turnNumber: completedTurns + 1,
        ...selfplayTraceFactsForSimulationDecision(decision, config),
        ...actionCapacityDiagnostics,
        reasonCode: decision.reasonCode,
        explanation: decision.explanation,
        confidence: decision.confidence ?? 0,
        evidence: safeEvidenceForSimulationDecision(decision),
        fallbackUsed: decision.fallbackUsed,
        timeoutUsed: decision.timeoutUsed ?? false,
        ...(targetServerId ? { targetServerId } : {}),
        ...(corpNewRemoteCreated ? { corpNewRemoteCreated } : {}),
        ...(runnerRunStarted ? { runnerRunStarted } : {}),
        ...(advancementCountersAdded > 0 ? { advancementCountersAdded } : {}),
        ...(scoreActionsAvailable > 0 ? { scoreActionsAvailable } : {}),
        ...(targetCardType ? { targetCardType } : {}),
        ...(advancementTargetTypes.length > 0
          ? { advancementTargetTypes }
          : {}),
        ...(advancedAgendaStealSource
          ? {
              advancedAgendaStolen: true,
              advancedAgendaStealSource,
            }
          : {}),
        ...(finalAdvance.finalAdvance
          ? {
              finalAdvance: true,
              ...(finalAdvance.unsafeFinalAdvance
                ? { unsafeFinalAdvance: true }
                : {}),
              ...(finalAdvance.protectedFinalAdvance
                ? { protectedFinalAdvance: true }
                : {}),
              remoteProtectionScore: finalAdvance.remoteProtectionScore,
              runnerContestRisk: finalAdvance.runnerContestRisk,
              advancesRemainingAfterAction:
                finalAdvance.advancesRemainingAfterAction,
            }
          : {}),
        ...(protectBeforeAdvance ? { protectBeforeAdvance: true } : {}),
        ...runnerHandUse,
        ...runnerReserve,
        ...runnerCentralPressure,
        ...runnerCoverage,
        ...runnerEconomySetup,
        ...tagPunishDiagnostics,
        ...corpFutureRunIce,
        ...runnerArchivesVisibility,
        ...(typeof action.payload?.placement === "string"
          ? { installPlacement: action.payload.placement }
          : {}),
        qualityTags: qualityTagsForAction(input, action, decision),
        stateHashAfter: result.stateHash,
      });
      if (result.event.type === "end_turn") completedTurns += 1;
      state = result.state;
    }

    const replay =
      config.replayPolicy === "always" ||
      errors.length > 0 ||
      inReplaySample(seed, matchId, config.simulationRngSeed)
        ? replayEvents(initial, state.eventLog)
        : null;
    const replayOk = replay?.ok ?? null;
    const runnerView = getPlayerView(state, "runner", { publicEventLimit: 0 });
    const corpView = getPlayerView(state, "corp", { publicEventLimit: 0 });
    const terminationKind: AiSimulationSummary["terminationKind"] = state.winner
      ? "game_result"
      : errors.length > 0
        ? "runtime_failure"
        : "action_limit";
    const summary: AiSimulationSummary = {
      matchId,
      seed,
      terminationKind,
      winner:
        state.winner ??
        (terminationKind === "runtime_failure"
          ? "runtime_failure"
          : "action_limit_reached"),
      ...(state.gameEndReason ? { gameEndReason: state.gameEndReason } : {}),
      actions: actionSequence.length,
      turns: completedTurns,
      finalAgendaPoints: {
        runner: runnerView.own.agendaPoints,
        corp: corpView.own.agendaPoints,
      },
      finalStateHash: hashState(state),
      eventLogLength: state.eventLog.length,
      replayOk,
      replayErrors: replay?.errors ?? [],
      actionSequence,
      agendaProgressionOutcomes: agendaProgression.outcomes(),
      errors,
      runtimeFailures,
      cardPoolVersion: CURRENT_RULES_BASELINE.engineSchemaVersion,
      metrics: metricsFor(
        actionSequence,
        runtimeFailures,
        isHoldoutSeed(seed, SOAK_SEEDS.holdoutSeeds),
      ),
    };
    if (corpProjectTrial && !actionSequence[corpProjectTrial.actionIndex])
      throw Error("corp_project:unreached_window");
    if (
      corpOrderTrial?.actionIndex !== undefined &&
      !actionSequence[corpOrderTrial.actionIndex]
    )
      throw Error("corp_order:unreached_window");
    if (positions) {
      const batch = positions.finish(summary, replay?.actualFinalStateHash ?? null);
      if (agendaStudy) {
        const study = agendaStudy.finish(summary, batch, {
          seed,
          simulationRngSeed: config.simulationRngSeed ?? `${seed}:sim-rng`,
          rulesRevision: CURRENT_RULES_BASELINE.rulesVersion,
          formatRevision: initial.rulesFormatRevision,
          formatId: initial.rulesFormatId,
          ...(deckSnapshots.corp.deckHash
            ? { corpDeckHash: deckSnapshots.corp.deckHash }
            : {}),
          ...(deckSnapshots.runner.deckHash
            ? { runnerDeckHash: deckSnapshots.runner.deckHash }
            : {}),
          corpProfileId:
            config.corpProfileId ??
            `corp-ai-v0.9-${config.corpDifficulty ?? "normal"}`,
          runnerProfileId:
            config.runnerProfileId ??
            `runner-ai-v0.9-${config.runnerDifficulty ?? "normal"}`,
          corpDifficulty: config.corpDifficulty ?? "normal",
          runnerDifficulty: config.runnerDifficulty ?? "normal",
          agendaPointsToWin: initial.agendaPointsToWin,
          maxActions,
        });
        if (corpStrategyCapture && strategy)
          corpStrategyCapture(
            strategy.finish(
              summary,
              study,
              positionPlan?.reviews,
              iceTrace?.rows,
              planTrace?.rows,
            ),
          );
        else agendaCapture?.(study);
      } else corpPositionCapture?.(batch);
    }
    if (preparation && corpDeckPreparationCapture) {
      if (!positions)
        assertCorpStudyReplay(summary, replay?.actualFinalStateHash ?? null);
      corpDeckPreparationCapture({
        matchId: initial.matchId,
        finalStateHash: summary.finalStateHash,
        preparation,
      });
    }
    if (performance && performanceSink) {
      const player = (s: Side): PerformancePlayer => ({
        controller: config[`${s}ControllerMode`] === "random_legal_bot"
          ? "random_legal_bot" : "ai",
        profile: config[`${s}ProfileId`] ??
          `${s}-ai-v0.9-${config[`${s}Difficulty`] ?? "normal"}`,
        difficulty: config[`${s}Difficulty`] ?? "normal",
        deckId: config.deckSnapshots?.[s]?.sourceDeckId ?? deckSnapshots[s].sourceDeckId ??
          (s === "runner" ? runnerDeckDefinition : corpDeckDefinition).id,
        deckVersion: config.deckSnapshots?.[s]?.deckVersion ?? null,
        snapshot: config.deckSnapshots?.[s]?.deckSnapshotId ??
          (s === "runner" ? runnerDeckDefinition : corpDeckDefinition).id,
      });
      performanceSink(
        performance.finish(state, { runner: player("runner"), corp: player("corp") }, {
          status: terminationKind !== "game_result" ? "interrupted"
            : replayOk === false || errors.length ? "invalid" : "finished",
          winner: state.winner,
          reason: state.gameEndReason ?? terminationKind,
          points: { ...summary.finalAgendaPoints },
          finalHash: summary.finalStateHash,
          replayOk,
        }),
      );
    }
    return summary;
  }

  return { simulateAiGame };
}

function runnerArchivesVisibilityDiagnosticsForSimulationAction(
  input: AiDecisionInput,
  action: LegalAction,
  targetServerId: string | undefined,
): ActionSequenceEntryDiagnostics {
  if (
    input.side !== "runner" ||
    action.type !== "start_run" ||
    targetServerId !== "archives"
  ) {
    return {};
  }
  const visibleArchives =
    input.playerView.servers.find((server) => server.id === "archives")?.root ??
    [];
  const knownCards = visibleArchives.filter(
    (card) => card.known && typeof card.definitionId === "number",
  );
  const unknownCardCount = Math.max(
    0,
    input.playerView.opponent.discardCount - knownCards.length,
  );
  const visibleFingerprint = fnv1a(
    knownCards
      .map(
        (card) =>
          `${card.instanceId}:${card.definitionId ?? "unknown"}:${card.type ?? "unknown"}`,
      )
      .sort()
      .join("|"),
  );
  return {
    runnerArchivesKnownCardCount: knownCards.length,
    runnerArchivesUnknownCardCount: unknownCardCount,
    runnerArchivesKnownAgenda: knownCards.some(
      (card) => card.type === "agenda",
    ),
    runnerArchivesVisibleFingerprint: `fnv1a:${visibleFingerprint}`,
  };
}
