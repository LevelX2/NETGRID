import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { chooseRunnerAction } from "./index";
import type { AiDeckStrategyProfile } from "./deck-doctrine-strategy";
import type { AiDeckStrategyDeckSnapshot } from "./deck-strategy-snapshot";
import type { SemanticRuntimeChoice } from "./runtime/semantic-runtime-types";
import {
  CURRENT_RULES_BASELINE,
  actionAmountParameterKey,
  isCanonicalCapabilityId,
  ORIGINALSET_DEFAULT_DECKS,
  CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
  CORP_AGENDA_INSTALL_RISK_VERSION,
  CORP_ACTION_RISK_VERSION,
  type AiDecisionInput,
  type AiDifficulty,
  type LegalAction,
  type PlayerView,
  type PublicGameEvent,
  type Side,
  type VisibleCard,
} from "@netgrid/shared";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "./plans/turn-planning-contracts";
import { withEffectiveRunQuote } from "./effective-run-quote.test-support";

export function aiInput(
  side: Side,
  legalActions: LegalAction[],
): AiDecisionInput {
  for (const action of legalActions) action.expiresAtStateVersion = 1;
  const input: AiDecisionInput = {
    matchId: "semantic-runtime-cutover-test-match",
    side,
    playerView: playerView(side, legalActions),
    eventTail: [],
    legalActions,
    difficulty: "normal" satisfies AiDifficulty,
    variationKey: "semantic-runtime-cutover-test",
    decisionId: `semantic-runtime-cutover:${side}`,
    actionNumber: 1,
    profileId: `${side}-semantic-runtime-cutover-test`,
  };
  Object.assign(input, {
    planningRulesContext: buildPlanningRulesContext({
      rulesBaseline: CURRENT_RULES_BASELINE,
      formatProfileId: "semantic-runtime-cutover-test",
      cardPoolSnapshotId: "semantic-runtime-cutover-test",
    }),
    planningStateIdentity: buildPlanningStateIdentity(input),
  });
  return input;
}

export function playerView(
  side: Side,
  legalActions: LegalAction[],
): PlayerView {
  const ownSide = side;
  const opponentSide = side === "runner" ? "corp" : "runner";
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    turnSerial: 0,
    side,
    activeSide: side,
    phase: side === "runner" ? "runner_action_phase" : "corp_action_phase",
    timingPoint: side === "runner" ? "runner_action.main" : "corp_action.main",
    own: {
      identity: identityCard(ownSide),
      credits: 4,
      clicks: 3,
      agendaPoints: 0,
      gripOrHq: [],
      stackOrRdCount: 0,
      heapOrArchives: [],
      scoreArea: [],
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      identity: identityCard(opponentSide),
      credits: 4,
      clicks: 3,
      agendaPoints: 0,
      tags: 0,
      handCount: 5,
      maxHandSize: 5,
      deckCount: 0,
      discardCount: 0,
      scoreArea: [],
    },
    servers: [],
    publicEvents: [],
    legalActions,
    winner: null,
    agendaPointsToWin: 7,
  };
}

export function runnerWallCoverageInput(
  actions: LegalAction[],
): AiDecisionInput {
  const input = aiInput("runner", actions);
  input.playerView.own.rig = [];
  input.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server(
      "r1",
      [
        withEffectiveRunQuote(
          visibleCard(589, "corp", "ice", {
            title: "Simple Barrier ICE",
            rezzed: true,
            strength: 3,
            subtypes: ["Wall"],
          }),
          {
            effectiveStrength: 3,
            subroutines: [
              {
                id: "simple_barrier_ice-end-the-run",
                type: "end_the_run",
                sourceDefinitionId: 589,
                sourceTitle: "Simple Barrier ICE",
              },
            ],
          },
        ),
      ],
      [visibleCard(588, "corp", "agenda")],
    ),
  ];
  attachOwnDeckSnapshot(input, {
    deckSnapshotId: "runner-wall-coverage-fixture",
    side: "runner",
    cards: [{ cardId: 259, quantity: 1 }],
  });
  return input;
}

export function attachOwnDeckSnapshot(
  input: AiDecisionInput,
  ownDeckSnapshot: AiDeckStrategyDeckSnapshot,
): void {
  Object.assign(input, { ownDeckSnapshot });
}

/**
 * Bind the current synthetic Corp agenda-install actions to the same
 * destination quote contract as an Engine PlayerView. The helper is only for
 * hand-built test inputs. By default it leaves existing quotes untouched;
 * state-transition fixtures may explicitly request a fresh quote.
 */
export function bindSyntheticAgendaInstallQuotes(
  input: AiDecisionInput,
  options: { refreshExisting?: boolean } = {},
): void {
  if (input.side !== "corp") return;

  const cards = [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.own.scoreArea,
    ...input.playerView.servers.flatMap((server) => [
      ...server.root,
      ...server.ice,
    ]),
  ];
  const cardsById = new Map(cards.map((card) => [card.instanceId, card]));
  const stateVersion = input.playerView.stateVersion;

  for (const action of input.legalActions) {
    // These structural unit inputs have no native after-state. Declare that
    // boundary for current Corp main actions instead of inventing future facts.
    if (
      input.playerView.timingPoint === "corp_action.main" &&
      action.side === "corp" &&
      action.expiresAtStateVersion === stateVersion &&
      (action.payload?.corpActionRiskProjectionJson === undefined ||
        options.refreshExisting)
    ) {
      action.payload = {
        ...action.payload,
        corpActionRiskProjectionJson: JSON.stringify({
          schemaVersion: CORP_ACTION_RISK_VERSION,
          stateVersion,
          actionId: action.actionId,
          complete: false,
          reason: "information_boundary",
        }),
      };
    }
    if (
      action.side !== "corp" ||
      action.type !== "install_card" ||
      action.payload?.placement !== "root"
    ) {
      continue;
    }
    const cardId =
      typeof action.payload.cardId === "string"
        ? action.payload.cardId
        : typeof action.source === "string" && cardsById.has(action.source)
          ? action.source
          : undefined;
    const serverId = action.payload.serverId;
    const agenda =
      typeof cardId === "string" ? cardsById.get(cardId) : undefined;
    if (
      !agenda ||
      agenda.type !== "agenda" ||
      typeof serverId !== "string" ||
      typeof agenda.advancementRequirement !== "number" ||
      !Number.isSafeInteger(agenda.advancementRequirement) ||
      (action.expiresAtStateVersion !== undefined &&
        action.expiresAtStateVersion !== stateVersion &&
        !(action.expiresAtStateVersion === 2 && stateVersion === 1))
    ) {
      continue;
    }
    if (
      action.expiresAtStateVersion === undefined ||
      (action.expiresAtStateVersion === 2 && stateVersion === 1)
    ) {
      action.expiresAtStateVersion = stateVersion;
    }

    // This hand-built unit model does not declare a native after-state. Keep
    // that information boundary explicit; complete routes are proven by the
    // real-Engine fixtures, never by copying current quotes into a fake future.
    if (
      action.payload.corpAgendaInstallRiskProjectionJson === undefined ||
      options.refreshExisting
    ) {
      action.payload.corpAgendaInstallRiskProjectionJson = JSON.stringify({
        schemaVersion: CORP_AGENDA_INSTALL_RISK_VERSION,
        stateVersion,
        actionId: action.actionId,
        agendaCardId: agenda.instanceId,
        targetServerId: serverId,
        complete: false,
        reason: "information_boundary",
      });
    }
    if (
      action.payload.agendaInstallScoreHorizonQuoteSchemaVersion !==
        undefined &&
      !options.refreshExisting
    )
      continue;

    const actionClicks = action.costs.reduce(
      (sum, cost) => sum + (cost.clicks ?? 0),
      0,
    );
    const actionCredits = action.costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    );
    const maximumCurrentTurnAdvances = Math.min(
      agenda.advancementRequirement,
      Math.max(0, input.playerView.own.clicks - actionClicks),
      Math.max(0, input.playerView.own.credits - actionCredits),
    );
    const remainingAdvancesAfterCurrentTurn =
      agenda.advancementRequirement - maximumCurrentTurnAdvances;

    action.payload = {
      ...action.payload,
      agendaInstallScoreHorizonQuoteSchemaVersion:
        CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
      agendaInstallScoreHorizonQuoteCardId: agenda.instanceId,
      agendaInstallScoreHorizonQuoteTargetServerId: serverId,
      agendaInstallScoreHorizonQuoteExpiresAtStateVersion: stateVersion,
      agendaInstallScoreHorizonQuoteAdvancementRequirement:
        agenda.advancementRequirement,
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances:
        maximumCurrentTurnAdvances,
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn:
        remainingAdvancesAfterCurrentTurn,
      agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks:
        Math.max(3, remainingAdvancesAfterCurrentTurn),
      agendaInstallScoreHorizonQuoteComplete: true,
    };
  }
}

export function identityCard(side: Side): VisibleCard {
  return {
    instanceId: `${side}-identity`,
    definitionId: ORIGINALSET_DEFAULT_DECKS[side].identity,
    title: `${side} identity`,
    owner: side,
    controller: side,
    type: "identity",
    known: true,
  };
}

export function visibleCard(
  source: number | string,
  side: Side,
  type: NonNullable<VisibleCard["type"]>,
  overrides: Omit<
    Partial<VisibleCard>,
    "instanceId" | "owner" | "controller" | "type" | "known"
  > = {},
): VisibleCard {
  const instanceId = String(source);
  return {
    instanceId,
    definitionId:
      typeof source === "number" ? source : syntheticCardDefinitionId(source),
    title: instanceId,
    owner: side,
    controller: side,
    type,
    known: true,
    ...overrides,
  };
}

export function server(
  id: PlayerView["servers"][number]["id"],
  ice: VisibleCard[] = [],
  root: VisibleCard[] = [],
): PlayerView["servers"][number] {
  return {
    id,
    label: id,
    ice,
    root,
  };
}

export function legalAction(
  actionId: string,
  side: Side,
  type: LegalAction["type"],
  label: string,
  cost: { credits: number; clicks?: number },
  options: {
    source?: LegalAction["source"];
    payload?: LegalAction["payload"];
    visibility?: LegalAction["visibility"];
    subroutineIndexes?: LegalAction["subroutineIndexes"];
    payOrEndRunSubroutineIndexes?: LegalAction["payOrEndRunSubroutineIndexes"];
    payOrTrashProgramSubroutineIndexes?: LegalAction["payOrTrashProgramSubroutineIndexes"];
    encounterSubroutineIds?: LegalAction["encounterSubroutineIds"];
    encounterRemainingSubroutineIds?: LegalAction["encounterRemainingSubroutineIds"];
  } = {},
): LegalAction {
  const source =
    options.source ?? (type === "end_turn" ? "game_rule" : "basic_action");
  const abilityId = options.payload?.cardImplementationAbilityId;
  const canonicalAbilityId =
    options.payload?.cardImplementationCapabilityBindingKind ===
      "card_spec_capability_key" && isCanonicalCapabilityId(abilityId)
      ? abilityId
      : undefined;
  const action: LegalAction = {
    actionId,
    side,
    type,
    label,
    source,
    timingPoint: side === "runner" ? "runner_action.main" : "corp_action.main",
    costs: [
      ((type === "gain_credit" &&
        (options.source === undefined || options.source === "basic_action")) ||
        (type === "activated_card_ability" &&
          canonicalAbilityId !== undefined)) &&
      cost.clicks === undefined
        ? { ...cost, clicks: 1 }
        : cost,
    ],
    targetRequirements: [],
    visibility: options.visibility ?? "public",
    expiresAtStateVersion: 2,
    ...(canonicalAbilityId !== undefined && typeof source === "string"
      ? {
          abilityRef: {
            sourceCardInstanceId: source,
            sourceAbilityId: canonicalAbilityId,
          },
        }
      : {}),
  };
  if (options.payload) action.payload = options.payload;
  const amountKey = actionAmountParameterKey(type, options.payload);
  if (amountKey)
    action.executionParameters = { [amountKey]: options.payload![amountKey]! };
  if (options.subroutineIndexes)
    action.subroutineIndexes = options.subroutineIndexes;
  if (options.payOrEndRunSubroutineIndexes)
    action.payOrEndRunSubroutineIndexes = options.payOrEndRunSubroutineIndexes;
  if (options.payOrTrashProgramSubroutineIndexes)
    action.payOrTrashProgramSubroutineIndexes =
      options.payOrTrashProgramSubroutineIndexes;
  if (options.encounterSubroutineIds)
    action.encounterSubroutineIds = options.encounterSubroutineIds;
  if (options.encounterRemainingSubroutineIds)
    action.encounterRemainingSubroutineIds =
      options.encounterRemainingSubroutineIds;
  return action;
}

export function semanticRuntimeChoice(
  action: LegalAction,
  score: number,
  reasonCode: string,
): SemanticRuntimeChoice {
  return {
    action,
    scopeId: reasonCode,
    score,
    scoreBreakdown: [
      {
        key: "test_score",
        label: "Test score",
        value: score,
        reason: "test",
      },
    ],
    reasonCode,
    explanation: reasonCode,
    evidence: [`choice:${action.actionId}`],
  };
}

export function safeRuntimeRunTarget(actionId: string, targetServerId: string) {
  const targetKind = targetServerId === "rd" ? "rd" : "hq";
  const payoff = {
    immediateAccessValue: 20,
    futureSetupValue: 0,
    purgeTaxValue: 0,
    economyValue: 0,
    riskPenalty: 0,
    scoreBonus: 0,
    multiaccessAvailable: false,
    evidence: ["test_payoff"],
  };
  return {
    schemaVersion: "runner-run-target-evaluation-v1",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "unknown" as const,
    },
    targetServerId,
    targetKind,
    accessServerId: targetServerId,
    accessTargetKind: targetKind,
    actionId,
    accessPayoff: "fresh",
    knownAccessState: "fresh",
    multiaccessAvailable: false,
    pathPassability: "reachable",
    pathCost: 0,
    routeQuote: {
      reachability: "guaranteed_access" as const,
      knownCost: 0,
      guaranteedKnownCost: 0,
      availableCredits: 4,
      fundingGap: 0,
      unknownIceCount: 0,
      effects: [],
      conditionalReasons: [],
      evidence: [
        "route_reachability:guaranteed_access",
        "route_funding_gap:0",
        "route_unknown_ice_count:0",
      ],
    },
    creditsAfterRun: 4,
    prerunReserveQuote: {
      purpose: "access" as const,
      status: "not_required" as const,
      riskTolerance: "standard" as const,
      knownPathCost: 0,
      creditsAfterKnownPath: 4,
      unknownIceCount: 0,
      unknownIcePositions: [],
      corpRezCredits: 0,
      visibleCoverage: "typed_only" as const,
      requiredCredits: 0,
      creditGap: 0,
      requiredHandBuffer: 0,
      handBufferGap: 0,
      evidence: ["prerun_reserve_status:not_required"],
    },
    fundingNeed: {
      reason: "none" as const,
      routeFundingGap: 0,
      postRunFloorGap: 0,
      protectedLiquidReserve: 0,
    },
    runCommitment: "full_path" as const,
    stealOrTrashAffordable: "unknown",
    installedRunPayoff: payoff,
    runActionPayoff: payoff,
    runActionProjection: {
      actionId,
      actionType: "start_run",
      targetServerId,
      targetKind,
      accessServerId: targetServerId,
      structure: "direct_start_run",
      accessPayoffSignals: [],
      constraintSignals: [],
      riskSignals: [],
      noNoisyBreakers: false,
      bypassFirstIce: false,
      projectionStatus: "concrete_target",
      evidence: ["test_projection"],
    },
    riskyUniversalCoverage: false,
    scoreThreat: false,
    recommendation: "run_now",
    score: 100,
    evidence: ["test_safe_access"],
  };
}

export function runtimeRunnerStrategyProfile(): AiDeckStrategyProfile {
  return {
    schemaVersion: "ai-deck-strategy-profile-v1",
    taskId: "AI006",
    deckId: "runtime-runner-strategy",
    side: "runner",
    cardCount: 4,
    primaryStrategies: ["runner.rnd_pressure"],
    secondaryStrategies: [],
    strategyScores: {
      "runner.rnd_pressure": {
        anchorScore: 80,
        supportScore: 80,
        finalScore: 80,
        confidence: "high",
        supportGaps: [],
        runtimeStatus: "productive",
        runtimeBlockers: [],
        anchorEvidence: [
          {
            cardId: 293,
            quantity: 2,
            source: "derivedStrategyAnchor",
            strategyId: "runner.rnd_pressure",
            reason: "test",
          },
        ],
        supportEvidence: [],
      },
    },
    functionSignalCounts: {},
    legacySignalCounts: {},
    warnings: [],
    source: {
      mode: "ai_internal_strategy_profile",
      strategyGoals: "data/ai/strategy-goals-v1.json",
      activeHints: "effective-ai-hints:legacy-json+generated-card-spec-v1",
      plannerEffect: "strategic_intent_input",
    },
  };
}

export function tacticalDebugItems(
  decision: ReturnType<typeof chooseRunnerAction>,
): string[] {
  return (
    decision.decisionDebug?.detailSections?.flatMap(
      (section) => section.items,
    ) ?? []
  );
}

export function rdAccessEvent(
  eventLabel: string,
  stateVersionBefore: number,
  cardDefinitionId: number,
): PublicGameEvent {
  return {
    eventId: stateVersionBefore + 2,
    type: "access_card",
    stateVersionBefore,
    stateVersionAfter: stateVersionBefore + 1,
    stateHashAfter: `fnv1a:${eventLabel}`,
    visibilityClass: "public",
    publicPayload: {
      actor: "runner",
      actionType: "access_card",
      serverId: "rd",
      cardDefinitionId,
    },
  };
}

export function publicEvent(
  eventLabel: string,
  actionType: string,
  stateVersionBefore: number,
  publicPayload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId: stateVersionBefore + 2,
    type: actionType,
    stateVersionBefore,
    stateVersionAfter: stateVersionBefore + 1,
    stateHashAfter: `fnv1a:${eventLabel}`,
    visibilityClass: "public",
    publicPayload,
  };
}

/** Complete the reserve contract for test callers that stub economy posture. */
export function completeRunnerEconomyFixturePolicy(
  posture: import("./run-analysis/runner-run-target-types").RunnerEconomyPosture,
  credits: number,
): import("./run-analysis/runner-run-target-types").RunnerEconomyPosture {
  const { minimumCreditFloor, desiredCreditReserve } = posture;
  const reserve = posture.creditReservePolicy as
    | Partial<typeof posture.creditReservePolicy>
    | undefined;
  if (reserve?.emergencyReserve !== undefined) return posture;
  return {
    ...posture,
    creditReservePolicy: {
      schemaVersion: 1,
      phase: "opening",
      currentCredits: credits,
      liquidCredits: credits,
      convertibleBankCredits: 0,
      economyTurnCreditCeiling: desiredCreditReserve,
      minimumCreditFloor,
      breakerUseReserve: 0,
      contestReserve: 0,
      developmentReserve: 0,
      emergencyReserve: minimumCreditFloor,
      desiredCreditReserve,
      remoteScoreThreat: "none",
      canContestIfFunded: false,
      belowReserveNow: credits < desiredCreditReserve,
      spendingWouldDropBelowReserve: false,
      reserveDrivers: [],
      reserveOverrides: [],
      evidence: ["synthetic_test_reserve_policy"],
      ...reserve,
    },
  };
}
