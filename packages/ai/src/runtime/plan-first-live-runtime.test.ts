import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import { applyAction, getLegalActions } from "@netgrid/engine";
import {
  lookingGlassSetup,
  encounterIce,
  lookingGlassRunnerDeck,
} from "../../../engine/src/test-fixtures/looking-glass-fixture";
import { buildAiDecisionInput } from "./ai-decision-input";
import { fixedSourceRezBranchFixture } from "../test-fixtures/fixed-source-rez-branch.test-support";
import {
  createTurnPlanCommitment,
  executionExpectationFromLegalAction,
} from "../plans/turn-plan-commitment";
import {
  buildCanonicalLegalActionInvocation,
  TURN_PLAN_EVALUATION_REGISTRY_VERSION,
  TURN_PLANNING_CONTRACT_SCHEMA_VERSION,
  type TurnPlan,
} from "../plans/turn-planning-contracts";
import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { isRemoteServerId } from "@netgrid/shared";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { runnerRestrictedProgramInstallSequenceCommitment } from "../runner/hand-development/development-restricted-sequence";
import type { RunnerRestrictedProgramInstallSequenceCommitment } from "../runner/hand-development/development-types";
import { describe, expect, it, vi } from "vitest";
import {
  CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
  CURRENT_RULES_BASELINE,
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  sanitizeAiDecisionDebug,
  type AiDecisionInput,
  type LegalAction,
  type EngineRandomizedTurnPlanSelectionQuoteResult,
  type EngineRandomizedTurnPlanSelectionRequest,
  type PublicGameEvent,
  type VisibleCard,
  type VisibleCorpIcePostInstallFortIce,
  type VisibleCorpIcePostInstallFortRunQuote,
  type VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import type { EconomyState } from "../corp/economy/economy-types";
import type { CorpStrategicIntentProfile } from "../corp-strategic-intent";
import { buildAiDecisionInputDto } from "../input-dto";
import { corpHqOverflowResolutionSignal } from "../corp/hand-management/hand-overflow";
import { buildRunnerEconomyPosture } from "../runner-economy-posture";
import {
  evaluateRunnerHandDevelopment,
  type RunnerHandDevelopmentEvaluation,
  type RunnerHandDevelopmentRole,
} from "../runner/hand-development/hand-development-evaluation";
import type { RunnerStrategicIntentProfile } from "../runner-strategic-intent";
import {
  evaluateRunnerRunTargets,
  type RandomBreakOrDamageRiskAssessment,
  type RunnerRunTargetEvaluation,
} from "../runner-run-target-evaluation";
import {
  buildDeckCapabilityProfileFromInput,
  type BreakerCapability,
  type DeckCapabilityProfile,
} from "../deck-capabilities";
import {
  completeRunnerEconomyFixturePolicy,
  attachOwnDeckSnapshot,
  aiInput,
  bindSyntheticAgendaInstallQuotes,
  legalAction,
  safeRuntimeRunTarget,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import {
  rememberResidentPlanPortfolio,
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  instantiatePlanProposal,
  planInstanceIdForProposal,
} from "../plans/plan-instance";
import type { PlanInstance, PlanModuleId } from "../plans/plan-kernel-types";
import { corpClassicDeflectorDefenseChoiceSignal } from "../corp/defense/defense-choice-signals";

import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import {
  reconcileSelectedTurnPlannerActionDispositions,
  runnerActionDispositions,
  runnerDelegatedFundingActionIds,
} from "./plan-first-live-runtime";
import { runnerCentralPressureHasExecutableEventRun } from "../runner/central-pressure/central-pressure-signals";
import { reconcileRunnerCoverageRequesterBindings } from "../runner/rig-coverage/coverage-bindings";
import { createSemanticRuntimeDecisionContext } from "./semantic-runtime-decision-context";
import type { SemanticRuntimeDecisionContextDependencies } from "./semantic-runtime-decision-context";
import { selectedChoicesForDecision } from "./selected-choices-for-decision";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "../plans/turn-planning-contracts";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { withEffectiveRunQuote } from "../effective-run-quote.test-support";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";
import { visibleCorpIceDefenseProfile } from "./semantic-runtime-corp-effective-defense";
import { assessKnownRezzedIcePath } from "../visible-run-analysis";
import {
  buildRandomBreakOrDamageRiskAssessment,
  randomBreakOrDamageRiskProfileForDefinitionId,
  randomBreakOrDamageRiskShouldAvoidRun,
} from "../actions/risk-action-projection";
import { createRunnerRandomBreakOrDamageEncounterContext } from "./runner-blink-encounter-break-context";
import { runnerRandomBreakOrDamageBreakExclusion } from "./runner-blink-break-exclusion";
import { sourceDefinitionIdForAction } from "./visible-card-lookup";
import { breakSubroutineIndexesForAction } from "./subroutine-indexes";
import { isImmediateSafetyThreatSubroutine } from "./encounter-subroutine";

function bindSyntheticEconomyInstallationPrice(
  input: AiDecisionInput,
  action: LegalAction,
  sourceDefinitionId: number,
  rezCredits: number,
) {
  const installCredits = action.costs.reduce(
    (sum, cost) => sum + (cost.credits ?? 0),
    0,
  );
  const remaining = input.playerView.own.credits - rezCredits - installCredits;
  action.payload = {
    ...action.payload,
    corpEconomyRootInstallationPriceJson: JSON.stringify({
      schemaVersion: "corp-economy-root-installation-price-v1",
      stateVersion: input.playerView.stateVersion,
      actionId: action.actionId,
      sourceCardId: action.source,
      sourceDefinitionId,
      targetServerId: action.payload?.serverId,
      complete: true,
      payable: remaining >= 0,
      installCredits,
      rezCredits,
      ...(remaining >= 0 ? { generalCreditsAfterSetup: remaining } : {}),
    }),
  };
}

function quotedFixtureIce(params: {
  instanceId: string;
  definitionId: number;
  title: string;
  strength: number;
  subtypes: string[];
  subroutineType?: "end_the_run" | "do_damage";
}): ReturnType<typeof visibleCard> {
  const ice = visibleCard(params.instanceId, "corp", "ice", {
    definitionId: params.definitionId,
    title: params.title,
    rezzed: true,
    strength: params.strength,
    subtypes: params.subtypes,
  });
  return withEffectiveRunQuote(ice, {
    effectiveStrength: params.strength,
    subroutines: [
      {
        id: `${params.instanceId}-fixture-subroutine`,
        type: params.subroutineType ?? "end_the_run",
        ...(params.subroutineType === "do_damage" ? { amount: 1 } : {}),
        sourceDefinitionId: params.definitionId,
        sourceTitle: params.title,
      },
    ],
  });
}

function costIneffectiveWallRunAction() {
  return legalAction(
    "run-costly-hq-wall",
    "runner",
    "start_run",
    "Run HQ",
    { credits: 0, clicks: 1 },
    { payload: { serverId: "hq" } },
  );
}

function costIneffectiveCoverageCreditAction() {
  return legalAction(
    "credit-for-costly-hq-wall",
    "runner",
    "gain_credit",
    "Gain 1 Credit",
    { credits: 0, clicks: 1 },
  );
}

function costEffectiveWallBreakerInHand() {
  return visibleCard("ramming-piston", "runner", "program", {
    definitionId: 265,
    title: "Ramming Piston",
    installCost: 4,
    strength: 5,
    subtypes: ["icebreaker", "noisy"],
  });
}

function costIneffectiveWallInput(actions: ReturnType<typeof legalAction>[]) {
  const input = aiInput("runner", actions);
  input.playerView.own.credits = 4;
  input.playerView.own.clicks = 3;
  input.playerView.own.rig = [
    visibleCard("installed-krash", "runner", "program", {
      definitionId: 251,
      title: "Krash",
      installCost: 0,
      strength: 0,
      subtypes: ["icebreaker"],
    }),
  ];
  input.playerView.servers = [
    server("hq", [
      quotedFixtureIce({
        instanceId: "costly-hq-wall",
        definitionId: 491,
        title: "Wall of Static",
        strength: 4,
        subtypes: ["wall"],
      }),
    ]),
    server("rd"),
    server("archives"),
  ];
  return input;
}

function costIneffectiveWallTarget(actionId: string) {
  const target = safeRuntimeRunTarget(actionId, "hq");
  return {
    ...target,
    pathPassability: "blocked_unpayable" as const,
    pathCost: 10,
    routeQuote: {
      ...target.routeQuote,
      reachability: "no_access" as const,
      knownCost: 10,
      guaranteedKnownCost: 10,
      availableCredits: 4,
      fundingGap: 6,
      noAccessReason: "insufficient_credits",
      evidence: [
        "route_reachability:no_access",
        "route_funding_gap:6",
        "route_unknown_ice_count:0",
      ],
    },
    creditsAfterRun: -6,
    recommendation: "gain_credits_first" as const,
    score: 80,
    evidence: [
      "path_passability:blocked_unpayable",
      "path_cost:10",
      "visible_break_cost:10",
    ],
  };
}

function costIneffectiveCoverageCapabilities(
  alternative: "in_hand" | "in_deck" | "none",
): DeckCapabilityProfile {
  const krash: BreakerCapability = {
    cardId: 251,
    title: "Krash",
    coverage: ["universal", "wall", "code_gate", "sentry"],
    installCost: 0,
    baseStrength: 0,
    breakCost: 2,
    pumpCost: 2,
    risks: [],
    restrictions: [],
    quantityKnownInDeck: 2,
    locations: ["installed", "in_deck"],
    confidence: "high",
    evidence: ["test_installed_expensive_coverage"],
  };
  const rammingPiston: BreakerCapability = {
    cardId: 265,
    title: "Ramming Piston",
    coverage: ["wall"],
    installCost: 4,
    baseStrength: 5,
    breakCost: 2,
    pumpCost: 1,
    risks: [],
    restrictions: [],
    quantityKnownInDeck: 1,
    locations: alternative === "in_hand" ? ["in_hand", "in_deck"] : ["in_deck"],
    confidence: "high",
    evidence: ["test_known_efficient_wall_role"],
  };
  const breakerCoverageMatrix = Object.fromEntries(
    (
      [
        "wall",
        "code_gate",
        "sentry",
        "ap",
        "trace",
        "universal",
        "subtype_limited",
        "special",
      ] as const
    ).map((coverage) => [
      coverage,
      {
        coverage,
        inDeckKnown: true,
        inHand: alternative === "in_hand" && coverage === "wall",
        installed: ["wall", "code_gate", "sentry", "universal"].includes(
          coverage,
        ),
        searchableNow: false,
        drawOnly: alternative === "in_deck",
        missing: false,
        bestKnownCards: [251],
        blockers: [],
      },
    ]),
  ) as unknown as NonNullable<
    DeckCapabilityProfile["runner"]
  >["breakerCoverageMatrix"];
  return {
    schemaVersion: "deck-capability-profile-v1",
    side: "runner",
    runner: {
      breakerInventory: [
        krash,
        ...(alternative === "none" ? [] : [rammingPiston]),
      ],
      breakerCoverageMatrix,
      searchAccess: {
        tools: [],
        canSearchProgramsNow: false,
        canSearchBreakersNow: false,
        evidence: [],
      },
      economyBankTools: [],
      memoryProfile: {
        memoryToolsKnown: 0,
        missingMemoryPressure: false,
        evidence: [],
      },
      attackPlanProfile: {
        centralPressureToolsKnown: 1,
        remoteContestToolsKnown: 0,
        setupToolsKnown: 1,
        evidence: [],
      },
    },
    missingCapabilities: [],
    confidence: "high",
    evidence: ["test_side_safe_deck_snapshot"],
  };
}

function midgameUpgradeEconomyPosture() {
  return {
    minimumCreditFloor: 5,
    desiredCreditReserve: 10,
    creditReservePolicy: {
      phase: "midgame" as const,
      contestReserve: 0,
    },
    fundingNeed: false,
    evidence: ["test_midgame_upgrade_reserve"],
  };
}

function alternativeWallBreakerForUpgradeSelection(): BreakerCapability {
  return {
    cardId: 259,
    title: "Pile Driver",
    coverage: ["wall"],
    installCost: 7,
    baseStrength: 1,
    breakCost: 1,
    pumpCost: 1,
    risks: [],
    restrictions: [],
    quantityKnownInDeck: 1,
    locations: ["in_deck"],
    confidence: "high",
    evidence: ["test_alternative_wall_breaker"],
  };
}

const runnerDefensePlanId = planInstanceIdForProposal({
  moduleId: "runner.defense_and_recovery",
  dedupeKey: "runner",
});
const hqPressurePlanId = planInstanceIdForProposal({
  moduleId: "runner.pressure_central",
  dedupeKey: "central:hq",
});
const rdPressurePlanId = planInstanceIdForProposal({
  moduleId: "runner.pressure_central",
  dedupeKey: "central:rd",
});
const remoteContestPlanId = planInstanceIdForProposal({
  moduleId: "runner.contest_remote",
  dedupeKey: "remote:r1",
});
const serverDefensePlanId = planInstanceIdForProposal({
  moduleId: "corp.defend_servers",
  dedupeKey: "server-defense-portfolio",
});
const generalScorePlanId = planInstanceIdForProposal({
  moduleId: "corp.score_agenda",
  dedupeKey: "general",
});
const loanLifecycleId = planInstanceIdForProposal({
  moduleId: "runner.resource_lifecycle",
  dedupeKey: "380:loan-1",
});
const loanSupportId = planInstanceIdForProposal({
  moduleId: "runner.economy",
  dedupeKey: "resource-lifecycle-support:loan-1",
});
const remoteFundingPlanId = planInstanceIdForProposal({
  moduleId: "runner.economy",
  dedupeKey: "run-support:remote:r1",
});
const wallCoveragePlanId = planInstanceIdForProposal({
  moduleId: "runner.rig_and_coverage",
  dedupeKey: "coverage:breaker_wall",
});
const exposeIcePlanId = planInstanceIdForProposal({
  moduleId: "runner.expose_information",
  dedupeKey: "ice:installed-position-v2:1",
});
const choiceRemotePlanId = planInstanceIdForProposal({
  moduleId: "runner.contest_remote",
  dedupeKey: "r1",
});

describe("authoritative plan-first live runtime", () => {
  it("coalesces repeated same-owner Runner action dispositions", () => {
    const action = legalAction(
      "rc.support",
      "runner",
      "install_card",
      "Install support",
      { credits: 1, clicks: 1 },
    );
    const input = aiInput("runner", [action]);
    const dispositions = runnerActionDispositions(
      input,
      [],
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
          defenseSupportRejectedInstallActionIds: [
            action.actionId,
            action.actionId,
          ],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(dispositions).toEqual([
      {
        actionId: action.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.defense_and_recovery",
        evidenceCode:
          "runner_defense_support_install_deferred_no_current_need_or_constraint",
      },
    ]);
  });

  it("delegates current tag-clear funding to the defense owner", () => {
    const gainCredit = legalAction(
      "rb",
      "runner",
      "gain_credit",
      "Gain a credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [gainCredit]);
    input.playerView.own.tags = 1;
    input.playerView.own.credits = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("buffer-1", "runner", "resource"),
      visibleCard("buffer-2", "runner", "resource"),
      visibleCard("buffer-3", "runner", "resource"),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
    });

    const delegated = runnerDelegatedFundingActionIds(
      input,
      {
        resourceLifecycle: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        fundingNeeds: [],
        defense: {
          activeTags: 1,
          visibleTagPunish: true,
          persistentHazardCounterRemovalAvailable: false,
          pendingDamage: 0,
          damagePreventionNeeded: false,
          handSize: 3,
          minimumHandBuffer: 5,
          drawAllowed: true,
          tagClearFundingNeed: {
            needId: "runner-defense-tag-clear-funding",
            parentPlanInstanceId: runnerDefensePlanId,
            targetCredits: 2,
            currentCreditsAtRevalidation: 1,
            gap: 1,
            actionIds: [gainCredit.actionId],
            revalidation: {
              stateVersion: input.playerView.stateVersion,
              status: "defense_parent_open",
            },
            evidenceCode: "runner_visible_tag_punish_requires_clear_funding",
          },
          forgoUnsafeRunCapacity: false,
          handBufferPriorityClass: "P5",
          evidenceCodes: ["runner_visible_tag_punish_requires_clear_funding"],
        },
      },
      candidates,
      input.playerView.stateVersion,
    );

    expect([...delegated]).toEqual([gainCredit.actionId]);
  });

  it("dispositions a later coverage draw while memory preparation is the current coverage phase", () => {
    const prepareMemory = legalAction(
      "rc.memory",
      "runner",
      "install_card",
      "Install memory",
      { credits: 1, clicks: 1 },
      {
        source: "memory",
        payload: { cardId: "memory", effectKind: "install_card" },
      },
    );
    const draw = legalAction("r8", "runner", "draw_card", "Draw", {
      credits: 0,
      clicks: 1,
    });
    const deferredInstall = legalAction(
      "rc.snowball.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Snowball",
      { credits: 10, clicks: 1 },
      {
        source: "snowball",
        payload: { cardId: "snowball", effectKind: "install_card" },
      },
    );
    const input = aiInput("runner", [prepareMemory, draw, deferredInstall]);
    input.playerView.own.gripOrHq = [
      visibleCard("memory", "runner", "hardware", {
        definitionId: 357,
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        memory: 357,
        snowball: 278,
      },
    });

    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [
          {
            developmentId: "card:snowball",
            definitionId: 278,
            phase: "execute",
            assignedDomainPlanIds: [
              "runner.rig_and_coverage:coverage:breaker_sentry",
            ],
            duplicateAlreadyInstalled: false,
            affordableOrSupportable: true,
            semanticActionTypes: ["install.card"],
            actionIds: [deferredInstall.actionId],
            priorityClass: "P4",
            value: 70,
            evidenceCode: "runner_missing_breaker_sentry",
          },
        ],
        coverageGaps: [
          {
            gapId: "coverage:breaker_wall",
            requiredRole: "breaker_wall",
            priorityClass: "P4",
            evidenceCode: "runner_missing_breaker_wall",
            deckHasAnswer: true,
            answerInHand: false,
            directSearchActionIds: [],
            searchEngineSetupActionIds: [],
            preparationActionIds: [prepareMemory.actionId],
            memorySupportActionIds: [prepareMemory.actionId],
            installActionIds: [],
            fundingActionIds: [],
            drawForAnswerActionIds: [draw.actionId],
          },
          {
            gapId: "coverage:breaker_sentry",
            requiredRole: "breaker_sentry",
            priorityClass: "P4",
            evidenceCode: "runner_missing_breaker_sentry",
            deckHasAnswer: true,
            answerInHand: true,
            directSearchActionIds: [],
            searchEngineSetupActionIds: [],
            preparationActionIds: [prepareMemory.actionId],
            memorySupportActionIds: [prepareMemory.actionId],
            installActionIds: [],
            fundingActionIds: [],
            drawForAnswerActionIds: [],
          },
        ],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          handSize: 5,
          minimumHandBuffer: 4,
          handBufferActionIds: [],
          forgoUnsafeRunCapacity: false,
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(
      dispositions.find((entry) => entry.actionId === draw.actionId),
    ).toEqual({
      actionId: draw.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.rig_and_coverage",
      evidenceCode:
        "runner_coverage_draw_deferred_for_current_preparation_phase",
    });
    expect(
      dispositions.find((entry) => entry.actionId === deferredInstall.actionId),
    ).toEqual({
      actionId: deferredInstall.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.rig_and_coverage",
      evidenceCode:
        "runner_coverage_install_deferred_for_current_preparation_phase",
    });
  });

  it("leaves rejected trash-before-install variants with their specialized owner", () => {
    const action = legalAction(
      "rc.baedeker.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Baedeker's Net Map",
      { credits: 0, clicks: 1 },
      {
        source: "baedeker",
        payload: {
          cardId: "baedeker",
          sourceDefinitionId: 215,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const input = aiInput("runner", [action]);
    input.playerView.own.gripOrHq = [
      visibleCard("baedeker", "runner", "program", {
        definitionId: 215,
        title: "Baedeker's Net Map",
        memoryCost: 1,
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        baedeker: 215,
      },
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
          defenseSupportRejectedInstallActionIds: [action.actionId],
        },
      } as never,
      [],
      [],
      () =>
        ({
          memoryRequired: true,
          canFreeRequiredMemory: false,
        }) as never,
    );

    expect(
      dispositions.filter((entry) => entry.actionId === action.actionId),
    ).toEqual([
      {
        actionId: action.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.develop_board_and_hand",
        evidenceCode:
          "runner_program_trash_install_has_no_acceptable_sacrifice",
      },
    ]);
  });

  it("does not let generic heap recovery override a rejected coverage route", () => {
    const action = legalAction(
      "use-junkyard-bbs-for-jackhammer",
      "runner",
      "activated_card_ability",
      "Junkyard BBS nutzen",
      { credits: 1, clicks: 1 },
      {
        source: "junkyard-bbs",
        payload: {
          cardId: "junkyard-bbs",
          sourceDefinitionId: 377,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_move_top_trash_to_grip",
          cardImplementationAbilityId: 450,
          cardImplementationEffectKind: "move_top_trash_to_grip",
          targetCardId: "jackhammer",
          targetCardDefinitionId: 248,
          cardImplementationTopTrashTargetId: "jackhammer",
        },
      },
    );
    const input = aiInput("runner", [action]);
    input.playerView.own.rig = [
      visibleCard("junkyard-bbs", "runner", "resource", {
        definitionId: 377,
      }),
    ];
    input.playerView.own.heapOrArchives = [
      visibleCard("jackhammer", "runner", "program", {
        definitionId: 248,
        subtypes: ["icebreaker"],
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        "junkyard-bbs": 377,
      },
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [
          {
            gapId: "coverage:breaker_wall",
            requiredRole: "breaker_wall",
            answerInHand: false,
            preparationActionIds: [],
            directSearchActionIds: [action.actionId],
            searchEngineSetupActionIds: [],
            drawForAnswerActionIds: [],
            programInstallMemoryRejectedActionIds: [action.actionId],
          },
        ],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(
      dispositions.filter((entry) => entry.actionId === action.actionId),
    ).toEqual([
      {
        actionId: action.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.rig_and_coverage",
        evidenceCode:
          "runner_coverage_search_install_has_no_acceptable_sacrifice",
      },
    ]);
  });

  it("defers hazard removal inside Defense while a support install is current", () => {
    const removeHazard = legalAction(
      "runner.remove-baskerville-counter",
      "runner",
      "trigger_ability",
      "Baskerville-Counter entfernen",
      { credits: 3, clicks: 1 },
      {
        source: "runner-identity",
        payload: {
          cardId: "runner-identity",
          runnerAbility: "remove_runner_trace_counter",
          counterType: "baskerville",
          removeCounterAmount: 1,
          abilityId: "remove_runner_trace_counter",
        },
      },
    );
    const input = aiInput("runner", [removeHazard]);
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        "runner-identity": 587,
      },
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
          defenseSupportInstallActionIds: ["runner.install-defense-support"],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(dispositions).toContainEqual({
      actionId: removeHazard.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.defense_and_recovery",
      evidenceCode:
        "runner_persistent_hazard_counter_deferred_for_defense_support_install",
    });
  });

  it("defers tag removal inside Defense while a support install is current", () => {
    const removeTag = legalAction(
      "rm",
      "runner",
      "remove_tag",
      "Tag entfernen",
      { credits: 2, clicks: 1 },
    );
    const input = aiInput("runner", [removeTag]);
    input.playerView.own.tags = 1;
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {},
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 1,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
          defenseSupportInstallActionIds: ["runner.install-defense-support"],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(dispositions).toContainEqual({
      actionId: removeTag.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.defense_and_recovery",
      evidenceCode: "runner_tag_removal_deferred_for_defense_support_install",
    });
  });

  it("keeps a productive optional multi-run event inside central pressure and prefers it to the basic run", () => {
    resetResidentPlanPortfolioMemory();
    const allNighterCard = visibleCard(
      "runner-all-nighter",
      "runner",
      "event",
      {
        definitionId: 288,
        title: "All-Nighter",
      },
    );
    const allNighter = legalAction(
      "runner.play-all-nighter.hq",
      "runner",
      "play_event",
      "All-Nighter auf HQ",
      { credits: 0, clicks: 1 },
      {
        source: allNighterCard.instanceId,
        payload: {
          cardId: allNighterCard.instanceId,
          serverId: "hq",
          runnerEventRun: true,
          followupRunOnEnd: "optional",
          effectKind: "make_run",
        },
      },
    );
    const basicRun = legalAction(
      "runner.start-run.hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "runner.gain-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [allNighter, basicRun, credit]);
    input.playerView.own.credits = 12;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [allNighterCard];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    const targetFor = (actionId: string) => ({
      ...safeRuntimeRunTarget(actionId, "hq"),
      score: 160,
      recommendation: "run_if_free" as const,
      accessPayoff: "fresh" as const,
      knownAccessState: "unknown" as const,
      evidence: ["test_productive_hq_probe"],
    });

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        targetFor(allNighter.actionId),
        targetFor(basicRun.actionId),
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: allNighter.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: hqPressurePlanId,
          leafExecutorInstanceId: hqPressurePlanId,
          selectedPlan: {
            moduleId: "runner.pressure_central",
          },
        },
      },
    });
    const pressure = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.instanceId === hqPressurePlanId,
    )?.moduleState as
      | { signal?: { runActionValues?: Record<string, number> } }
      | undefined;
    const runValues = pressure?.signal?.runActionValues;
    expect(runValues?.[allNighter.actionId]).toBeGreaterThan(
      runValues?.[basicRun.actionId] ?? Number.NaN,
    );
    resetResidentPlanPortfolioMemory();
  });

  it("keeps a successful-run economy event owned by the existing central pressure plan", () => {
    resetResidentPlanPortfolioMemory();
    const shippingCard = visibleCard(
      "runner-edited-shipping",
      "runner",
      "event",
      {
        definitionId: 296,
        title: "Edited Shipping Manifests",
      },
    );
    const shippingRun = legalAction(
      "runner.play-edited-shipping.hq",
      "runner",
      "play_event",
      "Edited Shipping Manifests auf HQ",
      { credits: 1, clicks: 1 },
      {
        source: shippingCard.instanceId,
        payload: {
          cardId: shippingCard.instanceId,
          sourceDefinitionId: 296,
          serverId: "hq",
          runnerEventRun: true,
          cardImplementationAbilityKey: "abilities_on_play_make_run",
        },
      },
    );
    const basicRun = legalAction(
      "runner.start-run.hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const input = aiInput("runner", [shippingRun, basicRun]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [shippingCard];
    input.playerView.opponent.credits = 5;
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    const targetFor = (actionId: string, score: number) => ({
      ...safeRuntimeRunTarget(actionId, "hq"),
      score,
      recommendation: "run_now" as const,
      accessPayoff: "access_bonus" as const,
      knownAccessState: "unknown" as const,
      evidence: ["test_successful_run_economy_payoff"],
    });

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        targetFor(shippingRun.actionId, 240),
        targetFor(basicRun.actionId, 160),
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: shippingRun.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: hqPressurePlanId,
          leafExecutorInstanceId: hqPressurePlanId,
          selectedPlan: { moduleId: "runner.pressure_central" },
        },
      },
    });
    resetResidentPlanPortfolioMemory();
  });

  it("keeps an HQ setup run admissible when its direct access score is negative but it opens a targeted ICE-trash window", () => {
    resetResidentPlanPortfolioMemory();
    const hqRun = legalAction(
      "rs.hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [hqRun, credit, end]);
    const remoteRun = legalAction(
      "rs.r1",
      "runner",
      "start_run",
      "Run the protected remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    remoteRun.expiresAtStateVersion = input.playerView.stateVersion;
    input.legalActions.push(remoteRun);
    input.playerView.legalActions = input.legalActions;
    input.playerView.own.credits = 25;
    input.playerView.own.clicks = 4;
    input.playerView.own.agendaPoints = 5;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("jettison", "runner", "event", {
        definitionId: 292,
        title: "Core Command: Jettison Ice",
        playCost: { kind: "fixed", credits: 0 },
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          withEffectiveRunQuote(
            visibleCard("terminal-ap-ice", "corp", "ice", {
              definitionId: syntheticCardDefinitionId(
                "onr_v1_235_wall-of-static",
              ),
              title: "Wall of Static",
              rezzed: true,
              rezCost: 2,
              strength: 3,
              subtypes: ["AP"],
            }),
            {
              effectiveStrength: 3,
              subroutines: [
                {
                  id: "terminal-ap-ice-end-the-run",
                  type: "end_the_run",
                  sourceDefinitionId: syntheticCardDefinitionId(
                    "onr_v1_235_wall-of-static",
                  ),
                  sourceTitle: "Wall of Static",
                },
              ],
            },
          ),
        ],
        [
          visibleCard("terminal-hidden-card", "corp", "agenda", {
            advancementCounters: 1,
          }),
        ],
      ),
    ];
    const target = {
      ...safeRuntimeRunTarget(hqRun.actionId, "hq"),
      score: -425,
      recommendation: "run_if_free" as const,
      knownAccessState: "unknown" as const,
      accessPayoff: "fresh" as const,
      accessTargetKind: "hq" as const,
      evidence: ["test_negative_direct_access_score"],
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        target,
        {
          ...safeRuntimeRunTarget(remoteRun.actionId, "r1"),
          targetKind: "remote",
          accessTargetKind: "remote",
          score: 1000,
          pathPassability: "blocked_missing_coverage",
          missingCoverage: ["wall"],
          recommendation: "find_breaker_first",
          routeQuote: {
            ...safeRuntimeRunTarget(remoteRun.actionId, "r1").routeQuote,
            reachability: "no_access",
            noAccessReason: "missing_coverage",
          },
        },
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: hqRun.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          selectedPlan: {
            moduleId: "runner.pressure_central",
            target: { kind: "server", id: "hq" },
          },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining("hq_success_window_setup"),
      ]),
    );
  });

  it("keeps a deferred HQ setup run owned by central pressure while economy builds its exact route", () => {
    resetResidentPlanPortfolioMemory();
    const hqRun = legalAction(
      "rs.hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [hqRun, credit, end]);
    input.playerView.own.credits = 12;
    input.playerView.own.clicks = 3;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("jettison", "runner", "event", {
        definitionId: 292,
        title: "Core Command: Jettison Ice",
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          withEffectiveRunQuote(
            visibleCard("trash-target", "corp", "ice", {
              definitionId: syntheticCardDefinitionId(
                "onr_v1_235_wall-of-static",
              ),
              title: "Wall of Static",
              rezzed: true,
              rezCost: 2,
              strength: 3,
              subtypes: ["AP"],
            }),
            {
              effectiveStrength: 3,
              subroutines: [
                {
                  id: "trash-target-end-the-run",
                  type: "end_the_run",
                  sourceDefinitionId: syntheticCardDefinitionId(
                    "onr_v1_235_wall-of-static",
                  ),
                  sourceTitle: "Wall of Static",
                },
              ],
            },
          ),
        ],
        [],
      ),
    ];
    const target = {
      ...safeRuntimeRunTarget(hqRun.actionId, "hq"),
      score: -888,
      recommendation: "gain_credits_first" as const,
      knownAccessState: "unknown" as const,
      accessPayoff: "unknown" as const,
      accessTargetKind: "hq" as const,
      evidence: ["test_deferred_hq_setup_route"],
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          selectedPlan: { moduleId: "runner.economy" },
          turnPlanning: {
            coverage: {
              status: "pass",
              coveragePercent: 100,
              missingActionCount: 0,
            },
          },
        },
      },
    });
  });

  it("admits an owned event-run head only when its current pressure route is executable", () => {
    const signal = {
      pressureId: "central-pressure:rd",
      serverId: "rd",
      reachable: true,
      marginalValue: 5,
      runActionIds: ["inside-job"],
    } as unknown as Parameters<
      typeof runnerCentralPressureHasExecutableEventRun
    >[0];
    const candidates = [
      {
        actionId: "inside-job",
        semanticActionType: "play.runner_event",
        runProjectionSummary: { serverId: "rd" },
      },
    ] as unknown as Parameters<
      typeof runnerCentralPressureHasExecutableEventRun
    >[1];
    const runTargets = [
      {
        actionId: "inside-job",
        targetServerId: "rd",
        pathPassability: "reachable",
        recommendation: "run_now",
        score: 50,
        knownAccessState: "unknown",
      },
    ] as unknown as Parameters<
      typeof runnerCentralPressureHasExecutableEventRun
    >[2];

    expect(
      runnerCentralPressureHasExecutableEventRun(
        signal,
        candidates,
        runTargets,
      ),
    ).toBe(true);
    expect(
      runnerCentralPressureHasExecutableEventRun(
        { ...signal, reachable: false },
        candidates,
        runTargets,
      ),
    ).toBe(false);
    expect(
      runnerCentralPressureHasExecutableEventRun(
        { ...signal, marginalValue: 0 },
        candidates,
        runTargets,
      ),
    ).toBe(false);
    expect(
      runnerCentralPressureHasExecutableEventRun(
        {
          ...signal,
          runActionExclusions: { "inside-job": ["unpayable_current_route"] },
        },
        candidates,
        runTargets,
      ),
    ).toBe(false);
    expect(
      runnerCentralPressureHasExecutableEventRun(signal, candidates, [
        { ...runTargets[0]!, pathPassability: "blocked_missing_coverage" },
      ]),
    ).toBe(false);
  });

  it("routes a voluntary Runner action through a resident executor", () => {
    resetResidentPlanPortfolioMemory();
    const action = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [action]);
    input.playerView.own.credits = 0;
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: "credit",
      fallbackUsed: false,
      reasonCode: "plan_first.runner.economy",
      decisionDebug: {
        planKind: "runner.economy",
        memoryVersion: "resident-plan-portfolio-v2",
        planFirstDecision: {
          selectionAuthority: "turn_plan_commitment",
          turnPlanning: {
            mode: "cutover",
            coverage: {
              status: "pass",
              coveragePercent: 100,
            },
          },
        },
      },
    });
    const planFirst = decision.decisionDebug?.planFirstDecision;
    expect(planFirst?.executionOrigin).toMatchObject({
      rootPlanInstanceId: planFirst?.rootPlanInstanceId,
      leafPlanInstanceId: planFirst?.leafExecutorInstanceId,
      side: "runner",
      windowKind: "main_action",
      windowId: `${input.playerView.timingPoint}:${input.playerView.stateVersion}`,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    });
    expect(
      sanitizeAiDecisionDebug(decision.decisionDebug)?.planFirstDecision,
    ).toBeDefined();
    expect(decision.evidence).toContain("plan_first_lane:plan");
  });

  it("selects an exact terminal-win route even when an unrelated Basic Credit projection is malformed", () => {
    resetResidentPlanPortfolioMemory();
    const malformedCredit = legalAction(
      "malformed-credit",
      "runner",
      "gain_credit",
      "Malformed Basic Credit",
      { credits: 0, clicks: 0 },
    );
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [malformedCredit, end]);
    input.playerView.own.clicks = 1;

    const malformedDecision = liveContext().chooseSemanticRuntimeAction(
      input,
      {},
    );
    expect(malformedDecision).toMatchObject({
      actionId: "end",
      fallbackUsed: false,
      reasonCode: "plan_first.runner.secure_terminal_win",
      decisionDebug: {
        planKind: "runner.secure_terminal_win",
      },
    });
    expect(malformedDecision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P1",
        "plan_assessment_evidence:corp_visible_empty_rd_forced_mandatory_draw",
      ]),
    );
  });

  it("routes a legal immediate Runner agenda-point closeout through the terminal-win owner", () => {
    resetResidentPlanPortfolioMemory();
    const desperate = legalAction(
      "play-desperate",
      "runner",
      "play_event",
      "Play Desperate Competitor",
      { credits: 0, clicks: 1 },
      {
        source: "desperate-card",
        payload: {
          cardId: "desperate-card",
          sourceDefinitionId: 295,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_on_play_gain_runner_event_agenda_point",
          cardImplementationAbilityId: 379,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [desperate, credit]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.own.gripOrHq = [
      visibleCard("desperate-card", "runner", "event", {
        definitionId: 295,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: desperate.actionId,
      reasonCode: "plan_first.runner.secure_terminal_win",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.secure_terminal_win",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.secure_terminal_win",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.secure_terminal_win",
          ),
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P1",
        "plan_assessment_evidence:runner_legal_immediate_agenda_point_closeout",
      ]),
    );
  });

  it("converts a legal nonterminal Runner agenda point through card development", () => {
    resetResidentPlanPortfolioMemory();
    const desperate = legalAction(
      "play-desperate",
      "runner",
      "play_event",
      "Play Desperate Competitor",
      { credits: 0, clicks: 1 },
      {
        source: "desperate-card",
        payload: {
          cardId: "desperate-card",
          sourceDefinitionId: 295,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_on_play_gain_runner_event_agenda_point",
          cardImplementationAbilityId: 379,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [desperate, credit]);
    input.playerView.own.agendaPoints = 3;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.own.gripOrHq = [
      visibleCard("desperate-card", "runner", "event", {
        definitionId: 295,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: desperate.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P3",
        expect.stringContaining(
          "runner_legal_immediate_agenda_point_conversion",
        ),
      ]),
    );
  });

  it("does not let generic development reject a terminal-win-owned Runner event", () => {
    const desperate = legalAction(
      "play-desperate",
      "runner",
      "play_event",
      "Play Desperate Competitor",
      { credits: 0, clicks: 1 },
      {
        source: "desperate-card",
        payload: {
          cardId: "desperate-card",
          sourceDefinitionId: 295,
        },
      },
    );
    const input = aiInput("runner", [desperate]);
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
    });

    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        terminalWins: [
          {
            actionIds: [desperate.actionId],
            terminalCondition: "runner_immediate_agenda_point",
          },
        ],
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [
          {
            developmentId: "hand:desperate-card",
            definitionId: 295,
            actionIds: [desperate.actionId],
            assignedDomainPlanIds: [],
            duplicateAlreadyInstalled: false,
            affordableOrSupportable: true,
          },
        ],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
          defenseSupportRejectedInstallActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(dispositions).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ actionId: desperate.actionId }),
      ]),
    );
  });

  it("dispositions unbound Social Engineering instead of routing it through generic development", () => {
    resetResidentPlanPortfolioMemory();
    const social = legalAction(
      "play-social",
      "runner",
      "play_event",
      "Play Social Engineering",
      { credits: 1, clicks: 1 },
      {
        source: "social-card",
        payload: {
          cardId: "social-card",
          sourceDefinitionId: 323,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [social, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("social-card", "runner", "event", {
        definitionId: 323,
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "social-card",
          definitionId: 323,
          legalActionId: "play-social",
          priority: 1_000,
          developmentRole: "run_event",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe("credit");
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      developmentClaimsExactCardAction(instance, "social-card", social.actionId),
    )).toBe(false);
  });

  it("routes visible trace-defense setup exclusively through runner.defense_and_recovery", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-access",
      "runner",
      "install_card",
      "Install Access to Arasaka",
      { credits: 2, clicks: 1 },
      {
        source: "access-card",
        payload: {
          cardId: "access-card",
          sourceDefinitionId: 361,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 8;
    input.playerView.own.gripOrHq = [
      visibleCard("access-card", "runner", "resource", {
        definitionId: 361,
        title: "Access to Arasaka",
        installCost: 2,
      }),
    ];
    const hunter = visibleCard("hunter", "corp", "ice", {
      definitionId: 461,
      title: "Hunter",
      rezzed: true,
    });
    hunter.effectiveRunQuote = {
      iceInstanceId: hunter.instanceId,
      iceDefinitionId: 461,
      effectiveStrength: 5,
      subroutines: [
        {
          id: "hunter-trace",
          type: "initiate_trace",
          sourceDefinitionId: 461,
          sourceTitle: "Hunter",
          traceLimit: 5,
          traceSuccessEffect: { type: "add_tag", amount: 1 },
        },
      ],
    };
    input.playerView.servers = [server("rd", [hunter])];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "access-card",
          definitionId: 361,
          legalActionId: install.actionId,
          priority: 600,
          developmentRole: "defense_support",
          strategicFit: "medium",
          currentNeed: "setup",
          cardType: "resource",
          installCost: 2,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.defense_and_recovery" },
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      developmentClaimsExactCardAction(instance, "access-card", install.actionId),
    )).toBe(false);
  });

  it("keeps a defense-support event on the exact clear-tags route instead of treating it as an install", () => {
    resetResidentPlanPortfolioMemory();
    const mileage = legalAction(
      "play-mileage",
      "runner",
      "play_event",
      "Play Open-Ended Mileage Program",
      { credits: 0, clicks: 1 },
      {
        source: "mileage-card",
        payload: {
          cardId: "mileage-card",
          sourceDefinitionId: 314,
          cardImplementationEffectKind: "remove_tags",
          cardImplementationTagMode: "amount",
          cardImplementationTagAmount: 1,
        },
      },
    );
    const input = aiInput("runner", [mileage]);
    input.playerView.own.tags = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("mileage-card", "runner", "event", {
        definitionId: 314,
        title: "Open-Ended Mileage Program",
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "mileage-card",
          definitionId: 314,
          legalActionId: mileage.actionId,
          priority: 1_000,
          developmentRole: "defense_support",
          strategicFit: "strong",
          currentNeed: "acute",
          deferReason: "none",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: mileage.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.defense_and_recovery" },
    });
    expect(decision.evidence).toContain(
      `plan_step_id:${runnerDefensePlanId}:clear_tags`,
    );
  });

  it("attributes a deferred trace-defense install to Defense when no trace threat is visible", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-signpost",
      "runner",
      "install_card",
      "Install Signpost",
      { credits: 2, clicks: 1 },
      {
        source: "signpost-card",
        payload: {
          cardId: "signpost-card",
          sourceDefinitionId: 275,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 8;
    input.playerView.own.gripOrHq = [
      visibleCard("signpost-card", "runner", "program", {
        definitionId: 275,
        title: "Signpost",
        installCost: 2,
        memoryCost: 1,
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "signpost-card",
          definitionId: 275,
          legalActionId: install.actionId,
          priority: 100,
          developmentRole: "defense_support",
          strategicFit: "weak",
          currentNeed: "none",
          deferReason: "none",
          cardType: "program",
          installCost: 2,
          memoryCost: 1,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe(credit.actionId);
    expectExactRejectedOffer(
      decision.decisionDebug?.planFirstDecision?.dispositions,
      install.actionId,
      "runner.defense_and_recovery",
      "runner_defense_support_install_deferred_no_current_need_or_constraint",
    );
  });

  it("preserves matchpoint liquidity instead of installing overlapping breaker coverage", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-ms-todon",
      "runner",
      "install_card",
      "Install MS-todon",
      { credits: 4, clicks: 1 },
      {
        source: "ms-todon-card",
        payload: {
          cardId: "ms-todon-card",
          sourceDefinitionId: 33,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 10;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.own.rig = [
      visibleCard("installed-matador", "runner", "program", {
        definitionId: 32,
        title: "Matador",
        strength: 0,
        subtypes: ["icebreaker", "killer"],
      }),
    ];
    input.playerView.own.gripOrHq = [
      visibleCard("ms-todon-card", "runner", "program", {
        definitionId: 33,
        title: "MS-todon",
        installCost: 4,
        strength: 2,
        subtypes: ["icebreaker", "killer", "noisy"],
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "ms-todon-card",
          definitionId: 33,
          legalActionId: install.actionId,
          priority: 1_000,
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "strong",
          currentNeed: "useful_now",
          cardType: "program",
          installCost: 4,
          creditsAfterInstall: 6,
          duplicateRole: "useful_backup",
          finalInstallFit: 500,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 7,
        desiredCreditReserve: 12,
        fundingNeed: true,
        evidence: ["test_matchpoint_remote_reserve"],
      }),
    }).chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expectExactRejectedOffer(
      decision.decisionDebug?.planFirstDecision?.dispositions,
      install.actionId,
      "runner.develop_board_and_hand",
      "runner_matchpoint_remote_reserve_blocks_overlapping_breaker_install",
    );
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      developmentClaimsExactCardAction(instance, "ms-todon-card", install.actionId),
    )).toBe(false);
  });

  it("keeps Social Engineering exclusively targeted-bypass-owned even if future semantics resemble central payoff development", () => {
    resetResidentPlanPortfolioMemory();
    const social = legalAction(
      "play-social",
      "runner",
      "play_event",
      "Play Social Engineering",
      { credits: 1, clicks: 1 },
      {
        source: "social-card",
        payload: {
          cardId: "social-card",
          sourceDefinitionId: 323,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [social, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("social-card", "runner", "event", {
        definitionId: 323,
      }),
    ];

    const decision = liveContext({
      buildActionSemanticCandidates: (
        params: Parameters<typeof buildActionSemanticCandidates>[0],
      ) =>
        buildActionSemanticCandidates(params).map((candidate) =>
          candidate.actionId === "play-social"
            ? {
                ...candidate,
                effectTargets: ["rd"],
                actionTacticSignals: [
                  ...candidate.actionTacticSignals,
                  "access.rnd_multiaccess",
                ],
              }
            : candidate,
        ),
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "social-card",
          definitionId: 323,
          legalActionId: "play-social",
          priority: 1_000,
          developmentRole: "access_payoff",
          strategicFit: "strong",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe("credit");
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      pressureClaimsExactPayoff(instance, "social-card", social.actionId),
    )).toBe(false);
  });

  it("defers every payment and program-trash variant of a central payoff install until a bound access route exists", () => {
    resetResidentPlanPortfolioMemory();
    const rdInterface = legalAction(
      "install-rd-interface",
      "runner",
      "install_card",
      "Install R&D Interface",
      { credits: 4, clicks: 1 },
      {
        source: "rd-interface-card",
        payload: {
          cardId: "rd-interface-card",
          sourceDefinitionId: 351,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const runRd = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const installVariants = [
      legalAction(
        "install-rd-interface-with-one-hosted-credit",
        "runner",
        "install_card",
        "Install R&D Interface with one hosted credit",
        { credits: 4, clicks: 1 },
        {
          source: "rd-interface-card",
          payload: {
            cardId: "rd-interface-card",
            sourceDefinitionId: 351,
            runnerInstallPaymentSourceIds: "software-installer",
            runnerInstallPaymentSourceAmounts: "1",
            runnerInstallPaymentHostedCredits: 1,
          },
        },
      ),
      legalAction(
        "install-rd-interface-with-two-hosted-credits",
        "runner",
        "install_card",
        "Install R&D Interface with two hosted credits",
        { credits: 4, clicks: 1 },
        {
          source: "rd-interface-card",
          payload: {
            cardId: "rd-interface-card",
            sourceDefinitionId: 351,
            runnerInstallPaymentSourceIds: "software-installer",
            runnerInstallPaymentSourceAmounts: "2",
            runnerInstallPaymentHostedCredits: 2,
          },
        },
      ),
      legalAction(
        "install-rd-interface-with-program-trash-and-hosted-credit",
        "runner",
        "install_card",
        "Trash a program and install R&D Interface with a hosted credit",
        { credits: 4, clicks: 1 },
        {
          source: "rd-interface-card",
          payload: {
            cardId: "rd-interface-card",
            sourceDefinitionId: 351,
            runnerProgramTrashBeforeInstall: true,
            runnerInstallPaymentSourceIds: "software-installer",
            runnerInstallPaymentSourceAmounts: "1",
            runnerInstallPaymentHostedCredits: 1,
          },
        },
      ),
    ];
    const input = aiInput("runner", [
      rdInterface,
      ...installVariants,
      credit,
      runRd,
    ]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("rd-interface-card", "runner", "hardware", {
        definitionId: 351,
      }),
    ];
    const blockedRd = {
      ...safeRuntimeRunTarget("run-rd", "rd"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: 120,
    };

    const decision = liveContext({
      buildActionSemanticCandidates: (
        params: Parameters<typeof buildActionSemanticCandidates>[0],
      ) =>
        buildActionSemanticCandidates(params).map((candidate) =>
          [rdInterface, ...installVariants].some(
            (action) => action.actionId === candidate.actionId,
          )
            ? {
                ...candidate,
                effectTargets: ["rd"],
                actionTacticSignals: [
                  ...candidate.actionTacticSignals,
                  "access.rnd_multiaccess",
                ],
              }
            : candidate,
        ),
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "rd-interface-card",
          definitionId: 351,
          legalActionId: "install-rd-interface",
          priority: 900,
          cardType: "hardware",
          developmentRole: "access_payoff",
          strategicFit: "strong",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
      evaluateRunnerRunTargets: () => [blockedRd],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      [rdInterface, ...installVariants].some((action) =>
        developmentClaimsExactCardAction(instance, "rd-interface-card", action.actionId),
      ),
    )).toBe(false);
  });

  it("classifies a central-payoff install from definition hints when action semantics omit the server target", () => {
    resetResidentPlanPortfolioMemory();
    const installMole = legalAction(
      "install-rd-mole",
      "runner",
      "install_card",
      "Install R&D Mole",
      { credits: 0, clicks: 1 },
      {
        source: "rd-mole-card",
        payload: {
          cardId: "rd-mole-card",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const runRd = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [installMole, credit, runRd]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("rd-mole-card", "runner", "resource", {
        definitionId: 205,
      }),
    ];
    const blockedRd = {
      ...safeRuntimeRunTarget("run-rd", "rd"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: 120,
    };

    const decision = liveContext({
      buildActionSemanticCandidates: (
        params: Parameters<typeof buildActionSemanticCandidates>[0],
      ) =>
        buildActionSemanticCandidates(params).map((candidate) =>
          candidate.actionId === installMole.actionId
            ? {
                ...candidate,
                sourceDefinitionId: undefined,
                effectTargets: [],
                actionTacticSignals: candidate.actionTacticSignals.filter(
                  (signal) => signal !== "access.rnd_multiaccess",
                ),
              }
            : candidate,
        ),
      evaluateRunnerHandDevelopment: () => [],
      evaluateRunnerRunTargets: () => [blockedRd],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expectExactRejectedOffer(
      decision.decisionDebug?.planFirstDecision?.dispositions,
      installMole.actionId,
      "runner.pressure_central",
      "runner_access_payoff_install_waits_for_bound_access_route:rd",
    );
  });

  it("binds a legal access-payoff install to a viable multi-turn central campaign before the run is funded", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-payoff",
      "runner",
      "install_card",
      "Install access payoff",
      { credits: 4, clicks: 1 },
      {
        source: "payoff-card",
        payload: {
          cardId: "payoff-card",
          sourceDefinitionId: 351,
        },
      },
    );
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [install, run, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("payoff-card", "runner", "hardware", {
        definitionId: 351,
      }),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      pathCost: 6,
      creditsAfterRun: -1,
      recommendation: "gain_credits_first" as const,
      score: 180,
    };

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "payoff-card",
          definitionId: 351,
          legalActionId: install.actionId,
          priority: 900,
          cardType: "hardware",
          installCost: 4,
          developmentRole: "access_payoff",
          strategicFit: "strong",
        }),
      ],
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 8,
        creditReservePolicy: {
          phase: "opening",
          contestReserve: 0,
        },
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([`plan_first_root:${rdPressurePlanId}`]),
    );
    const campaign = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.instanceId === rdPressurePlanId,
    );
    expect(campaign).toMatchObject({
      moduleId: "runner.pressure_central",
      phase: "develop_payoff",
    });
    const expectCampaignFunding = (moduleState: unknown) =>
      expect(moduleState).toMatchObject({
        kind: "central_pressure",
        signal: { accessPayoffCampaign: { horizon: "same_turn", runFundingTargetCredits: 9 } },
      });
    expectCampaignFunding(campaign?.moduleState);
  });

  it("selects exactly one of three equal access-payoff copies and records diminishing copy ownership", () => {
    resetResidentPlanPortfolioMemory();
    const installs = [1, 2, 3].map((index) =>
      legalAction(
        `install-payoff-${index}`,
        "runner",
        "install_card",
        `Install access payoff ${index}`,
        { credits: 4, clicks: 1 },
        {
          source: `payoff-card-${index}`,
          payload: {
            cardId: `payoff-card-${index}`,
            sourceDefinitionId: 351,
          },
        },
      ),
    );
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [...installs, run]);
    input.playerView.own.credits = 12;
    input.playerView.own.gripOrHq = installs.map((_, index) =>
      visibleCard(`payoff-card-${index + 1}`, "runner", "hardware", {
        definitionId: 351,
      }),
    );
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      recommendation: "setup_first" as const,
      score: 180,
    };

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () =>
        installs.map((action, index) =>
          handEvaluation({
            cardInstanceId: `payoff-card-${index + 1}`,
            definitionId: 351,
            legalActionId: action.actionId,
            priority: 900,
            cardType: "hardware",
            installCost: 4,
            developmentRole: "access_payoff",
            strategicFit: "strong",
          }),
        ),
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "install-payoff-1",
      reasonCode: "plan_first.runner.pressure_central",
    });
    const campaignState = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.instanceId === rdPressurePlanId,
    )?.moduleState as
      | { signal?: { accessPayoffCampaign?: { desiredCopyCount: number }; rejectedPreparationActionIds?: string[] } }
      | undefined;
    const expectPayoffCopies = (state: typeof campaignState) => {
      expect(state?.signal?.accessPayoffCampaign?.desiredCopyCount).toBe(1);
      expect([...(state?.signal?.rejectedPreparationActionIds ?? [])].sort()).toEqual(
        installs.slice(1).map((action) => action.actionId).sort(),
      );
    };
    expectPayoffCopies(campaignState);
  });

  it("keeps multi-turn install funding bound to the central parent and economy leaf", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [credit, run]);
    input.playerView.own.credits = 1;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("payoff-card", "runner", "hardware", {
        definitionId: 351,
      }),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      recommendation: "setup_first" as const,
      score: 180,
    };

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "payoff-card",
          definitionId: 351,
          legalActionId: "install-payoff-not-yet-legal",
          priority: 900,
          availability: "missing_credits",
          deferReason: "missing_credits",
          missingCredits: 3,
          installCost: 4,
          cardType: "hardware",
          developmentRole: "access_payoff",
          strategicFit: "strong",
        }),
      ],
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: rdPressurePlanId,
      executorInstanceId: planInstanceIdForProposal({ moduleId: "runner.economy", dedupeKey: "access-payoff-support:central:rd:payoff-card" }),
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        `plan_priority_delegated_from:${rdPressurePlanId}`,
        "plan_priority_need:access-payoff-support:central:rd:payoff-card",
      ]),
    );
  });

  it("does not fund Blackmail while HQ still lacks exact breaker coverage", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction(
      "draw-for-wall-breaker",
      "runner",
      "draw_card",
      "Draw 1",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const input = aiInput("runner", [credit, draw, run]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("blackmail-card", "runner", "event", {
        definitionId: 160,
      }),
      visibleCard("protected-buffer-1", "runner", "event", {
        definitionId: syntheticCardDefinitionId("onr_v1_029_special-order"),
      }),
      visibleCard("protected-buffer-2", "runner", "event", {
        definitionId: 323,
      }),
      visibleCard("protected-buffer-3", "runner", "event", {
        definitionId: 307,
      }),
      visibleCard("protected-buffer-4", "runner", "event", {
        definitionId: 322,
      }),
    ];
    input.playerView.servers = [
      server("hq", [
        visibleCard("hq-data-wall", "corp", "ice", {
          definitionId: 449,
          rezzed: true,
          strength: 2,
          subtypes: ["wall"],
          effectiveRunQuote: {
            iceInstanceId: "hq-data-wall",
            iceDefinitionId: 449,
            effectiveStrength: 2,
            subroutines: [{ id: "data-wall-etr", type: "end_the_run" }],
          },
        }),
      ]),
      server("rd"),
      server("archives"),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "hq"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: 240,
      evidence: ["missing_coverage:breaker_wall"],
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 265,
              title: "Ramming Piston",
              coverage: ["wall"],
              installCost: 4,
              baseStrength: 5,
              breakCost: 1,
              pumpCost: 0,
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 2,
              locations: ["in_deck"],
              confidence: "high",
              evidence: ["match_bae516_known_wall_answer"],
            },
          ],
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "blackmail-card",
          definitionId: 160,
          legalActionId: "play-blackmail-not-yet-legal",
          priority: 1_000,
          availability: "missing_credits",
          deferReason: "missing_credits",
          missingCredits: 2,
          installCost: 12,
          targetCredits: 12,
          fundingReason: "cannot_pay",
          developmentRole: "access_payoff",
          strategicFit: "strong",
          currentNeed: "acute",
        }),
      ],
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: draw.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      developmentClaimsExactCardAction(instance, "blackmail-card"),
    )).toBe(false);
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) =>
          instance.moduleId === "runner.develop_board_and_hand" &&
          instance.dedupeKey === "generic:draw-options",
      ),
    ).toBe(false);
    expect(residentPlanPortfolioSnapshot(input)?.instances).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instanceId: hqPressurePlanId,
          openNeedIds: ["coverage:breaker_wall:run:run-hq"],
        }),
        expect.objectContaining({
          moduleId: "runner.rig_and_coverage",
          parentInstanceId: hqPressurePlanId,
          parentNeedId: "coverage:breaker_wall:run:run-hq",
          moduleState: expect.objectContaining({
            phase: "draw_for_answer",
            gap: expect.objectContaining({
              drawForAnswerActionIds: [draw.actionId],
            }),
          }),
        }),
      ]),
    );
  });

  it("does not create an orphaned coverage provider for an empty remote", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-empty-remote",
      "runner",
      "start_run",
      "Run empty Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const draw = legalAction(
      "draw-for-empty-remote",
      "runner",
      "draw_card",
      "Draw 1",
      { credits: 0, clicks: 1 },
    );
    const credit = legalAction(
      "credit-instead-of-empty-remote-coverage",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [run, draw, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 2;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        quotedFixtureIce({
          instanceId: "empty-remote-wall",
          definitionId: 449,
          title: "Data Wall",
          strength: 2,
          subtypes: ["wall"],
        }),
      ]),
    ];
    const blockedRemote = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: 180,
      evidence: ["missing_coverage:breaker_wall"],
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 242,
              title: "Grubb",
              coverage: ["wall"],
              installCost: 0,
              memoryCost: 1,
              baseStrength: 0,
              breakCost: 1,
              pumpCost: 2,
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["in_deck"],
              confidence: "high",
              evidence: ["test_wall_answer_in_deck"],
            },
          ],
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [blockedRemote],
    }).chooseSemanticRuntimeAction(input, {});

    expect([draw.actionId, credit.actionId]).toContain(decision.actionId);
    expect(decision).toMatchObject({ fallbackUsed: false });
    expect(decision.decisionDebug?.planKind).not.toBe(
      "runner.rig_and_coverage",
    );
    expect(residentPlanPortfolioSnapshot(input)?.instances).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.rig_and_coverage",
          parentInstanceId: remoteContestPlanId,
        }),
      ]),
    );
  });

  it("abandons access-payoff setup when new visible path evidence makes the central permanently unreachable", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-payoff",
      "runner",
      "install_card",
      "Install access payoff",
      { credits: 4, clicks: 1 },
      {
        source: "payoff-card",
        payload: {
          cardId: "payoff-card",
          sourceDefinitionId: 351,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [install, credit, run]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("payoff-card", "runner", "hardware", {
        definitionId: 351,
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "payoff-card",
          definitionId: 351,
          legalActionId: install.actionId,
          priority: 900,
          cardType: "hardware",
          installCost: 4,
          developmentRole: "access_payoff",
          strategicFit: "strong",
        }),
      ],
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "rd"),
          pathPassability: "blocked_unbreakable" as const,
          recommendation: "find_breaker_first" as const,
          score: 180,
        },
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolio?.instances.some((instance) =>
      pressureClaimsExactPayoff(instance, "payoff-card", install.actionId, false),
    )).toBe(false);
  });

  it("runs the bound central normally after the access payoff is installed", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [run]);
    input.playerView.own.credits = 6;
    input.playerView.own.rig = [
      visibleCard("installed-payoff", "runner", "hardware", {
        definitionId: 351,
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [],
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "rd"),
          accessPayoff: "access_bonus" as const,
          knownAccessState: "fresh" as const,
          recommendation: "run_now" as const,
          score: 220,
        },
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 6,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([`plan_first_root:${rdPressurePlanId}`]),
    );
  });

  it.each([
    {
      label: "missing credits",
      legalNow: false,
      evaluation: handEvaluation({
        cardInstanceId: "social-card",
        definitionId: 323,
        legalActionId: "play-social",
        priority: 1_000,
        availability: "missing_credits",
        deferReason: "missing_credits",
        missingCredits: 1,
        installCost: 1,
        developmentRole: "run_event",
      }),
    },
    {
      label: "protected reserve",
      legalNow: true,
      evaluation: handEvaluation({
        cardInstanceId: "social-card",
        definitionId: 323,
        legalActionId: "play-social",
        priority: 1_000,
        deferReason: "preserve_credit_floor",
        duplicateRole: "none",
        developmentRole: "run_event",
      }),
    },
  ])(
    "does not create generic Social Engineering funding for $label",
    ({ evaluation, legalNow }) => {
      resetResidentPlanPortfolioMemory();
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
      );
      const social = legalAction(
        "play-social",
        "runner",
        "play_event",
        "Play Social Engineering",
        { credits: 1, clicks: 1 },
        {
          source: "social-card",
          payload: {
            cardId: "social-card",
            sourceDefinitionId: 323,
          },
        },
      );
      const input = aiInput("runner", legalNow ? [credit, social] : [credit]);
      input.playerView.own.credits = legalNow ? 5 : 0;
      input.playerView.own.gripOrHq = [
        visibleCard("social-card", "runner", "event", {
          definitionId: 323,
        }),
      ];

      liveContext({
        evaluateRunnerHandDevelopment: () => [evaluation],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 6,
          fundingNeed: true,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {});

      const portfolio = residentPlanPortfolioSnapshot(input);
      expect(portfolio?.instances.some((instance) =>
        developmentClaimsExactCardAction(instance, "social-card", social.actionId),
      )).toBe(false);
      expect(portfolio?.instances.some((instance) =>
        economyFundsExactDevelopment(instance, "social-card"),
      )).toBe(false);
    },
  );

  it("routes a non-forced Classic Deflector choice through corp.defend_servers", () => {
    resetResidentPlanPortfolioMemory();
    const choiceId = "classic_deflector_1";
    const sourceIceId = "deflector-ice";
    const sourceDefinitionId = syntheticCardDefinitionId("generic-deflector");
    const subroutineId = "generic-deflector.subroutine.1.deflect_run";
    const action = legalAction(
      "cn",
      "corp",
      "resolve_choice",
      "Deflector-Ziel wählen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [action]);
    const options = [
      { id: "decline", label: "Nicht zahlen", value: "decline" },
      { id: "server_hq", label: "HQ", value: "hq" },
      { id: "server_rd", label: "R&D", value: "rd" },
      { id: "server_archives", label: "Archives", value: "archives" },
    ];
    action.timingPoint = "run.encounter_ice";
    action.choiceRequirements = [
      {
        choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: options.map((option) => option.id),
      },
    ];
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.own.credits = 15;
    input.playerView.phase = "run";
    input.playerView.pendingChoice = {
      choiceId,
      side: "corp",
      source: `card_implementation.classic_deflector:1:${sourceIceId}:0:${sourceDefinitionId}:${subroutineId}:any_data_fort:2:0`,
      prompt: "Deflector-Ziel wählen",
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: input.playerView.stateVersion,
      visibility: "public",
    };
    const deflector = visibleCard(sourceIceId, "corp", "ice", {
      definitionId: sourceDefinitionId,
      rezzed: true,
      effectiveRunQuote: {
        iceInstanceId: sourceIceId,
        iceDefinitionId: sourceDefinitionId,
        effectiveStrength: 4,
        subroutines: [
          {
            id: subroutineId,
            type: "deflect_run",
            deflectorTarget: "any_data_fort",
            deflectorCost: 2,
          },
        ],
      },
    });
    input.playerView.run = {
      runId: 1,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIce: deflector,
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [deflector]),
      server("archives"),
    ];
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });

    expect(
      corpClassicDeflectorDefenseChoiceSignal(
        input,
        buildActionSemanticCandidates({
          legalActions: input.legalActions,
          observerSide: "corp",
          stateVersion: input.playerView.stateVersion,
        }),
        undefined,
        0,
      ),
    ).toBeDefined();

    const decision = liveContext({
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        action: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) =>
        selectedChoicesForDecision(
          decisionInput,
          action,
          {} as never,
          portfolio,
        ),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "cn",
      selectedChoices: {
        choiceId,
        selectedOptionIds: ["server_archives"],
      },
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.defend_servers",
        planFirstDecision: {
          selectedPlan: {
            instanceId: serverDefensePlanId,
            target: {
              id: "allocate_server_defense",
            },
          },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_first_lane:plan",
        "plan_module:corp.defend_servers",
      ]),
    );
  });

  it.each([
    [76, false],
    [76, true],
    [87, false],
    [87, true],
    [101, true],
  ] as const)(
    "binds %s post-pass retention with temporary=%s to corp.defend_servers",
    (definitionId, temporary) => {
      resetResidentPlanPortfolioMemory();
      const pay = legalAction(
        "corp.datacomb.pay",
        "corp",
        "continue_run",
        "Datacomb behalten",
        { credits: 1, clicks: 0 },
        {
          source: "datacomb-ice",
          payload: {
            corpPostPassIceAbility: "return_passed_ice_to_hq",
            postPassIceTrashedUnlessReturned: temporary,
            sourceDefinitionId: definitionId,
            decision: "pay",
            paymentAmount: 1,
            serverId: "hq",
          },
        },
      );
      const returnToHq = legalAction(
        "corp.datacomb.return_to_hq",
        "corp",
        "continue_run",
        "Datacomb auf die HQ zurücknehmen",
        { credits: 0, clicks: 0 },
        {
          source: "datacomb-ice",
          payload: {
            corpPostPassIceAbility: "return_passed_ice_to_hq",
            postPassIceTrashedUnlessReturned: temporary,
            sourceDefinitionId: definitionId,
            decision: "return_to_hq",
            serverId: "hq",
          },
        },
      );
      const input = aiInput("corp", [returnToHq, pay]);
      pay.expiresAtStateVersion = input.playerView.stateVersion;
      returnToHq.expiresAtStateVersion = input.playerView.stateVersion;
      input.playerView.phase = "run";
      input.playerView.timingPoint = "run.jack_out_window";
      bindFixtureActionsToCurrentDecision(input);
      input.playerView.own.credits = 5;
      input.playerView.run = {
        attackedServerId: "hq",
        phase: "movement",
        position: { kind: "server", serverId: "hq" },
        successful: false,
      };
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
      ];
      Object.assign(input, {
        planningStateIdentity: buildPlanningStateIdentity(input),
      });
      expect(
        buildActionSemanticCandidates(input).map((candidate) => ({
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
        })),
      ).toEqual([
        {
          actionId: returnToHq.actionId,
          actionType: "continue_run",
          semanticActionType: "run.continue",
        },
        {
          actionId: pay.actionId,
          actionType: "continue_run",
          semanticActionType: "run.continue",
        },
      ]);

      const expectedAction = temporary ? returnToHq : pay;
      const dto = buildAiDecisionInputDto({
        ...input,
        actionNumber: input.playerView.stateVersion,
      });
      expect(
        dto.legalActions.every(
          (a) => a.payload?.postPassIceTrashedUnlessReturned === temporary,
        ),
      ).toBe(true);
      const decision = liveContext().chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: expectedAction.actionId,
        reasonCode: "plan_first.corp.defend_servers",
        fallbackUsed: false,
        decisionDebug: {
          planKind: "corp.defend_servers",
          planFirstDecision: {
            selectedPlan: {
              instanceId: serverDefensePlanId,
            },
            route: {
              actionId: expectedAction.actionId,
            },
          },
        },
      });
      expect(decision.evidence).toEqual(
        expect.arrayContaining([
          "plan_first_lane:plan",
          "plan_module:corp.defend_servers",
        ]),
      );
      resetResidentPlanPortfolioMemory();
      for (const action of input.legalActions)
        delete action.payload!.postPassIceTrashedUnlessReturned;
      expect(() =>
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toThrow(PlanResolutionFailure);
    },
  );

  it.each([false, true])(
    "binds optional post-pass lifecycle with temporary=%s to corp.defend_servers",
    (temporary) => {
      resetResidentPlanPortfolioMemory();
      const decline = legalAction(
        "corp.scaffolding.decline",
        "corp",
        "continue_run",
        "Scaffolding liegen lassen",
        { credits: 0, clicks: 0 },
        {
          source: "scaffolding-ice",
          payload: {
            corpPostPassIceAbility: "return_passed_ice_to_hq",
            postPassIceTrashedUnlessReturned: temporary,
            sourceDefinitionId: 95,
            decision: "decline",
            serverId: "hq",
          },
        },
      );
      const returnToHq = legalAction(
        "corp.scaffolding.return_to_hq",
        "corp",
        "continue_run",
        "Scaffolding auf die HQ zurücknehmen",
        { credits: 0, clicks: 0 },
        {
          source: "scaffolding-ice",
          payload: {
            corpPostPassIceAbility: "return_passed_ice_to_hq",
            postPassIceTrashedUnlessReturned: temporary,
            sourceDefinitionId: 95,
            decision: "return_to_hq",
            gainCredits: 1,
            serverId: "hq",
          },
        },
      );
      const input = aiInput("corp", [returnToHq, decline]);
      decline.expiresAtStateVersion = input.playerView.stateVersion;
      returnToHq.expiresAtStateVersion = input.playerView.stateVersion;
      input.playerView.phase = "run";
      input.playerView.timingPoint = "run.jack_out_window";
      bindFixtureActionsToCurrentDecision(input);
      input.playerView.run = {
        attackedServerId: "hq",
        phase: "movement",
        position: { kind: "server", serverId: "hq" },
        successful: false,
      };
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
      ];
      Object.assign(input, {
        planningStateIdentity: buildPlanningStateIdentity(input),
      });

      const expectedAction = temporary ? returnToHq : decline;
      const decision = liveContext().chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: expectedAction.actionId,
        reasonCode: "plan_first.corp.defend_servers",
        fallbackUsed: false,
        decisionDebug: {
          planKind: "corp.defend_servers",
          planFirstDecision: {
            selectedPlan: {
              instanceId: serverDefensePlanId,
            },
            route: {
              actionId: expectedAction.actionId,
            },
          },
        },
      });
    },
  );

  it("classifies a duplicate optional program-trash install only through its exact variant owner", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-ms-todon.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Install MS-todon after trashing a program",
      { credits: 4, clicks: 1 },
      {
        source: "ms-todon-card",
        payload: {
          cardId: "ms-todon-card",
          sourceDefinitionId: 33,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 10;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.own.rig = [
      visibleCard("installed-ms-todon", "runner", "program", {
        definitionId: 33,
        title: "MS-todon",
        strength: 2,
        subtypes: ["icebreaker", "killer", "noisy"],
      }),
    ];
    input.playerView.own.gripOrHq = [
      visibleCard("ms-todon-card", "runner", "program", {
        definitionId: 33,
        title: "MS-todon",
        installCost: 4,
        strength: 2,
        subtypes: ["icebreaker", "killer", "noisy"],
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "ms-todon-card",
          definitionId: 33,
          legalActionId: install.actionId,
          priority: 0,
          deferReason: "duplicate",
          duplicateRole: "redundant_duplicate",
          finalInstallFit: -100,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 7,
        desiredCreditReserve: 12,
        fundingNeed: true,
        evidence: ["test_matchpoint_remote_reserve"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("routes every legal coverage answer through Rig when the first hand answer is unaffordable", () => {
    resetResidentPlanPortfolioMemory();
    const installKrash = legalAction(
      "install-krash-direct",
      "runner",
      "install_card",
      "Install Krash",
      { credits: 0, clicks: 1 },
      {
        source: "krash-card",
        payload: {
          cardId: "krash-card",
          sourceDefinitionId: 251,
        },
      },
    );
    const trashThenInstallKrash = legalAction(
      "install-krash-with-trash.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Krash",
      { credits: 0, clicks: 1 },
      {
        source: "krash-card",
        payload: {
          cardId: "krash-card",
          sourceDefinitionId: 251,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const run = legalAction(
      "run-rd-with-missing-wall-coverage",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "rb",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [
      installKrash,
      trashThenInstallKrash,
      run,
      credit,
    ]);
    input.playerView.own.credits = 3;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("worm-card", "runner", "program", {
        definitionId: 286,
        title: "Worm",
        rulesText: "[0]: Break wall subroutine.\n[3]: +1 strength.",
        installCost: 4,
        memoryCost: 1,
        strength: 2,
        subtypes: ["icebreaker", "worm"],
      }),
      visibleCard("krash-card", "runner", "program", {
        definitionId: 251,
        title: "Krash",
        rulesText: "2 credits: Break ice subroutine.\n2 credits: +1 strength.",
        installCost: 0,
        memoryCost: 1,
        strength: 0,
        subtypes: ["icebreaker"],
      }),
    ];
    input.playerView.own.rig = [
      visibleCard("installed-codecracker", "runner", "program", {
        definitionId: 226,
        title: "Codecracker",
        installCost: 2,
        memoryCost: 1,
        strength: 0,
        subtypes: ["icebreaker"],
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        quotedFixtureIce({
          instanceId: "rd-data-wall",
          definitionId: 449,
          title: "Data Wall",
          strength: 0,
          subtypes: ["wall"],
        }),
      ]),
      server("archives"),
    ];
    const target = safeRuntimeRunTarget(run.actionId, "rd");

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "krash-card",
          definitionId: 251,
          legalActionId: installKrash.actionId,
          priority: 1_000,
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "strong",
          currentNeed: "acute",
          cardType: "program",
          installCost: 0,
          creditsAfterInstall: 3,
          duplicateRole: "useful_backup",
          finalInstallFit: 1_170,
        }),
      ],
      evaluateRunnerRunTargets: () => [
        {
          ...target,
          pathPassability: "blocked_missing_coverage",
          recommendation: "find_breaker_first",
          score: 0,
          evidence: ["target:rd", "missing_coverage:breaker_wall"],
        },
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installKrash.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.rig_and_coverage",
        planFirstDecision: {
          selectedPlan: { moduleId: "runner.rig_and_coverage" },
          route: { actionId: installKrash.actionId },
          turnPlanning: {
            coverage: { status: "pass", coveragePercent: 100 },
          },
        },
      },
    });
  });

  it("classifies unbound ordinary installs under the development owner", () => {
    resetResidentPlanPortfolioMemory();
    const installBoringBit = legalAction(
      "rc.boring-bit",
      "runner",
      "install_card",
      "Install Boring Bit",
      { credits: 6, clicks: 1 },
      {
        source: "boring-bit",
        payload: {
          cardId: "boring-bit",
          sourceDefinitionId: 139,
        },
      },
    );
    const installGarbageIn = legalAction(
      "rc.garbage-in",
      "runner",
      "install_card",
      "Install Garbage In",
      { credits: 3, clicks: 1 },
      {
        source: "garbage-in",
        payload: {
          cardId: "garbage-in",
          sourceDefinitionId: 147,
        },
      },
    );
    const input = aiInput("runner", [installBoringBit, installGarbageIn]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 4;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("boring-bit", "runner", "program", {
        definitionId: 139,
        title: "Boring Bit",
        installCost: 6,
        memoryCost: 1,
        subtypes: ["icebreaker", "worm"],
      }),
      visibleCard("garbage-in", "runner", "program", {
        definitionId: 147,
        title: "Garbage In",
        installCost: 3,
        memoryCost: 1,
        subtypes: ["virus"],
      }),
    ];

    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        "boring-bit": 139,
        "garbage-in": 147,
      },
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [
          {
            gapId: "coverage:breaker_wall",
            requiredRole: "breaker_wall",
            answerInHand: true,
            preparationActionIds: ["runner.prepare.breaker-wall"],
            directSearchActionIds: [],
            searchEngineSetupActionIds: [],
            drawForAnswerActionIds: [],
          },
        ],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    for (const action of [installBoringBit, installGarbageIn]) {
      expect(dispositions).toContainEqual({
        actionId: action.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.develop_board_and_hand",
        evidenceCode:
          "runner_install_has_no_bound_development_or_specialized_plan",
      });
    }
  });

  it("does not carry stale central-preparation dispositions into a run window", () => {
    const jackOut = legalAction(
      "rd",
      "runner",
      "jack_out",
      "Jack-out",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const continueRun = legalAction(
      "r5",
      "runner",
      "continue_run",
      "Run fortsetzen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [jackOut, continueRun]);
    input.playerView.timingPoint = "run.jack_out_window";
    input.playerView.phase = "run";
    input.playerView.run = {
      runId: 9,
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "server", serverId: "rd" },
      badPublicityCredits: 0,
      successful: false,
    };
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
    });
    const staleInstallActionId = "rc.rd-protocol-files.rd-protocol-files";

    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [
          {
            pressureId: "central:rd",
            serverId: "rd",
            priorityClass: "P4",
            reachable: true,
            marginalValue: 300,
            preparationActionIds: [],
            rejectedPreparationActionIds: [staleInstallActionId],
            runActionIds: [continueRun.actionId],
            evidenceCode: "test_stale_previous_window_preparation",
          },
        ],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(dispositions.map((entry) => entry.actionId)).not.toContain(
      staleInstallActionId,
    );
  });

  it("keeps a terminal agenda transfer under the existing development owner", () => {
    resetResidentPlanPortfolioMemory();
    const corruption = legalAction(
      "rh.corruption",
      "runner",
      "play_event",
      "Corruption spielen",
      { credits: 0, clicks: 1 },
      {
        source: "corruption",
        payload: {
          cardId: "corruption",
          sourceDefinitionId: 39,
          runnerAgendaPointTransferQuoteSchemaVersion:
            "runner-agenda-point-transfer-quote-v1",
          runnerAgendaPointTransferQuoteComplete: true,
          runnerAgendaPointTransferQuoteStateVersion: 0,
          runnerAgendaPointsTransferredToCorp: 4,
          corpAgendaPointsAfterRunnerTransfer: 7,
        },
      },
    );
    const draw = legalAction(
      "r8",
      "runner",
      "draw_card",
      "Karte ziehen",
      { credits: 0, clicks: 1 },
      { source: "basic_action" },
    );
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "Zug beenden",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [corruption, draw, end]);
    corruption.expiresAtStateVersion = input.playerView.stateVersion;
    corruption.payload!.runnerAgendaPointTransferQuoteStateVersion =
      input.playerView.stateVersion;
    input.playerView.own.agendaPoints = 6;
    input.playerView.opponent.agendaPoints = 3;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("corruption", "runner", "event", {
        definitionId: 39,
        title: "Corruption",
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
      visibleSourceDefinitionsByInstanceId: {
        corruption: 39,
      },
    });

    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    );

    expect(dispositions).toContainEqual({
      actionId: corruption.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.develop_board_and_hand",
      evidenceCode: "runner_strategic_exchange_opponent_terminal_score",
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: end.actionId,
      reasonCode: "plan_first.runner.secure_terminal_win",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          route: { actionId: end.actionId },
        },
      },
    });
    expect(decision.decisionDebug?.whyNot).toContain(
      "alternative:play_event:explicitly_nonproductive:runner.develop_board_and_hand:runner_strategic_exchange_opponent_terminal_score",
    );
  });

  it("classifies an optional program-trash install exactly once when its direct sibling is unadmitted", () => {
    const direct = legalAction(
      "rc.bulldozer",
      "runner",
      "install_card",
      "Install Bulldozer",
      { credits: 7, clicks: 1 },
      {
        source: "bulldozer",
        payload: {
          cardId: "bulldozer",
          sourceDefinitionId: 140,
        },
      },
    );
    const trashBeforeInstall = legalAction(
      "rc.bulldozer.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Bulldozer",
      { credits: 7, clicks: 1 },
      {
        source: "bulldozer",
        payload: {
          cardId: "bulldozer",
          sourceDefinitionId: 140,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const input = aiInput("runner", [direct, trashBeforeInstall]);
    input.playerView.own.gripOrHq = [
      visibleCard("bulldozer", "runner", "program", {
        definitionId: 140,
        title: "Bulldozer",
        installCost: 7,
        memoryCost: 1,
        subtypes: ["icebreaker", "noisy"],
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        bulldozer: 140,
      },
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [
          {
            developmentId: "runner.develop_board_and_hand:bulldozer",
            definitionId: 140,
            phase: "execute",
            assignedDomainPlanIds: [],
            duplicateAlreadyInstalled: false,
            affordableOrSupportable: true,
            semanticActionTypes: ["install.card"],
            actionIds: [direct.actionId, trashBeforeInstall.actionId],
            priorityClass: "P5",
            value: 0,
            evidenceCode: "test_unadmitted_bulldozer_development",
          },
        ],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    ).filter((entry) => entry.actionId === trashBeforeInstall.actionId);

    expect(dispositions).toEqual([
      {
        actionId: trashBeforeInstall.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.develop_board_and_hand",
        evidenceCode:
          "runner_program_trash_install_unneeded_direct_install_available",
      },
    ]);

    const coverageDispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [
          {
            gapId: "coverage:breaker_wall",
            requiredRole: "breaker_wall",
            priorityClass: "P4",
            evidenceCode: "test_wall_coverage",
            deckHasAnswer: true,
            answerInHand: true,
            answerInstallCost: 7,
            installActionIds: [direct.actionId, trashBeforeInstall.actionId],
            fundingGap: 1,
            sameTurnRunConversion: {
              targetRunActionId: "rs.rd",
              requiredCredits: 8,
              requiredClicksAfterFunding: 2,
              projectedKnownPathCost: 0,
              postRunCreditFloor: 1,
              installProjection: "current_legal_action",
            },
            fundingActionIds: ["rb"],
            directSearchActionIds: [],
            searchEngineSetupActionIds: [],
            drawForAnswerActionIds: [],
          },
        ],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [],
      [],
      () => undefined,
    ).filter((entry) => entry.actionId === trashBeforeInstall.actionId);

    expect(coverageDispositions).toEqual([
      {
        actionId: trashBeforeInstall.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.rig_and_coverage",
        evidenceCode:
          "runner_coverage_install_waits_for_bound_same_turn_funding",
      },
    ]);
  });

  it("does not terminally reject a hand-development action owned by the active defense hand-buffer plan", () => {
    const meatUpgrade = legalAction(
      "rh.meat-upgrade",
      "runner",
      "play_event",
      "Play Meat Upgrade",
      { credits: 2, clicks: 2 },
      {
        source: "meat-upgrade",
        payload: {
          cardId: "meat-upgrade",
          sourceDefinitionId: 44,
        },
      },
    );
    const input = aiInput("runner", [meatUpgrade]);
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("meat-upgrade", "runner", "event", {
        definitionId: 44,
        title: "Meat Upgrade",
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        "meat-upgrade": 44,
      },
    });
    const evaluation = handEvaluation({
      cardInstanceId: "meat-upgrade",
      definitionId: 44,
      legalActionId: meatUpgrade.actionId,
      priority: 1_000,
      deferReason: "preserve_credit_floor",
      duplicateRole: "none",
      developmentRole: "defense_support",
    });

    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [meatUpgrade.actionId],
        },
      } as never,
      [evaluation],
      [],
      () => undefined,
    );

    expect(dispositions).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ actionId: meatUpgrade.actionId }),
      ]),
    );
  });

  it("does not let a grouped hand-development rejection duplicate a sibling's exact specialized owner", () => {
    const sourceCardId = "specialized-install-card";
    const ordinaryVariant = legalAction(
      "rc.specialized.ordinary",
      "runner",
      "install_card",
      "Ordinary variant",
      { credits: 0, clicks: 1 },
      {
        source: sourceCardId,
        payload: {
          cardId: sourceCardId,
          sourceDefinitionId: syntheticCardDefinitionId("test-program"),
        },
      },
    );
    const selfDamageVariant = legalAction(
      "rc.specialized.alternative",
      "runner",
      "install_card",
      "Alternative variant",
      { credits: 0, clicks: 1 },
      {
        source: sourceCardId,
        payload: {
          cardId: sourceCardId,
          sourceDefinitionId: syntheticCardDefinitionId("test-program"),
        },
      },
    );
    const input = aiInput("runner", [ordinaryVariant, selfDamageVariant]);
    input.playerView.own.gripOrHq = [
      visibleCard(sourceCardId, "runner", "program", {
        definitionId: syntheticCardDefinitionId("test-program"),
      }),
    ];
    const built = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        [sourceCardId]: syntheticCardDefinitionId("test-program"),
      },
    });
    const candidates = built.map((candidate) =>
      candidate.actionId === selfDamageVariant.actionId
        ? {
            ...candidate,
            strategicExchangeKinds: ["self_damage" as const],
            costProfile: {
              ...candidate.costProfile,
              selfDamage: [{ type: "core" as const, amount: 1 }],
            },
          }
        : candidate,
    );
    const domain = {
      creditBanks: [],
      recurringEconomy: [],
      resourceLifecycle: [],
      shellTradersPipelines: [],
      runWindows: [],
      developments: [
        {
          developmentId: "runner.develop_board_and_hand:test-program",
          definitionId: syntheticCardDefinitionId("test-program"),
          phase: "execute",
          purposeCode: "test_specialized_install",
          assignedDomainPlanIds: [expectedPlanId("runner.develop_board_and_hand", "test")],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          semanticActionTypes: ["install.card"],
          actionIds: [ordinaryVariant.actionId, selfDamageVariant.actionId],
          priorityClass: "P5",
          value: 1,
          evidenceCode: "test_specialized_install",
        },
      ],
      coverageGaps: [],
      centralPressure: [],
      remoteContests: [],
      installedAgendaScores: [],
      installedCardLiquidationChoices: [],
      fundingNeeds: [],
      defense: {
        activeTags: 0,
        forgoUnsafeRunCapacity: false,
        handBufferActionIds: [],
      },
    } as never;
    const handDevelopment = [
      handEvaluation({
        cardInstanceId: sourceCardId,
        definitionId: syntheticCardDefinitionId("test-program"),
        legalActionId: ordinaryVariant.actionId,
        priority: 0,
        deferReason: "stronger_override",
        finalInstallFit: -100,
      }),
    ];

    const dispositions = runnerActionDispositions(
      input,
      candidates,
      domain,
      handDevelopment,
      [],
      () => undefined,
    );

    expect(
      dispositions.filter(
        (entry) => entry.actionId === selfDamageVariant.actionId,
      ),
    ).toEqual([
      {
        actionId: selfDamageVariant.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.economy",
        evidenceCode:
          "runner_self_damage_economy_requires_bound_parent_funding",
      },
    ]);
  });

  it("keeps a rejected run event exclusively with its exact run owner", () => {
    resetResidentPlanPortfolioMemory();
    const playRunningInterference = legalAction(
      "rh.running-interference.hq",
      "runner",
      "play_event",
      "Play Running Interference on HQ",
      { credits: 1, clicks: 1 },
      {
        source: "running-interference",
        payload: {
          cardId: "running-interference",
          sourceDefinitionId: 47,
          serverId: "hq",
        },
      },
    );
    const input = aiInput("runner", [playRunningInterference]);
    input.playerView.own.credits = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("running-interference", "runner", "event", {
        definitionId: 47,
        title: "Running Interference",
      }),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        "running-interference": 47,
      },
    });
    const dispositions = runnerActionDispositions(
      input,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [],
        centralPressure: [
          {
            serverId: "hq",
            reachable: false,
            marginalValue: -10,
            runActionIds: [],
            runActionExclusions: {
              [playRunningInterference.actionId]: [
                "runner_central_pressure_below_material_value:hq",
              ],
            },
            evidenceCode: "runner_central_pressure_below_material_value:hq",
          },
        ],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [
        handEvaluation({
          cardInstanceId: "running-interference",
          definitionId: 47,
          legalActionId: playRunningInterference.actionId,
          priority: 10,
          developmentRole: "run_event",
          deferReason: "preserve_credit_floor",
        }),
      ],
      [
        runTargetEvaluation({
          actionId: playRunningInterference.actionId,
          targetServerId: "hq",
          recommendation: "gain_credits_first",
          score: -10,
        }),
      ],
      () => undefined,
    ).filter((entry) => entry.actionId === playRunningInterference.actionId);

    expect(dispositions).toEqual([
      {
        actionId: playRunningInterference.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.pressure_central",
        evidenceCode: "runner_central_pressure_below_material_value:hq",
      },
    ]);
  });

  it("removes only the exact TurnPlanner-selected action from disposition evidence", () => {
    const dispositions = [
      {
        actionId: "rs.hq",
        disposition: "explicitly_nonproductive" as const,
        ownerModuleId: "runner.pressure_central" as const,
        evidenceCode: "stale_pre_cutover_disposition",
      },
      {
        actionId: "rs.rd",
        disposition: "explicitly_nonproductive" as const,
        ownerModuleId: "runner.pressure_central" as const,
        evidenceCode: "current_rd_disposition",
      },
    ];
    const lease = {
      stateIdentity: { stateVersion: 8 },
      currentBinding: {
        actionId: "rs.hq",
        stateVersion: 8,
      },
    } as never;

    expect(
      reconcileSelectedTurnPlannerActionDispositions({
        dispositions,
        selectedActionId: "rs.hq",
        stateVersion: 8,
        lease,
      }),
    ).toEqual([dispositions[1]]);
    expect(() =>
      reconcileSelectedTurnPlannerActionDispositions({
        dispositions,
        selectedActionId: "rs.hq",
        stateVersion: 9,
        lease,
      }),
    ).toThrowError(/turn_planner_selected_action_binding_mismatch/);
  });

  it("does not start a program-trash install when the development owner cannot name an acceptable sacrifice", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-krash.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Krash",
      { credits: 0, clicks: 1 },
      {
        source: "krash-card",
        payload: {
          cardId: "krash-card",
          sourceDefinitionId: 251,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const credit = legalAction(
      "rb.no-sacrifice",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const run = legalAction(
      "rs.hq.no-sacrifice",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const endTurn = legalAction(
      "r9.no-sacrifice",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [install, credit, run, endTurn]);
    input.playerView.own.credits = 13;
    input.playerView.own.clicks = 4;
    input.playerView.own.memoryUsed = 4;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("krash-card", "runner", "program", {
        definitionId: 251,
        title: "Krash",
        installCost: 0,
        memoryCost: 1,
        subtypes: ["icebreaker"],
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "krash-card",
          definitionId: 251,
          legalActionId: install.actionId,
          priority: 1_000,
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "strong",
          currentNeed: "acute",
          cardType: "program",
          installCost: 0,
          creditsAfterInstall: 13,
          duplicateRole: "useful_backup",
          finalInstallFit: 1_170,
        }),
      ],
      runnerProgramInstallTrashAssessmentForAction: (
        _decisionInput: unknown,
        action: { actionId: string },
      ) =>
        action.actionId === install.actionId
          ? {
              memoryRequired: true,
              requiredMemoryToFree: 1,
              candidates: [],
              selectedCandidates: [],
              memoryFreedBySelectedCandidates: 0,
              canFreeRequiredMemory: false,
              evidence: ["program_sacrifice_can_free_required:false"],
            }
          : undefined,
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "hq"),
          score: 400,
          recommendation: "run_now",
        },
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === install.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        expect.stringContaining(
          "runner_program_trash_install_has_no_acceptable_sacrifice",
        ),
      ]),
    });
  });

  it("binds the exact acceptable sacrifice before a plan-owned program-trash install", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "rc.smc.smc.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Self-Modifying Code",
      { credits: 0, clicks: 1 },
      {
        source: "smc",
        payload: {
          cardId: "smc",
          sourceDefinitionId: 271,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const credit = legalAction(
      "rb.program-trash-binding",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 4;
    input.playerView.own.memoryUsed = 4;
    input.playerView.own.memoryLimit = 4;
    const sacrifice = visibleCard("redundant-program", "runner", "program", {
      definitionId: 251,
      title: "Krash",
      memoryCost: 1,
      subtypes: ["icebreaker"],
    });
    input.playerView.own.rig = [sacrifice];
    input.playerView.own.gripOrHq = [
      visibleCard("smc", "runner", "program", {
        definitionId: 271,
        title: "Self-Modifying Code",
        installCost: 0,
        memoryCost: 1,
      }),
    ];

    const runtime = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "smc",
          definitionId: 271,
          legalActionId: install.actionId,
          priority: 1_000,
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "strong",
          currentNeed: "acute",
          cardType: "program",
          installCost: 0,
          creditsAfterInstall: 10,
          duplicateRole: "useful_backup",
          finalInstallFit: 1_170,
        }),
      ],
      runnerProgramInstallTrashAssessmentForAction: (
        _decisionInput: unknown,
        action: { actionId: string },
      ) =>
        action.actionId === install.actionId
          ? {
              memoryRequired: true,
              requiredMemoryToFree: 1,
              candidates: [
                {
                  card: sacrifice,
                  memoryCost: 1,
                  protectedRole: false,
                  sacrificePenalty: 0,
                  category: "low" as const,
                  acceptable: true,
                  score: 0,
                  reasonCategories: ["test_redundant_program"],
                },
              ],
              selectedCandidates: [
                {
                  card: sacrifice,
                  memoryCost: 1,
                  protectedRole: false,
                  sacrificePenalty: 0,
                  category: "low" as const,
                  acceptable: true,
                  score: 0,
                  reasonCategories: ["test_redundant_program"],
                },
              ],
              memoryFreedBySelectedCandidates: 1,
              canFreeRequiredMemory: true,
              evidence: ["test_exact_sacrifice"],
            }
          : undefined,
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        action: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) =>
        selectedChoicesForDecision(
          decisionInput,
          action,
          {} as never,
          portfolio,
        ),
    });
    const decision = runtime.chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: install.actionId,
      fallbackUsed: false,
    });
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      executorInstanceId: expect.any(String),
      selectedActionOrigin: {
        rootPlanInstanceId: expect.any(String),
        executorInstanceId: expect.any(String),
        selectedActionId: install.actionId,
        selectedAtStateVersion: input.playerView.stateVersion,
        immediateChoicePolicy: "resolve_runner_program_trash_before_install",
        sourceCardInstanceId: "smc",
        requiredMemoryToFree: 1,
        selectedCards: [{ cardInstanceId: "redundant-program", memoryCost: 1 }],
      },
      instances: expect.arrayContaining([
        expect.objectContaining({
          executionState: "executor",
        }),
      ]),
    });

    const resolveChoice = legalAction(
      "rn",
      "runner",
      "resolve_choice",
      "Resolve program trash before install",
      { credits: 0 },
      {
        source: "game_rule",
        visibility: "private_to_actor",
        payload: {
          choiceId: "runner_program_trash_before_install_2",
          choiceVisibility: "hidden_info_barrier",
          choiceKind: "select_cards",
        },
      },
    );
    resolveChoice.choiceRequirements = [
      {
        choiceId: "runner_program_trash_before_install_2",
        minSelections: 0,
        maxSelections: 1,
        optionIds: ["card_redundant-program"],
      },
    ];
    resolveChoice.expiresAtStateVersion = 2;
    const continuationInput = structuredClone(input);
    continuationInput.decisionId = "semantic-runtime-cutover:runner:2";
    continuationInput.actionNumber = 2;
    continuationInput.legalActions = [resolveChoice];
    continuationInput.playerView.stateVersion = 2;
    continuationInput.playerView.legalActions = [resolveChoice];
    continuationInput.playerView.pendingChoice = {
      choiceId: "runner_program_trash_before_install_2",
      side: "runner",
      source:
        "runner_program_trash_before_install:smc:2:payment=ids=installer;amounts=0",
      sourceCardInstanceId: "smc",
      sourceCardDefinitionId: 271,
      continuation: {
        family: "runner_program_trash_before_install",
        originActionId: install.actionId,
        sourceCardInstanceId: "smc",
        sourceCardDefinitionId: 271,
        createdAtStateVersion: 2,
      },
      prompt: "Programme vor Installation trashen",
      kind: "select_cards",
      options: [
        {
          id: "card_redundant-program",
          label: "Krash",
          value: "redundant-program",
        },
      ],
      minSelections: 0,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
    };

    expect(
      runtime.chooseSemanticRuntimeAction(continuationInput, {}),
    ).toMatchObject({
      actionId: resolveChoice.actionId,
      selectedChoices: {
        choiceId: "runner_program_trash_before_install_2",
        selectedOptionIds: ["card_redundant-program"],
      },
      fallbackUsed: false,
    });
  });

  it("classifies a matchpoint-reserved optional Cyfermaster trash-install only through its variant owner", () => {
    resetResidentPlanPortfolioMemory();
    const direct = legalAction(
      "rc.c1eq.c1eq",
      "runner",
      "install_card",
      "Install Cyfermaster",
      { credits: 4, clicks: 1 },
      {
        source: "c1eq",
        payload: { cardId: "c1eq" },
      },
    );
    const withTrash = legalAction(
      "rc.c1eq.c1eq.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Cyfermaster",
      { credits: 4, clicks: 1 },
      {
        source: "c1eq",
        payload: {
          cardId: "c1eq",
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const credit = legalAction(
      "rb",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [direct, withTrash, credit]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 2;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.own.rig = [
      visibleCard("c1jt", "runner", "program", {
        definitionId: 251,
        title: "Krash",
        subtypes: ["icebreaker"],
      }),
    ];
    input.playerView.own.gripOrHq = [
      visibleCard("c1eq", "runner", "program", {
        definitionId: 228,
        title: "Cyfermaster",
        installCost: 4,
        subtypes: ["icebreaker"],
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "c1eq",
          definitionId: 228,
          legalActionId: direct.actionId,
          priority: 0,
          deferReason: "preserve_credit_floor",
          finalInstallFit: -100,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 7,
        desiredCreditReserve: 12,
        fundingNeed: true,
        evidence: ["test_matchpoint_remote_reserve"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.economy" },
    });
  });

  it("selects a blocked payoff Social Engineering route through central pressure and persists its exact continuation", () => {
    resetResidentPlanPortfolioMemory();
    const social = legalAction(
      "play-social",
      "runner",
      "play_event",
      "Play Social Engineering",
      { credits: 1, clicks: 1 },
      {
        source: "social-card",
        payload: {
          cardId: "social-card",
          sourceDefinitionId: 323,
        },
      },
    );
    const runHq = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const input = aiInput("runner", [social, runHq]);
    input.playerView.own.credits = 5;
    input.playerView.own.rig = [];
    input.playerView.own.gripOrHq = [
      visibleCard("social-card", "runner", "event", {
        definitionId: 323,
      }),
    ];
    input.playerView.servers = [
      server("hq", [
        quotedFixtureIce({
          instanceId: "hq-wall",
          definitionId: 444,
          title: "Crystal Wall",
          strength: 3,
          subtypes: ["wall"],
        }),
      ]),
      server("rd"),
      server("archives"),
    ];
    const blockedTarget = {
      ...safeRuntimeRunTarget("run-hq", "hq"),
      pathPassability: "blocked_unbreakable" as const,
      recommendation: "find_breaker_first" as const,
      score: 120,
      evidence: ["test_blocked_material_hq_payoff"],
    };

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "social-card",
          definitionId: 323,
          legalActionId: "play-social",
          priority: 1_000,
          developmentRole: "run_event",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
      evaluateRunnerRunTargets: () => [blockedTarget],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "play-social",
      reasonCode: "plan_first.runner.pressure_central",
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "runner.pressure_central",
      moduleState: {
        signal: {
          targetedBypassCommitment: {
            sourceActionId: "play-social",
            serverId: "hq",
            icePosition: 0,
            visibleIceInstanceId: "hq-wall",
          },
        },
        choiceContinuation: {
          family: "runner_targeted_bypass",
          selectedActionId: "play-social",
          serverId: "hq",
          icePosition: 0,
        },
      },
    });
  });

  it("continues the existing run when the engine certifies the selected bypass ICE", () => {
    resetResidentPlanPortfolioMemory();
    const continueRun = legalAction(
      "continue-rd-auto-pass",
      "runner",
      "continue_run",
      "Continue R&D run",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "rd" } },
    );
    const jackOut = legalAction(
      "jack-out-rd-auto-pass",
      "runner",
      "jack_out",
      "Jack out",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [continueRun, jackOut]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.run = {
      runId: 100,
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      pendingAutoPassIceId: "rd-keeper",
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("rd-keeper", "corp", "ice", {
          definitionId: 464,
          rezzed: true,
          subtypes: ["code_gate"],
          strength: 4,
          effectiveRunQuote: {
            iceInstanceId: "rd-keeper",
            iceDefinitionId: 464,
            effectiveStrength: 4,
            subroutines: [{ id: "keeper-etr", type: "end_the_run" }],
          },
        }),
      ]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "continue-rd-auto-pass",
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
    expect(decision.evidence).not.toContain(
      "runner_current_run_remaining_path_unreachable:rd",
    );

    resetResidentPlanPortfolioMemory();
    const withoutBypass = structuredClone(input);
    if (withoutBypass.playerView.run) {
      delete withoutBypass.playerView.run.pendingAutoPassIceId;
    }
    const abortDecision = liveContext().chooseSemanticRuntimeAction(
      withoutBypass,
      {},
    );
    expect(abortDecision).toMatchObject({
      actionId: "jack-out-rd-auto-pass",
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
  });

  it("continues a previously admitted probabilistic breaker route to the visible ICE", () => {
    resetResidentPlanPortfolioMemory();
    const continueRun = legalAction(
      "continue-rd-random-break",
      "runner",
      "continue_run",
      "Continue R&D run",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "rd" } },
    );
    const jackOut = legalAction(
      "jack-out-rd-random-break",
      "runner",
      "jack_out",
      "Jack out",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [continueRun, jackOut]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.credits = 4;
    input.playerView.own.rig = [
      visibleCard("blink-installed", "runner", "program", {
        definitionId: 219,
        strength: 5,
        subtypes: ["icebreaker", "random"],
      }),
    ];
    input.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, index) =>
      visibleCard(`random-break-buffer-${index}`, "runner", "event"),
    );
    input.playerView.run = {
      runId: 101,
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        quotedFixtureIce({
          instanceId: "rd-visible-code-gate",
          definitionId: 451,
          title: "Endless Corridor",
          strength: 4,
          subtypes: ["code_gate"],
        }),
      ]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: continueRun.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
    expect(decision.evidence).not.toContain(
      "runner_current_run_remaining_path_unreachable:rd",
    );
  });

  it("jacks out of a probabilistic breaker route when its damage buffer is no longer safe", () => {
    resetResidentPlanPortfolioMemory();
    const continueRun = legalAction(
      "continue-rd-unsafe-random-break",
      "runner",
      "continue_run",
      "Continue R&D run",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "rd" } },
    );
    const jackOut = legalAction(
      "jack-out-rd-unsafe-random-break",
      "runner",
      "jack_out",
      "Jack out",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [continueRun, jackOut]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.credits = 4;
    input.playerView.own.rig = [
      visibleCard("blink-installed", "runner", "program", {
        definitionId: 219,
      }),
    ];
    input.playerView.own.gripOrHq = [
      visibleCard("insufficient-random-break-buffer", "runner", "event"),
    ];
    input.playerView.run = {
      runId: 102,
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        quotedFixtureIce({
          instanceId: "rd-visible-code-gate",
          definitionId: 451,
          title: "Endless Corridor",
          strength: 4,
          subtypes: ["code_gate"],
        }),
      ]),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: jackOut.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
  });

  it("uses the probabilistic breaker when its successful break preserves a conditional future path", () => {
    resetResidentPlanPortfolioMemory();
    const breakCurrentEtr = legalAction(
      "blink-break-current-etr",
      "runner",
      "break_subroutine",
      "Blink: break current end-the-run subroutine",
      { credits: 0, clicks: 0 },
      {
        source: "blink-installed",
        payload: {
          iceId: "outer-code-gate",
          subroutineIndex: 0,
        },
      },
    );
    const resolveCurrentIce = legalAction(
      "resolve-current-etr",
      "runner",
      "continue_run",
      "Resolve current ICE",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        },
        encounterSubroutineIds: ["outer-code-gate-fixture-subroutine"],
      },
    );
    const input = aiInput("runner", [resolveCurrentIce, breakCurrentEtr]);
    breakCurrentEtr.timingPoint = "run.encounter_ice";
    input.playerView.timingPoint = "run.encounter_ice";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.credits = 4;
    input.playerView.own.rig = [
      visibleCard("blink-installed", "runner", "program", {
        definitionId: 219,
      }),
    ];
    input.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, index) =>
      visibleCard(`conditional-path-buffer-${index}`, "runner", "event"),
    );
    const innerIce = quotedFixtureIce({
      instanceId: "inner-code-gate",
      definitionId: 451,
      title: "Endless Corridor",
      strength: 4,
      subtypes: ["code_gate"],
    });
    const outerIce = quotedFixtureIce({
      instanceId: "outer-code-gate",
      definitionId: 482,
      title: "Sleeper",
      strength: 4,
      subtypes: ["code_gate"],
    });
    input.playerView.run = {
      runId: 103,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 1 },
      encounteredIce: outerIce,
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [innerIce, outerIce]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: breakCurrentEtr.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
    expect((decision.evidence ?? []).join(" ")).not.toContain(
      "break_cannot_preserve_access_path",
    );
  });

  it("keeps runner.convert_run_window ownership while resolving visible ETR instead of taking lethal Blink risk", () => {
    resetResidentPlanPortfolioMemory();
    const blinkBreak = legalAction(
      "blink-break-advanced-remote-etr",
      "runner",
      "break_subroutine",
      "Blink: break end-the-run subroutine",
      { credits: 0, clicks: 0 },
      {
        source: "blink-installed",
        payload: {
          iceId: "advanced-remote-ice",
          subroutineIndex: 0,
        },
      },
    );
    blinkBreak.timingPoint = "run.encounter_ice";
    blinkBreak.abilityRef = {
      sourceCardInstanceId: "blink-installed",
      sourceAbilityId: 286,
    };
    blinkBreak.payload = {
      ...blinkBreak.payload,
      breakerId: "blink-installed",
      cardId: "blink-installed",
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityKey: "icebreaker_abilities_break_subroutine",
      cardImplementationAbilityId: 286,
    };
    const resolveIce = legalAction(
      "resolve-advanced-remote-etr",
      "runner",
      "continue_run",
      "Resolve current ICE",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        },
      },
    );
    resolveIce.timingPoint = "run.encounter_ice";
    const input = aiInput("runner", [blinkBreak, resolveIce]);
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.own.gripOrHq = [];
    input.playerView.own.rig = [
      visibleCard("blink-installed", "runner", "program", {
        definitionId: 219,
      }),
    ];
    const encounteredIce = quotedFixtureIce({
      instanceId: "advanced-remote-ice",
      definitionId: 482,
      title: "Sleeper",
      strength: 4,
      subtypes: ["code_gate"],
    });
    resolveIce.encounterSubroutineIds =
      encounteredIce.effectiveRunQuote!.subroutines.map((s) => s.id);
    input.playerView.run = {
      runId: 104,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      encounteredIce,
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [encounteredIce],
        [
          {
            instanceId: "hidden-advanced-root",
            known: false,
            advancementCounters: 3,
          },
        ],
      ),
    ];

    const randomBreakRisk = createRunnerRandomBreakOrDamageEncounterContext({
      sourceDefinitionIdForAction,
      randomBreakOrDamageRiskProfileForDefinitionId,
      breakSubroutineIndexesForAction,
      encounteredSubroutines: () =>
        encounteredIce.effectiveRunQuote?.subroutines ?? [],
      buildRandomBreakOrDamageRiskAssessment,
      isImmediateSafetyThreatSubroutine,
      isRemoteServerTarget: (serverId) => isRemoteServerId(serverId) ?? false,
      visibleRootIsKnownAgenda: (card) => card.known && card.type === "agenda",
    }).randomBreakOrDamageRiskAssessmentForEncounterBreak;
    const decision = liveContext({
      runnerEncounterActionExclusion: (
        decisionInput: typeof input,
        action: typeof blinkBreak,
      ) =>
        action.type === "break_subroutine"
          ? runnerRandomBreakOrDamageBreakExclusion(decisionInput, action, {
              riskAssessment: randomBreakRisk,
              shouldAvoidRun: (assessment) =>
                randomBreakOrDamageRiskShouldAvoidRun(
                  assessment as RandomBreakOrDamageRiskAssessment | undefined,
                ),
            })
          : undefined,
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: resolveIce.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
    const expectBlinkRisk = (alternatives: unknown) =>
      expect(alternatives).toEqual(expect.arrayContaining([
        expect.objectContaining({
          actionId: blinkBreak.actionId,
          selected: false,
          excluded: true,
          whyNot: expect.arrayContaining([
            "encounter_action_excluded:random_break_damage_self_damage_risk",
          ]),
        }),
      ]));
    expectBlinkRisk(decision.decisionDebug?.actionAlternatives);
  });

  it("keeps Strategic Planning Group selection inside the exact Corp hand-plan route", () => {
    resetResidentPlanPortfolioMemory();
    const choiceId = "spg-draw-choice";
    const action = legalAction(
      "corp.resolve-spg-draw-choice",
      "corp",
      "resolve_choice",
      "Eine Karte unter R&D legen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [action]);
    const lowValueCard = visibleCard("drawn-operation", "corp", "operation", {
      definitionId: 496,
    });
    const retainedAgenda = visibleCard("drawn-agenda", "corp", "agenda", {
      definitionId: 588,
    });
    const additionalCards = Array.from({ length: 4 }, (_, index) =>
      visibleCard(`drawn-additional-${index + 1}`, "corp", "asset", {
        definitionId: 594,
      }),
    );
    const options = [
      {
        id: "bottom-operation",
        label: "Chance Observation",
        value: lowValueCard.instanceId,
        card: lowValueCard,
      },
      {
        id: "bottom-agenda",
        label: "Agenda",
        value: retainedAgenda.instanceId,
        card: retainedAgenda,
      },
      ...additionalCards.map((card, index) => ({
        id: `bottom-additional-${index + 1}`,
        label: `Additional ${index + 1}`,
        value: card.instanceId,
        card,
      })),
    ];
    action.choiceRequirements = [
      {
        choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: options.map((option) => option.id),
      },
    ];
    input.playerView.own.gripOrHq = [
      lowValueCard,
      retainedAgenda,
      ...additionalCards,
    ];
    input.playerView.pendingChoice = {
      choiceId,
      side: "corp",
      source: "card_implementation.strategic_planning_group_draw:spg-instance",
      prompt: "Eine Karte unter R&D legen",
      kind: "select_cards",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: input.playerView.stateVersion,
      visibility: "hidden_info_barrier",
    };
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });

    const discardKeepScore = (
      _decisionInput: unknown,
      card: { instanceId: string },
    ) => ({ total: card.instanceId === lowValueCard.instanceId ? 0 : 100 });
    let choiceCalls = 0;
    let failOnChoiceCall: number | undefined;
    const choiceFailure = new Error("test_abort_final_choice");
    const runtime = liveContext({
      discardKeepScore,
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) => {
        choiceCalls += 1;
        expect(residentPlanPortfolioSnapshot(decisionInput)).toBeUndefined();
        if (choiceCalls === failOnChoiceCall) throw choiceFailure;
        return selectedChoicesForDecision(
          decisionInput,
          selectedAction,
          {
            evaluateCorpOpeningHand: () => ({ decision: "keep" }),
            evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
            discardKeepScore,
            selectedRunnerProgramInstallTrashOptionIds: () => [],
            selectedRunnerForcedProgramTrashOptionIds: () => [],
            selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
            extractAiFeatures: () => ({
              credits: 0,
              memoryRemaining: 4,
              hasInstalledNonNoisyIcebreaker: false,
              rigRoles: new Set(),
              rigDefinitionIds: new Set(),
            }),
            rolesForCardId: () => [],
            effectsForCardId: () => [],
          } as Parameters<typeof selectedChoicesForDecision>[2],
          portfolio,
        );
      },
    });
    const decision = runtime.chooseSemanticRuntimeAction(input, {});
    expect(
      residentPlanPortfolioSnapshot(input)?.executorInstanceId,
    ).toBeDefined();
    expect(choiceCalls).toBeGreaterThan(0);

    expect(decision).toMatchObject({
      actionId: action.actionId,
      selectedChoices: {
        choiceId,
        selectedOptionIds: ["bottom-operation"],
      },
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.hand_and_agenda_management",
        planFirstDecision: {
          selectedPlan: {
            target: { id: "corp" },
          },
        },
      },
    });
    expect(input.playerView.pendingChoice.options).toHaveLength(6);
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_first_lane:plan",
        "plan_module:corp.hand_and_agenda_management",
        "plan_step_capability:draw_filter_window",
      ]),
    );
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.hand_and_agenda_management",
      moduleState: {
        kind: "hand",
        signal: {
          phase: "draw_filter_window",
          actionIds: [action.actionId],
          cardChoiceBinding: {
            actionId: action.actionId,
            choiceId,
            stateVersion: input.playerView.stateVersion,
            source: input.playerView.pendingChoice.source,
            selectedOptionIds: ["bottom-operation"],
          },
        },
      },
    });
    failOnChoiceCall = choiceCalls;
    choiceCalls = 0;
    resetResidentPlanPortfolioMemory();
    expect(() => runtime.chooseSemanticRuntimeAction(input, {})).toThrow(
      choiceFailure,
    );
    expect(residentPlanPortfolioSnapshot(input)).toBeUndefined();
  });

  it("returns a flooded duplicate agenda through the exact Corporate Shuffle hand-plan route", () => {
    resetResidentPlanPortfolioMemory();
    const choiceId = "corporate-shuffle-hq-choice";
    const action = legalAction(
      "corp.resolve-corporate-shuffle-hq-choice",
      "corp",
      "resolve_choice",
      "Eine Karte aus HQ in R&D mischen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [action]);
    const agendas = ["agenda-one", "agenda-two", "agenda-three"].map(
      (instanceId) =>
        visibleCard(instanceId, "corp", "agenda", {
          definitionId: 588,
        }),
    );
    const operation = visibleCard("operation", "corp", "operation", {
      definitionId: 496,
    });
    const ice = visibleCard("ice", "corp", "ice", {
      definitionId: 473,
    });
    const hand = [...agendas, operation, ice];
    const options = hand.map((card) => ({
      id: `shuffle-${card.instanceId}`,
      label: card.instanceId,
      value: card.instanceId,
      card,
    }));
    action.choiceRequirements = [
      {
        choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: options.map((option) => option.id),
      },
    ];
    input.playerView.own.gripOrHq = hand;
    input.playerView.pendingChoice = {
      choiceId,
      side: "corp",
      source: "classic.corporate_shuffle_hq_to_rd:shuffle-instance:1",
      prompt: "Eine Karte aus HQ in R&D mischen",
      kind: "select_cards",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: input.playerView.stateVersion,
      visibility: "hidden_info_barrier",
    };
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });

    const discardKeepScore = (
      _decisionInput: unknown,
      card: { type?: string },
    ) => ({
      total: card.type === "agenda" ? 500 : card.type === "ice" ? 400 : 100,
    });
    const decision = liveContext({
      discardKeepScore,
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) =>
        selectedChoicesForDecision(
          decisionInput,
          selectedAction,
          {
            evaluateCorpOpeningHand: () => ({ decision: "keep" }),
            evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
            discardKeepScore,
            selectedRunnerProgramInstallTrashOptionIds: () => [],
            selectedRunnerForcedProgramTrashOptionIds: () => [],
            selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
            extractAiFeatures: () => ({
              credits: 0,
              memoryRemaining: 4,
              hasInstalledNonNoisyIcebreaker: false,
              rigRoles: new Set(),
              rigDefinitionIds: new Set(),
            }),
            rolesForCardId: () => [],
            effectsForCardId: () => [],
          } as Parameters<typeof selectedChoicesForDecision>[2],
          portfolio,
        ),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: action.actionId,
      selectedChoices: {
        choiceId,
        selectedOptionIds: [`shuffle-${agendas[0]?.instanceId}`],
      },
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.hand_and_agenda_management",
        planFirstDecision: {
          selectedPlan: {
            target: { id: "corp" },
          },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_module:corp.hand_and_agenda_management",
        "plan_step_capability:hq_shuffle_window",
      ]),
    );
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.hand_and_agenda_management",
      moduleState: {
        kind: "hand",
        signal: {
          phase: "hq_shuffle_window",
          actionIds: [action.actionId],
          cardChoiceBinding: {
            actionId: action.actionId,
            choiceId,
            stateVersion: input.playerView.stateVersion,
            source: input.playerView.pendingChoice.source,
            selectedOptionIds: [`shuffle-${agendas[0]?.instanceId}`],
          },
        },
      },
    });
  });

  it("keeps exact Encounter ownership when a deflector can be broken or resolved", () => {
    resetResidentPlanPortfolioMemory();
    const pump = legalAction(
      "pump-cyfermaster",
      "runner",
      "pump_breaker",
      "Pump Cyfermaster",
      { credits: 1, clicks: 0 },
      {
        source: "cyfermaster",
        payload: {
          breakerId: "cyfermaster",
          iceId: "entrapment",
          pumpStrengthAmount: 1,
        },
      },
    );
    const breakDeflector = legalAction(
      "break-entrapment",
      "runner",
      "break_subroutine",
      "Break Entrapment",
      { credits: 2, clicks: 0 },
      {
        source: "cyfermaster",
        payload: {
          breakerId: "cyfermaster",
          iceId: "entrapment",
          subroutineIndex: 0,
          subroutineId: "paid-deflect",
        },
      },
    );
    const continueRun = legalAction(
      "resolve-entrapment",
      "runner",
      "continue_run",
      "Resolve Entrapment",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        },
        encounterSubroutineIds: ["paid-deflect"],
      },
    );
    const input = aiInput("runner", [pump, breakDeflector, continueRun]);
    for (const action of input.legalActions) {
      action.timingPoint = "run.encounter_ice";
    }
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.own.credits = 3;
    input.playerView.own.clicks = 3;
    input.playerView.own.rig = [
      visibleCard("cyfermaster", "runner", "program", {
        definitionId: 228,
        strength: 5,
        subtypes: ["icebreaker"],
      }),
    ];
    const entrapment = visibleCard("entrapment", "corp", "ice", {
      definitionId: 14,
      rezzed: true,
      strength: 4,
      subtypes: ["code_gate", "deflector"],
      effectiveRunQuote: {
        iceInstanceId: "entrapment",
        iceDefinitionId: 14,
        effectiveStrength: 4,
        subroutines: [
          {
            id: "paid-deflect",
            type: "deflect_run",
            deflectorTarget: "any_data_fort",
            deflectorCost: 2,
          },
        ],
      },
    });
    const entrapmentWithoutCurrentQuote = { ...entrapment };
    delete entrapmentWithoutCurrentQuote.effectiveRunQuote;
    input.playerView.run = {
      runId: 105,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      encounteredIce: entrapmentWithoutCurrentQuote,
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [entrapment]),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: continueRun.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          route: { actionId: continueRun.actionId },
        },
      },
    });
  });

  it("keeps exact Encounter ownership while pumping to break projected random core damage", () => {
    resetResidentPlanPortfolioMemory();
    const pump = legalAction(
      "pump-rent-i-con",
      "runner",
      "pump_breaker",
      "Rent-I-Con: Stärke +1",
      { credits: 1, clicks: 0 },
      {
        source: "rent-i-con",
        payload: {
          breakerId: "rent-i-con",
          iceId: "brain-drain",
          pumpStrengthAmount: 1,
        },
      },
    );
    const continueRun = legalAction(
      "resolve-brain-drain",
      "runner",
      "continue_run",
      "Subroutinen auslösen",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        },
        encounterSubroutineIds: ["brain-drain-random-damage"],
      },
    );
    const input = aiInput("runner", [pump, continueRun]);
    for (const action of input.legalActions) {
      action.timingPoint = "run.encounter_ice";
    }
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.own.credits = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
    ];
    input.playerView.own.rig = [
      visibleCard("rent-i-con", "runner", "program", {
        definitionId: 35,
        title: "Rent-I-Con",
        strength: 2,
        subtypes: ["icebreaker"],
        rulesText:
          "[1]: Break ice subroutine. At the end of this run, trash Rent-I-Con. [1]: +1 strength",
      }),
    ];
    const brainDrain = visibleCard("brain-drain", "corp", "ice", {
      definitionId: 11,
      title: "Brain Drain",
      rezzed: true,
      strength: 3,
      subtypes: ["sentry", "black_ice", "ap"],
      effectiveRunQuote: {
        iceInstanceId: "brain-drain",
        iceDefinitionId: 11,
        effectiveStrength: 3,
        subroutines: [
          {
            id: "brain-drain-random-damage",
            type: "random_damage",
            amount: 3,
            damageType: "core",
            sourceDefinitionId: 11,
          },
        ],
      },
    });
    const encounteredBrainDrain = { ...brainDrain };
    delete encounteredBrainDrain.effectiveRunQuote;
    input.playerView.run = {
      runId: 106,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIce: encounteredBrainDrain,
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [brainDrain]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: pump.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          route: { actionId: pump.actionId },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:convert_active_run_window",
        `plan_scheduler:route:breaker.boost_strength:${decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId}`,
      ]),
    );
  });

  it("preserves the exact run-window break origin through mandatory post-break Stealth loss", () => {
    resetResidentPlanPortfolioMemory();
    const breakWall = legalAction(
      "r3.pile-driver.fire-wall",
      "runner",
      "break_subroutine",
      "Pile Driver: Subroutine brechen",
      { credits: 3, clicks: 0 },
      {
        source: "pile-driver",
        payload: {
          breakerId: "pile-driver",
          iceId: "fire-wall",
          breakSubroutineCount: 1,
          multiBreakSubroutines: true,
          breakSubroutineBaseCost: 3,
          cardId: "pile-driver",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "icebreaker_abilities_break_subroutine",
          cardImplementationAbilityId: 338,
        },
        subroutineIndexes: [0],
      },
    );
    const continueRun = legalAction(
      "r5.fire-wall",
      "runner",
      "continue_run",
      "Subroutinen auslösen",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        },
        encounterSubroutineIds: ["0"],
      },
    );
    breakWall.targetRequirements = [
      { id: "encounteredIce", kind: "card", visibility: "public" },
      { id: "subroutine", kind: "subroutine", sourceIceRef: "fire-wall" },
    ];
    const input = aiInput("runner", [breakWall, continueRun]);
    for (const action of input.legalActions) {
      action.timingPoint = "run.encounter_ice";
    }
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.own.credits = 4;
    const restrictedPool = (id: string) => ({
      id: `pool-${id}`,
      amount: 3,
      displayKind: "restricted_pool" as const,
      label: "Run-Bits",
      ariaLabel: "3 Run-Bits",
      counterType: "bit" as const,
      usageHint: "spendable" as const,
      creditPool: {
        kind: "restricted_credit" as const,
        capacity: 3,
        uses: ["using_icebreaker_during_run_non_noisy" as const],
        refresh: {
          timing: "start_of_runner_turn" as const,
          behavior: "refill_to_capacity_if_used" as const,
        },
      },
    });
    input.playerView.own.rig = [
      visibleCard("pile-driver", "runner", "program", {
        definitionId: 259,
        title: "Pile Driver",
        strength: 7,
        subtypes: ["icebreaker", "noisy"],
      }),
      visibleCard("cloak", "runner", "program", {
        definitionId: 223,
        title: "Cloak",
        subtypes: ["stealth"],
        counterDisplays: [restrictedPool("cloak")],
      }),
      visibleCard("owl", "runner", "hardware", {
        definitionId: 353,
        title: "Raven Microcyb Owl",
        subtypes: ["deck", "stealth"],
        counterDisplays: [restrictedPool("owl")],
      }),
    ];
    const fireWall = visibleCard("fire-wall", "corp", "ice", {
      definitionId: 457,
      title: "Fire Wall",
      rezzed: true,
      strength: 4,
      subtypes: ["wall"],
      effectiveRunQuote: {
        iceInstanceId: "fire-wall",
        iceDefinitionId: 457,
        effectiveStrength: 4,
        subroutines: [
          {
            id: "0",
            type: "end_the_run",
            sourceDefinitionId: 457,
          },
        ],
      },
    });
    input.playerView.run = {
      runId: 107,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIce: fireWall,
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [fireWall]),
      server("archives"),
    ];

    const runtime = liveContext({
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) =>
        selectedChoicesForDecision(
          decisionInput,
          selectedAction,
          {
            evaluateCorpOpeningHand: () => ({ decision: "keep" }),
            evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
            discardKeepScore: () => ({ total: 0 }),
            selectedRunnerProgramInstallTrashOptionIds: () => [],
            selectedRunnerForcedProgramTrashOptionIds: () => [],
            selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
            extractAiFeatures: () => ({
              credits: 0,
              memoryRemaining: 4,
              hasInstalledNonNoisyIcebreaker: false,
              rigRoles: new Set(),
              rigDefinitionIds: new Set(),
            }),
            rolesForCardId: () => [],
            effectsForCardId: () => [],
          } as Parameters<typeof selectedChoicesForDecision>[2],
          portfolio,
        ),
    });
    const breakDecision = runtime.chooseSemanticRuntimeAction(input, {});

    expect(breakDecision).toMatchObject({
      actionId: breakWall.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          route: { actionId: breakWall.actionId },
        },
      },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.selectedActionOrigin,
    ).toMatchObject({
      selectedActionId: breakWall.actionId,
      immediateChoicePolicy: "resolve_runner_post_break_stealth_loss",
      breakerInstanceId: "pile-driver",
      requiredLoss: 3,
      sourceMode: "any_stealth_cards",
    });

    const choiceId = `choice_v1922_post_break_stealth_loss_${input.playerView.stateVersion + 1}`;
    const optionIds = [
      "stealth_cloak_1",
      "stealth_cloak_2",
      "stealth_cloak_3",
      "stealth_owl_1",
      "stealth_owl_2",
      "stealth_owl_3",
    ];
    const resolveChoice = legalAction(
      "rn",
      "runner",
      "resolve_choice",
      "Stealth-Verlust verteilen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    resolveChoice.timingPoint = "run.encounter_ice";
    resolveChoice.expiresAtStateVersion = input.playerView.stateVersion + 1;
    resolveChoice.choiceRequirements = [
      {
        choiceId,
        minSelections: 3,
        maxSelections: 3,
        optionIds,
      },
    ];
    const next = structuredClone(input);
    next.playerView.stateVersion += 1;
    next.legalActions = [resolveChoice];
    next.playerView.legalActions = next.legalActions;
    next.playerView.pendingChoice = {
      choiceId,
      side: "runner",
      source: `v1922.post_break_stealth_loss:any_stealth_cards:3:pile-driver:${next.playerView.stateVersion}`,
      prompt: "Stealth-Verlust verteilen.",
      kind: "select_cards",
      options: optionIds.map((id) => ({
        id,
        label: id,
        value: id.startsWith("stealth_cloak") ? "cloak" : "owl",
      })),
      minSelections: 3,
      maxSelections: 3,
      stateVersion: next.playerView.stateVersion,
      visibility: "hidden_info_barrier",
      continuation: {
        family: "runner_post_break_stealth_loss",
        originActionId: breakWall.actionId,
        breakerInstanceId: "pile-driver",
        requiredLoss: 3,
        sourceMode: "any_stealth_cards",
        createdAtStateVersion: next.playerView.stateVersion,
      },
    };

    const choiceDecision = runtime.chooseSemanticRuntimeAction(next, {});

    expect(choiceDecision).toMatchObject({
      actionId: resolveChoice.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      selectedChoices: {
        choiceId,
        selectedOptionIds: [
          "stealth_cloak_1",
          "stealth_cloak_2",
          "stealth_cloak_3",
        ],
      },
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(next)?.instances,
            "runner.convert_run_window",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(next)?.instances,
            "runner.convert_run_window",
          ),
        },
      },
    });
  });

  it("keeps a coerced sole run continuation in the automatic Engine-window lane", () => {
    resetResidentPlanPortfolioMemory();
    const continueRun = legalAction(
      "continue",
      "runner",
      "continue_run",
      "Continue run",
      { credits: 0, clicks: 0 },
      {
        source: "game_rule",
        payload: {
          encounterContinue: true,
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 0,
        },
      },
    );
    const input = aiInput("runner", [continueRun]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.run = {
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "server", serverId: "hq" },
      successful: false,
    };

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "continue",
      reasonCode: "plan_first.engine_window",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain("plan_first_lane:engine_window");
  });

  it.each([
    "foreground_root",
    "executor_phase",
    "executor_phase_delayed_choice",
    "executor_phase_delayed_choice_stale_lease",
    "executor_phase_delayed_choice_root_rez",
    "executor_phase_delayed_choice_foreign_root_rez",
    "executor_phase_delayed_choice_wrong_placement_root_rez",
    "wrong_phase",
    "wrong_node",
  ])(
    "keeps Vacuum Link bound to the exact active run plan after a failed Blink break: %s",
    (bindingMode) => {
      resetResidentPlanPortfolioMemory();
      const startRun = legalAction(
        "rs.rd",
        "runner",
        "start_run",
        "Run R&D",
        { credits: 0, clicks: 1 },
        { payload: { serverId: "rd" } },
      );
      const breakVacuumLink = legalAction(
        "r3.blink.vacuum-link",
        "runner",
        "break_subroutine",
        "Blink: Subroutine brechen",
        { credits: 0, clicks: 0 },
        {
          source: "blink",
          payload: {
            breakerId: "blink",
            iceId: "vacuum-link",
            subroutineIndex: 0,
            subroutineId: "0",
            cardId: "blink",
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey:
              "icebreaker_abilities_break_subroutine",
            cardImplementationAbilityId: 286,
          },
        },
      );
      breakVacuumLink.targetRequirements = [
        { id: "encounteredIce", kind: "card", visibility: "public" },
        { id: "subroutine", kind: "subroutine", sourceIceRef: "vacuum-link" },
      ];
      const continueVacuumLink = legalAction(
        "r5.vacuum-link",
        "runner",
        "continue_run",
        "Subroutinen auslösen",
        { credits: 0, clicks: 0 },
        {
          source: "game_rule",
          payload: {
            encounterContinue: true,
            encounterWillEndRun: false,
            sourceDefinitionId: 487,
            unbrokenSubroutineCount: 1,
          },
          encounterSubroutineIds: ["0"],
        },
      );
      for (const action of [breakVacuumLink, continueVacuumLink]) {
        action.timingPoint = "run.encounter_ice";
      }
      const input = aiInput("runner", [breakVacuumLink, continueVacuumLink]);
      input.playerView.stateVersion = 2;
      for (const action of input.legalActions) action.expiresAtStateVersion = 2;
      input.playerView.timingPoint = "run.encounter_ice";
      input.playerView.own.credits = 3;
      input.playerView.own.rig = [
        visibleCard("blink", "runner", "program", {
          definitionId: 219,
          title: "Blink",
          strength: 5,
          subtypes: ["icebreaker", "random"],
        }),
      ];
      const vacuumLink = withEffectiveRunQuote(
        visibleCard("vacuum-link", "corp", "ice", {
          definitionId: 487,
          title: "Vacuum Link",
          rezzed: true,
          strength: 5,
          subtypes: ["random", "sentry"],
        }),
        {
          effectiveStrength: 5,
          subroutines: [
            {
              id: "0",
              type: "rewind_run_to_rezzed_ice_by_die",
              sourceDefinitionId: 487,
              sourceTitle: "Vacuum Link",
            },
          ],
        },
      );
      input.playerView.run = {
        runId: 108,
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 1 },
        encounteredIce: vacuumLink,
        successful: false,
      };
      const innerWall = withEffectiveRunQuote(
        visibleCard("inner-wall", "corp", "ice", {
          definitionId: 491,
          title: "Wall of Static",
          rezzed: true,
          strength: 2,
          subtypes: ["wall"],
        }),
        {
          effectiveStrength: 2,
          subroutines: [
            {
              id: "0",
              type: "end_the_run",
              sourceDefinitionId: 491,
              sourceTitle: "Wall of Static",
            },
          ],
        },
      );
      input.playerView.servers = [
        server("hq"),
        server("rd", [innerWall, vacuumLink]),
        server("archives"),
      ];
      input.eventTail = [
        {
          eventId: 3,
          type: "start_run",
          stateVersionBefore: 1,
          stateVersionAfter: 2,
          visibilityClass: "private_to_side",
          publicPayload: {
            actor: "runner",
            actionType: "start_run",
            serverId: "rd",
          },
        },
      ];
      const startInput = aiInput("runner", [startRun]);
      startInput.playerView.servers = structuredClone(input.playerView.servers);
      startInput.playerView.own.credits = input.playerView.own.credits;
      startInput.playerView.own.rig = structuredClone(input.playerView.own.rig);
      const runtime = liveContext({
        evaluateRunnerRunTargets: () => [
          safeRuntimeRunTarget(startRun.actionId, "rd"),
        ],
        selectedChoicesForDecision: (
          decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
          selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
          portfolio: Parameters<typeof selectedChoicesForDecision>[3],
        ) =>
          selectedChoicesForDecision(
            decisionInput,
            selectedAction,
            {
              evaluateCorpOpeningHand: () => ({ decision: "keep" }),
              evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
              discardKeepScore: () => ({ total: 0 }),
              selectedRunnerProgramInstallTrashOptionIds: () => [],
              selectedRunnerForcedProgramTrashOptionIds: () => [],
              selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
              extractAiFeatures: () => ({
                credits: 0,
                memoryRemaining: 4,
                hasInstalledNonNoisyIcebreaker: false,
                rigRoles: new Set(),
                rigDefinitionIds: new Set(),
              }),
              rolesForCardId: () => [],
              effectsForCardId: () => [],
            } as Parameters<typeof selectedChoicesForDecision>[2],
            portfolio,
          ),
      });

      const startDecision = runtime.chooseSemanticRuntimeAction(startInput, {});
      expect(startDecision).toMatchObject({
        actionId: startRun.actionId,
        reasonCode: "plan_first.runner.pressure_central",
        decisionDebug: { planKind: "runner.pressure_central" },
      });
      const breakDecision = runtime.chooseSemanticRuntimeAction(input, {});
      expect(breakDecision).toMatchObject({
        actionId: breakVacuumLink.actionId,
        reasonCode: "plan_first.runner.convert_run_window",
        decisionDebug: { planKind: "runner.convert_run_window" },
      });
      const runOwner = residentPlanPortfolioSnapshot(input);
      const rootPlanInstanceId = runOwner?.rootForegroundInstanceId;
      const executorInstanceId = runOwner?.executorInstanceId;

      if (bindingMode !== "foreground_root") {
        const commitment = runOwner!.turnPlanCommitment!;
        const lease = runOwner!.turnPlanExecutionLease!;
        const currentPhase = commitment.phases[commitment.cursor.phaseIndex]!;
        const currentNode = currentPhase.nodes[commitment.cursor.nodeIndex]!;
        const phaseId =
          bindingMode === "wrong_phase" ? "unrelated-phase" : lease.phaseId;
        const nodeId =
          bindingMode === "wrong_node" ? "unrelated-node" : lease.nodeId;
        commitment.sequenceRootPlanInstanceId = executorInstanceId!;
        commitment.cursor = { phaseIndex: 0, nodeIndex: 0 };
        commitment.phases = [
          {
            ...structuredClone(currentPhase),
            phaseId,
            root: {
              ...currentPhase.root,
              planInstanceId: executorInstanceId!,
              moduleId: "runner.convert_run_window",
            },
            nodes: [
              {
                ...structuredClone(currentNode),
                nodeId,
                expectation: { ...currentNode.expectation, nodeId },
              },
            ],
          },
        ];
        commitment.phaseEntry.phaseId = phaseId;
        commitment.nextExpectedTransition = {
          ...commitment.nextExpectedTransition,
          phaseId,
          nodeId,
          routeKey: currentNode.invocation.routeKey,
        };
        rememberResidentPlanPortfolio(input, runOwner!);
      }

      const forcedContinueInput = structuredClone(input);
      forcedContinueInput.playerView.stateVersion = 3;
      forcedContinueInput.legalActions = [structuredClone(continueVacuumLink)];
      forcedContinueInput.legalActions[0]!.expiresAtStateVersion = 3;
      forcedContinueInput.playerView.legalActions =
        forcedContinueInput.legalActions;
      forcedContinueInput.eventTail.push({
        eventId: 4,
        type: "break_subroutine",
        stateVersionBefore: 2,
        stateVersionAfter: 3,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "break_subroutine",
        },
      });
      const forcedDecision = runtime.chooseSemanticRuntimeAction(
        forcedContinueInput,
        {},
      );
      const forcedPortfolio =
        residentPlanPortfolioSnapshot(forcedContinueInput);
      expect(forcedDecision).toMatchObject({
        actionId: continueVacuumLink.actionId,
        reasonCode: "plan_first.engine_window",
      });
      if (bindingMode === "wrong_phase" || bindingMode === "wrong_node") {
        expect(forcedPortfolio?.selectedActionOrigin).toBeUndefined();
      } else
        expect(forcedPortfolio).toMatchObject({
          rootForegroundInstanceId: rootPlanInstanceId,
          executorInstanceId,
          selectedActionOrigin: {
            rootPlanInstanceId,
            executorInstanceId,
            selectedActionId: continueVacuumLink.actionId,
            selectedAtStateVersion: 3,
            immediateChoicePolicy: "resolve_runner_vacuum_link_rewind",
            sourceActionType: "continue_run",
          },
        });

      const choiceId = "card_implementation.vacuum_link_rewind:108:4";
      const resolveChoice = legalAction(
        "rn",
        "runner",
        "resolve_choice",
        "Vacuum Link: Run fortsetzen oder ausstöpseln",
        { credits: 0, clicks: 0 },
        { source: "game_rule" },
      );
      resolveChoice.timingPoint = "run.encounter_ice";
      resolveChoice.expiresAtStateVersion = 4;
      resolveChoice.choiceRequirements = [
        {
          choiceId,
          minSelections: 1,
          maxSelections: 1,
          optionIds: ["resume_from_rezzed_ice_back", "jack_out"],
        },
      ];
      const choiceInput = structuredClone(forcedContinueInput);
      choiceInput.playerView.stateVersion = 4;
      choiceInput.legalActions = [resolveChoice];
      choiceInput.playerView.legalActions = choiceInput.legalActions;
      choiceInput.playerView.pendingChoice = {
        choiceId,
        side: "runner",
        source: "card_implementation.vacuum_link_rewind",
        sourceCardInstanceId: "vacuum-link",
        sourceCardDefinitionId: 487,
        prompt: "Run fortsetzen oder ausstöpseln?",
        kind: "select_option",
        options: [
          {
            id: "resume_from_rezzed_ice_back",
            label: "Run beim zurückliegenden Ice fortsetzen",
            value: "resume_from_rezzed_ice_back",
          },
          { id: "jack_out", label: "Ausstöpseln", value: "jack_out" },
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 4,
        visibility: "public",
      };
      choiceInput.eventTail.push({
        eventId: 5,
        type: "continue_run",
        stateVersionBefore: 3,
        stateVersionAfter: 4,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "continue_run",
          resolvedEffects: [
            {
              effectId: 0,
              kind: "resolve_subroutine",
              sourceDefinitionId: 487,
              visibility: "public",
            },
          ],
        },
      });

      if (
        bindingMode === "executor_phase_delayed_choice" ||
        bindingMode === "executor_phase_delayed_choice_stale_lease" ||
        bindingMode === "executor_phase_delayed_choice_root_rez" ||
        bindingMode === "executor_phase_delayed_choice_foreign_root_rez" ||
        bindingMode === "executor_phase_delayed_choice_wrong_placement_root_rez"
      ) {
        const delayedPortfolio = structuredClone(forcedPortfolio!);
        delete delayedPortfolio.selectedActionOrigin;
        if (bindingMode !== "executor_phase_delayed_choice_stale_lease")
          delayedPortfolio.turnPlanExecutionLease!.stateIdentity =
            buildPlanningStateIdentity(forcedContinueInput);
        delayedPortfolio.turnPlanExecutionLease!.currentBinding.stateVersion = 3;
        delayedPortfolio.turnPlanExecutionLease!.currentBinding.actionId =
          continueVacuumLink.actionId;
        delayedPortfolio.turnPlanExecutionLease!.actionType = "continue_run";
        rememberResidentPlanPortfolio(forcedContinueInput, delayedPortfolio);
        choiceInput.playerView.stateVersion = 6;
        choiceInput.playerView.pendingChoice!.stateVersion = 6;
        const delayedChoiceId = "card_implementation.vacuum_link_rewind:108:6";
        choiceInput.playerView.pendingChoice!.choiceId = delayedChoiceId;
        resolveChoice.expiresAtStateVersion = 6;
        resolveChoice.choiceRequirements![0]!.choiceId = delayedChoiceId;
        choiceInput.eventTail = choiceInput.eventTail.filter(
          (event) => event.stateVersionAfter <= 3,
        );
        for (const [index, actor, actionType] of [
          [3, "runner", "continue_run"],
          [
            4,
            "corp",
            bindingMode.endsWith("root_rez") ? "rez_card" : "rez_ice",
          ],
          [5, "runner", "continue_run"],
        ] as const) {
          choiceInput.eventTail.push({
            eventId: index + 1 + 1,
            type: actionType,
            stateVersionBefore: index,
            stateVersionAfter: index + 1,
            visibilityClass: "public",
            publicPayload: {
              actor,
              actionType,
              abilityFamily: "run-access",
              // Synthetic event receipt: a Corp root rez on the attacked
              // fort preserves the current run; a foreign-fort rez does not.
              serverId:
                index === 4 && bindingMode.endsWith("foreign_root_rez")
                  ? "hq"
                  : "rd",
              ...(index === 4 && bindingMode.endsWith("root_rez")
                ? {
                    installPlacement: bindingMode.endsWith("wrong_placement_root_rez") ? "ice" as const : "root" as const,
                  }
                : {}),
              ...(index === 5
                ? {
                    resolvedEffects: [
                      {
                        effectId: 0,
                        kind: "resolve_subroutine",
                        sourceDefinitionId: 487,
                        visibility: "public",
                      },
                    ],
                  }
                : {}),
            },
          });
        }
        if (
          bindingMode === "executor_phase_delayed_choice_stale_lease" ||
          bindingMode === "executor_phase_delayed_choice_foreign_root_rez" ||
          bindingMode === "executor_phase_delayed_choice_wrong_placement_root_rez"
        ) {
          expect(() =>
            runtime.chooseSemanticRuntimeAction(choiceInput, {}),
          ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
          return;
        }
        const delayedDecision = runtime.chooseSemanticRuntimeAction(
          choiceInput,
          {},
        );
        expect(delayedDecision).toMatchObject({
          actionId: resolveChoice.actionId,
          selectedChoices: {
            choiceId: delayedChoiceId,
            selectedOptionIds: ["resume_from_rezzed_ice_back"],
          },
          decisionDebug: {
            planFirstDecision: {
              rootPlanInstanceId,
              leafExecutorInstanceId: executorInstanceId,
            },
          },
        });
        return;
      }
      if (bindingMode === "wrong_phase" || bindingMode === "wrong_node") {
        expect(() =>
          runtime.chooseSemanticRuntimeAction(choiceInput, {}),
        ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
        return;
      }
      const choiceDecision = runtime.chooseSemanticRuntimeAction(
        choiceInput,
        {},
      );
      expect(choiceDecision).toMatchObject({
        actionId: resolveChoice.actionId,
        reasonCode: "plan_first.runner.convert_run_window",
        selectedChoices: {
          choiceId,
          selectedOptionIds: ["resume_from_rezzed_ice_back"],
        },
        decisionDebug: {
          planKind: "runner.convert_run_window",
          planFirstDecision: {
            rootPlanInstanceId,
            leafExecutorInstanceId: executorInstanceId,
          },
        },
      });
    },
  );

  it("keeps an exact scored-card run-end ability inside corp.defend_servers", () => {
    resetResidentPlanPortfolioMemory();
    const endRun = legalAction(
      "corp-remap-end-run",
      "corp",
      "activated_card_ability",
      "End the current run",
      { credits: 0, clicks: 0 },
      {
        source: "scored-remap",
        payload: {
          cardId: "scored-remap",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "spend_remap_counter_end_run",
          cardImplementationAbilityId: 4,
          cardImplementationAbilityTiming: "corp_during_run",
          cardImplementationEffectKind: "end_run",
          cardImplementationSourceCounterType: "remap",
          cardImplementationSourceCounterCost: 1,
        },
      },
    );
    const decline = legalAction(
      "corp-decline-remap",
      "corp",
      "decline_rez",
      "Decline",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    endRun.timingPoint = "run.approach_ice";
    decline.timingPoint = "run.approach_ice";
    const input = aiInput("corp", [endRun, decline]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;
    input.playerView.timingPoint = "run.approach_ice";
    input.playerView.run = {
      runId: 109,
      attackedServerId: "r1",
      phase: "approach_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        visibleCard("remote-wall", "corp", "ice", {
          definitionId: 15,
          rezzed: false,
        }),
      ]),
    ];
    input.playerView.own.scoreArea = [
      visibleCard("scored-remap", "corp", "agenda", {
        definitionId: 5,
        counters: { remap: 1 },
      }),
    ];
    expect(
      buildActionSemanticCandidates({
        legalActions: input.legalActions,
        observerSide: "corp",
        stateVersion: input.playerView.stateVersion,
        visibleSourceDefinitionsByInstanceId: {
          "scored-remap": 5,
        },
      }).find((candidate) => candidate.actionId === endRun.actionId),
    ).toMatchObject({
      semanticActionType: "run.end_by_corp",
      sourceCardInstanceId: "scored-remap",
      sourceDefinitionId: 5,
      primaryProjectionStatus: "projected",
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: endRun.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.defend_servers",
        planFirstDecision: {
          rootPlanInstanceId: serverDefensePlanId,
          leafExecutorInstanceId: serverDefensePlanId,
          route: { actionId: endRun.actionId },
          turnPlanning: {
            coverage: { status: "pass", coveragePercent: 100 },
          },
        },
      },
    });
  });

  it("keeps an exact CardSpec successful-run followup inside the run-window plan", () => {
    resetResidentPlanPortfolioMemory();
    const creditSubversion = legalAction(
      "rx.credit-subversion.hq",
      "runner",
      "trigger_ability",
      "Credit Subversion: Korp verliert Credits",
      { credits: 0, clicks: 0 },
      {
        source: "credit-subversion-installed",
        visibility: "private_to_actor",
        payload: {
          sourceCardId: "credit-subversion-installed",
          sourceDefinitionId: 194,
          cardId: "credit-subversion-installed",
          serverId: "hq",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 257,
          cardImplementationAbilityKey:
            "hq_success_reveal_trash_source_corp_lose_three",
          cardImplementationPrimitiveKind:
            "successful_run_before_access_effect",
          cardImplementationEffectKind: "corp_lose_credits",
          creditLoss: 3,
        },
      },
    );
    const input = aiInput("runner", [creditSubversion]);
    input.playerView.timingPoint = "access.resolve_card";
    creditSubversion.timingPoint = input.playerView.timingPoint;
    input.playerView.run = {
      runId: 110,
      attackedServerId: "hq",
      phase: "access",
      position: { kind: "server", serverId: "hq" },
      successful: true,
    };
    input.playerView.opponent.credits = 3;

    const sanitized = buildAiDecisionInputDto({
      side: input.side,
      playerView: input.playerView,
      eventTail: input.eventTail,
      legalActions: input.legalActions,
      difficulty: input.difficulty,
      variationKey: input.variationKey,
      decisionId: input.decisionId,
      actionNumber: input.actionNumber,
      profileId: input.profileId,
    });
    expect(sanitized.legalActions[0]?.payload).toMatchObject({
      cardImplementationPrimitiveKind: "successful_run_before_access_effect",
      cardImplementationEffectKind: "corp_lose_credits",
      creditLoss: 3,
    });
    input.legalActions = sanitized.legalActions;
    input.playerView.legalActions = sanitized.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: creditSubversion.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          route: { actionId: creditSubversion.actionId },
          turnPlanning: {
            coverage: { status: "pass", coveragePercent: 100 },
          },
        },
      },
    });
  });

  it("fails closed when a claimed CardSpec successful-run followup lacks AbilityRef", () => {
    resetResidentPlanPortfolioMemory();
    const malformed = legalAction(
      "rx.credit-subversion.unbound",
      "runner",
      "trigger_ability",
      "Unbound successful-run followup",
      { credits: 0, clicks: 0 },
      {
        source: "credit-subversion-installed",
        payload: {
          sourceCardId: "credit-subversion-installed",
          sourceDefinitionId: 194,
          serverId: "hq",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 257,
          cardImplementationAbilityKey:
            "hq_success_reveal_trash_source_corp_lose_three",
          cardImplementationPrimitiveKind:
            "successful_run_before_access_effect",
          cardImplementationEffectKind: "corp_lose_credits",
          creditLoss: 3,
        },
      },
    );
    delete malformed.abilityRef;
    const input = aiInput("runner", [malformed]);
    input.playerView.timingPoint = "access.resolve_card";
    input.playerView.run = {
      runId: 111,
      attackedServerId: "hq",
      phase: "access",
      position: { kind: "server", serverId: "hq" },
      successful: true,
    };

    expect(() => liveContext().chooseSemanticRuntimeAction(input, {})).toThrow(
      "AI038 canonical capability binding is incomplete or conflicts with its source.",
    );
  });

  it.each([
    ["mandatory draw", "corp", "mandatory_draw"],
    ["choice resolution", "runner", "resolve_choice"],
    ["decline rez", "corp", "decline_rez"],
    ["restricted-capacity forgo", "runner", "forgo_action"],
  ] as const)(
    "keeps a coerced sole %s in the automatic Engine-window lane",
    (_label, side, actionType) => {
      resetResidentPlanPortfolioMemory();
      const action = legalAction(
        `forced-${actionType}`,
        side,
        actionType,
        actionType,
        { credits: 0, clicks: 0 },
        { source: "game_rule" },
      );
      const decision = liveContext().chooseSemanticRuntimeAction(
        aiInput(side, [action]),
        {},
      );

      expect(decision).toMatchObject({
        actionId: `forced-${actionType}`,
        reasonCode: "plan_first.engine_window",
        fallbackUsed: false,
      });
      expect(decision.evidence).toContain("plan_first_lane:engine_window");
    },
  );

  it.each([
    ["jack out", "jack_out", "jack-out", {}],
    ["steal an agenda", "steal_agenda", "steal", {}],
    [
      "boost a breaker",
      "pump_breaker",
      "pump",
      {
        source: "breaker",
        payload: {
          breakerId: "breaker",
          iceId: "ice",
          pumpStrengthAmount: 1,
        },
      },
    ],
    [
      "break a subroutine",
      "break_subroutine",
      "break",
      {
        source: "breaker",
        payload: {
          breakerId: "breaker",
          iceId: "ice",
          subroutineIndex: 0,
        },
      },
    ],
  ] as const)(
    "routes a voluntary %s action through the Run/Access plan with its current Engine facts",
    (_label, actionType, actionId, options) => {
      resetResidentPlanPortfolioMemory();
      const action = legalAction(
        actionId,
        "runner",
        actionType,
        actionType,
        { credits: 0, clicks: 0 },
        options,
      );
      let input = aiInput("runner", [action]);
      let expectedActionId: string = actionId;
      if (actionType === "pump_breaker" || actionType === "break_subroutine") {
        const native = lookingGlassSetup(3, false);
        native.state.runner.credits = 0;
        let state = encounterIce(native.state, "hq", 449);
        if (actionType === "break_subroutine") {
          const pump = getLegalActions(state, "runner").find(
            (a) =>
              a.type === "pump_breaker" &&
              a.source === native.glass &&
              Number(a.payload?.pumpStrengthAmount) < 0,
          )!;
          const applied = applyAction(state, {
            matchId: state.matchId,
            side: "runner",
            actionId: pump.actionId,
            clientKnownStateVersion: state.stateVersion,
          });
          expect(applied.ok).toBe(true);
          if (!applied.ok) throw new Error(applied.error.code);
          state = applied.state;
        }
        input = buildAiDecisionInput(state, "runner", {
          difficulty: "hard",
          ownDeckSnapshot: {
            deckSnapshotId: lookingGlassRunnerDeck.id,
            side: "runner",
            cards: lookingGlassRunnerDeck.cards.map((c) => ({
              cardId: c.id,
              quantity: c.quantity,
            })),
          },
        });
        expectedActionId = input.legalActions.find(
          (a) =>
            a.type === actionType &&
            a.source === native.glass &&
            (actionType !== "pump_breaker" ||
              Number(a.payload?.pumpStrengthAmount) < 0),
        )!.actionId;
      } else if (actionType === "jack_out") {
        input.playerView.timingPoint =
          actionType === "jack_out"
            ? "run.jack_out_window"
            : "run.encounter_ice";
        bindFixtureActionsToCurrentDecision(input);
        input.playerView.run = {
          attackedServerId: "hq",
          phase: actionType === "jack_out" ? "movement" : "encounter_ice",
          position: { kind: "ice", serverId: "hq", iceIndex: 0 },
          successful: false,
        };
      }

      const legacyChoices = vi.fn(() => {
        throw new Error("legacy_semantic_selection_invoked");
      });
      const decision = liveContext({
        semanticRuntimeChoices: legacyChoices,
      }).chooseSemanticRuntimeAction(input, {});

      const selected = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(selected.type).toBe(actionType);
      expect(decision.actionId).toBe(expectedActionId);
      if (actionType === "pump_breaker") {
        const breaker = input.playerView.own.rig!.find(
          (c) => c.instanceId === selected.source,
        )!;
        const required =
          input.playerView.run!.encounteredIce!.effectiveRunQuote!
            .effectiveStrength;
        expect(Number(selected.payload?.pumpStrengthAmount)).toBe(
          required - breaker.strength!,
        );
      }
      expect(decision).toMatchObject({
        reasonCode: "plan_first.runner.convert_run_window",
        fallbackUsed: false,
      });
      expect(decision.evidence).toContain("plan_first_lane:plan");
      expect(
        decision.decisionDebug?.planFirstDecision?.turnPlanning,
      ).toMatchObject({
        mode: "cutover",
        coverage: {
          status: "pass",
          coveragePercent: 100,
        },
      });
      expect(legacyChoices).not.toHaveBeenCalled();
    },
  );

  it("rejects a one-shot search without a bound target plan instead of treating it as generic development", () => {
    resetResidentPlanPortfolioMemory();
    const search = legalAction(
      "play-mantis",
      "runner",
      "play_event",
      "Mantis, Fixer-at-Large spielen",
      { credits: 3, clicks: 1 },
      {
        source: "mantis-card",
        payload: { cardId: "mantis-card" },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [search, credit]);
    input.playerView.own.credits = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("mantis-card", "runner", "event", {
        definitionId: 311,
        title: "Mantis, Fixer-at-Large",
        rulesText:
          "Search your stack for a card, and bring it into your hand. Reshuffle your stack afterwards.",
      }),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("rejects an installed program tutor only with proof that the known deck has no unrepresented program target", () => {
    resetResidentPlanPortfolioMemory();
    const search = legalAction(
      "short-circuit-search",
      "runner",
      "activated_card_ability",
      "Search stack for a program",
      { credits: 1, clicks: 1 },
      {
        source: "short-circuit",
        payload: {
          cardId: "short-circuit",
          sourceDefinitionId: 389,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [search, credit, end]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 4;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.rig = [
      visibleCard("short-circuit", "runner", "resource", {
        definitionId: 389,
      }),
      visibleCard("blink-installed", "runner", "program", {
        definitionId: 219,
      }),
    ];
    input.playerView.own.gripOrHq = [
      visibleCard("newsgroup-in-grip", "runner", "program", {
        definitionId: 257,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "program-tutor-no-unrepresented-target",
        side: "runner",
        cards: [
          { cardId: 219, quantity: 3 },
          { cardId: 257, quantity: 1 },
        ],
      },
    });

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("leaves an unowned program tutor unselected while an exact economy route acts", () => {
    resetResidentPlanPortfolioMemory();
    const search = legalAction(
      "short-circuit-search",
      "runner",
      "activated_card_ability",
      "Search stack for a program",
      { credits: 1, clicks: 1 },
      {
        source: "short-circuit",
        payload: {
          cardId: "short-circuit",
          sourceDefinitionId: 389,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [search, credit]);
    input.playerView.own.credits = 6;
    input.playerView.own.clicks = 4;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.rig = [
      visibleCard("short-circuit", "runner", "resource", {
        definitionId: 389,
      }),
      visibleCard("blink-installed", "runner", "program", {
        definitionId: 219,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "program-tutor-unrepresented-target",
        side: "runner",
        cards: [
          { cardId: 219, quantity: 3 },
          { cardId: 259, quantity: 1 },
        ],
      },
    });

    const tutorDecision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(tutorDecision).toMatchObject({
      actionId: "credit",
      fallbackUsed: false,
      reasonCode: "plan_first.runner.economy",
      decisionDebug: {
        planKind: "runner.economy",
      },
    });
    expect(tutorDecision.evidence).toContain(
      "plan_assessment_evidence:runner_engine_certified_immediate_liquidity_development",
    );
  });

  it("groups every legal install variant of one program-search source into one stable plan", () => {
    resetResidentPlanPortfolioMemory();
    const direct = legalAction(
      "install-smc-direct",
      "runner",
      "install_card",
      "Install Self-Modifying Code",
      { credits: 0, clicks: 1 },
      {
        source: "smc",
        payload: { cardId: "smc" },
      },
    );
    const withTrash = legalAction(
      "install-smc-with-trash",
      "runner",
      "install_card",
      "Install Self-Modifying Code after trashing a program",
      { credits: 0, clicks: 1 },
      {
        source: "smc",
        payload: {
          cardId: "smc",
          trashBeforeInstall: "installed-program",
        },
      },
    );
    const input = aiInput("runner", [direct, withTrash]);
    input.playerView.own.credits = 5;
    input.playerView.own.memoryLimit = 5;
    input.playerView.own.memoryUsed = 3;
    input.playerView.own.rig = fullNonNoisyBreakerRig();
    input.playerView.own.gripOrHq = [
      visibleCard("smc", "runner", "program", {
        definitionId: 271,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "program-search-multi-install-route",
        side: "runner",
        cards: [
          {
            cardId: 271,
            quantity: 1,
          },
          { cardId: 283, quantity: 2 },
        ],
      },
    });
    const decision = liveContext({
      runnerStrategicIntentForInput: recurringProgramSearchIntent,
    }).chooseSemanticRuntimeAction(input, {});

    expect([direct.actionId, withTrash.actionId]).toContain(decision.actionId);
    expect(decision).toMatchObject({
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (i) => i.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleId).toBe("runner.develop_board_and_hand");
    expect(
      (
        executor.moduleState as {
          signal: { programSearchCommitment?: unknown };
        }
      ).signal.programSearchCommitment,
    ).toBeUndefined();
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: portfolio.executorInstanceId,
    });
  });

  it("dispositions a source-normalized optional program-trash install when its direct SMC sibling is legal", () => {
    resetResidentPlanPortfolioMemory();
    const direct = legalAction(
      "install-smc-direct",
      "runner",
      "install_card",
      "Install Self-Modifying Code",
      { credits: 0, clicks: 1 },
      { source: "smc", payload: { cardId: "smc" } },
    );
    const withTrash = legalAction(
      "install-smc-trash.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Install Self-Modifying Code after trashing a program",
      { credits: 0, clicks: 1 },
      {
        source: "smc",
        payload: {
          cardId: "smc",
        },
      },
    );
    const input = aiInput("runner", [direct, withTrash]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("smc", "runner", "program", {
        definitionId: 271,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "program-search-source-normalized-variant",
        side: "runner",
        cards: [
          { cardId: 271, quantity: 1 },
          { cardId: 259, quantity: 1 },
        ],
      },
    });

    const decision = liveContext({
      buildActionSemanticCandidates: (
        params: Parameters<typeof buildActionSemanticCandidates>[0],
      ) =>
        buildActionSemanticCandidates(params).map((candidate) => {
          if (candidate.actionId !== withTrash.actionId) return candidate;
          const {
            sourceCardInstanceId: _sourceCardInstanceId,
            ...withoutSource
          } = candidate;
          return withoutSource;
        }),
      runnerStrategicIntentForInput: () => ({
        primaryWinIntent: "runner.access_agendas",
        setupEngine: ["runner.search_breaker_setup"],
      }),
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 259,
              title: "Pile Driver",
              coverage: ["wall"],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["in_deck"],
              confidence: "high",
              evidence: ["test_wall_breaker_in_deck"],
            },
          ],
          breakerCoverageMatrix: {
            wall: {
              coverage: "wall",
              inDeckKnown: true,
              inHand: false,
              installed: false,
              searchableNow: true,
              drawOnly: false,
              missing: false,
              bestKnownCards: [259],
              blockers: ["needs_search_action"],
            },
          },
          searchAccess: {
            tools: [
              {
                cardId: 271,
                title: "Self-Modifying Code",
                status: "in_hand",
                canSearchPrograms: true,
                canSearchBreakers: true,
                legalNow: true,
                confidence: "high",
                evidence: ["test_smc_legal"],
              },
            ],
            canSearchProgramsNow: true,
            canSearchBreakersNow: true,
            evidence: ["test_smc_legal"],
          },
          economyBankTools: [],
        },
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: direct.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
  });

  it("does not let deck-strategy program search reclaim a card rejected by hand development", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-smc",
      "runner",
      "install_card",
      "Install Self-Modifying Code",
      { credits: 0, clicks: 1 },
      {
        source: "smc",
        payload: { cardId: "smc" },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("smc", "runner", "program", {
        definitionId: 271,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "program-search-rejected-by-card-plan",
        side: "runner",
        cards: [
          {
            cardId: 271,
            quantity: 1,
          },
          { cardId: 259, quantity: 1 },
        ],
      },
    });

    expect(
      liveContext({
        runnerStrategicIntentForInput: () => ({
          primaryWinIntent: "runner.access_agendas",
          setupEngine: ["runner.search_breaker_setup"],
        }),
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "smc",
            definitionId: 271,
            legalActionId: install.actionId,
            priority: 500,
            deferReason: "preserve_credit_floor",
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("keeps an early Broker install exclusively with the credit-bank plan", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-broker",
      "runner",
      "install_card",
      "Install Broker",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: { cardId: "broker-card" },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "end-turn",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [install, credit, endTurn]);
    input.playerView.own.credits = 3;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("broker-card", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
      }),
    ];

    expect(
      liveContext({
        deckCapabilitiesForInput: () => ({
          runner: {
            searchAccess: { tools: [] },
            economyBankTools: [
              {
                cardId: 366,
                sourceCardInstanceId: "broker-card",
                title: "Broker",
                ownerSide: "runner",
                status: "in_hand",
                currentBankAmount: 0,
                buildActionLegal: false,
                cashOutActionLegal: false,
                buildActionIds: [],
                cashOutActionIds: [],
                confidence: "high",
                evidence: ["test_broker_in_hand"],
              },
            ],
          },
        }),
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 5,
          fundingNeed: false,
          evidence: ["test_reserve_satisfied"],
        }),
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "broker-card",
            definitionId: 366,
            legalActionId: "install-broker",
            priority: 80,
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.credit_bank",
      fallbackUsed: false,
      decisionDebug: {
        planId: planReferenceMatching(
          residentPlanPortfolioSnapshot(input)?.instances,
          "runner.credit_bank",
          "broker-card",
        ),
        planKind: "runner.credit_bank",
        planFirstDecision: {
          route: {
            actionId: install.actionId,
          },
        },
      },
    });
  });

  it("routes an in-hand Short-Term Contract lifecycle bank through the credit-bank plan", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-contract",
      "runner",
      "install_card",
      "Install Short-Term Contract",
      { credits: 1, clicks: 1 },
      {
        source: "contract-card",
        payload: { cardId: "contract-card" },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [install, credit]);
    input.playerView.own.credits = 1;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("contract-card", "runner", "resource", {
        definitionId: 390,
        title: "Short-Term Contract",
      }),
    ];

    expect(
      liveContext({
        deckCapabilitiesForInput: () => ({
          runner: {
            searchAccess: { tools: [] },
            economyBankTools: [
              {
                cardId: 390,
                sourceCardInstanceId: "contract-card",
                title: "Short-Term Contract",
                ownerSide: "runner",
                status: "in_hand",
                currentBankAmount: 0,
                estimatedPayout: 2,
                buildActionLegal: true,
                cashOutActionLegal: false,
                buildActionIds: [install.actionId],
                cashOutActionIds: [],
                confidence: "high",
                evidence: ["test_contract_in_hand"],
              },
            ],
          },
        }),
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 5,
          fundingNeed: true,
          evidence: ["test_funding_need"],
        }),
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "contract-card",
            definitionId: 390,
            legalActionId: install.actionId,
            priority: 80,
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.credit_bank",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.credit_bank",
      },
    });
  });

  it("defers a bank install variant while a productive credit route remains", () => {
    resetResidentPlanPortfolioMemory();
    const direct = legalAction(
      "install-bank",
      "runner",
      "install_card",
      "Install bank",
      { credits: 0, clicks: 1 },
      {
        source: "bank-card",
        payload: { cardId: "bank-card" },
      },
    );
    const trashBeforeInstall = legalAction(
      "install-bank.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install bank",
      { credits: 0, clicks: 1 },
      {
        source: "bank-card",
        payload: {
          cardId: "bank-card",
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "end-turn",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [
      direct,
      trashBeforeInstall,
      credit,
      endTurn,
    ]);
    input.playerView.own.credits = 10;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("bank-card", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
      }),
    ];

    expect(
      liveContext({
        deckCapabilitiesForInput: () => ({
          runner: {
            searchAccess: { tools: [] },
            economyBankTools: [
              {
                cardId: 366,
                title: "Broker",
                ownerSide: "runner",
                status: "in_hand",
                currentBankAmount: 0,
                buildActionLegal: false,
                cashOutActionLegal: false,
                buildActionIds: [],
                cashOutActionIds: [],
                confidence: "high",
                evidence: ["test_bank_in_hand"],
              },
            ],
          },
        }),
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 5,
          fundingNeed: false,
          evidence: ["test_reserve_satisfied"],
        }),
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "bank-card",
            definitionId: 366,
            legalActionId: direct.actionId,
            priority: 80,
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("defines both Broker alternatives when cash-out is the active bank phase", () => {
    resetResidentPlanPortfolioMemory();
    const build = legalAction(
      "broker-build",
      "runner",
      "activated_card_ability",
      "Add hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: {
          cardId: "broker-card",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "store_credits",
          cardImplementationAbilityId: 440,
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: 3,
        },
      },
    );
    const cash = legalAction(
      "broker-cash",
      "runner",
      "activated_card_ability",
      "Take hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: {
          cardId: "broker-card",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "withdraw_credits",
          cardImplementationAbilityId: 441,
          cardImplementationTakesHostedCredits: true,
          hostedCreditTakeAmount: 3,
          gainCreditsAmount: 3,
        },
      },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [build, cash, run]);
    input.playerView.own.credits = 3;
    input.playerView.own.clicks = 4;
    input.playerView.own.rig = [
      visibleCard("broker-card", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
      }),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      targetServerId: "r1",
      targetKind: "remote" as const,
      accessServerId: "r1",
      accessTargetKind: "remote" as const,
      knownAccessState: "unknown" as const,
      accessPayoff: "score_threat" as const,
      scoreThreat: true,
      recommendation: "gain_credits_first" as const,
      pathCost: 6,
      creditsAfterRun: 0,
      score: 500,
      routeQuote: { fundingGap: 3 },
    };
    const completeEconomy = buildRunnerEconomyPosture({
      input,
      handDevelopmentEvaluations: [],
    });

    expect(
      liveContext({
        deckCapabilitiesForInput: () => ({
          runner: {
            searchAccess: { tools: [] },
            economyBankTools: [
              {
                cardId: 366,
                sourceCardInstanceId: "broker-card",
                title: "Broker",
                ownerSide: "runner",
                status: "installed",
                currentBankAmount: 3,
                estimatedPayout: 3,
                buildActionLegal: true,
                cashOutActionLegal: true,
                buildActionIds: ["broker-build"],
                cashOutActionIds: ["broker-cash"],
                confidence: "high",
                evidence: ["test_broker_installed"],
              },
            ],
          },
        }),
        evaluateRunnerRunTargets: () => [target],
        buildRunnerEconomyPosture: () => completeEconomy,
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "broker-cash",
      fallbackUsed: false,
    });
  });

  it("binds a two-credit finite withdrawal to the exact ordinary liquidity need", () => {
    resetResidentPlanPortfolioMemory();
    const cash = legalAction(
      "short-term-contract-cash",
      "runner",
      "activated_card_ability",
      "Take 2 hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "short-term-contract",
        payload: {
          cardId: "short-term-contract",
          sourceDefinitionId: 390,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_take_hosted_credits",
          cardImplementationAbilityId: 465,
          cardImplementationTakesHostedCredits: true,
          effectKind: "gain_credits",
          hostedCreditTakeMode: "up_to_amount_if_available",
          hostedCreditTakeAmount: 2,
          gainCreditsAmount: 2,
        },
      },
    );
    cash.abilityRef = {
      sourceCardInstanceId: cash.source,
      sourceAbilityId: canonicalCapabilityId(
        390,
        capabilityKey("abilities_activated_runner_main_take_hosted_credits"),
      ),
    };
    const credit = legalAction(
      "basic-credit",
      "runner",
      "gain_credit",
      "Gain 1 credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [cash, credit]);
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 3;
    input.playerView.own.rig = [
      visibleCard("short-term-contract", "runner", "resource", {
        definitionId: 390,
        title: "Short-Term Contract",
        counters: { bit: 12 },
        counterDisplays: [
          {
            id: "stored_credits",
            amount: 12,
            displayKind: "stored_credits",
            label: "Credits",
            ariaLabel: "12 gespeicherte Credits",
            counterType: "bit",
            usageHint: "spendable",
            creditPool: { kind: "stored_credit" },
          },
        ],
      }),
    ];

    const capabilities = buildDeckCapabilityProfileFromInput(input);
    expect(capabilities.runner?.economyBankTools).toEqual([
      expect.objectContaining({
        sourceCardInstanceId: "short-term-contract",
        currentBankAmount: 12,
        estimatedPayout: 2,
        buildActionLegal: false,
        cashOutActionLegal: true,
        cashOutActionIds: [cash.actionId],
      }),
    ]);

    const decision = liveContext({
      deckCapabilitiesForInput: () => capabilities,
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 2,
        desiredCreditReserve: 2,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: cash.actionId,
      reasonCode: "plan_first.runner.credit_bank",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.evidenceCodes,
    ).toEqual(
      expect.arrayContaining([
        "runner_credit_bank_finite_payout_for_bound_turn_liquidity",
      ]),
    );
  });

  it("keeps same-definition Broker cadence and plan identity per card instance", () => {
    resetResidentPlanPortfolioMemory();
    const secondBuild = legalAction(
      "broker-2-build",
      "runner",
      "activated_card_ability",
      "Add hosted credits to the second Broker",
      { credits: 0, clicks: 1 },
      {
        source: "broker-2",
        payload: {
          cardId: "broker-2",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "store_credits",
          cardImplementationAbilityId: 440,
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: 3,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [secondBuild, credit]);
    input.playerView.stateVersion = 2;
    input.playerView.turnSerial = 1;
    for (const action of input.legalActions) action.expiresAtStateVersion = 2;
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.rig = [
      visibleCard("broker-1", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
        counters: { bit: 3 },
      }),
      visibleCard("broker-2", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
      }),
    ];
    input.playerView.publicEvents = [
      {
        eventId: 3,
        type: "activated_card_ability",
        stateVersionBefore: 1,
        stateVersionAfter: 2,
        turnSerial: 1,
        publicPayload: {
          actor: "runner",
          actionType: "activated_card_ability",
          sourceCardInstanceId: "broker-1",
          sourceDefinitionId: 366,
          resolvedEffects: [
            {
              effectId: 0,
              kind: "add_hosted_credits",
              visibility: "public",
              amount: 3,
            },
          ],
        },
      },
    ];
    input.eventTail = input.playerView.publicEvents;
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });

    const decision = liveContext({
      deckCapabilitiesForInput: buildDeckCapabilityProfileFromInput,
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        // Cadence needs an unfilled budget after the first source's load.
        desiredCreditReserve: 14,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: secondBuild.actionId,
      reasonCode: "plan_first.runner.credit_bank",
      fallbackUsed: false,
      decisionDebug: {
        planId: planReferenceMatching(
          residentPlanPortfolioSnapshot(input)?.instances,
          "runner.credit_bank",
          "broker-2",
        ),
        planKind: "runner.credit_bank",
        planFirstDecision: {
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.credit_bank",
            "broker-2",
          ),
          route: {
            actionId: secondBuild.actionId,
          },
        },
      },
    });
  });

  it("keeps an admitted development-funded Broker cashout owned by the bank plan", () => {
    resetResidentPlanPortfolioMemory();
    const build = legalAction(
      "broker-build",
      "runner",
      "activated_card_ability",
      "Add hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: {
          cardId: "broker-card",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "store_credits",
          cardImplementationAbilityId: 440,
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: 3,
        },
      },
    );
    const cash = legalAction(
      "broker-cash",
      "runner",
      "activated_card_ability",
      "Take hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: {
          cardId: "broker-card",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "withdraw_credits",
          cardImplementationAbilityId: 441,
          cardImplementationTakesHostedCredits: true,
          hostedCreditTakeAmount: 3,
          gainCreditsAmount: 3,
        },
      },
    );
    const installTarget = legalAction(
      "install-target-program",
      "runner",
      "install_card",
      "Install target program",
      { credits: 5, clicks: 1 },
      {
        source: "target-program",
        payload: {
          cardId: "target-program",
          sourceDefinitionId: 219,
        },
      },
    );
    const input = aiInput("runner", [build, cash, installTarget]);
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("target-program", "runner", "program", {
        definitionId: 219,
        title: "Blink",
      }),
      visibleCard("buffer-1", "runner", "event"),
      visibleCard("buffer-2", "runner", "event"),
      visibleCard("buffer-3", "runner", "event"),
      visibleCard("buffer-4", "runner", "event"),
    ];
    input.playerView.own.rig = [
      visibleCard("broker-card", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
      }),
    ];

    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          searchAccess: { tools: [] },
          economyBankTools: [
            {
              cardId: 366,
              sourceCardInstanceId: "broker-card",
              title: "Broker",
              ownerSide: "runner",
              status: "installed",
              currentBankAmount: 3,
              estimatedPayout: 3,
              buildActionLegal: true,
              cashOutActionLegal: true,
              buildActionIds: ["broker-build"],
              cashOutActionIds: ["broker-cash"],
              confidence: "high",
              evidence: ["test_broker_installed"],
            },
          ],
        },
      }),
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "target-program",
          definitionId: 219,
          legalActionId: "install-target-program",
          priority: 800,
          deferReason: "missing_credits",
          availability: "missing_credits",
          missingCredits: 3,
          installCost: 5,
          currentNeed: "useful_now",
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "strong",
        }),
        handEvaluation({
          cardInstanceId: "target-program",
          definitionId: 219,
          legalActionId: installTarget.actionId,
          priority: 0,
          deferReason: "stronger_override",
          currentNeed: "none",
          developmentRole: "unknown",
          strategicFit: "blocked",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "broker-cash",
      reasonCode: "plan_first.runner.credit_bank",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.credit_bank",
        planId: planReferenceMatching(
          residentPlanPortfolioSnapshot(input)?.instances,
          "runner.credit_bank",
        ),
        planFirstDecision: {
          schemaVersion: "ai-plan-first-decision-debug-v1",
          selectionAuthority: "turn_plan_commitment",
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.credit_bank",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.credit_bank",
          ),
          selectedPlan: {
            moduleId: "runner.credit_bank",
            executionState: "executor",
          },
          route: {
            actionId: "broker-cash",
            stepId: expect.any(String),
          },
          strategicContext: {
            authority: "diagnostic_only",
          },
        },
        detailSections: expect.arrayContaining([
          expect.objectContaining({
            id: "plan_execution",
            items: expect.arrayContaining(["capability:credit_bank_cash_out"]),
          }),
        ]),
      },
    });
  });

  it.each([2, 4])(
    "keeps independent mature-bank funding separate from missing development delegation at cost %s",
    (cost) => {
      resetResidentPlanPortfolioMemory();
      const cash = legalAction(
        "broker-cash",
        "runner",
        "activated_card_ability",
        "Take hosted credits",
        { credits: 0, clicks: 1 },
        {
          source: "broker-card",
          payload: {
            cardId: "broker-card",
            sourceDefinitionId: 366,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: "withdraw_credits",
            cardImplementationAbilityId: 441,
            cardImplementationTakesHostedCredits: true,
            hostedCreditTakeAmount: 3,
            hostedCreditTakeMode: "all",
            gainCreditsAmount: 3,
          },
        },
      );
      const endTurn = legalAction(
        "end-turn",
        "runner",
        "end_turn",
        "End turn",
        { credits: 0 },
        { source: "game_rule" },
      );
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
      );
      const input = aiInput("runner", [cash, credit, endTurn]);
      input.playerView.own.credits = 0;
      input.playerView.own.clicks = 3;
      input.playerView.opponent.deckCount = 10;
      input.playerView.own.gripOrHq = [
        visibleCard("social-engineering", "runner", "event", {
          definitionId: 323,
          title: "Social Engineering",
        }),
        visibleCard("buffer-1", "runner", "event"),
        visibleCard("buffer-2", "runner", "event"),
        visibleCard("buffer-3", "runner", "event"),
        visibleCard("buffer-4", "runner", "event"),
      ];
      input.playerView.own.rig = [
        visibleCard("broker-card", "runner", "resource", {
          definitionId: 366,
          title: "Broker",
        }),
      ];

      const decision = liveContext({
        deckCapabilitiesForInput: () => ({
          runner: {
            searchAccess: { tools: [] },
            economyBankTools: [
              {
                cardId: 366,
                sourceCardInstanceId: "broker-card",
                title: "Broker",
                ownerSide: "runner",
                status: "installed",
                currentBankAmount: 3,
                estimatedPayout: 3,
                buildActionLegal: false,
                cashOutActionLegal: true,
                buildActionIds: [],
                cashOutActionIds: [cash.actionId],
                confidence: "high",
                evidence: ["test_broker_installed"],
              },
            ],
          },
        }),
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "social-engineering",
            definitionId: 323,
            legalActionId: "play-social-engineering",
            priority: 800,
            deferReason: "missing_credits",
            availability: "missing_credits",
            missingCredits: cost,
            installCost: cost,
            currentNeed: "useful_now",
            developmentRole: "run_event",
            strategicFit: "strong",
          }),
        ],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 0,
          fundingNeed: false,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {});

      // A mature three-credit bank can replace two Basic Credits without
      // inventing a delegated install route. Four missing credits remain unfunded.
      expect(decision).toMatchObject({
        actionId: cost === 2 ? cash.actionId : credit.actionId,
        reasonCode:
          cost === 2
            ? "plan_first.runner.credit_bank"
            : "plan_first.runner.economy",
        fallbackUsed: false,
      });
      expect(
        decision.decisionDebug?.planFirstDecision?.priority
          ?.delegatedFromPlanInstanceId,
      ).toBeUndefined();
      if (cost === 2)
        expect(decision.evidence).toContain(
          "plan_assessment_evidence:runner_credit_bank_cashout_for_mature_development_funding",
        );
    },
  );

  it("uses a mature Broker cashout as click-efficient liquidity", () => {
    resetResidentPlanPortfolioMemory();
    const build = legalAction(
      "broker-build",
      "runner",
      "activated_card_ability",
      "Add hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: {
          cardId: "broker-card",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "store_credits",
          cardImplementationAbilityId: 440,
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: 3,
        },
      },
    );
    const cash = legalAction(
      "broker-cash",
      "runner",
      "activated_card_ability",
      "Take hosted credits",
      { credits: 0, clicks: 1 },
      {
        source: "broker-card",
        payload: {
          cardId: "broker-card",
          sourceDefinitionId: 366,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "withdraw_credits",
          cardImplementationAbilityId: 441,
          cardImplementationTakesHostedCredits: true,
          hostedCreditTakeAmount: 3,
          hostedCreditTakeMode: "all",
          gainCreditsAmount: 3,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [build, cash, credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("target-program", "runner", "program", {
        definitionId: 219,
        title: "Blink",
      }),
      visibleCard("buffer-1", "runner", "event"),
      visibleCard("buffer-2", "runner", "event"),
      visibleCard("buffer-3", "runner", "event"),
      visibleCard("buffer-4", "runner", "event"),
    ];
    input.playerView.own.rig = [
      visibleCard("broker-card", "runner", "resource", {
        definitionId: 366,
        title: "Broker",
      }),
    ];

    const decision = liveContext({
      runnerStrategicIntentForInput: () => ({
        primaryWinIntent: "runner.access_agendas",
        setupEngine: ["runner.rig_first"],
      }),
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [],
          breakerCoverageMatrix: {
            wall: {
              coverage: "wall",
              inDeckKnown: true,
              inHand: true,
              installed: false,
              searchableNow: false,
              drawOnly: false,
              missing: false,
              bestKnownCards: [219],
              blockers: ["needs_install"],
            },
          },
          searchAccess: { tools: [] },
          economyBankTools: [
            {
              cardId: 366,
              sourceCardInstanceId: "broker-card",
              title: "Broker",
              ownerSide: "runner",
              status: "installed",
              currentBankAmount: 3,
              estimatedPayout: 3,
              buildActionLegal: true,
              cashOutActionLegal: true,
              buildActionIds: [build.actionId],
              cashOutActionIds: [cash.actionId],
              confidence: "high",
              evidence: ["test_broker_installed"],
            },
          ],
        },
      }),
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "target-program",
          definitionId: 219,
          legalActionId: "install-target-program",
          priority: 780,
          deferReason: "missing_credits",
          availability: "missing_credits",
          missingCredits: 5,
          installCost: 5,
          currentNeed: "acute",
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "blocked",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 6,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: cash.actionId,
      reasonCode: "plan_first.runner.credit_bank",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:credit_bank_cash_out",
    );
  });

  it("does not admit a one-credit step as same-turn coverage funding when the install target remains unreachable", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const input = aiInput("runner", [credit, run]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("snowball", "runner", "program", {
        definitionId: 278,
        title: "Snowball",
        subtypes: ["icebreaker", "killer"],
        installCost: 10,
      }),
    ];
    const blockedTarget = {
      ...safeRuntimeRunTarget(run.actionId, "hq"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: false,
      score: 200,
      missingCoverage: ["sentry" as const],
      evidence: ["missing_coverage:sentry"],
    };

    const decision = liveContext({
      runnerStrategicIntentForInput: () => ({
        primaryWinIntent: "runner.access_agendas",
        setupEngine: ["runner.rig_first"],
      }),
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [],
          breakerCoverageMatrix: {
            sentry: {
              coverage: "sentry",
              inDeckKnown: true,
              inHand: true,
              installed: false,
              searchableNow: false,
              drawOnly: false,
              missing: false,
              bestKnownCards: [278],
              blockers: ["needs_install"],
            },
          },
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [blockedTarget],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 6,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(decision.reasonCode).not.toBe("plan_first.runner.rig_and_coverage");
  });

  it("rejects every install variant when hand development has a nonpositive stronger override", () => {
    resetResidentPlanPortfolioMemory();
    const blinkId = "blink-card";
    const direct = legalAction(
      "install-blink",
      "runner",
      "install_card",
      "Install Blink",
      { credits: 0, clicks: 1 },
      { source: blinkId, payload: { cardId: blinkId } },
    );
    const replace = legalAction(
      "install-blink.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Blink",
      { credits: 0, clicks: 1 },
      {
        source: blinkId,
        payload: {
          cardId: blinkId,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [direct, replace, credit]);
    input.playerView.own.gripOrHq = [
      visibleCard(blinkId, "runner", "program", {
        definitionId: 219,
        title: "Blink",
      }),
    ];

    expect(
      liveContext({
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: blinkId,
            definitionId: 219,
            legalActionId: direct.actionId,
            priority: 0,
            deferReason: "stronger_override",
            duplicateRole: "useful_backup",
            finalInstallFit: -100,
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("uses the exact finite Corp liquidity plan instead of EndTurn", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [credit, end]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 4;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      decisionDebug: { planKind: "corp.economy" },
    });
    expectSelectedCorpDevelopLiquidity(residentPlanPortfolioSnapshot(input));
  });

  it("keeps an exact Corp start rez pass choice owned by corp.economy", () => {
    resetResidentPlanPortfolioMemory();
    const choiceId = "corp_start_rez_1";
    const holovid = visibleCard("holovid", "corp", "asset", {
      definitionId: 538,
      title: "Holovid Campaign",
      rezzed: false,
      rezCost: 4,
    });
    const action = legalAction(
      "cn",
      "corp",
      "resolve_choice",
      "Asset rezzen?",
      { credits: 0, clicks: 0 },
      { source: "game_rule", visibility: "private_to_actor" },
    );
    const options = [
      {
        id: "rez_holovid",
        label: "Holovid Campaign für 4 Credits rezzen",
        value: holovid.instanceId,
        metadata: { creditCost: 4 },
        card: holovid,
      },
      { id: "pass", label: "Nicht rezzen", value: "pass" },
    ];
    const input = aiInput("corp", [action]);
    action.timingPoint = "corp_draw.mandatory_draw";
    action.choiceRequirements = [
      {
        choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: options.map((option) => option.id),
      },
    ];
    input.playerView.timingPoint = "corp_draw.mandatory_draw";
    input.playerView.own.credits = 19;
    input.playerView.servers = [server("r1", [], [holovid])];
    input.playerView.pendingChoice = {
      choiceId,
      side: "corp",
      source: "corp_start.rez:1",
      prompt: "Asset rezzen?",
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: input.playerView.stateVersion,
      visibility: "private_to_side",
    };
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });

    const decision = liveContext({
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) =>
        selectedChoicesForDecision(
          decisionInput,
          selectedAction,
          {
            evaluateCorpOpeningHand: () => ({ decision: "keep" }),
            evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
            discardKeepScore: () => ({ total: 0 }),
            selectedRunnerProgramInstallTrashOptionIds: () => [],
            selectedRunnerForcedProgramTrashOptionIds: () => [],
            selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
            extractAiFeatures: () => ({
              credits: 0,
              memoryRemaining: 4,
              hasInstalledNonNoisyIcebreaker: false,
              rigRoles: new Set(),
              rigDefinitionIds: new Set(),
            }),
            rolesForCardId: () => [],
            effectsForCardId: () => [],
          },
          portfolio,
        ),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: action.actionId,
      selectedChoices: {
        choiceId,
        selectedOptionIds: ["pass"],
      },
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.economy",
        planFirstDecision: {
          selectedPlan: {
            target: { id: `start-rez-choice:${choiceId}` },
          },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_first_lane:plan",
        "plan_module:corp.economy",
      ]),
    );
  });

  it("keeps a malformed Corp Basic Credit unknown and does not select EndTurn", () => {
    resetResidentPlanPortfolioMemory();
    const malformedCredit = legalAction(
      "malformed-credit",
      "corp",
      "gain_credit",
      "Malformed Gain 1 Credit",
      { credits: 0, clicks: 2 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [malformedCredit, end]);
    input.playerView.own.clicks = 2;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }

    expect(() => liveContext().chooseSemanticRuntimeAction(input, {})).toThrow(
      expect.objectContaining({
        code: "missing_plan_module_coverage",
        context: expect.objectContaining({
          unresolvedActionIds: [malformedCredit.actionId],
        }),
      }),
    );
    expect(residentPlanPortfolioSnapshot(input)?.instances.some(
      (instance) => corpDevelopLiquiditySignal(instance) !== undefined,
    ) ?? false).toBe(false);
  });

  it("keeps nonstrategic residual liquidity finite without reopening its reached target", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      {
        source: "basic_action",
        payload: { gainCreditsAmount: 1 },
      },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [credit, end]);
    input.playerView.turnSerial = 3;
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 5;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
    });
    expectSelectedCorpDevelopLiquidity(residentPlanPortfolioSnapshot(input), 7);

    const afterExternalProgress = structuredClone(input);
    afterExternalProgress.playerView.stateVersion += 1;
    afterExternalProgress.playerView.own.clicks = 1;
    afterExternalProgress.playerView.own.credits = 7;
    for (const action of afterExternalProgress.legalActions) {
      action.expiresAtStateVersion =
        afterExternalProgress.playerView.stateVersion;
    }
    afterExternalProgress.playerView.legalActions =
      afterExternalProgress.legalActions;

    const context = liveContext();
    const extendedDecision = context.chooseSemanticRuntimeAction(
      afterExternalProgress,
      {},
    );
    expect(extendedDecision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
    });
    expectSelectedCorpDevelopLiquidity(
      residentPlanPortfolioSnapshot(afterExternalProgress), 7,
    );

    const exhausted = structuredClone(afterExternalProgress);
    exhausted.playerView.stateVersion += 1;
    exhausted.playerView.own.clicks = 0;
    exhausted.playerView.own.credits = 8;
    exhausted.legalActions = [structuredClone(end)];
    exhausted.legalActions[0]!.expiresAtStateVersion =
      exhausted.playerView.stateVersion;
    exhausted.playerView.legalActions = exhausted.legalActions;

    expect(context.chooseSemanticRuntimeAction(exhausted, {})).toMatchObject({
      actionId: end.actionId,
      reasonCode: "plan_first.corp.complete_turn",
    });
  });

  it.each([false, true])(
    "binds a delayed install destination to its pipeline owner with rig displacement %s",
    (fullRig) => {
      resetResidentPlanPortfolioMemory();
      const input = aiInput("runner", []);
      const version = input.playerView.stateVersion;
      const sourceId = "shell-source",
        targetId = "prepared-target",
        hostId = "daemon-host";
      input.playerView.own.rig = [
        visibleCard(sourceId, "runner", "resource", {
          definitionId: 388,
        }),
        visibleCard(hostId, "runner", "program", {
          definitionId: 213,
        }),
      ];
      input.playerView.specialZones = {
        setAsideCount: 1,
        removedFromGameCount: 0,
        setAside: [
          visibleCard(targetId, "runner", "program", {
            definitionId: 271,
          }),
        ],
        removedFromGame: [],
      };
      input.playerView.pendingChoice = {
        choiceId: `destination-${version}`,
        side: "runner",
        kind: "select_option",
        source: `runner.delayed_install_destination:${sourceId}:${targetId}:start_turn:${version}`,
        sourceCardInstanceId: sourceId,
        sourceCardDefinitionId: 388,
        prompt: "Installationsziel",
        stateVersion: version,
        visibility: "public",
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: "rig",
            value: "rig",
            label: "Rig",
            metadata: { delayedInstallRequiresProgramTrash: fullRig },
          },
          {
            id: `host_${hostId}`,
            value: hostId,
            label: "Host",
            metadata: { delayedInstallRequiresProgramTrash: false },
          },
        ],
      };
      const action = {
        actionId: "rn",
        label: "Installationsziel wählen",
        type: "resolve_choice",
        side: "runner",
        source: "game_rule",
        timingPoint: input.playerView.timingPoint,
        expiresAtStateVersion: version,
        costs: [],
        targetRequirements: [],
        visibility: "private_to_actor",
        choiceRequirements: [
          {
            choiceId: `destination-${version}`,
            minSelections: 1,
            maxSelections: 1,
            optionIds: ["rig", `host_${hostId}`],
          },
        ],
        payload: {
          choiceId: `destination-${version}`,
          choiceKind: "select_option",
        },
      } as LegalAction;
      input.legalActions = [action];
      input.playerView.legalActions = [action];
      const dto = buildAiDecisionInputDto({ ...input, actionNumber: version });
      expect(
        dto.playerView.pendingChoice?.options.map(
          (option) => option.metadata?.delayedInstallRequiresProgramTrash,
        ),
      ).toEqual([fullRig, false]);
      const context = liveContext({
        selectedChoicesForDecision: (
          i: AiDecisionInput,
          a: LegalAction,
          p: ReturnType<typeof residentPlanPortfolioSnapshot>,
        ) => selectedChoicesForDecision(i, a, {} as never, p),
      });
      const decision = context.chooseSemanticRuntimeAction(input, {});
      expect(decision).toMatchObject({
        actionId: action.actionId,
        reasonCode: "plan_first.runner.shell_traders_pipeline",
        fallbackUsed: false,
      });
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.moduleId).toBe("runner.shell_traders_pipeline");
      expect(executor.dedupeKey).toBe(`${sourceId}:${targetId}`);
      expect(executor.moduleState).toMatchObject({
        kind: "shell_traders_destination",
        actionId: action.actionId,
        stateVersion: version,
        sourceCardInstanceId: sourceId,
        targetCardInstanceId: targetId,
        selectedOptionId: fullRig ? `host_${hostId}` : "rig",
      });
      expect(
        selectedChoicesForDecision(input, action, {} as never, portfolio),
      ).toEqual({
        choiceId: `destination-${version}`,
        selectedOptionIds: [fullRig ? `host_${hostId}` : "rig"],
      });
      expect(() =>
        selectedChoicesForDecision(input, action, {} as never, {
          ...portfolio,
          executorInstanceId: "unrelated",
        }),
      ).toThrow("window_origin_missing");
      const missingQuote = structuredClone(input);
      delete missingQuote.playerView.pendingChoice!.options[0]!.metadata!
        .delayedInstallRequiresProgramTrash;
      resetResidentPlanPortfolioMemory();
      expect(() =>
        context.chooseSemanticRuntimeAction(missingQuote, {}),
      ).toThrow("window_origin_missing");
      const stale = structuredClone(input);
      stale.legalActions[0]!.expiresAtStateVersion = version - 1;
      resetResidentPlanPortfolioMemory();
      expect(() => context.chooseSemanticRuntimeAction(stale, {})).toThrow();
    },
  );

  it.each([false, true])(
    "preserves HQ-overflow receipt ownership across unrelated hand progress after own conversion %s",
    (previouslySelected) => {
      const installA = pacificaOverflowInstall("a-install", "pacifica-a", "r1");
      const installB = pacificaOverflowInstall("b-install", "pacifica-b", "r1");
      const input = aiInput("corp", [installA, installB]);
      input.playerView.own.clicks = 3;
      input.playerView.own.credits = 10;
      input.playerView.own.gripOrHq = [
        pacificaCard("pacifica-a"),
        pacificaCard("pacifica-b"),
        ...corpOverflowFillers(5),
      ];
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
        server("r1"),
      ];
      const candidates = () =>
        buildActionSemanticCandidates({
          legalActions: input.legalActions,
          observerSide: "corp",
          stateVersion: input.playerView.stateVersion,
          visibleSourceDefinitionsByInstanceId: {
            "pacifica-a": 546,
            "pacifica-b": 546,
          },
        });
      const development = [
        {
          phase: "develop_card",
          handPlanId: "develop-pacifica",
          agendaCount: 0,
          handSize: 7,
          maximumHandSize: 5,
          concretePurposeCode: "Install the available asset.",
          evidenceCode: "test_exact_pacifica_install",
          actionIds: [installA.actionId, installB.actionId],
          value: 120,
        },
      ] as Parameters<typeof corpHqOverflowResolutionSignal>[4];
      for (const action of input.legalActions)
        action.expiresAtStateVersion = input.playerView.stateVersion;
      const initial = corpHqOverflowResolutionSignal(
        input,
        candidates(),
        0,
        undefined,
        development,
        [],
      )!;
      expect(initial.overflowResolutionState).toMatchObject({
        maximumConversions: 2,
        remainingConversions: 2,
      });
      if (previouslySelected)
        Object.assign(initial.overflowResolutionState!, {
          remainingConversions: 1,
          selectedAtStateVersion: input.playerView.stateVersion,
          expectedOverflowAfterSelectedConversion: 1,
        });
      const previous = {
        stateVersion: input.playerView.stateVersion,
        instances: [
          {
            moduleId: "corp.hand_and_agenda_management",
            dedupeKey: initial.handPlanId,
            moduleState: { kind: "hand", signal: initial },
          },
        ],
      } as unknown as Parameters<typeof corpHqOverflowResolutionSignal>[3];
      input.playerView.own.gripOrHq.pop();
      input.playerView.own.clicks = 2;
      input.playerView.stateVersion += 1;
      for (const action of input.legalActions)
        action.expiresAtStateVersion = input.playerView.stateVersion;
      const updated = corpHqOverflowResolutionSignal(
        input,
        candidates(),
        0,
        previous,
        development,
        [],
      )!;
      expect(updated.overflowResolutionState).toMatchObject({
        maximumConversions: 2,
        remainingConversions: previouslySelected ? 1 : 2,
      });
      if (previouslySelected)
        expect(updated.overflowResolutionState?.selectedAtStateVersion).toBe(1);
      previous!.stateVersion = input.playerView.stateVersion;
      previous!.instances[0]!.moduleState = { kind: "hand", signal: updated };
      input.playerView.stateVersion += 1;
      input.playerView.own.clicks = 1;
      for (const action of input.legalActions)
        action.expiresAtStateVersion = input.playerView.stateVersion;
      expect(
        corpHqOverflowResolutionSignal(
          input,
          candidates(),
          0,
          previous,
          development,
          [],
        )?.overflowResolutionState,
      ).toMatchObject({ remainingConversions: previouslySelected ? 1 : 2 });
      input.playerView.own.gripOrHq.pop();
      expect(
        corpHqOverflowResolutionSignal(
          input,
          candidates(),
          0,
          previous,
          development,
          [],
        ),
      ).toBeUndefined();
    },
  );

  it("resolves a two-card HQ overflow through two exact revalidated steps", () => {
    resetResidentPlanPortfolioMemory();
    const installA = pacificaOverflowInstall(
      "a-install-pacifica",
      "pacifica-a",
      "r1",
    );
    const installB = pacificaOverflowInstall(
      "b-install-pacifica",
      "pacifica-b",
      "r1",
    );
    const input = aiInput("corp", [installA, installB]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      pacificaCard("pacifica-a"),
      pacificaCard("pacifica-b"),
      ...corpOverflowFillers(5),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;
    const context = liveContext();

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installA.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
    });
    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installA.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
    });
    const selectedSnapshot = structuredClone(
      residentPlanPortfolioSnapshot(input),
    );
    const firstReceipt = hqOverflowReceipt(selectedSnapshot);
    expect(firstReceipt).toMatchObject({
      turnKey: "corp:0",
      initialOverflowCount: 2,
      maximumConversions: 2,
      remainingConversions: 1,
      selectedAtStateVersion: 1,
      expectedOverflowAfterSelectedConversion: 1,
    });

    const afterFirst = structuredClone(input);
    afterFirst.playerView.stateVersion = 2;
    afterFirst.playerView.own.clicks = 1;
    afterFirst.playerView.own.gripOrHq =
      afterFirst.playerView.own.gripOrHq.filter(
        (card) => card.instanceId !== "pacifica-a",
      );
    afterFirst.legalActions = [structuredClone(installB)];
    afterFirst.legalActions[0]!.expiresAtStateVersion = 2;
    afterFirst.playerView.legalActions = afterFirst.legalActions;

    expect(context.chooseSemanticRuntimeAction(afterFirst, {})).toMatchObject({
      actionId: installB.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
    });
    expect(
      hqOverflowReceipt(residentPlanPortfolioSnapshot(afterFirst)),
    ).toMatchObject({
      turnKey: "corp:0",
      initialOverflowCount: 2,
      maximumConversions: 2,
      remainingConversions: 0,
      selectedAtStateVersion: 2,
      expectedOverflowAfterSelectedConversion: 0,
    });

    const malformedReceipts: Array<(receipt: Record<string, unknown>) => void> =
      [
        (receipt) => {
          receipt.initialOverflowCount = Number.NaN;
        },
        (receipt) => {
          receipt.maximumConversions = -1;
        },
        (receipt) => {
          receipt.remainingConversions = 3;
        },
        (receipt) => {
          delete receipt.selectedAtStateVersion;
        },
        (receipt) => {
          receipt.expectedOverflowAfterSelectedConversion = Number.NaN;
        },
      ];
    for (const mutate of malformedReceipts) {
      const malformed = structuredClone(selectedSnapshot)!;
      mutate(hqOverflowReceipt(malformed)!);
      resetResidentPlanPortfolioMemory();
      restoreResidentPlanPortfolioMemorySnapshot(afterFirst, malformed);
      expect(() =>
        context.chooseSemanticRuntimeAction(afterFirst, {}),
      ).toThrowError("invalid_plan_identity");
    }
  });

  it("limits HQ-overflow conversion to the exact current overflow", () => {
    resetResidentPlanPortfolioMemory();
    const install = pacificaOverflowInstall(
      "install-pacifica",
      "pacifica",
      "r1",
    );
    const input = aiInput("corp", [install]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      pacificaCard("pacifica"),
      ...corpOverflowFillers(5),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    install.expiresAtStateVersion = input.playerView.stateVersion;
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
    });
    expect(
      hqOverflowReceipt(residentPlanPortfolioSnapshot(input)),
    ).toMatchObject({
      initialOverflowCount: 1,
      maximumConversions: 1,
      remainingConversions: 0,
      selectedAtStateVersion: 1,
      expectedOverflowAfterSelectedConversion: 0,
    });
  });

  it("keeps HQ-overflow installs out of a server reserved by an exact score parent", () => {
    resetResidentPlanPortfolioMemory();
    const installReserved = pacificaOverflowInstall(
      "a-install-pacifica-reserved",
      "pacifica",
      "r1",
    );
    const installAlternative = pacificaOverflowInstall(
      "b-install-pacifica-hq",
      "pacifica",
      "hq",
    );
    const installAgenda = legalAction(
      "install-tycho-remote-1",
      "corp",
      "install_card",
      "Install Tycho Extension in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "tycho",
        payload: {
          cardId: "tycho",
          sourceDefinitionId: 432,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const input = aiInput("corp", [
      installReserved,
      installAlternative,
      installAgenda,
    ]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 10;
    // This exercises ordinary server reservation, before the deckout window.
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.agendaPoints = 2;
    input.playerView.own.gripOrHq = [
      pacificaCard("pacifica"),
      visibleCard("tycho", "corp", "agenda", {
        definitionId: 432,
        title: "Tycho Extension",
        advancementRequirement: 4,
        agendaPoints: 4,
      }),
      ...corpOverflowFillers(4),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        visibleCard("remote-data-wall", "corp", "ice", {
          definitionId: 449,
          title: "Data Wall",
          rezCost: 1,
          strength: 0,
          subtypes: ["wall"],
          rezzed: true,
        }),
      ]),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installAlternative.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "corp.hand_and_agenda_management",
            "hq-overflow",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "corp.hand_and_agenda_management",
            "hq-overflow",
          ),
          dispositions: expect.arrayContaining([
            expect.objectContaining({
              actionId: installReserved.actionId,
              disposition: "explicitly_nonproductive",
              ownerModuleId: "corp.hand_and_agenda_management",
              evidenceCode:
                "corp_hq_overflow_install_rejected_reserved_score_server:r1",
            }),
          ]),
        },
      },
    });
    const overflow = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) =>
        instance.moduleId === "corp.hand_and_agenda_management" &&
        instance.dedupeKey === "resolve-hq-overflow:corp:0",
    );
    const expectOverflowOffers = (moduleState: unknown) => {
      const actionIds = (moduleState as
        | { signal?: { actionIds?: string[] } }
        | undefined
      )?.signal?.actionIds;
      expect(actionIds).toContain(installAlternative.actionId);
      expect(actionIds).not.toContain(installReserved.actionId);
    };
    expectOverflowOffers(overflow?.moduleState);
  });

  it("routes an economy campaign to a new remote instead of a reserved score server", () => {
    resetResidentPlanPortfolioMemory();
    const installReserved = legalAction(
      "install-bbs-reserved",
      "corp",
      "install_card",
      "Install BBS Whispering Campaign in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const installNewRemote = legalAction(
      "install-bbs-new-remote",
      "corp",
      "install_card",
      "Install BBS Whispering Campaign in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const installAgenda = legalAction(
      "install-tycho-remote-1",
      "corp",
      "install_card",
      "Install Tycho Extension in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "tycho",
        payload: {
          cardId: "tycho",
          sourceDefinitionId: 432,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const input = aiInput("corp", [
      installReserved,
      installNewRemote,
      installAgenda,
    ]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 10;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.agendaPoints = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("bbs-card", "corp", "asset", {
        definitionId: 521,
        title: "BBS Whispering Campaign",
      }),
      visibleCard("tycho", "corp", "agenda", {
        definitionId: 432,
        title: "Tycho Extension",
        advancementRequirement: 4,
        agendaPoints: 4,
      }),
      ...corpOverflowFillers(4),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        {
          ...quotedFixtureIce({
            instanceId: "remote-data-wall",
            definitionId: 449,
            title: "Data Wall",
            strength: 0,
            subtypes: ["wall"],
          }),
          rezCost: 1,
        },
      ]),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    bindSyntheticEconomyInstallationPrice(input, installReserved, 521, 0);
    bindSyntheticEconomyInstallationPrice(input, installNewRemote, 521, 0);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(selected).toMatchObject({
      type: "install_card",
      source: installNewRemote.source,
      payload: { serverId: "new_remote" },
    });
    expect(decision).toMatchObject({
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          selectedPlan: { moduleId: "corp.economy" },
          dispositions: expect.arrayContaining([
            expect.objectContaining({
              actionId: installReserved.actionId,
              disposition: "explicitly_nonproductive",
              ownerModuleId: "corp.hand_and_agenda_management",
            }),
          ]),
        },
      },
    });
  });

  it("does not create speculative agenda overflow or exploit unbound action capacity", () => {
    resetResidentPlanPortfolioMemory();
    const installPacifica = pacificaOverflowInstall(
      "install-pacifica",
      "pacifica",
      "r1",
    );
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const playOvertime = legalAction(
      "play-overtime",
      "corp",
      "play_operation",
      "Play Overtime Incentives",
      { credits: 4, clicks: 1 },
      {
        source: "overtime",
        visibility: "private_to_actor",
        payload: {
          cardId: "overtime",
          sourceDefinitionId: 509,
          gainActionsAmount: 2,
          actionCapacityTiming: "immediate",
          actionCapacityRestriction: "unrestricted",
          actionCapacityReliability: "guaranteed",
          actionCapacityExpiresAt: "side_turn_end",
          scoreConversionCapability: "gain_action_capacity",
          scoreConversionTiming: "immediate",
        },
      },
    );
    const input = aiInput("corp", [installPacifica, draw, credit, end]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 10;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = [
      pacificaCard("pacifica"),
      ...corpOverflowFillers(5),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;
    const context = liveContext();

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installPacifica.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
    });
    expect(
      hqOverflowReceipt(residentPlanPortfolioSnapshot(input)),
    ).toMatchObject({
      initialOverflowCount: 1,
      maximumConversions: 1,
      remainingConversions: 0,
      selectedAtStateVersion: 1,
      expectedOverflowAfterSelectedConversion: 0,
    });

    const supportDraw = structuredClone(input);
    supportDraw.playerView.stateVersion = 2;
    supportDraw.playerView.own.clicks = 2;
    supportDraw.playerView.own.gripOrHq =
      supportDraw.playerView.own.gripOrHq.filter(
        (card) => card.instanceId !== "pacifica",
      );
    Object.assign(supportDraw, {
      ownDeckSnapshot: {
        deckSnapshotId: "hq-overflow-reactivation-deck",
        side: "corp",
        cards: [{ cardId: 432, quantity: 3 }],
      },
    });
    supportDraw.legalActions = [
      structuredClone(draw),
      structuredClone(credit),
      structuredClone(end),
    ];
    for (const action of supportDraw.legalActions) {
      action.expiresAtStateVersion = supportDraw.playerView.stateVersion;
    }
    supportDraw.playerView.legalActions = supportDraw.legalActions;

    expect(context.chooseSemanticRuntimeAction(supportDraw, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      hqOverflowReceipt(residentPlanPortfolioSnapshot(supportDraw)),
    ).toMatchObject({
      remainingConversions: 0,
      selectedAtStateVersion: 1,
      expectedOverflowAfterSelectedConversion: 0,
    });

    // Counterfactual external draw: overflow accounting must still reject
    // unbound action capacity even though the AI no longer requests this draw.
    const afterSupportDraw = structuredClone(supportDraw);
    afterSupportDraw.playerView.stateVersion = 3;
    afterSupportDraw.playerView.own.clicks = 1;
    afterSupportDraw.playerView.own.gripOrHq.push(
      visibleCard("overtime", "corp", "operation", {
        definitionId: 509,
        title: "Overtime Incentives",
        cost: 4,
      }),
    );
    afterSupportDraw.legalActions = [
      structuredClone(playOvertime),
      structuredClone(credit),
      structuredClone(draw),
      structuredClone(end),
    ];
    for (const action of afterSupportDraw.legalActions) {
      action.expiresAtStateVersion = afterSupportDraw.playerView.stateVersion;
    }
    afterSupportDraw.playerView.legalActions = afterSupportDraw.legalActions;
    expect(
      buildActionSemanticCandidates(afterSupportDraw).find(
        (candidate) => candidate.actionId === playOvertime.actionId,
      ),
    ).toMatchObject({
      sourceCardInstanceId: "overtime",
      sourceDefinitionId: 509,
      economyProjection: {
        cardsConsumed: 1,
        netHandDelta: -1,
      },
    });

    expect(
      context.chooseSemanticRuntimeAction(afterSupportDraw, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      context.chooseSemanticRuntimeAction(afterSupportDraw, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      hqOverflowReceipt(residentPlanPortfolioSnapshot(afterSupportDraw)),
    ).toMatchObject({
      initialOverflowCount: 1,
      maximumConversions: 1,
      remainingConversions: 0,
      selectedAtStateVersion: 1,
      expectedOverflowAfterSelectedConversion: 0,
    });

    const noNewOverflow = structuredClone(afterSupportDraw);
    noNewOverflow.playerView.stateVersion = 4;
    noNewOverflow.playerView.own.gripOrHq =
      noNewOverflow.playerView.own.gripOrHq.filter(
        (card) => card.instanceId !== "overtime",
      );
    noNewOverflow.legalActions = [
      structuredClone(credit),
      structuredClone(draw),
      structuredClone(end),
    ];
    for (const action of noNewOverflow.legalActions) {
      action.expiresAtStateVersion = noNewOverflow.playerView.stateVersion;
    }
    noNewOverflow.playerView.legalActions = noNewOverflow.legalActions;
    expect(
      context.chooseSemanticRuntimeAction(noNewOverflow, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("keeps agendas, ICE, score conversions, new remotes and reserved score servers out of the HQ-overflow parent", () => {
    resetResidentPlanPortfolioMemory();
    const installExisting = pacificaOverflowInstall(
      "install-pacifica-existing",
      "pacifica",
      "r1",
    );
    const installNew = pacificaOverflowInstall(
      "install-pacifica-new",
      "pacifica",
      "new_remote",
    );
    const installAgenda = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install Executive Extraction",
      { credits: 0, clicks: 1 },
      {
        source: "agenda",
        payload: {
          cardId: "agenda",
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const teamRestructuring = legalAction(
      "play-team-restructuring",
      "corp",
      "play_operation",
      "Play Team Restructuring",
      { credits: 2, clicks: 1 },
      {
        source: "team-restructuring",
        payload: {
          cardId: "team-restructuring",
          sourceDefinitionId: 517,
          scoreConversionCapability: "place_advancement",
          scoreConversionTiming: "immediate",
          advancementCounterAmount: 1,
        },
      },
    );
    const installIceArchives = legalAction(
      "install-data-wall-archives",
      "corp",
      "install_card",
      "Install Data Wall in Archives",
      { credits: 1, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          serverId: "archives",
          placement: "ice",
        },
      },
    );
    const installIceRemote = legalAction(
      "install-data-wall-remote-1",
      "corp",
      "install_card",
      "Install Data Wall on Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          sourceDefinitionId: 449,
          serverId: "r1",
          placement: "ice",
          iceInstallBaseCost: 0,
          iceInstallAdditionalCost: 0,
          iceInstallReduction: 0,
          iceInstallTotalCost: 0,
          postInstallRezQuoteCardId: "data-wall",
          postInstallRezQuoteTargetServerId: "r1",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 1,
          postInstallRezQuoteFinalCredits: 1,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const input = aiInput("corp", [
      installExisting,
      installNew,
      installAgenda,
      teamRestructuring,
      installIceArchives,
      installIceRemote,
    ]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      pacificaCard("pacifica"),
      visibleCard("team-restructuring", "corp", "operation", {
        definitionId: 517,
        title: "Team Restructuring",
      }),
      visibleCard("data-wall", "corp", "ice", {
        definitionId: 449,
        title: "Data Wall",
        rezCost: 1,
        strength: 0,
        subtypes: ["wall"],
      }),
      visibleCard("agenda", "corp", "agenda", {
        definitionId: 413,
        title: "Executive Extraction",
        advancementRequirement: 3,
        agendaPoints: 2,
      }),
      ...corpOverflowFillers(3),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    input.playerView.opponent.rig = [
      visibleCard("runner-blink", "runner", "program", {
        definitionId: 219,
        strength: 5,
        subtypes: ["icebreaker", "random"],
      }),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    bindAuthoredFixedInstallRunQuotes(input);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const overflow = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) =>
        instance.moduleId === "corp.hand_and_agenda_management" &&
        instance.dedupeKey === "resolve-hq-overflow:corp:0",
    );
    expect(overflow).toBeUndefined();
    expect(decision).toMatchObject({
      actionId: installIceRemote.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          dispositions: expect.arrayContaining([
            expect.objectContaining({
              actionId: installExisting.actionId,
              disposition: "explicitly_nonproductive",
              ownerModuleId: "corp.hand_and_agenda_management",
              evidenceCode:
                "corp_hq_overflow_install_rejected_reserved_score_server:r1",
            }),
          ]),
        },
      },
    });
    const defense = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.moduleId === "corp.defend_servers",
    );
    const expectDefenseOffers = (moduleState: unknown) => {
      const signals = (moduleState as
        | { signals?: Array<{ actionId?: string; actionIds?: string[] }> }
        | undefined
      )?.signals;
      const actionIds = signals?.flatMap((signal) => [
        ...(signal.actionIds ?? []),
        ...(signal.actionId === undefined ? [] : [signal.actionId]),
      ]);
      expect(actionIds).toContain(installIceRemote.actionId);
      expect(actionIds).not.toContain(installIceArchives.actionId);
    };
    expectDefenseOffers(defense?.moduleState);
  });

  it("delegates an HQ-overflow ICE to global defense for server allocation", () => {
    resetResidentPlanPortfolioMemory();
    const installArchives = legalAction(
      "install-data-wall-archives",
      "corp",
      "install_card",
      "Install Data Wall in Archives",
      { credits: 0, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          sourceDefinitionId: 449,
          serverId: "archives",
          placement: "ice",
        },
      },
    );
    const installRemote = legalAction(
      "install-data-wall-remote-1",
      "corp",
      "install_card",
      "Install Data Wall on Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          sourceDefinitionId: 449,
          serverId: "r1",
          placement: "ice",
          iceInstallBaseCost: 0,
          iceInstallAdditionalCost: 0,
          iceInstallReduction: 0,
          iceInstallTotalCost: 0,
          postInstallRezQuoteCardId: "data-wall",
          postInstallRezQuoteTargetServerId: "r1",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 1,
          postInstallRezQuoteFinalCredits: 1,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const input = aiInput("corp", [installArchives, installRemote]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("data-wall", "corp", "ice", {
        definitionId: 449,
        title: "Data Wall",
        rezCost: 1,
        strength: 0,
        subtypes: ["wall"],
      }),
      ...corpOverflowFillers(5),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    input.playerView.opponent.rig = [
      visibleCard("runner-blink", "runner", "program", {
        definitionId: 219,
        strength: 5,
        subtypes: ["icebreaker", "random"],
      }),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    bindAuthoredFixedInstallRunQuotes(input);
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installRemote.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("converts a full agenda hand into meaningful central defense instead of drawing into discard", () => {
    resetResidentPlanPortfolioMemory();
    const stateVersion = 1;
    const installHqIce = legalAction(
      "install-data-wall-hq",
      "corp",
      "install_card",
      "Install Data Wall on HQ",
      { credits: 0, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          sourceDefinitionId: 449,
          serverId: "hq",
          placement: "ice",
          iceInstallBaseCost: 0,
          iceInstallAdditionalCost: 0,
          iceInstallReduction: 0,
          iceInstallTotalCost: 0,
          postInstallRezQuoteCardId: "data-wall",
          postInstallRezQuoteTargetServerId: "hq",
          postInstallRezQuoteProjectedServerId: "hq",
          postInstallRezQuoteExpiresAtStateVersion: stateVersion,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 1,
          postInstallRezQuoteFinalCredits: 1,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const draw = legalAction(
      "draw",
      "corp",
      "draw_card",
      "Draw a card",
      { credits: 0, clicks: 1 },
      { source: "basic_action" },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [draw, credit, installHqIce]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 5;
    input.playerView.own.maxHandSize = 5;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda", "corp", "agenda", {
        definitionId: 413,
        title: "Executive Extraction",
        advancementRequirement: 3,
        agendaPoints: 2,
      }),
      visibleCard("data-wall", "corp", "ice", {
        definitionId: 449,
        title: "Data Wall",
        rezCost: 1,
        strength: 0,
        subtypes: ["wall"],
      }),
      ...corpOverflowFillers(3),
    ];
    input.playerView.servers = [
      // HQ must actually need protection: another identical ETR outside an
      // already unbreakable wall does not establish defensive progress.
      server("hq"),
      server("rd", [
        visibleCard("rd-data-wall", "corp", "ice", {
          definitionId: 449,
          title: "Data Wall",
          rezCost: 1,
          strength: 0,
          subtypes: ["wall"],
          rezzed: true,
        }),
      ]),
      server("archives"),
    ];
    input.playerView.opponent.rig = [];
    input.playerView.corpCentralAccessQuotes = ["hq", "rd"].map((serverId) => ({
      serverId: serverId as "hq" | "rd",
      stateVersion,
      complete: true as const,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    }));
    input.playerView.specialZones = {
      setAside: [],
      removedFromGame: [],
      setAsideCount: 0,
      removedFromGameCount: 0,
    };
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "agenda-capacity-defense-conversion",
      side: "corp",
      cards: [
        { cardId: 413, quantity: 1 },
        { cardId: 449, quantity: 3 },
        { cardId: 496, quantity: 23 },
      ],
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    bindAuthoredFixedInstallRunQuotes(input);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installHqIce.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(input.playerView.own.gripOrHq).toHaveLength(
      input.playerView.own.maxHandSize,
    );
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.defend_servers" },
      route: {
        actionId: installHqIce.actionId,
        actionType: "install_card",
        stateVersion,
      },
    });
  });

  it("keeps a full agenda hand out of discard when no urgent defense need exists", () => {
    resetResidentPlanPortfolioMemory();
    const stateVersion = 1;
    const installHqIce = legalAction(
      "install-data-wall-hq",
      "corp",
      "install_card",
      "Install Data Wall on HQ",
      { credits: 1, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          sourceDefinitionId: 449,
          serverId: "hq",
          placement: "ice",
          iceInstallBaseCost: 1,
          iceInstallAdditionalCost: 0,
          iceInstallReduction: 0,
          iceInstallTotalCost: 1,
          postInstallRezQuoteCardId: "data-wall",
          postInstallRezQuoteTargetServerId: "hq",
          postInstallRezQuoteProjectedServerId: "hq",
          postInstallRezQuoteExpiresAtStateVersion: stateVersion,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 1,
          postInstallRezQuoteFinalCredits: 1,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const draw = legalAction(
      "draw",
      "corp",
      "draw_card",
      "Draw a card",
      { credits: 0, clicks: 1 },
      { source: "basic_action" },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [draw, credit, installHqIce]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 5;
    input.playerView.own.maxHandSize = 5;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda", "corp", "agenda", {
        definitionId: 413,
        title: "Executive Extraction",
        advancementRequirement: 3,
        agendaPoints: 2,
      }),
      visibleCard("data-wall", "corp", "ice", {
        definitionId: 449,
        title: "Data Wall",
        rezCost: 1,
        strength: 0,
        subtypes: ["wall"],
      }),
      ...corpOverflowFillers(3),
    ];
    input.playerView.servers = [
      server("hq", [
        visibleCard("hq-data-wall", "corp", "ice", {
          definitionId: 449,
          title: "Data Wall",
          rezCost: 1,
          strength: 0,
          subtypes: ["wall"],
          rezzed: true,
        }),
      ]),
      server("rd", [
        visibleCard("rd-data-wall", "corp", "ice", {
          definitionId: 449,
          title: "Data Wall",
          rezCost: 1,
          strength: 0,
          subtypes: ["wall"],
          rezzed: true,
        }),
      ]),
      server("archives"),
    ];
    input.playerView.opponent.rig = [];
    input.playerView.corpCentralAccessQuotes = ["hq", "rd"].map((serverId) => ({
      serverId: serverId as "hq" | "rd",
      stateVersion,
      complete: true as const,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    }));
    input.playerView.specialZones = {
      setAside: [],
      removedFromGame: [],
      setAsideCount: 0,
      removedFromGameCount: 0,
    };
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "agenda-capacity-defense-conversion",
      side: "corp",
      cards: [
        { cardId: 413, quantity: 1 },
        { cardId: 449, quantity: 3 },
        { cardId: 496, quantity: 23 },
      ],
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision.actionId).not.toBe(draw.actionId);
    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:corp_non_strategic_residual_capacity_use",
    );
  });

  it("does not claim a blocked Corp upgrade placement as an executable hand-plan route", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-rio-hq",
      "corp",
      "install_card",
      "Install Rio de Janeiro City Grid in HQ",
      { credits: 0, clicks: 1 },
      {
        source: "rio-card",
        payload: {
          cardId: "rio-card",
          serverId: "hq",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 10 } },
    );
    const input = aiInput("corp", [install, credit]);
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("rio-card", "corp", "upgrade", {
        definitionId: 579,
        title: "Rio de Janeiro City Grid",
      }),
    ];
    input.playerView.servers = [server("hq")];

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("does not let a generic economy hint self-justify an unbound score-support rez", () => {
    resetResidentPlanPortfolioMemory();
    const rez = legalAction(
      "rez-vapor",
      "corp",
      "rez_card",
      "Rez Vapor Ops",
      { credits: 0, clicks: 0 },
      {
        source: "vapor-card",
        payload: { cardId: "vapor-card", serverId: "r1" },
      },
    );
    const input = aiInput("corp", [rez]);
    input.playerView.own.credits = 10;
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("vapor-card", "corp", "asset", {
            definitionId: 559,
            title: "Vapor Ops",
            rezzed: false,
          }),
        ],
      ),
    ];

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("keeps a hint-only rez out of an open reserve funding route", () => {
    resetResidentPlanPortfolioMemory();
    const rez = legalAction(
      "rez-vapor",
      "corp",
      "rez_card",
      "Rez Vapor Ops",
      { credits: 0, clicks: 0 },
      {
        source: "vapor-card",
        payload: { cardId: "vapor-card", serverId: "r1" },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      {
        source: "basic_action",
        payload: { gainCreditsAmount: 1 },
      },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [rez, credit]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 4;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("vapor-card", "corp", "asset", {
            definitionId: 559,
            title: "Vapor Ops",
            rezzed: false,
          }),
        ],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("owns an assessed finite economy campaign from visible card state", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-bbs",
      "corp",
      "install_card",
      "Install BBS Whispering Campaign in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const input = aiInput("corp", [install]);
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("bbs-card", "corp", "asset", {
        definitionId: 521,
        title: "BBS Whispering Campaign",
      }),
    ];
    input.playerView.servers = [server("r1")];
    bindSyntheticEconomyInstallationPrice(input, install, 521, 0);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(selected).toMatchObject({
      type: "install_card",
      source: install.source,
      payload: { serverId: "r1" },
    });
    expect(decision).toMatchObject({
      decisionDebug: {
        planFirstDecision: { selectedPlan: { moduleId: "corp.economy" } },
      },
      fallbackUsed: false,
    });
  });

  it("blocks a Vapor Ops install that has no admitted economy campaign", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-vapor",
      "corp",
      "install_card",
      "Install Vapor Ops in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "vapor-card",
        payload: {
          cardId: "vapor-card",
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [install, credit]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 4;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.gripOrHq = [
      visibleCard("vapor-card", "corp", "asset", {
        definitionId: 559,
        title: "Vapor Ops",
      }),
    ];
    input.playerView.servers = [server("r1")];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("installs a quoted Vapor Ops counter bank from HQ overflow into a secure existing remote through the score plan", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-vapor-secure-remote",
      "corp",
      "install_card",
      "Install Vapor Ops in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "vapor-card",
        payload: {
          cardId: "vapor-card",
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const dataWall = planningCardFactsByDefinitionId(450);
    if (!dataWall || dataWall.type !== "ice") {
      throw new Error("Missing Data Wall test definition.");
    }
    const dataWallStrength = dataWall.strength ?? 0;
    const input = aiInput("corp", [install, credit]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 4;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.gripOrHq = [
      visibleCard("vapor-card", "corp", "asset", {
        definitionId: 559,
        title: "Vapor Ops",
        counterBankPreparationQuote: {
          schemaVersion: CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
          context: "corp_counter_bank_preparation",
          sourceCardId: "vapor-card",
          expiresAtStateVersion: input.playerView.stateVersion,
          location: { kind: "corp_hq" },
          advancementCounters: 0,
          advanceableBeforeRez: true,
          activatedAbilitiesRequireRez: true,
          cashout: {
            advancementCounterCost: 1,
            creditGain: 1,
            actionCost: 0,
          },
          transfer: {
            actionCost: 1,
            minimumSourceCounters: 1,
            source: "source_card",
            target: "chosen_installed_advanceable_card",
            maximum: "all",
          },
        },
      }),
      ...corpOverflowFillers(5),
    ];
    input.playerView.servers = [
      server("r1", [
        visibleCard("data-wall", "corp", "ice", {
          definitionId: dataWall.id,
          title: dataWall.title,
          subtypes: dataWall.subtypes.slice(),
          strength: dataWallStrength,
          rezzed: true,
          effectiveRunQuote: {
            iceInstanceId: "data-wall",
            iceDefinitionId: dataWall.id,
            effectiveStrength: dataWallStrength,
            subroutines: dataWall.subroutines?.slice() ?? [],
          },
        }),
      ]),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "vapor-ops-score-bank-runtime-test",
      side: "corp",
      cards: [{ cardId: 588, quantity: 3 }],
    });

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
  });

  it("preserves a reserved counter bank by choosing the cross-remote same-turn conversion", () => {
    resetResidentPlanPortfolioMemory();
    const advance = legalAction(
      "advance-vapor",
      "corp",
      "advance_card",
      "Advance Vapor Ops",
      { credits: 1, clicks: 1 },
      {
        source: "vapor-card",
        payload: { cardId: "vapor-card" },
      },
    );
    const transfer = legalAction(
      "transfer-vapor",
      "corp",
      "activated_card_ability",
      "Move advancement counters from Vapor Ops",
      { credits: 0, clicks: 1 },
      {
        source: "vapor-card",
        payload: {
          cardId: "vapor-card",
          scoreConversionCapability: "move_advancement",
          scoreConversionAdvancementMaximum: "all",
          scoreConversionSourceMode: "source_card",
          scoreConversionTargetMode: "chosen_installed_advanceable_card",
          scoreConversionTiming: "immediate",
        },
      },
    );
    const installCrossRemote = legalAction(
      "install-zurich-new-remote",
      "corp",
      "install_card",
      "Install Project Zurich in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: "zurich-card",
        payload: {
          cardId: "zurich-card",
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const installReplacingBank = legalAction(
      "replace-vapor-with-zurich",
      "corp",
      "install_card",
      "Install Project Zurich in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "zurich-card",
        payload: {
          cardId: "zurich-card",
          serverId: "r1",
          placement: "root",
          rootReplacement: "asset_to_agenda",
          replacedRootCardType: "asset",
        },
      },
    );
    const dataWall = planningCardFactsByDefinitionId(450);
    if (!dataWall || dataWall.type !== "ice") {
      throw new Error("Missing Data Wall test definition.");
    }
    const dataWallStrength = dataWall.strength ?? 0;
    const input = aiInput("corp", [
      advance,
      transfer,
      installCrossRemote,
      installReplacingBank,
    ]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 9;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.gripOrHq = [
      visibleCard("zurich-card", "corp", "agenda", {
        definitionId: 66,
        title: "Project Zurich",
        agendaPoints: 2,
        advancementRequirement: 3,
      }),
    ];
    input.playerView.servers = [
      server(
        "r1",
        [
          visibleCard("data-wall", "corp", "ice", {
            definitionId: dataWall.id,
            title: dataWall.title,
            subtypes: dataWall.subtypes.slice(),
            strength: dataWallStrength,
            rezzed: true,
            effectiveRunQuote: {
              iceInstanceId: "data-wall",
              iceDefinitionId: dataWall.id,
              effectiveStrength: dataWallStrength,
              subroutines: dataWall.subroutines?.slice() ?? [],
            },
          }),
        ],
        [
          visibleCard("vapor-card", "corp", "asset", {
            definitionId: 559,
            title: "Vapor Ops",
            rezzed: true,
            advancementCounters: 2,
            counterBankPreparationQuote: {
              schemaVersion: CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
              context: "corp_counter_bank_preparation",
              sourceCardId: "vapor-card",
              expiresAtStateVersion: input.playerView.stateVersion,
              location: { kind: "installed_root", serverId: "r1" },
              advancementCounters: 2,
              advanceableBeforeRez: true,
              activatedAbilitiesRequireRez: true,
              cashout: {
                advancementCounterCost: 1,
                creditGain: 1,
                actionCost: 0,
              },
              transfer: {
                actionCost: 1,
                minimumSourceCounters: 1,
                source: "source_card",
                target: "chosen_installed_advanceable_card",
                maximum: "all",
              },
            },
          }),
        ],
      ),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "counter-bank-replacement-runtime-test",
      side: "corp",
      cards: [{ cardId: 66, quantity: 2 }],
    });

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installCrossRemote.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
  });

  it("keeps the Counter Shell Team-to-Falsified line under the exact score owner", () => {
    resetResidentPlanPortfolioMemory();
    const agenda = visibleCard("venice-card", "corp", "agenda", {
      definitionId: 65,
      title: "Project Venice",
      agendaPoints: 2,
      advancementRequirement: 4,
    });
    const team = visibleCard("team-card", "corp", "operation", {
      definitionId: 517,
      title: "Team Restructuring",
      playCost: { kind: "fixed", credits: 1 },
    });
    const falsified = visibleCard("falsified-card", "corp", "operation", {
      definitionId: 503,
      title: "Falsified-Transactions Expert",
      playCost: { kind: "fixed", credits: 0 },
    });
    const installAgenda = legalAction(
      "install-venice-new-remote",
      "corp",
      "install_card",
      "Install Project Venice in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: agenda.instanceId,
        payload: {
          cardId: agenda.instanceId,
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const playTeam = legalAction(
      "play-team-restructuring",
      "corp",
      "play_operation",
      "Play Team Restructuring",
      { credits: 1, clicks: 1 },
      {
        source: team.instanceId,
        payload: {
          cardId: team.instanceId,
          sourceDefinitionId: 517,
          scoreConversionCapability: "place_advancement",
          scoreConversionAdvancementAmount: 2,
          scoreConversionAdvancementMode: "up_to_distinct_targets_one_each",
          scoreConversionTargetMode: "installed_advanceable_cards",
          scoreConversionTiming: "immediate",
        },
      },
    );
    const playFalsified = legalAction(
      "play-falsified-transactions",
      "corp",
      "play_operation",
      "Play Falsified-Transactions Expert",
      { credits: 0, clicks: 1 },
      {
        source: falsified.instanceId,
        payload: {
          cardId: falsified.instanceId,
          sourceDefinitionId: 503,
          scoreConversionCapability: "move_advancement",
          scoreConversionAdvancementMaximum: 3,
          scoreConversionSourceMode: "chosen_card",
          scoreConversionTargetMode: "chosen_installed_advanceable_card",
          scoreConversionTiming: "immediate",
        },
      },
    );
    const input = aiInput("corp", [installAgenda, playTeam, playFalsified]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 1;
    input.playerView.own.gripOrHq = [agenda, team, falsified];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [],
        [
          visibleCard("virus-test-site", "corp", "asset", {
            definitionId: 560,
            title: "Virus Test Site",
            advancementCounters: 2,
          }),
        ],
      ),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "counter-shell-team-falsified-runtime-test",
      side: "corp",
      cards: [{ cardId: 65, quantity: 2 }],
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: installAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.score_agenda",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "corp.score_agenda",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "corp.score_agenda",
          ),
          route: { actionId: installAgenda.actionId },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:install_score_agenda",
        "plan_assessment_evidence:corp_same_turn_score_conversion:install_score_target",
      ]),
    );
  });

  it("routes an exact Night Shift conversion through Corp economy instead of generic development", () => {
    const nightShift = legalAction(
      "night-shift",
      "corp",
      "play_operation",
      "Play Night Shift",
      { credits: 0, clicks: 1 },
      {
        source: "night-shift-card",
        payload: {
          cardId: "night-shift-card",
          gainCreditsAmount: 2,
          drawCardsAmount: 1,
        },
      },
    );
    const bbsPayout = legalAction(
      "bbs-payout",
      "corp",
      "activated_card_ability",
      "Take 2 credits from BBS Whispering Campaign",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          gainCreditsAmount: 2,
        },
      },
    );
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );

    resetResidentPlanPortfolioMemory();
    const fullHand = aiInput("corp", [nightShift, bbsPayout, draw]);
    fullHand.playerView.own.credits = 10;
    fullHand.playerView.own.stackOrRdCount = 12;
    fullHand.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, index) =>
      visibleCard(
        index === 0 ? "night-shift-card" : `full-hand-${index}`,
        "corp",
        "operation",
        {
          definitionId: index === 0 ? 507 : 496,
        },
      ),
    );
    fullHand.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("bbs-card", "corp", "asset", {
            definitionId: 521,
            title: "BBS Whispering Campaign",
            rezzed: true,
            counters: { bit: 14 },
          }),
        ],
      ),
    ];
    expect(
      buildActionSemanticCandidates(fullHand).find(
        (candidate) => candidate.actionId === "night-shift",
      ),
    ).toMatchObject({
      semanticActionType: "economy.gain_credit",
      economyProjection: {
        cardsDrawn: 1,
        cardsConsumed: 1,
        netHandDelta: 0,
        netLiquidCreditGain: 2,
      },
    });
    expect(
      liveContext().chooseSemanticRuntimeAction(fullHand, {}),
    ).toMatchObject({
      actionId: "night-shift",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    const overflow = aiInput("corp", [
      nightShift,
      bbsPayout,
      credit,
      draw,
      end,
    ]);
    overflow.playerView.own.clicks = 2;
    overflow.playerView.own.credits = 11;
    overflow.playerView.own.stackOrRdCount = 12;
    overflow.playerView.own.gripOrHq = Array.from({ length: 6 }, (_, index) =>
      visibleCard(
        index === 0 ? "night-shift-card" : `overflow-card-${index}`,
        "corp",
        "operation",
        {
          definitionId: index === 0 ? 507 : 496,
        },
      ),
    );
    overflow.playerView.servers = fullHand.playerView.servers;
    expect(
      liveContext().chooseSemanticRuntimeAction(overflow, {}),
    ).toMatchObject({
      actionId: "night-shift",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    const drawBound = aiInput("corp", [nightShift, draw]);
    drawBound.playerView.own.credits = 10;
    drawBound.playerView.own.stackOrRdCount = 12;
    drawBound.playerView.own.gripOrHq = [
      visibleCard("night-shift-card", "corp", "operation", {
        definitionId: 507,
      }),
    ];
    expect(
      liveContext().chooseSemanticRuntimeAction(drawBound, {}),
    ).toMatchObject({
      actionId: "night-shift",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    const shortDeckHorizon = aiInput("corp", [nightShift, credit, draw, end]);
    shortDeckHorizon.playerView.own.clicks = 3;
    shortDeckHorizon.playerView.own.credits = 1;
    shortDeckHorizon.playerView.own.stackOrRdCount = 3;
    shortDeckHorizon.playerView.own.gripOrHq = [
      visibleCard("night-shift-card", "corp", "operation", {
        definitionId: 507,
      }),
    ];
    expect(
      liveContext().chooseSemanticRuntimeAction(shortDeckHorizon, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          dispositions: expect.arrayContaining([
            expect.objectContaining({
              actionId: "night-shift",
              disposition: "explicitly_nonproductive",
              ownerModuleId: "corp.economy",
              evidenceCode:
                "corp_voluntary_draw_blocked_deckout_horizon:remaining_after:2",
            }),
          ]),
        },
      },
    });
  });

  it("prepares the one-credit Accounts Receivable threshold and revalidates exact operations", () => {
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    const accountsCard = visibleCard("accounts-card", "corp", "operation", {
      definitionId: 493,
    });

    resetResidentPlanPortfolioMemory();
    const threshold = aiInput("corp", [credit, draw]);
    threshold.playerView.own.clicks = 2;
    threshold.playerView.own.credits = 4;
    threshold.playerView.own.stackOrRdCount = 12;
    threshold.playerView.own.gripOrHq = [accountsCard];
    expect(
      liveContext().chooseSemanticRuntimeAction(threshold, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      evidence: expect.arrayContaining([
        "plan_assessment_evidence:corp_reviewed_operation_one_credit_threshold:493",
      ]),
    });

    const accounts = legalAction(
      "accounts",
      "corp",
      "play_operation",
      "Play Accounts Receivable",
      { credits: 5, clicks: 1 },
      {
        source: "accounts-card",
        payload: {
          cardId: "accounts-card",
          gainCreditsAmount: 9,
        },
      },
    );
    const efficiency = legalAction(
      "efficiency",
      "corp",
      "play_operation",
      "Play Efficiency Experts",
      { credits: 0, clicks: 1 },
      {
        source: "efficiency-card",
        payload: {
          cardId: "efficiency-card",
          gainCreditsAmount: 3,
        },
      },
    );
    resetResidentPlanPortfolioMemory();
    const ready = aiInput("corp", [accounts, efficiency, credit, draw]);
    ready.playerView.own.clicks = 1;
    ready.playerView.own.credits = 5;
    ready.playerView.own.stackOrRdCount = 12;
    ready.playerView.own.gripOrHq = [
      accountsCard,
      visibleCard("efficiency-card", "corp", "operation", {
        definitionId: 502,
      }),
    ];
    expect(liveContext().chooseSemanticRuntimeAction(ready, {})).toMatchObject({
      actionId: "accounts",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    const efficiencyOnly = aiInput("corp", [efficiency, credit, draw]);
    efficiencyOnly.playerView.own.clicks = 1;
    efficiencyOnly.playerView.own.credits = 0;
    efficiencyOnly.playerView.own.stackOrRdCount = 12;
    efficiencyOnly.playerView.own.gripOrHq = [
      visibleCard("efficiency-card", "corp", "operation", {
        definitionId: 502,
      }),
    ];
    expect(
      liveContext().chooseSemanticRuntimeAction(efficiencyOnly, {}),
    ).toMatchObject({
      actionId: "efficiency",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    const fetalInstall = legalAction(
      "install-fetal-ai",
      "corp",
      "install_card",
      "Install Fetal AI",
      { credits: 0, clicks: 1 },
      {
        source: "fetal-ai",
        payload: {
          cardId: "fetal-ai",
          serverId: "new_remote",
          placement: "root",
          agendaInstallScoreHorizonQuoteSchemaVersion:
            "corp-agenda-install-score-horizon-quote-v1",
          agendaInstallScoreHorizonQuoteCardId: "fetal-ai",
          agendaInstallScoreHorizonQuoteTargetServerId: "new_remote",
          agendaInstallScoreHorizonQuoteExpiresAtStateVersion: 1,
          agendaInstallScoreHorizonQuoteAdvancementRequirement: 5,
          agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 1,
          agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 4,
          agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
          agendaInstallScoreHorizonQuoteComplete: false,
          agendaInstallScoreHorizonQuoteReason:
            "not_completable_by_next_corp_turn",
        },
      },
    );
    resetResidentPlanPortfolioMemory();
    const blockedFiveAdvance = aiInput("corp", [
      fetalInstall,
      efficiency,
      credit,
      draw,
    ]);
    blockedFiveAdvance.playerView.own.clicks = 2;
    blockedFiveAdvance.playerView.own.credits = 5;
    blockedFiveAdvance.playerView.own.stackOrRdCount = 12;
    blockedFiveAdvance.playerView.own.gripOrHq = [
      visibleCard("fetal-ai", "corp", "agenda", {
        definitionId: 62,
        advancementRequirement: 5,
        agendaPoints: 3,
      }),
      visibleCard("efficiency-card", "corp", "operation", {
        definitionId: 502,
      }),
    ];
    expect(
      liveContext().chooseSemanticRuntimeAction(blockedFiveAdvance, {}),
    ).toMatchObject({
      actionId: "efficiency",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("does not recreate a blind agenda search across repeated decisions or turns", () => {
    resetResidentPlanPortfolioMemory();
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [draw, credit, end]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 5;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, index) =>
      visibleCard(`full-hand-${index}`, "corp", "operation", {
        definitionId: 496,
      }),
    );
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "score-material-observation-deck",
        side: "corp",
        cards: [{ cardId: 432, quantity: 3 }],
      },
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = 1;
    }
    input.playerView.legalActions = input.legalActions;
    const context = liveContext();

    const firstDecision = context.chooseSemanticRuntimeAction(input, {});
    expect(firstDecision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
    });
    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolioContainsGeneralScoreMaterial(portfolio)).toBe(false);

    const afterDraw = structuredClone(input);
    afterDraw.playerView.stateVersion = 2;
    afterDraw.playerView.own.clicks = 1;
    afterDraw.playerView.own.gripOrHq.push(
      visibleCard("observed-non-agenda", "corp", "operation", {
        definitionId: 496,
      }),
    );
    for (const action of afterDraw.legalActions) {
      action.expiresAtStateVersion = 2;
    }
    afterDraw.playerView.legalActions = afterDraw.legalActions;
    expect(context.chooseSemanticRuntimeAction(afterDraw, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    const nextTurn = structuredClone(input);
    nextTurn.playerView.stateVersion = 3;
    nextTurn.playerView.turnSerial = 1;
    for (const action of nextTurn.legalActions) {
      action.expiresAtStateVersion = 3;
    }
    nextTurn.playerView.legalActions = nextTurn.legalActions;
    bindSyntheticAgendaInstallQuotes(nextTurn, { refreshExisting: true });
    expect(context.chooseSemanticRuntimeAction(nextTurn, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
    });
  });

  it("uses the finite transitional Corp liquidity plan only for exact Basic Credit", () => {
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );

    resetResidentPlanPortfolioMemory();
    const belowCap = aiInput("corp", [credit, end]);
    belowCap.playerView.own.clicks = 3;
    belowCap.playerView.own.credits = 5;
    for (const action of belowCap.legalActions) {
      action.expiresAtStateVersion = belowCap.playerView.stateVersion;
    }
    belowCap.playerView.legalActions = belowCap.legalActions;
    expect(
      liveContext().chooseSemanticRuntimeAction(belowCap, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expectSelectedCorpDevelopLiquidity(residentPlanPortfolioSnapshot(belowCap));

    const laterTurn = structuredClone(belowCap);
    laterTurn.playerView.stateVersion = 2;
    laterTurn.playerView.turnSerial = 1;
    laterTurn.playerView.own.credits = 8;
    for (const action of laterTurn.legalActions) {
      action.expiresAtStateVersion = 2;
    }
    laterTurn.playerView.legalActions = laterTurn.legalActions;
    expect(
      liveContext().chooseSemanticRuntimeAction(laterTurn, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expectSelectedCorpDevelopLiquidity(residentPlanPortfolioSnapshot(laterTurn));
  });

  it("does not synthesize a defense-funding child for legacy central rez reserve", () => {
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [credit, end]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda", "corp", "agenda", {
        definitionId: 401,
        advancementRequirement: 3,
        agendaPoints: 1,
      }),
      ...Array.from({ length: 5 }, (_, index) =>
        visibleCard(`operation-${index}`, "corp", "operation", {
          definitionId: 496,
        }),
      ),
    ];
    input.playerView.servers = [
      server("hq", [
        visibleCard("cinderella", "corp", "ice", {
          definitionId: 440,
          rezzed: false,
          rezCost: 8,
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "cinderella",
            targetServerId: "hq",
            projectedServerId: "hq",
            expiresAtStateVersion: 1,
            complete: true,
            costKind: "fixed",
            baseCredits: 8,
            finalCredits: 8,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          },
        }),
      ]),
      server("rd"),
      server("archives"),
    ];

    resetResidentPlanPortfolioMemory();
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      JSON.stringify(residentPlanPortfolioSnapshot(input) ?? {}),
    ).not.toContain("corp_defense_reserve_funding_required:hq");
    expect(corpHasParentFunding(residentPlanPortfolioSnapshot(input))).toBe(false);

    resetResidentPlanPortfolioMemory();
    const reachableFunding = structuredClone(input);
    reachableFunding.playerView.own.credits = 7;
    expect(
      liveContext().chooseSemanticRuntimeAction(reachableFunding, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      JSON.stringify(residentPlanPortfolioSnapshot(reachableFunding) ?? {}),
    ).not.toContain("corp_defense_reserve_funding_required:hq");
    expect(corpHasParentFunding(residentPlanPortfolioSnapshot(reachableFunding))).toBe(false);
  });

  it("persists one effect-targeted score-protection draw attempt while keeping same-state retries deterministic", () => {
    resetResidentPlanPortfolioMemory();
    const draw = legalAction(
      "draw",
      "corp",
      "draw_card",
      "Draw a card",
      { credits: 0, clicks: 1 },
      { payload: { drawCardsAmount: 1 } },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const end = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const agendaInstall = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install agenda in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "agenda-card",
        payload: {
          cardId: "agenda-card",
          sourceDefinitionId: 432,
          placement: "root",
          serverId: "r1",
        },
      },
    );
    const hunterInstall = legalAction(
      "install-hunter",
      "corp",
      "install_card",
      "Install Hunter in Remote 1",
      { credits: 1, clicks: 1 },
      {
        source: "hunter",
        payload: {
          cardId: "hunter",
          sourceDefinitionId: 461,
          placement: "ice",
          serverId: "r1",
          iceInstallBaseCost: 1,
          iceInstallAdditionalCost: 0,
          iceInstallReduction: 0,
          iceInstallTotalCost: 1,
          postInstallRezQuoteCardId: "hunter",
          postInstallRezQuoteTargetServerId: "r1",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: 10,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 2,
          postInstallRezQuoteFinalCredits: 2,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const input = aiInput("corp", [
      draw,
      credit,
      agendaInstall,
      hunterInstall,
      end,
    ]);
    input.decisionId = "resident-defense-draw:10:corp";
    input.playerView.stateVersion = 10;
    input.playerView.turnSerial = 4;
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 13;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.maxHandSize = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda-card", "corp", "agenda", {
        definitionId: 432,
        advancementRequirement: 4,
        agendaPoints: 4,
      }),
      visibleCard("hunter", "corp", "ice", {
        definitionId: 461,
        rezCost: 2,
        strength: 5,
        subtypes: ["sentry", "bloodhound"],
      }),
      ...Array.from({ length: 3 }, (_, index) =>
        visibleCard(`filler-${index}`, "corp", "operation", {
          definitionId: 496,
        }),
      ),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        visibleCard("existing-remote-ice", "corp", "ice", {
          definitionId: 449,
          rezCost: 1,
          strength: 0,
          subtypes: ["wall"],
          rezzed: true,
        }),
      ]),
    ];
    input.playerView.opponent.rig = [
      visibleCard("runner-blink", "runner", "program", {
        definitionId: 219,
        subtypes: ["icebreaker", "random"],
        rulesText:
          "0 credits: Roll a die. On a 4, 5, or 6, break ice subroutine; otherwise, suffer that much Net damage.\nUse this ability only once on each subroutine during each encounter with a piece of ice.",
        strength: 5,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "resident-defense-draw-deck",
        side: "corp",
        cards: [
          { cardId: 449, quantity: 2 },
          { cardId: 461, quantity: 1 },
        ],
      },
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = 10;
    }
    input.eventTail = [
      {
        eventId: 10,
        type: "mandatory_draw",
        stateVersionBefore: 8,
        stateVersionAfter: 9,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "corp",
          actionType: "mandatory_draw",
          label: "Mandatory draw",
        },
      },
    ];
    bindAuthoredFixedInstallRunQuotes(input, [449, 461]);
    const context = liveContext();

    const firstDecision = context.chooseSemanticRuntimeAction(input, {});
    const firstPortfolio = residentPlanPortfolioSnapshot(input);
    const expectDrawReceipt = (portfolio: typeof firstPortfolio) =>
      expect(portfolio?.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )).toMatchObject({
        moduleId: "corp.defend_servers",
        moduleState: {
          kind: "defense",
          signals: expect.arrayContaining([expect.objectContaining({
            kind: "score_protection_draw",
            phase: "draw_for_ice",
            actionId: draw.actionId,
            drawAttemptState: expect.objectContaining({ remainingAttempts: 0, selectedAtStateVersion: 10 }),
          })]),
        },
      });
    expectDrawReceipt(firstPortfolio);
    expect(JSON.stringify(firstPortfolio)).toContain(
      '"runnerAccessSuccessProbability":{"numerator":1,"denominator":2}',
    );
    expect(JSON.stringify(firstPortfolio)).not.toContain("sourceDefinitionIds");
    expect(JSON.stringify(firstPortfolio)).not.toContain(
      '"kind":"score_protection_install"',
    );
    expect(firstDecision).toMatchObject({
      actionId: "draw",
      reasonCode: "plan_first.corp.defend_servers",
    });
    const selectedSnapshot = firstPortfolio;

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "draw",
      reasonCode: "plan_first.corp.defend_servers",
    });

    const afterDraw = structuredClone(input);
    afterDraw.playerView.stateVersion = 11;
    afterDraw.playerView.own.clicks = 1;
    afterDraw.legalActions = [structuredClone(credit), structuredClone(end)];
    for (const action of afterDraw.legalActions) {
      action.expiresAtStateVersion = 11;
    }
    afterDraw.playerView.legalActions = afterDraw.legalActions;
    afterDraw.playerView.own.gripOrHq.push(
      visibleCard("drawn-filler", "corp", "operation", {
        definitionId: 496,
      }),
    );
    expect(context.chooseSemanticRuntimeAction(afterDraw, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    restoreResidentPlanPortfolioMemorySnapshot(afterDraw, selectedSnapshot);
    expect(context.chooseSemanticRuntimeAction(afterDraw, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    restoreResidentPlanPortfolioMemorySnapshot(afterDraw, selectedSnapshot);
    const nextTurn = structuredClone(input);
    nextTurn.playerView.stateVersion = 12;
    nextTurn.playerView.turnSerial = 5;
    for (const action of nextTurn.legalActions) {
      action.expiresAtStateVersion = 12;
      if (action.actionId === hunterInstall.actionId && action.payload) {
        action.payload.postInstallRezQuoteExpiresAtStateVersion = 12;
      }
    }
    nextTurn.playerView.legalActions = nextTurn.legalActions;
    bindSyntheticAgendaInstallQuotes(nextTurn, { refreshExisting: true });
    bindAuthoredFixedInstallRunQuotes(nextTurn, [449, 461]);
    expect(context.chooseSemanticRuntimeAction(nextTurn, {})).toMatchObject({
      actionId: "draw",
      reasonCode: "plan_first.corp.defend_servers",
    });

    const malformedReceipts: Array<(signal: Record<string, unknown>) => void> =
      [
        (signal) => {
          (signal.drawAttemptState as Record<string, unknown>).turnKey = 7;
        },
        (signal) => {
          (signal.drawAttemptState as Record<string, unknown>).turnKey =
            "runner:4";
        },
        (signal) => {
          (signal.drawAttemptState as Record<string, unknown>).turnKey =
            "corp:NaN";
        },
        (signal) => {
          (signal.drawAttemptState as Record<string, unknown>).turnKey =
            "corp:1.5";
        },
        (signal) => {
          (signal.drawAttemptState as Record<string, unknown>).turnKey =
            "arbitrary";
        },
        (signal) => {
          (
            signal.drawAttemptState as Record<string, unknown>
          ).remainingAttempts = 2;
        },
        (signal) => {
          delete (signal.drawAttemptState as Record<string, unknown>)
            .selectedAtStateVersion;
        },
        (signal) => {
          (
            signal.drawAttemptState as Record<string, unknown>
          ).selectedAtStateVersion = Number.POSITIVE_INFINITY;
        },
        (signal) => {
          (
            signal.drawAttemptState as Record<string, unknown>
          ).selectedAtStateVersion = -1;
        },
        (signal) => {
          signal.phase = "install_ice";
        },
      ];
    for (const mutate of malformedReceipts) {
      const malformed = structuredClone(selectedSnapshot)!;
      const defense = malformed.instances.find(
        (instance) => instance.moduleId === "corp.defend_servers",
      );
      const state = defense?.moduleState as
        | { signals?: Array<Record<string, unknown>> }
        | undefined;
      const receiptSignal = state?.signals?.find(
        (signal) => signal.drawAttemptState !== undefined,
      );
      expect(receiptSignal).toBeDefined();
      mutate(receiptSignal!);
      resetResidentPlanPortfolioMemory();
      restoreResidentPlanPortfolioMemorySnapshot(afterDraw, malformed);
      expect(() =>
        context.chooseSemanticRuntimeAction(afterDraw, {}),
      ).toThrowError("invalid_plan_identity");
    }
  });

  it("does not create a central-defense funding child without an exact defense parent", () => {
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const installPocketVr = legalAction(
      "install-pocket-vr-hq",
      "corp",
      "install_card",
      "Install Pocket Virtual Reality on HQ",
      { credits: 2, clicks: 1 },
      {
        source: "pocket-vr",
        payload: {
          cardId: "pocket-vr",
          sourceDefinitionId: 472,
          placement: "ice",
          serverId: "hq",
          postInstallRezQuoteCardId: "pocket-vr",
          postInstallRezQuoteTargetServerId: "hq",
          postInstallRezQuoteProjectedServerId: "hq",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 7,
          postInstallRezQuoteFinalCredits: 7,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const installOlivia = legalAction(
      "install-olivia-hq",
      "corp",
      "install_card",
      "Install Olivia Salazar in HQ",
      { credits: 0, clicks: 1 },
      {
        source: "olivia",
        payload: {
          cardId: "olivia",
          placement: "root",
          serverId: "hq",
        },
      },
    );
    const input = aiInput("corp", [credit, installPocketVr, installOlivia]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda", "corp", "agenda", {
        definitionId: 432,
        agendaPoints: 4,
        advancementRequirement: 5,
      }),
      visibleCard("pocket-vr", "corp", "ice", {
        definitionId: 472,
        rezCost: 7,
      }),
      visibleCard("olivia", "corp", "upgrade", {
        definitionId: 575,
        rezCost: 0,
      }),
    ];
    input.playerView.servers = [
      server("hq", [
        visibleCard("hq-ice-1", "corp", "ice", {
          definitionId: 473,
          rezCost: 0,
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "hq-ice-1",
            targetServerId: "hq",
            projectedServerId: "hq",
            expiresAtStateVersion: 1,
            complete: true,
            costKind: "fixed",
            baseCredits: 0,
            finalCredits: 0,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          },
        }),
        visibleCard("hq-ice-2", "corp", "ice", {
          definitionId: 454,
          rezCost: 2,
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "hq-ice-2",
            targetServerId: "hq",
            projectedServerId: "hq",
            expiresAtStateVersion: 1,
            complete: true,
            costKind: "fixed",
            baseCredits: 2,
            finalCredits: 2,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          },
        }),
      ]),
      server("rd"),
      server("archives"),
    ];

    resetResidentPlanPortfolioMemory();
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "install-olivia-hq",
      reasonCode: "plan_first.corp.defend_servers",
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) =>
          instance.moduleId === "corp.economy" &&
          instance.dedupeKey.includes("defense-reserve"),
      ),
    ).toBe(false);

    resetResidentPlanPortfolioMemory();
    const blockedParent = structuredClone(input);
    blockedParent.legalActions = [credit, installPocketVr];
    blockedParent.playerView.legalActions = blockedParent.legalActions;
    expect(
      liveContext().chooseSemanticRuntimeAction(blockedParent, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(blockedParent)?.instances.some(
        (instance) =>
          instance.moduleId === "corp.economy" &&
          instance.dedupeKey.includes("defense-reserve:hq:pocket-vr"),
      ) ?? false,
    ).toBe(false);
  });

  it("binds a generic funding-only ICE route to the exact defense parent without targeted draw", () => {
    const installDataWall = legalAction(
      "install-data-wall-remote-1",
      "corp",
      "install_card",
      "Install Data Wall on Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "data-wall",
        payload: {
          cardId: "data-wall",
          sourceDefinitionId: 449,
          placement: "ice",
          serverId: "r1",
          iceInstallBaseCost: 0,
          iceInstallAdditionalCost: 0,
          iceInstallReduction: 0,
          iceInstallTotalCost: 0,
          postInstallRezQuoteCardId: "data-wall",
          postInstallRezQuoteTargetServerId: "r1",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 2,
          postInstallRezQuoteFinalCredits: 2,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const draw = legalAction(
      "draw",
      "corp",
      "draw_card",
      "Draw 1 card",
      { credits: 0, clicks: 1 },
      { payload: { drawCardsAmount: 1 } },
    );
    const input = aiInput("corp", [installDataWall, credit, draw]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("data-wall", "corp", "ice", {
        definitionId: 449,
        rezCost: 2,
        strength: 0,
        subtypes: ["wall"],
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];

    resetResidentPlanPortfolioMemory();
    bindAuthoredFixedInstallRunQuotes(input);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:corp_defense_exact_route_funding_required:r1:install-data-wall-remote-1",
    );
    const { executor, root } = expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.economy",
    });
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      parentNeedId: "install:r1:install-data-wall-remote-1",
    });
    const expectFundingRoot = (state: unknown) => {
      expect(state).toMatchObject({
        kind: "defense",
        signals: expect.arrayContaining([expect.objectContaining({
          actionIds: expect.arrayContaining([installDataWall.actionId]),
          installRoute: expect.objectContaining({ disposition: "funding_only" }),
        })]),
      });
      expect(state).not.toMatchObject({
        signals: expect.arrayContaining([expect.objectContaining({ kind: "score_protection_draw" })]),
      });
    };
    const expectFundingChild = (state: unknown) =>
      expect(state).toMatchObject({
        kind: "economy",
        signal: { kind: "parent_funding", parentPriorityClass: "P6" },
      });
    expectFundingRoot(root.moduleState);
    expectFundingChild(executor.moduleState);
  });

  it("routes exact BBS hosted-credit withdrawals through economy and rejects unquoted payouts", () => {
    const nightShift = legalAction(
      "night-shift",
      "corp",
      "play_operation",
      "Play Night Shift",
      { credits: 0, clicks: 1 },
      {
        source: "night-shift-card",
        payload: {
          cardId: "night-shift-card",
          gainCreditsAmount: 2,
          drawCardsAmount: 1,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    resetResidentPlanPortfolioMemory();
    const reserve = aiInput("corp", [nightShift, credit]);
    reserve.playerView.own.credits = 3;
    reserve.playerView.own.stackOrRdCount = 12;
    reserve.playerView.own.gripOrHq = [
      visibleCard("night-shift-card", "corp", "operation", {
        definitionId: 507,
      }),
    ];
    expect(
      liveContext().chooseSemanticRuntimeAction(reserve, {}),
    ).toMatchObject({
      actionId: "night-shift",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    const bbsPayout = legalAction(
      "bbs-payout",
      "corp",
      "activated_card_ability",
      "Take 2 credits from BBS Whispering Campaign",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          gainCreditsAmount: 2,
          cardImplementationTakesHostedCredits: true,
          hostedCreditTakeAmount: 2,
          hostedCreditTakeMode: "up_to_amount_if_available",
        },
      },
    );
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    resetResidentPlanPortfolioMemory();
    const afterReserve = aiInput("corp", [bbsPayout, draw]);
    afterReserve.playerView.own.credits = 5;
    afterReserve.playerView.own.stackOrRdCount = 12;
    afterReserve.playerView.own.gripOrHq = [
      visibleCard("hand-card", "corp", "operation", {
        definitionId: 496,
      }),
    ];
    afterReserve.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("bbs-card", "corp", "asset", {
            definitionId: 521,
            title: "BBS Whispering Campaign",
            rezzed: true,
            counters: { bit: 14 },
          }),
        ],
      ),
    ];
    expect(
      buildActionSemanticCandidates(afterReserve).find(
        (candidate) => candidate.actionId === "bbs-payout",
      ),
    ).toMatchObject({
      actionId: "bbs-payout",
      sourceKind: "card",
      sourceCardInstanceId: "bbs-card",
      semanticActionType: "economy.gain_credit",
    });
    expect(
      liveContext().chooseSemanticRuntimeAction(afterReserve, {}),
    ).toMatchObject({
      actionId: "bbs-payout",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    const unquotedPayout = legalAction(
      "bbs-unquoted-payout",
      "corp",
      "activated_card_ability",
      "Take credits from BBS Whispering Campaign",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          gainCreditsAmount: 2,
        },
      },
    );
    resetResidentPlanPortfolioMemory();
    const unquoted = aiInput("corp", [unquotedPayout, draw]);
    unquoted.playerView.own.credits = afterReserve.playerView.own.credits;
    unquoted.playerView.own.stackOrRdCount =
      afterReserve.playerView.own.stackOrRdCount;
    unquoted.playerView.own.gripOrHq = afterReserve.playerView.own.gripOrHq;
    unquoted.playerView.servers = afterReserve.playerView.servers;
    expect(() =>
      liveContext().chooseSemanticRuntimeAction(unquoted, {}),
    ).toThrow(
      expect.objectContaining({ code: "missing_plan_module_coverage" }),
    );
  });

  it("installs Red Herrings only into the exact visible scoring fort", () => {
    const install = legalAction(
      "install-red-herrings",
      "corp",
      "install_card",
      "Install Red Herrings in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "red-herrings",
        payload: {
          cardId: "red-herrings",
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const scoringFort = aiInput("corp", [install, credit]);
    scoringFort.playerView.own.credits = 20;
    scoringFort.playerView.own.gripOrHq = [
      visibleCard("red-herrings", "corp", "upgrade", {
        definitionId: 578,
        title: "Red Herrings",
      }),
    ];
    scoringFort.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [],
        [
          visibleCard("agenda", "corp", "agenda", {
            definitionId: 407,
            title: "Corporate Retreat",
            advancementRequirement: 4,
          }),
        ],
      ),
    ];

    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(scoringFort, {}),
    ).toMatchObject({
      actionId: "install-red-herrings",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });

    const emptyFort = aiInput("corp", [install, credit]);
    emptyFort.playerView.own.credits = 20;
    emptyFort.playerView.own.gripOrHq = scoringFort.playerView.own.gripOrHq;
    emptyFort.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(emptyFort, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("rezzes Red Herrings only at the latest relevant scoring-fort window", () => {
    const rez = legalAction(
      "rez-red-herrings",
      "corp",
      "rez_card",
      "Rez Red Herrings",
      { credits: 1, clicks: 0 },
      {
        source: "red-herrings",
        payload: {
          cardId: "red-herrings",
          serverId: "r1",
        },
      },
    );
    const atWindow = (iceIndex: number) => {
      const input = aiInput("corp", [rez]);
      input.playerView.timingPoint = "run.approach_ice";
      bindFixtureActionsToCurrentDecision(input);
      input.playerView.own.credits = 20;
      input.playerView.run = {
        attackedServerId: "r1",
        phase: "approach_ice",
        position: {
          kind: "ice",
          serverId: "r1",
          iceIndex,
        },
        successful: false,
      };
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
        server(
          "r1",
          [
            visibleCard("inner-ice", "corp", "ice", {
              definitionId: 449,
              title: "Data Wall",
              rezzed: true,
            }),
            visibleCard("outer-ice", "corp", "ice", {
              definitionId: 457,
              title: "Fire Wall",
              rezzed: true,
            }),
          ],
          [
            visibleCard("agenda", "corp", "agenda", {
              definitionId: 407,
              title: "Corporate Retreat",
              advancementRequirement: 4,
            }),
            visibleCard("red-herrings", "corp", "upgrade", {
              definitionId: 578,
              title: "Red Herrings",
              rezzed: false,
            }),
          ],
        ),
      ];
      return input;
    };

    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(atWindow(0), {}),
    ).toMatchObject({
      actionId: "rez-red-herrings",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });

    resetResidentPlanPortfolioMemory();
    expect(() =>
      liveContext().chooseSemanticRuntimeAction(atWindow(1), {}),
    ).toThrow(
      expect.objectContaining({ code: "missing_plan_module_coverage" }),
    );

    const centralRez = legalAction(
      "rez-red-herrings-rd",
      "corp",
      "rez_card",
      "Rez Red Herrings in R&D",
      { credits: 1, clicks: 0 },
      {
        source: "red-herrings-rd",
        payload: { cardId: "red-herrings-rd", serverId: "rd" },
      },
    );
    const centralWindow = aiInput("corp", [centralRez]);
    centralWindow.playerView.timingPoint = "run.approach_ice";
    bindFixtureActionsToCurrentDecision(centralWindow);
    centralWindow.playerView.own.credits = 20;
    centralWindow.playerView.own.stackOrRdCount = 5;
    centralWindow.playerView.run = {
      attackedServerId: "rd",
      phase: "approach_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    centralWindow.playerView.servers = [
      server("hq"),
      server(
        "rd",
        [
          visibleCard("rd-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: true,
          }),
        ],
        [
          visibleCard("red-herrings-rd", "corp", "upgrade", {
            definitionId: 578,
            title: "Red Herrings",
            rezzed: false,
          }),
        ],
      ),
      server("archives"),
    ];
    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(centralWindow, {}),
    ).toMatchObject({
      actionId: centralRez.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });

    const hqRez = legalAction(
      "rez-red-herrings-hq",
      "corp",
      "rez_card",
      "Rez Red Herrings in HQ",
      { credits: 1, clicks: 0 },
      {
        source: "red-herrings-hq",
        payload: { cardId: "red-herrings-hq", serverId: "hq" },
      },
    );
    const hqWindow = aiInput("corp", [hqRez]);
    hqWindow.playerView.timingPoint = "run.approach_ice";
    bindFixtureActionsToCurrentDecision(hqWindow);
    hqWindow.playerView.own.credits = 20;
    hqWindow.playerView.own.gripOrHq = [
      visibleCard("hq-agenda", "corp", "agenda", {
        definitionId: 407,
        title: "Corporate Retreat",
        advancementRequirement: 4,
      }),
    ];
    hqWindow.playerView.run = {
      attackedServerId: "hq",
      phase: "approach_ice",
      position: { kind: "ice", serverId: "hq", iceIndex: 0 },
      successful: false,
    };
    hqWindow.playerView.servers = [
      server(
        "hq",
        [
          visibleCard("hq-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: true,
          }),
        ],
        [
          visibleCard("red-herrings-hq", "corp", "upgrade", {
            definitionId: 578,
            title: "Red Herrings",
            rezzed: false,
          }),
        ],
      ),
      server("rd"),
      server("archives"),
    ];
    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(hqWindow, {}),
    ).toMatchObject({
      actionId: hqRez.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("routes an explicit fortified-server defense upgrade through the global defense plan", () => {
    resetResidentPlanPortfolioMemory();
    const rez = legalAction(
      "rez-olivia",
      "corp",
      "rez_card",
      "Use Olivia Salazar",
      { credits: 1, clicks: 0 },
      {
        source: "olivia-card",
        payload: { cardId: "olivia-card", serverId: "hq" },
      },
    );
    const input = aiInput("corp", [rez]);
    input.playerView.own.credits = 10;
    input.playerView.servers = [
      server(
        "hq",
        [
          visibleCard("hq-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: false,
          }),
        ],
        [
          visibleCard("olivia-card", "corp", "upgrade", {
            definitionId: 575,
            title: "Olivia Salazar",
            rezzed: false,
          }),
        ],
      ),
    ];

    input.playerView.servers[0]!.ice[0]!.effectiveRezCostQuote = {
      context: "installed",
      cardId: "hq-ice",
      targetServerId: "hq",
      projectedServerId: "hq",
      expiresAtStateVersion: input.playerView.stateVersion,
      complete: true,
      baseCredits: 1,
      finalCredits: 1,
      mandatoryAdditionalCosts: { agendaPoints: 0 },
      costKind: "fixed",
    };

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "rez-olivia",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("allocates a defensive upgrade only to the server with usable unrezzed ICE", () => {
    resetResidentPlanPortfolioMemory();
    const oliviaId = "olivia-card";
    const installHq = legalAction(
      "install-olivia-hq",
      "corp",
      "install_card",
      "Install Olivia Salazar in HQ",
      { credits: 0, clicks: 1 },
      {
        source: oliviaId,
        payload: {
          cardId: oliviaId,
          serverId: "hq",
          placement: "root",
        },
      },
    );
    const installRd = legalAction(
      "install-olivia-rd",
      "corp",
      "install_card",
      "Install Olivia Salazar in R&D",
      { credits: 0, clicks: 1 },
      {
        source: oliviaId,
        payload: {
          cardId: oliviaId,
          serverId: "rd",
          placement: "root",
        },
      },
    );
    const installNewRemote = legalAction(
      "install-olivia-new-remote",
      "corp",
      "install_card",
      "Install Olivia Salazar in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: oliviaId,
        payload: {
          cardId: oliviaId,
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const end = legalAction(
      "c9",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [
      installHq,
      installRd,
      installNewRemote,
      end,
    ]);
    input.playerView.own.credits = 2;
    input.playerView.own.gripOrHq = [
      visibleCard(oliviaId, "corp", "upgrade", {
        definitionId: 575,
        title: "Olivia Salazar",
      }),
    ];
    input.playerView.servers = [
      server("hq", [
        visibleCard("hq-ice", "corp", "ice", {
          definitionId: 464,
          title: "Keeper",
          rezzed: false,
        }),
      ]),
      server("rd", [
        visibleCard("rd-ice", "corp", "ice", {
          definitionId: 457,
          title: "Fire Wall",
          rezzed: true,
        }),
      ]),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installHq.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("does not treat an arbitrary fortified-server upgrade as defense support", () => {
    resetResidentPlanPortfolioMemory();
    const rez = legalAction(
      "rez-hacker-tracker",
      "corp",
      "rez_card",
      "Rez Hacker Tracker Central",
      { credits: 2, clicks: 0 },
      {
        source: "hacker-tracker",
        payload: { cardId: "hacker-tracker", serverId: "hq" },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [rez, credit]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 10;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.servers = [
      server(
        "hq",
        [
          visibleCard("hq-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: false,
          }),
        ],
        [
          visibleCard("hacker-tracker", "corp", "asset", {
            definitionId: 537,
            title: "Hacker Tracker Central",
            rezzed: false,
          }),
        ],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("does not let the score plan claim advancement of a visible asset", () => {
    resetResidentPlanPortfolioMemory();
    const advanceAsset = legalAction(
      "advance-asset",
      "corp",
      "advance_card",
      "Advance asset",
      { credits: 1, clicks: 1 },
      { source: "asset-1", payload: { cardId: "asset-1" } },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const endTurn = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [advanceAsset, credit, endTurn]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 4;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("asset-1", "corp", "asset", {
            definitionId: 560,
            title: "Virus Test Site",
          }),
        ],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("keeps advancement of a visible agenda inside the score plan", () => {
    resetResidentPlanPortfolioMemory();
    const advanceAgenda = legalAction(
      "advance-agenda",
      "corp",
      "advance_card",
      "Advance agenda",
      { credits: 1, clicks: 1 },
      { source: "agenda-1", payload: { cardId: "agenda-1" } },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction("draw", "corp", "draw_card", "Draw 1", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("corp", [advanceAgenda, credit, draw]);
    input.playerView.own.credits = 4;
    input.playerView.servers = [
      server(
        "r1",
        [
          visibleCard("ice-1", "corp", "ice", {
            definitionId: 449,
            rezzed: true,
          }),
        ],
        [
          visibleCard("agenda-1", "corp", "agenda", {
            definitionId: 401,
            advancementCounters: 2,
            advancementRequirement: 3,
          }),
        ],
      ),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: "advance-agenda",
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:transient_plan_signal_plan:corp.score_agenda",
    );
  });

  it("keeps an Engine-quoted obligation removal and agenda gain inside the score plan", () => {
    resetResidentPlanPortfolioMemory();
    const removeObligation = legalAction(
      "remove-obligation",
      "corp",
      "trigger_ability",
      "Remove obligation and score 1 agenda point",
      { credits: 12, clicks: 1 },
      {
        source: "game_rule",
        payload: {
          abilityId: "remove_obligation",
          obligationDebtAbility: "remove_obligation",
          obligationDebtCreditCost: 12,
          obligationDebtScoreAgendaPoints: 1,
          obligationDebtCountBefore: 1,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("corp", [removeObligation, credit]);
    input.playerView.own.credits = 14;
    input.playerView.own.clicks = 2;
    input.playerView.own.agendaPoints = 3;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: removeObligation.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:convert_score_agenda",
    );
  });

  it("binds an exact scored-agenda continuation to the selected score parent", () => {
    resetResidentPlanPortfolioMemory();
    const scoreAgenda = legalAction(
      "score-downsizing",
      "corp",
      "score_agenda",
      "Score Corporate Downsizing",
      { credits: 0, clicks: 0 },
      {
        source: "downsizing-source",
        payload: { cardId: "downsizing-source" },
      },
    );
    const input = aiInput("corp", [scoreAgenda]);
    input.playerView.stateVersion = 11;
    scoreAgenda.expiresAtStateVersion = 11;
    input.decisionId = "score-downsizing:11";
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("downsizing-source", "corp", "agenda", {
            definitionId: 406,
            advancementCounters: 4,
            advancementRequirement: 4,
          }),
        ],
      ),
    ];
    input.playerView.own.gripOrHq = [
      visibleCard("hq-cfo-1", "corp", "agenda", {
        definitionId: 400,
        agendaPoints: 2,
      }),
      visibleCard("hq-cfo-2", "corp", "agenda", {
        definitionId: 400,
        agendaPoints: 2,
      }),
      visibleCard("hq-cfo-3", "corp", "agenda", {
        definitionId: 400,
        agendaPoints: 2,
      }),
      visibleCard("hq-operation", "corp", "operation", {
        definitionId: 496,
      }),
    ];
    const discardKeepScore = (
      _decisionInput: unknown,
      card: { type?: string },
    ) => ({ total: card.type === "agenda" ? 500 : 100 });

    expect(
      liveContext({ discardKeepScore }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "score-downsizing",
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.score_agenda",
      moduleState: {
        kind: "score",
        signal: { agendaInstanceId: "downsizing-source" },
        choiceContinuation: {
          family: "corp_scored_agenda_on_score",
          selectedActionId: "score-downsizing",
          selectedAtStateVersion: 11,
          targetCardId: "downsizing-source",
          hqAgendaShuffleChoiceBinding: {
            sourceCapabilityId: expect.any(Number),
            creditPerAgendaPoint: 2,
            selectedCardInstanceIds: ["hq-cfo-1", "hq-cfo-2", "hq-cfo-3"],
          },
        },
      },
    });
  });

  it("keeps a post-score matchpoint agenda out of Corporate Downsizing's bound subset", () => {
    resetResidentPlanPortfolioMemory();
    const scoreAgenda = legalAction(
      "score-downsizing-matchpoint",
      "corp",
      "score_agenda",
      "Score Corporate Downsizing",
      { credits: 0, clicks: 0 },
      {
        source: "downsizing-matchpoint-source",
        payload: { cardId: "downsizing-matchpoint-source" },
      },
    );
    const input = aiInput("corp", [scoreAgenda]);
    input.playerView.stateVersion = 11;
    scoreAgenda.expiresAtStateVersion = 11;
    input.decisionId = "score-downsizing-matchpoint:11";
    input.playerView.own.agendaPoints = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("hq-matchpoint", "corp", "agenda", {
        definitionId: 400,
        agendaPoints: 2,
      }),
      visibleCard("hq-operation", "corp", "operation", {
        definitionId: 496,
      }),
    ];
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("downsizing-matchpoint-source", "corp", "agenda", {
            definitionId: 406,
            advancementCounters: 3,
            advancementRequirement: 3,
            agendaPoints: 2,
          }),
        ],
      ),
    ];
    const discardKeepScore = (
      _decisionInput: unknown,
      card: { type?: string },
    ) => ({ total: card.type === "agenda" ? 500 : 100 });

    expect(
      liveContext({ discardKeepScore }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: scoreAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.score_agenda",
      moduleState: {
        choiceContinuation: {
          family: "corp_scored_agenda_on_score",
          selectedActionId: scoreAgenda.actionId,
          targetCardId: "downsizing-matchpoint-source",
          hqAgendaShuffleChoiceBinding: {
            selectedCardInstanceIds: [],
          },
        },
      },
    });
  });

  it("prebinds the canonical high-rez-cost ICE target to a scored-agenda free-rez continuation", () => {
    const scoreAgenda = legalAction(
      "score-priority-requisition",
      "corp",
      "score_agenda",
      "Score Priority Requisition",
      { credits: 0, clicks: 0 },
      {
        source: "priority-requisition",
        payload: { cardId: "priority-requisition" },
      },
    );
    const input = aiInput("corp", [scoreAgenda]);
    input.playerView.stateVersion = 11;
    scoreAgenda.expiresAtStateVersion = 11;
    input.decisionId = "score-priority-requisition:11";
    input.playerView.servers = [
      server("hq", [
        visibleCard("expensive-ice", "corp", "ice", {
          definitionId: 485,
          rezzed: false,
          rezCost: 7,
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "expensive-ice",
            targetServerId: "hq",
            projectedServerId: "hq",
            expiresAtStateVersion: 11,
            complete: true,
            costKind: "fixed",
            baseCredits: 7,
            finalCredits: 7,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          },
        }),
        visibleCard("cheaper-ice", "corp", "ice", {
          definitionId: 491,
          rezzed: false,
          rezCost: 5,
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "cheaper-ice",
            targetServerId: "hq",
            projectedServerId: "hq",
            expiresAtStateVersion: 11,
            complete: true,
            costKind: "fixed",
            baseCredits: 5,
            finalCredits: 5,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          },
        }),
      ]),
      server(
        "r1",
        [],
        [
          visibleCard("priority-requisition", "corp", "agenda", {
            definitionId: 424,
            advancementCounters: 5,
            advancementRequirement: 5,
            agendaPoints: 3,
          }),
        ],
      ),
    ];

    resetResidentPlanPortfolioMemory();
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: scoreAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.score_agenda",
      moduleState: {
        kind: "score",
        choiceContinuation: {
          family: "corp_scored_agenda_on_score",
          selectedActionId: scoreAgenda.actionId,
          targetCardId: "priority-requisition",
          freeRezChoiceBinding: {
            targetPurpose: "rez_best_defensive_ice",
            targetCardId: "expensive-ice",
            targetDefinitionId: 485,
            selectedVariantId: "fixed",
            selectedOptionId: "rez_expensive-ice_fixed",
          },
        },
      },
    });
  });

  it("prebinds the unbreakable no-surcharge subtype variant for a variable free-rez ICE", () => {
    const scoreAgenda = legalAction(
      "score-priority-requisition",
      "corp",
      "score_agenda",
      "Score Priority Requisition",
      { credits: 0, clicks: 0 },
      {
        source: "priority-requisition",
        payload: { cardId: "priority-requisition" },
      },
    );
    const input = aiInput("corp", [scoreAgenda]);
    input.playerView.stateVersion = 11;
    input.playerView.own.credits = 1;
    scoreAgenda.expiresAtStateVersion = 11;
    input.decisionId = "score-priority-requisition-variable:11";
    input.playerView.opponent.rig = [
      visibleCard("codecracker", "runner", "program", {
        definitionId: 226,
        strength: 0,
        subtypes: ["icebreaker", "codecracker"],
      }),
    ];
    input.playerView.servers = [
      server("rd", [
        visibleCard("credit-blocks", "corp", "ice", {
          definitionId: 75,
          rezzed: false,
          rezCost: 6,
          subtypes: ["sentry"],
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "credit-blocks",
            targetServerId: "rd",
            projectedServerId: "rd",
            expiresAtStateVersion: 11,
            complete: true,
            costKind: "variable",
            baseCredits: 6,
            finalCredits: 6,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
            variableParameter: {
              kind: "alternate_subtype",
              baseSubtypes: ["sentry"],
              baseSubtypesFinalCredits: 6,
              alternateSubtypes: ["wall"],
              alternateSubtypesAdditionalCredits: 1,
              alternateSubtypesFinalCredits: 7,
            },
          },
        }),
      ]),
      server(
        "r1",
        [],
        [
          visibleCard("priority-requisition", "corp", "agenda", {
            definitionId: 424,
            advancementCounters: 5,
            advancementRequirement: 5,
            agendaPoints: 3,
          }),
        ],
      ),
    ];

    resetResidentPlanPortfolioMemory();
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: scoreAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.score_agenda",
      executionState: "executor",
      moduleState: {
        choiceContinuation: {
          family: "corp_scored_agenda_on_score",
          selectedActionId: scoreAgenda.actionId,
          targetCardId: "priority-requisition",
          freeRezChoiceBinding: {
            targetCardId: "credit-blocks",
            targetDefinitionId: 75,
            selectedVariantId: "alternate_subtype:base",
            selectedOptionId: "rez_credit-blocks_alternate_subtype:base",
          },
        },
      },
    });
  });

  it("keeps the score plan while prebinding its scored ICE-mark target through the Defense service", () => {
    const scoreAgenda = legalAction(
      "score-ice-transmutation",
      "corp",
      "score_agenda",
      "Score Ice Transmutation",
      { credits: 0, clicks: 0 },
      {
        source: "ice-transmutation",
        payload: { cardId: "ice-transmutation" },
      },
    );
    const input = aiInput("corp", [scoreAgenda]);
    input.playerView.stateVersion = 129;
    scoreAgenda.expiresAtStateVersion = 129;
    input.decisionId = "score-ice-transmutation:129";
    input.playerView.servers = [
      server("hq", [
        visibleCard("hq-data-wall", "corp", "ice", {
          definitionId: 450,
          rezzed: true,
          strength: 1,
          effectiveRunQuote: {
            iceInstanceId: "hq-data-wall",
            iceDefinitionId: 450,
            effectiveStrength: 1,
            subroutines: [
              {
                id: "etr",
                type: "end_the_run",
                sourceDefinitionId: 450,
                sourceTitle: "Data Wall 2.0",
              },
            ],
          },
        }),
      ]),
      server(
        "r1",
        [
          visibleCard("empty-remote-wall", "corp", "ice", {
            definitionId: 491,
            rezzed: true,
            strength: 2,
            effectiveRunQuote: {
              iceInstanceId: "empty-remote-wall",
              iceDefinitionId: 491,
              effectiveStrength: 2,
              subroutines: [
                {
                  id: "etr",
                  type: "end_the_run",
                  sourceDefinitionId: 491,
                  sourceTitle: "Wall of Static",
                },
              ],
            },
          }),
        ],
        [
          visibleCard("ice-transmutation", "corp", "agenda", {
            definitionId: 416,
            advancementCounters: 5,
            advancementRequirement: 5,
            agendaPoints: 3,
          }),
        ],
      ),
    ];

    resetResidentPlanPortfolioMemory();
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: scoreAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.score_agenda",
      moduleState: {
        kind: "score",
        choiceContinuation: {
          family: "corp_scored_agenda_on_score",
          selectedActionId: scoreAgenda.actionId,
          selectedAtStateVersion: 129,
          targetCardId: "ice-transmutation",
          iceMarkChoiceBinding: {
            targetPurpose: "strengthen_and_repeat_best_ice_subroutine",
            targetCardId: "hq-data-wall",
            targetDefinitionId: 450,
          },
        },
      },
    });
  });

  it("scores an exact visible zero-requirement agenda instead of advancing it", () => {
    resetResidentPlanPortfolioMemory();
    const scoreAgenda = legalAction(
      "score-effective-zero",
      "corp",
      "score_agenda",
      "Score Corporate Downsizing",
      { credits: 0, clicks: 0 },
      {
        source: "effective-zero-agenda",
        payload: { cardId: "effective-zero-agenda" },
      },
    );
    const dominatedAdvance = legalAction(
      "advance-effective-zero",
      "corp",
      "advance_card",
      "Advance Corporate Downsizing",
      { credits: 1, clicks: 1 },
      {
        source: "effective-zero-agenda",
        payload: { cardId: "effective-zero-agenda" },
      },
    );
    const input = aiInput("corp", [dominatedAdvance, scoreAgenda]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 26;
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("effective-zero-agenda", "corp", "agenda", {
            definitionId: 406,
            advancementCounters: 0,
            advancementRequirement: 0,
          }),
        ],
      ),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "score-effective-zero",
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:corp_same_turn_score_conversion:score_ready",
    );
  });

  it("fails closed when an advance has malformed cost semantics", () => {
    resetResidentPlanPortfolioMemory();
    const advanceAgenda = legalAction(
      "advance-agenda-without-cost",
      "corp",
      "advance_card",
      "Advance agenda without projected cost",
      { credits: 1, clicks: 1 },
      {
        source: "agenda-unknown-cost",
        payload: { cardId: "agenda-unknown-cost" },
      },
    );
    advanceAgenda.costs = [{ clicks: Number.NaN, credits: Number.NaN }];
    const installEconomy = legalAction(
      "install-bbs",
      "corp",
      "install_card",
      "Install BBS Whispering Campaign",
      { credits: 0, clicks: 1 },
      {
        source: "bbs-card",
        payload: {
          cardId: "bbs-card",
          serverId: "r2",
          placement: "root",
        },
      },
    );
    const input = aiInput("corp", [advanceAgenda, installEconomy]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("bbs-card", "corp", "asset", {
        definitionId: 521,
        title: "BBS Whispering Campaign",
      }),
    ];
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("agenda-unknown-cost", "corp", "agenda", {
            definitionId: 401,
            advancementCounters: 1,
            advancementRequirement: 3,
          }),
        ],
      ),
      server("r2"),
    ];

    expect(() => liveContext().chooseSemanticRuntimeAction(input, {})).toThrow(
      expect.objectContaining({
        code: "invalid_legal_action_cost",
        owner: "action_semantics",
        actionId: advanceAgenda.actionId,
      }),
    );
  });

  it("rejects malformed advance costs at their semantic source before declaring the action nonproductive", () => {
    resetResidentPlanPortfolioMemory();
    const advanceAgenda = legalAction(
      "advance-agenda-without-cost",
      "corp",
      "advance_card",
      "Advance agenda without projected cost",
      { credits: 1, clicks: 1 },
      {
        source: "agenda-unknown-cost",
        payload: { cardId: "agenda-unknown-cost" },
      },
    );
    advanceAgenda.costs = [{ clicks: Number.NaN, credits: Number.NaN }];
    advanceAgenda.expiresAtStateVersion = 1;
    const input = aiInput("corp", [advanceAgenda]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 2;
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("agenda-unknown-cost", "corp", "agenda", {
            definitionId: 401,
            advancementCounters: 1,
            advancementRequirement: 3,
          }),
        ],
      ),
    ];

    let failure: unknown;
    try {
      liveContext().chooseSemanticRuntimeAction(input, {});
    } catch (caught) {
      failure = caught;
    }

    expect(failure).toMatchObject({
      code: "invalid_legal_action_cost",
      owner: "action_semantics",
      actionId: advanceAgenda.actionId,
      invalidDimensions: ["clicks", "credits"],
    });
  });

  it("keeps an ICE install with an incomplete Engine rez quote unresolved", () => {
    resetResidentPlanPortfolioMemory();
    const installIce = legalAction(
      "install-ice-with-unknown-rez-cost",
      "corp",
      "install_card",
      "Install ICE with incomplete rez quote",
      { credits: 0, clicks: 1 },
      {
        source: "ice-unknown-rez-cost",
        payload: {
          cardId: "ice-unknown-rez-cost",
          sourceDefinitionId: 449,
          serverId: "r1",
          placement: "ice",
          postInstallRezQuoteCardId: "ice-unknown-rez-cost",
          postInstallRezQuoteTargetServerId: "r1",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteComplete: false,
        },
      },
    );
    installIce.expiresAtStateVersion = 1;
    const input = aiInput("corp", [installIce]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("ice-unknown-rez-cost", "corp", "ice", {
        definitionId: 449,
        strength: 0,
        subtypes: ["wall"],
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    input.playerView.opponent.rig = [
      visibleCard("runner-blink", "runner", "program", {
        definitionId: 219,
        strength: 5,
        subtypes: ["icebreaker", "random"],
      }),
    ];

    let failure: unknown;
    try {
      liveContext().chooseSemanticRuntimeAction(input, {});
    } catch (caught) {
      failure = caught;
    }

    expect(failure).toMatchObject({
      code: "missing_plan_module_coverage",
      context: {
        unresolvedActionIds: ["install-ice-with-unknown-rez-cost"],
      },
    });
  });

  it("funds an exposed agenda's exact score protection reserve before advancing", () => {
    resetResidentPlanPortfolioMemory();
    const advance = legalAction(
      "advance-coup",
      "corp",
      "advance_card",
      "Advance Corporate Coup",
      { credits: 1, clicks: 1 },
      {
        source: "coup-card",
        payload: { cardId: "coup-card" },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [advance, credit]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 1;
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("coup-card", "corp", "agenda", {
            definitionId: 405,
            title: "Corporate Coup",
            advancementCounters: 0,
            advancementRequirement: 5,
          }),
        ],
      ),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    const scorePortfolio = residentPlanPortfolioSnapshot(input);
    const expectCoupProtection = (portfolio: typeof scorePortfolio) =>
      expect(corpScoreProjectState(portfolio, "coup-card", "r1")).toMatchObject({
        kind: "score",
        signal: {
          protectionNeed: { baseline: { fundedProtection: false } },
          evidenceCode: "corp_score_protection_required:r1",
        },
      });
    expectCoupProtection(scorePortfolio);

    const conversionClockInput = structuredClone(input);
    conversionClockInput.decisionId = "exposed-agenda-conversion-clock:1:corp";
    conversionClockInput.playerView.own.clicks = 2;
    resetResidentPlanPortfolioMemory();
    const conversionClockDecision = liveContext().chooseSemanticRuntimeAction(
      conversionClockInput,
      {},
    );
    expect(conversionClockDecision).toMatchObject({
      actionId: advance.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.score_agenda",
        planFirstDecision: {
          route: { actionId: advance.actionId },
        },
      },
    });
    expect(conversionClockDecision.evidence).toContain(
      "plan_assessment_evidence:corp_exposed_agenda_progress_preserves_conversion_clock:r1",
    );
  });

  it("keeps score ownership when an Engine-certified damage layer is removed", () => {
    const stateVersion = 1;
    const advance = legalAction(
      "advance-protected-agenda",
      "corp",
      "advance_card",
      "Advance protected agenda",
      { credits: 1, clicks: 1 },
      {
        source: "agenda-protected",
        payload: { cardId: "agenda-protected" },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [advance, credit]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = stateVersion;
    }
    input.playerView.own.credits = 1;
    input.playerView.own.clicks = 3;
    input.playerView.runnerNextTurnCreditClicks = 3;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.handCount = 5;
    const damageLayer = (instanceId: string) =>
      visibleCard(instanceId, "corp", "ice", {
        definitionId: 11,
        strength: 3,
        subtypes: ["sentry", "black_ice", "ap"],
        rezzed: true,
        effectiveRunQuote: {
          iceInstanceId: instanceId,
          iceDefinitionId: 11,
          effectiveStrength: 3,
          subroutines: [
            {
              id: `${instanceId}-damage`,
              type: "random_damage",
              amount: 1,
              damageType: "core",
              unbrokenRunEffect: { causesDamageOrProgramTrash: true },
            },
          ],
        },
      });
    input.playerView.servers = [
      server(
        "r1",
        [damageLayer("damage-layer-1"), damageLayer("damage-layer-2")],
        [
          visibleCard("agenda-protected", "corp", "agenda", {
            definitionId: 423,
            advancementCounters: 0,
            advancementRequirement: 6,
            agendaPoints: 3,
          }),
        ],
      ),
    ];

    resetResidentPlanPortfolioMemory();
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const scoreRoot = planInstanceIdForProposal({ moduleId: "corp.score_agenda", dedupeKey: "agenda:agenda-protected:r1" });
    const scoreSupport = planInstanceIdForProposal({ moduleId: "corp.economy", dedupeKey: "score-support:agenda:agenda-protected:r1" });
    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.economy",
        planFirstDecision: {
          rootPlanInstanceId: scoreRoot,
          leafExecutorInstanceId: scoreSupport,
          route: { actionId: credit.actionId },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        `plan_first_root:${scoreRoot}`,
        `plan_first_executor:${scoreSupport}`,
        `plan_priority_delegated_from:${scoreRoot}`,
      ]),
    );

    const oneLayer = structuredClone(input);
    oneLayer.decisionId = "protected-agenda-one-layer";
    oneLayer.playerView.servers[0]!.ice.pop();
    resetResidentPlanPortfolioMemory();
    // Removing a damage layer does not finance the six-credit score floor.
    expect(
      liveContext().chooseSemanticRuntimeAction(oneLayer, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      decisionDebug: { planFirstDecision: { rootPlanInstanceId: scoreRoot } },
    });
    const fundedOneLayer = structuredClone(oneLayer);
    fundedOneLayer.decisionId = "protected-agenda-one-layer-funded";
    fundedOneLayer.playerView.own.credits = 6;
    resetResidentPlanPortfolioMemory();
    const oneLayerDecision = liveContext().chooseSemanticRuntimeAction(
      fundedOneLayer,
      {},
    );
    expect(oneLayerDecision).toMatchObject({
      actionId: advance.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.score_agenda",
        planFirstDecision: {
          rootPlanInstanceId: scoreRoot,
          leafExecutorInstanceId: scoreRoot,
          route: { actionId: advance.actionId },
        },
      },
    });
    expect(oneLayerDecision.evidence).toEqual(
      expect.arrayContaining([
        `plan_first_root:${scoreRoot}`,
        `plan_first_executor:${scoreRoot}`,
        "plan_assessment_evidence:corp_exposed_agenda_progress_preserves_conversion_clock:r1",
      ]),
    );
  });

  it("does not treat generic access damage as a tag-punish conversion", () => {
    resetResidentPlanPortfolioMemory();
    const traceKey = capabilityKey("abilities_activated_corp_main_trace");
    const bloodCatAbility = legalAction(
      "blood-cat-trace",
      "corp",
      "activated_card_ability",
      "Use Blood Cat",
      { credits: 0, clicks: 1 },
      {
        source: "blood-cat-1",
        payload: {
          cardId: "blood-cat-1",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: traceKey,
          cardImplementationAbilityId: canonicalCapabilityId(522, traceKey),
        },
      },
    );
    const installVirusTestSite = legalAction(
      "install-virus-test-site",
      "corp",
      "install_card",
      "Install Virus Test Site",
      { credits: 0, clicks: 1 },
      {
        source: "virus-test-site-1",
        payload: {
          cardId: "virus-test-site-1",
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const endTurn = legalAction(
      "end",
      "corp",
      "end_turn",
      "End turn",
      { credits: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("corp", [
      bloodCatAbility,
      installVirusTestSite,
      credit,
      endTurn,
    ]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 4;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.opponent.tags = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("virus-test-site-1", "corp", "asset", {
        definitionId: 560,
      }),
    ];
    input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("blood-cat-1", "corp", "asset", {
            definitionId: 522,
            rezzed: true,
          }),
        ],
      ),
    ];
    (input as AiDecisionInputWithDeckCapabilities).ownCorpStrategicIntent = {
      schemaVersion: "corp-strategic-intent-profile-v1",
      side: "corp",
      source: {
        deckStrategyProfile: "ai_internal_strategy_profile",
        deckCapabilities: "ai_internal",
        strategicIntentState: "strategic_intent_state_v1",
        plannerEffect: "runtime_projection",
      },
      primaryWinIntent: "corp.score_agendas",
      scorePlan: ["corp.remote_scoreline"],
      defensePlan: [],
      economyPlan: [],
      enginePlan: [],
      punishPlan: [],
      riskProfile: [],
      rejectedIntents: ["corp.ambush_bluff_blocked"],
      confidence: "high",
      evidence: ["test_ambush_plan_explicitly_rejected"],
    } satisfies CorpStrategicIntentProfile;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual({
      actionId: bloodCatAbility.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "corp.execute_punish_sequence",
      evidenceCode: "corp_conditional_punish_tag_source_has_no_visible_payoff",
    });
  });

  it("routes a strict score plan through global defense when Data Wall makes exact 1/2 progress against Blink", () => {
    resetResidentPlanPortfolioMemory();
    const stateVersion = 1;
    const installAgenda = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install agenda",
      { credits: 0, clicks: 1 },
      {
        source: "agenda-1",
        payload: {
          cardId: "agenda-1",
          sourceDefinitionId: 401,
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const installIce = legalAction(
      "install-ice",
      "corp",
      "install_card",
      "Install ICE",
      { credits: 0, clicks: 1 },
      {
        source: "ice-1",
        payload: {
          cardId: "ice-1",
          sourceDefinitionId: 449,
          serverId: "new_remote",
          placement: "ice",
          postInstallRezQuoteCardId: "ice-1",
          postInstallRezQuoteTargetServerId: "new_remote",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: stateVersion,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 1,
          postInstallRezQuoteFinalCredits: 1,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("corp", [installAgenda, installIce, credit]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = stateVersion;
    }
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda-1", "corp", "agenda", {
        definitionId: 401,
        advancementRequirement: 3,
        agendaPoints: 1,
      }),
      visibleCard("ice-1", "corp", "ice", {
        definitionId: 449,
        rezCost: 1,
        strength: 0,
        subtypes: ["wall"],
      }),
    ];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    input.playerView.opponent.rig = [
      visibleCard("runner-blink", "runner", "program", {
        definitionId: 219,
        strength: 5,
        subtypes: ["icebreaker", "random"],
      }),
    ];
    bindAuthoredFixedInstallRunQuotes(input);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: "install-ice",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:score_protection_progress:agenda:agenda-1:new_remote:new_remote",
    );
    const portfolio = residentPlanPortfolioSnapshot(input);
    const expectInstallProgress = (snapshot: typeof portfolio) =>
      expect(snapshot?.instances.find(
        (instance) => instance.instanceId === snapshot.executorInstanceId,
      )).toMatchObject({
        moduleId: "corp.defend_servers",
        moduleState: {
          kind: "defense",
          signals: expect.arrayContaining([expect.objectContaining({
            kind: "score_protection_install",
            actionId: installIce.actionId,
            effect: "progress",
            runnerAccessSuccessProbability: expect.objectContaining({ numerator: 1, denominator: 2 }),
          })]),
        },
      });
    expectInstallProgress(portfolio);
  });

  it("routes a material HQ threat through global defense before staging an uninstalled score project", () => {
    resetResidentPlanPortfolioMemory();
    const stateVersion = 1;
    const installAgenda = legalAction(
      "install-agenda-new",
      "corp",
      "install_card",
      "Install agenda in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: "agenda-1",
        payload: {
          cardId: "agenda-1",
          sourceDefinitionId: 406,
          serverId: "new_remote",
          placement: "root",
          agendaInstallScoreHorizonQuoteSchemaVersion:
            "corp-agenda-install-score-horizon-quote-v1",
          agendaInstallScoreHorizonQuoteCardId: "agenda-1",
          agendaInstallScoreHorizonQuoteTargetServerId: "new_remote",
          agendaInstallScoreHorizonQuoteExpiresAtStateVersion: stateVersion,
          agendaInstallScoreHorizonQuoteAdvancementRequirement: 3,
          agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 2,
          agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 1,
          agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
          agendaInstallScoreHorizonQuoteComplete: true,
        },
      },
    );
    const installFilter = (serverId: "new_remote" | "hq", credits: number) =>
      legalAction(
        `install-filter-${serverId}`,
        "corp",
        "install_card",
        `Install Filter before ${serverId}`,
        { credits, clicks: 1 },
        {
          source: "filter-1",
          payload: {
            cardId: "filter-1",
            sourceDefinitionId: 456,
            serverId,
            placement: "ice",
            ...(serverId === "hq"
              ? {
                  iceInstallBaseCost: credits,
                  iceInstallAdditionalCost: 0,
                  iceInstallReduction: 0,
                  iceInstallTotalCost: credits,
                }
              : {}),
            postInstallRezQuoteCardId: "filter-1",
            postInstallEffectiveRunQuoteJson: JSON.stringify(
              quotedFixtureIce({
                instanceId: "filter-1",
                definitionId: 456,
                title: "Filter",
                strength: 0,
                subtypes: ["code_gate"],
              }).effectiveRunQuote,
            ),
            postInstallRezQuoteTargetServerId: serverId,
            postInstallRezQuoteProjectedServerId:
              serverId === "new_remote" ? "r1" : serverId,
            postInstallRezQuoteExpiresAtStateVersion: stateVersion,
            postInstallRezQuoteComplete: true,
            postInstallRezQuoteCostKind: "fixed",
            postInstallRezQuoteBaseCredits: 0,
            postInstallRezQuoteFinalCredits: 0,
            postInstallRezQuoteMandatoryAgendaPointCost: 0,
          },
        },
      );
    const installFilterNew = installFilter("new_remote", 0);
    const installFilterHq = installFilter("hq", 4);
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [
      installAgenda,
      installFilterNew,
      installFilterHq,
      credit,
    ]);
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = stateVersion;
    }
    input.playerView.own.credits = 64;
    input.playerView.own.clicks = 3;
    input.playerView.own.agendaPoints = 1;
    input.playerView.own.stackOrRdCount = 1;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.opponent.credits = 19;
    input.playerView.opponent.agendaPoints = 4;
    input.playerView.opponent.memoryUsed = 3;
    input.playerView.opponent.memoryLimit = 6;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda-1", "corp", "agenda", {
        definitionId: 406,
        advancementRequirement: 3,
        agendaPoints: 2,
      }),
      visibleCard("agenda-2", "corp", "agenda", {
        definitionId: 426,
        advancementRequirement: 3,
        agendaPoints: 1,
      }),
      visibleCard("agenda-3", "corp", "agenda", {
        definitionId: 406,
        advancementRequirement: 3,
        agendaPoints: 2,
      }),
      visibleCard("filter-1", "corp", "ice", {
        definitionId: 456,
        rezCost: 0,
        strength: 0,
        subtypes: ["code_gate"],
      }),
      visibleCard("operation-1", "corp", "operation", {
        definitionId: 517,
      }),
      visibleCard("operation-2", "corp", "operation", {
        definitionId: 517,
      }),
    ];
    const rezzedCentralIce = (id: string) =>
      visibleCard(id, "corp", "ice", {
        definitionId: 449,
        rezCost: 1,
        strength: 0,
        subtypes: ["wall"],
        rezzed: true,
      });
    input.playerView.servers = [
      server("hq", [
        rezzedCentralIce("hq-ice-1"),
        rezzedCentralIce("hq-ice-2"),
        rezzedCentralIce("hq-ice-3"),
        rezzedCentralIce("hq-ice-4"),
      ]),
      server("rd", [
        rezzedCentralIce("rd-ice-1"),
        rezzedCentralIce("rd-ice-2"),
        rezzedCentralIce("rd-ice-3"),
        rezzedCentralIce("rd-ice-4"),
        rezzedCentralIce("rd-ice-5"),
        rezzedCentralIce("rd-ice-6"),
      ]),
      server("archives"),
    ];
    input.playerView.corpCentralAccessQuotes = ["hq", "rd"].map((serverId) => ({
      serverId: serverId as "hq" | "rd",
      stateVersion,
      complete: true as const,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    }));
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "new-remote-score-protection-vs-central-layer",
      side: "corp",
      cards: [
        { cardId: 406, quantity: 2 },
        { cardId: 426, quantity: 1 },
        { cardId: 456, quantity: 1 },
        { cardId: 517, quantity: 2 },
        { cardId: 449, quantity: 10 },
        { cardId: 500, quantity: 1 },
      ],
    });
    input.playerView.opponent.rig = [
      visibleCard("runner-krash", "runner", "program", {
        definitionId: 251,
        strength: 0,
        subtypes: ["icebreaker"],
      }),
      visibleCard("runner-cloak", "runner", "program", {
        definitionId: 223,
        subtypes: ["stealth"],
        counters: { bit: 3 },
        counterDisplays: [
          {
            id: "restricted_pool",
            amount: 3,
            displayKind: "restricted_pool",
            label: "Run-Bits",
            ariaLabel: "3 Run-Bits",
            counterType: "bit",
            usageHint: "spendable",
            creditPool: {
              kind: "restricted_credit",
              capacity: 3,
              uses: ["using_icebreaker_during_run_non_noisy"],
            },
          },
        ],
      }),
      visibleCard("runner-quiet", "runner", "program", {
        definitionId: 283,
        subtypes: ["stealth"],
        counters: { bit: 2 },
        counterDisplays: [
          {
            id: "restricted_pool",
            amount: 2,
            displayKind: "restricted_pool",
            label: "Run-Bits",
            ariaLabel: "2 Run-Bits",
            counterType: "bit",
            usageHint: "spendable",
            creditPool: {
              kind: "restricted_credit",
              capacity: 2,
              uses: ["using_icebreaker_during_run_non_noisy"],
            },
          },
        ],
      }),
      visibleCard("runner-spin-chip", "runner", "hardware", {
        definitionId: 197,
        subtypes: ["chip"],
        counters: { bit: 2 },
        counterDisplays: [
          {
            id: "restricted_pool",
            amount: 2,
            displayKind: "restricted_pool",
            label: "Run-Bits",
            ariaLabel: "2 Run-Bits",
            counterType: "bit",
            usageHint: "spendable",
            creditPool: {
              kind: "restricted_credit",
              capacity: 2,
              uses: ["using_icebreaker_during_run"],
              requireHostedBreakerForIcebreakerUse: true,
            },
          },
        ],
      }),
      visibleCard("runner-mem-chip", "runner", "hardware", {
        definitionId: 358,
        subtypes: ["chip"],
      }),
      visibleCard("runner-short-circuit", "runner", "resource", {
        definitionId: 389,
        subtypes: ["bbs"],
      }),
    ];
    input.playerView.legalActions = input.legalActions;

    expect(allocateCorpCentralDefenseFromAiFacts({ input })).toMatchObject({
      status: "known",
      evidence: { hq: { threat: "material", installedIceCount: 4 } },
    });
    bindAuthoredFixedInstallRunQuotes(input, [449, 456]);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: installFilterHq.actionId,
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: serverDefensePlanId,
          leafExecutorInstanceId: serverDefensePlanId,
        },
      },
    });
  });

  it("installs a matchpoint agenda in the last viable deckout window under an extra mandatory draw", () => {
    resetResidentPlanPortfolioMemory();
    const installAgenda = legalAction(
      "install-terminal-agenda",
      "corp",
      "install_card",
      "Install Black Ice Quality Assurance in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "terminal-agenda",
        payload: {
          cardId: "terminal-agenda",
          sourceDefinitionId: 403,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "terminal-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [credit, installAgenda]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.clicks = 3;
    // All five advances must be funded: an extra credit click would miss the
    // exact two-current-plus-three-next-turn advancement horizon.
    input.playerView.own.credits = 5;
    input.playerView.own.stackOrRdCount = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("terminal-agenda", "corp", "agenda", {
        definitionId: 403,
        title: "Black Ice Quality Assurance",
        advancementRequirement: 5,
        agendaPoints: 2,
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    input.playerView.corpMandatoryBaseDrawQuote = {
      baseCount: 2,
      virusDrawCount: 1,
    };
    input.playerView.publicEvents.push({
      eventId: 2,
      type: "mandatory_draw",
      stateVersionBefore: 0,
      stateVersionAfter: 1,
      publicPayload: {
        actor: "corp",
        actionType: "mandatory_draw",
        label: "Korp Pflichtkarten ziehen",
        corpMandatoryDraw: true,
        corpMandatoryCardCount: 1,
        corpMandatoryAdditionalCardCount: 1,
        corpMandatoryTotalBaseDrawCount: 2,
        corpMandatoryAgendaCardCount: 0,
        corpMandatoryOptionalAgendaCardCount: 0,
        corpMandatorySkivvissCardCount: 1,
        corpMandatoryAdditionalSourceCount: 1,
        corpMandatoryAdditionalSourceDefinitionIds: 276,
      },
    });
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "terminal-extra-draw-scoreline",
      side: "corp",
      cards: [
        {
          cardId: 403,
          quantity: 4,
        },
      ],
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining(["plan_step_capability:install_score_agenda"]),
    );
  });

  it("starts the existing score plan before an agenda-flood deckout becomes the last draw", () => {
    resetResidentPlanPortfolioMemory();
    const installAgenda = legalAction(
      "install-deckout-flood-agenda",
      "corp",
      "install_card",
      "Install Black Ice Quality Assurance in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "deckout-flood-agenda",
        payload: {
          cardId: "deckout-flood-agenda",
          sourceDefinitionId: 403,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "deckout-flood-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [credit, installAgenda]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 6;
    input.playerView.own.stackOrRdCount = 6;
    input.playerView.own.gripOrHq = [
      visibleCard("deckout-flood-agenda", "corp", "agenda", {
        definitionId: 403,
        title: "Black Ice Quality Assurance",
        advancementRequirement: 5,
        agendaPoints: 2,
      }),
      visibleCard("second-deckout-flood-agenda", "corp", "agenda", {
        definitionId: 403,
        title: "Black Ice Quality Assurance",
        advancementRequirement: 5,
        agendaPoints: 2,
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "deckout-flood-scoreline",
      side: "corp",
      cards: [
        {
          cardId: 403,
          quantity: 4,
        },
      ],
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installAgenda.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:install_score_agenda",
        "plan_assessment_evidence:corp_deckout_agenda_flood_score_install:r1",
      ]),
    );
  });

  it("keeps one qualified opening rush stable until Engine RNG selects the posture", () => {
    const dataWall = planningCardFactsByDefinitionId(450)!;
    const installAgenda = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install agenda in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "agenda-1",
        payload: {
          cardId: "agenda-1",
          sourceDefinitionId: 401,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const accounts = legalAction(
      "accounts",
      "corp",
      "play_operation",
      "Play Accounts Receivable",
      { credits: 5, clicks: 1 },
      {
        source: "accounts-card",
        payload: {
          cardId: "accounts-card",
          gainCreditsAmount: 9,
        },
      },
    );
    const openingInput = (seed: string) => {
      const input = aiInput("corp", [installAgenda, accounts]);
      input.variationKey = seed;
      input.playerView.turnSerial = 2;
      input.playerView.own.credits = 5;
      input.playerView.own.clicks = 3;
      input.playerView.own.gripOrHq = [
        visibleCard("agenda-1", "corp", "agenda", {
          definitionId: 401,
          advancementRequirement: 3,
          agendaPoints: 1,
        }),
        visibleCard("accounts-card", "corp", "operation", {
          definitionId: 493,
        }),
      ];
      input.playerView.opponent.rig = [
        visibleCard("blink", "runner", "program", {
          definitionId: 219,
          strength: 5,
          subtypes: ["icebreaker", "random"],
        }),
      ];
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
        server("r1", [
          visibleCard("data-wall", "corp", "ice", {
            definitionId: dataWall.id,
            rezCost: dataWall.rezCost!,
            strength: dataWall.strength!,
            subtypes: dataWall.subtypes.slice(),
            rezzed: true,
          }),
        ]),
      ];
      for (const action of input.legalActions) {
        action.expiresAtStateVersion = input.playerView.stateVersion;
      }
      input.playerView.legalActions = input.legalActions;
      Object.assign(input, {
        planningRulesContext: buildPlanningRulesContext({
          rulesBaseline: CURRENT_RULES_BASELINE,
          formatProfileId: "opening-rush-shadow-test",
          cardPoolSnapshotId: "opening-rush-shadow-test",
        }),
        planningStateIdentity: buildPlanningStateIdentity(input),
      });
      return input;
    };

    resetResidentPlanPortfolioMemory();
    const first = openingInput("opening-seed-0");
    const firstDecision = liveContext().chooseSemanticRuntimeAction(first, {});
    expect(firstDecision).toMatchObject({
      actionId: "accounts",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      firstDecision.decisionDebug?.planFirstDecision?.turnPlanning,
    ).toMatchObject({
      mode: "cutover",
      coverage: {
        status: "pass",
        coveragePercent: 100,
        missingActionCount: 0,
        conflictingActionCount: 0,
      },
      campaigns: [
        expect.objectContaining({
          kind: "opening_rush",
          status: "continuable",
          openingRushOpportunityKey: "opening-rush:2:agenda-1:r1",
          requoteStatus: "current",
        }),
      ],
      shadowComparison: {
        liveActionId: "accounts",
      },
    });
    const firstPortfolio = residentPlanPortfolioSnapshot(first);
    const expectOpeningRush = (portfolio: typeof firstPortfolio, openingRush: unknown) =>
      expect(corpScoreProjectState(portfolio, "agenda-1", "r1")).toMatchObject({
        kind: "score", signal: { openingRush },
      });
    expectOpeningRush(firstPortfolio, {
      admission: "engine_randomized",
      quote: { opportunityKey: "opening-rush:2:agenda-1:r1" },
    });
    expect(JSON.stringify(firstPortfolio)).not.toContain("hashBucket");

    resetResidentPlanPortfolioMemory();
    const second = openingInput("opening-seed-1");
    const secondDecision = liveContext().chooseSemanticRuntimeAction(
      second,
      {},
    );
    expect(secondDecision).toMatchObject({
      actionId: "accounts",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      secondDecision.decisionDebug?.planFirstDecision?.turnPlanning,
    ).toMatchObject({
      mode: "cutover",
      coverage: {
        status: "pass",
        coveragePercent: 100,
      },
      shadowComparison: {
        liveActionId: "accounts",
      },
    });
    expectOpeningRush(residentPlanPortfolioSnapshot(second), {
      admission: "engine_randomized",
    });

    const revalidated = structuredClone(first);
    revalidated.playerView.stateVersion = 2;
    revalidated.playerView.own.credits = 6;
    revalidated.decisionId = "opening-rush-revalidated";
    for (const action of revalidated.legalActions) {
      action.expiresAtStateVersion = 2;
    }
    revalidated.playerView.legalActions = revalidated.legalActions;
    bindSyntheticAgendaInstallQuotes(revalidated, { refreshExisting: true });
    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(revalidated, {}),
    ).toMatchObject({
      actionId: "accounts",
      reasonCode: "plan_first.corp.economy",
    });
    const revalidatedPortfolio = residentPlanPortfolioSnapshot(revalidated);
    expectOpeningRush(revalidatedPortfolio, {
      quote: { opportunityKey: "opening-rush:2:agenda-1:r1" },
    });
    expect(JSON.stringify(revalidatedPortfolio)).not.toContain("hashBucket");
  });

  it("keeps a public Shell-Traders breaker outside opening-rush admission", () => {
    const dataWall = planningCardFactsByDefinitionId(450)!;
    const installAgenda = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install agenda in Remote 1",
      { credits: 0, clicks: 1 },
      {
        source: "agenda-1",
        payload: {
          cardId: "agenda-1",
          sourceDefinitionId: 401,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const accounts = legalAction(
      "accounts",
      "corp",
      "play_operation",
      "Play Accounts Receivable",
      { credits: 5, clicks: 1 },
      {
        source: "accounts-card",
        payload: {
          cardId: "accounts-card",
          gainCreditsAmount: 9,
        },
      },
    );
    const input = aiInput("corp", [installAgenda, accounts]);
    input.variationKey = "opening-seed-0";
    input.playerView.turnSerial = 2;
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("agenda-1", "corp", "agenda", {
        definitionId: 401,
        advancementRequirement: 3,
        agendaPoints: 1,
      }),
      visibleCard("accounts-card", "corp", "operation", {
        definitionId: 493,
      }),
    ];
    input.playerView.opponent.rig = [
      visibleCard("blink", "runner", "program", {
        definitionId: 219,
        strength: 5,
        subtypes: ["icebreaker", "random"],
      }),
    ];
    input.playerView.specialZones = {
      setAside: [
        visibleCard("rent-i-con", "runner", "program", {
          definitionId: 35,
          strength: 0,
          subtypes: ["icebreaker", "ai"],
        }),
      ],
      removedFromGame: [],
      setAsideCount: 1,
      removedFromGameCount: 0,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        visibleCard("data-wall", "corp", "ice", {
          definitionId: dataWall.id,
          rezCost: dataWall.rezCost!,
          strength: dataWall.strength!,
          subtypes: dataWall.subtypes.slice(),
          rezzed: true,
        }),
      ]),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    resetResidentPlanPortfolioMemory();
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "accounts",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const expectBlockedOpeningRush = (snapshot: typeof portfolio) =>
      expect(corpScoreProjectState(snapshot, "agenda-1", "r1")).toMatchObject({
        kind: "score",
        signal: { openingRush: { reason: "public_staged_breaker" } },
      });
    expectBlockedOpeningRush(portfolio);
  });

  it("funds an exact four-credit R&D rez reserve at runner matchpoint before remote development", () => {
    const stateVersion = 1;
    const credit = legalAction(
      "terminal-rd-reserve-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const installCanisNew = legalAction(
      "install-canis-new-remote",
      "corp",
      "install_card",
      "Install Canis Major in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: "canis-major",
        payload: {
          cardId: "canis-major",
          sourceDefinitionId: 437,
          serverId: "new_remote",
          placement: "ice",
          postInstallRezQuoteCardId: "canis-major",
          postInstallRezQuoteTargetServerId: "new_remote",
          postInstallRezQuoteProjectedServerId: "r1",
          postInstallRezQuoteExpiresAtStateVersion: stateVersion,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: 4,
          postInstallRezQuoteFinalCredits: 4,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const input = aiInput("corp", [installCanisNew, credit]);
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 2;
    input.playerView.own.stackOrRdCount = 2;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.opponent.rig = [];
    input.playerView.own.gripOrHq = [
      visibleCard("canis-major", "corp", "ice", {
        definitionId: 437,
        title: "Canis Major",
        rezCost: 4,
        strength: 0,
        subtypes: ["sentry"],
      }),
      visibleCard("hq-chance", "corp", "operation", {
        definitionId: 496,
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("rd-crystal-wall", "corp", "ice", {
          definitionId: 444,
          title: "Crystal Wall",
          rezCost: 4,
          strength: 3,
          subtypes: ["wall"],
          rezzed: false,
          effectiveRezCostQuote: {
            context: "installed",
            cardId: "rd-crystal-wall",
            targetServerId: "rd",
            projectedServerId: "rd",
            expiresAtStateVersion: stateVersion,
            complete: true,
            costKind: "fixed",
            baseCredits: 4,
            finalCredits: 4,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          },
        }),
      ]),
      server("archives"),
    ];
    input.playerView.corpCentralAccessQuotes = ["hq", "rd"].map((serverId) => ({
      serverId: serverId as "hq" | "rd",
      stateVersion,
      complete: true as const,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    }));
    input.playerView.specialZones = {
      setAside: [],
      removedFromGame: [],
      setAsideCount: 0,
      removedFromGameCount: 0,
    };
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "terminal-rd-rez-reserve",
      side: "corp",
      cards: [
        { cardId: 444, quantity: 1 },
        { cardId: 437, quantity: 1 },
        { cardId: 496, quantity: 2 },
        { cardId: 413, quantity: 1 },
      ],
    });
    expect(allocateCorpCentralDefenseFromAiFacts({ input })).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      evidence: { rd: { threat: "terminal" } },
    });
    expect(
      visibleCorpIceDefenseProfile(input.playerView.servers[1]!.ice[0]),
    ).toMatchObject({ isVisibleIce: true, hasImmediateStop: true });

    resetResidentPlanPortfolioMemory();
    const firstCredit = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(firstCredit).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(firstCredit.evidence).toEqual(
      expect.arrayContaining([
        `plan_first_root:${serverDefensePlanId}`,
        "plan_priority_class:P2",
        "plan_assessment_evidence:corp_terminal_central_rez_reserve_required:rd:rd-crystal-wall:gap_2",
      ]),
    );
    expect((firstCredit.evidence ?? []).join("\n")).not.toContain(
      "install-canis-new-remote",
    );

    const oneCreditShort = structuredClone(input);
    oneCreditShort.decisionId = "terminal-rd-reserve:2:corp";
    oneCreditShort.playerView.stateVersion = 2;
    oneCreditShort.playerView.own.credits = 3;
    oneCreditShort.playerView.own.clicks = 1;
    oneCreditShort.playerView.corpCentralAccessQuotes?.forEach(
      (quote) => (quote.stateVersion = 2),
    );
    oneCreditShort.playerView.servers[1]!.ice[0]!.effectiveRezCostQuote = {
      ...oneCreditShort.playerView.servers[1]!.ice[0]!.effectiveRezCostQuote!,
      expiresAtStateVersion: 2,
    };
    for (const action of oneCreditShort.legalActions) {
      action.expiresAtStateVersion = 2;
    }
    Object.assign(oneCreditShort, {
      planningStateIdentity: buildPlanningStateIdentity(oneCreditShort),
    });
    resetResidentPlanPortfolioMemory();
    expect(
      liveContext().chooseSemanticRuntimeAction(oneCreditShort, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("admits an unprotected finite-pool economy install with a positive bounded net advantage", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-finite-pool-unprotected",
      "corp",
      "install_card",
      "Install finite-pool economy asset",
      { credits: 0, clicks: 1 },
      {
        source: "finite-pool-card",
        payload: {
          cardId: "finite-pool-card",
          sourceDefinitionId: 521,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "better-immediate-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("corp", [install, credit]);
    input.playerView.own.credits = 8;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("finite-pool-card", "corp", "asset", {
        definitionId: 521,
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];

    bindSyntheticEconomyInstallationPrice(input, install, 521, 0);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(selected).toMatchObject({
      type: "install_card",
      source: install.source,
      payload: { serverId: "r1" },
    });
    expect(decision).toMatchObject({
      decisionDebug: {
        planFirstDecision: { selectedPlan: { moduleId: "corp.economy" } },
      },
      fallbackUsed: false,
    });
    const plan = residentPlanPortfolioSnapshot(input);
    const executor = plan?.instances.find(
      (instance) => instance.instanceId === plan.executorInstanceId,
    );
    expect(
      (executor?.moduleState as EconomyState | undefined)?.signal,
    ).toMatchObject({
      kind: "develop_campaign",
      phase: "install",
      sourceInstanceId: install.source,
      riskAdjustment: { serverId: "r1", protectionState: "unprotected" },
    });
  });

  it("keeps a finite-pool economy install productive behind a known non-contestable path", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-finite-pool-protected",
      "corp",
      "install_card",
      "Install protected finite-pool economy asset",
      { credits: 0, clicks: 1 },
      {
        source: "protected-finite-pool-card",
        payload: {
          cardId: "protected-finite-pool-card",
          sourceDefinitionId: 521,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const credit = legalAction(
      "protected-alternative-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("corp", [install, credit]);
    input.playerView.own.credits = 8;
    input.playerView.own.clicks = 3;
    input.playerView.own.corpFutureFlexibleClicks = [2, 0];
    input.playerView.own.gripOrHq = [
      visibleCard("protected-finite-pool-card", "corp", "asset", {
        definitionId: 521,
      }),
    ];
    input.playerView.opponent.credits = 10;
    input.playerView.opponent.rig = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        quotedFixtureIce({
          instanceId: "protected-economy-wall",
          definitionId: 449,
          title: "Data Wall",
          strength: 2,
          subtypes: ["wall"],
        }),
      ]),
    ];

    bindSyntheticEconomyInstallationPrice(input, install, 521, 0);
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(selected).toMatchObject({
      type: "install_card",
      source: install.source,
      payload: { serverId: "r1" },
    });
    expect(decision).toMatchObject({
      decisionDebug: {
        planFirstDecision: { selectedPlan: { moduleId: "corp.economy" } },
      },
      fallbackUsed: false,
    });
    const plan = residentPlanPortfolioSnapshot(input);
    const executor = plan?.instances.find(
      (instance) => instance.instanceId === plan.executorInstanceId,
    );
    expect(
      (executor?.moduleState as EconomyState | undefined)?.signal,
    ).toMatchObject({
      kind: "develop_campaign",
      phase: "install",
      sourceInstanceId: install.source,
      riskAdjustment: {
        serverId: "r1",
        protectionState: "protected_not_contestable",
      },
      payback: { projectedCredits: 8, setupCreditCost: 0 },
    });
  });

  it("does not turn absent HQ agendas into a scoring or draw need", () => {
    resetResidentPlanPortfolioMemory();
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("corp", [draw, credit]);
    input.playerView.own.credits = 10;
    input.playerView.own.stackOrRdCount = 12;
    input.playerView.own.gripOrHq = [
      visibleCard("operation-1", "corp", "operation", {
        definitionId: 507,
      }),
      visibleCard("operation-2", "corp", "operation", {
        definitionId: 516,
      }),
      visibleCard("asset-1", "corp", "asset", {
        definitionId: 521,
      }),
      visibleCard("upgrade-1", "corp", "upgrade", {
        definitionId: 564,
      }),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "generic-score-material-parent-deck",
        side: "corp",
        cards: [{ cardId: 432, quantity: 3 }],
      },
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(portfolioContainsGeneralScoreParent(portfolio)).toBe(false);
  });

  it("converts known HQ economy without creating a subsequent speculative agenda search", () => {
    resetResidentPlanPortfolioMemory();
    const accountsCard = visibleCard("accounts-card", "corp", "operation", {
      definitionId: 493,
    });
    const accounts = legalAction(
      "accounts",
      "corp",
      "play_operation",
      "Play Accounts Receivable",
      { credits: 5, clicks: 1 },
      {
        source: accountsCard.instanceId,
        payload: {
          cardId: accountsCard.instanceId,
          gainCreditsAmount: 9,
        },
      },
    );
    const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
      credits: 0,
      clicks: 1,
    });
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [accounts, draw, credit]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 5;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = [
      accountsCard,
      ...Array.from({ length: 3 }, (_, index) =>
        visibleCard(`neutral-${index}`, "corp", "operation", {
          definitionId: 496,
        }),
      ),
    ];
    Object.assign(input, {
      ownDeckSnapshot: {
        deckSnapshotId: "convert-before-score-material-draw",
        side: "corp",
        cards: [{ cardId: 432, quantity: 3 }],
      },
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;
    const context = liveContext();

    const conversion = context.chooseSemanticRuntimeAction(input, {});
    expect(conversion).toMatchObject({
      actionId: accounts.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    const afterConversion = structuredClone(input);
    afterConversion.playerView.stateVersion = 2;
    afterConversion.playerView.own.clicks = 1;
    afterConversion.playerView.own.credits = 9;
    afterConversion.playerView.own.gripOrHq =
      afterConversion.playerView.own.gripOrHq.filter(
        (card) => card.instanceId !== accountsCard.instanceId,
      );
    afterConversion.legalActions = [
      structuredClone(draw),
      structuredClone(credit),
    ];
    for (const action of afterConversion.legalActions) {
      action.expiresAtStateVersion = afterConversion.playerView.stateVersion;
    }
    afterConversion.playerView.legalActions = afterConversion.legalActions;

    const revalidatedDraw = context.chooseSemanticRuntimeAction(
      afterConversion,
      {},
    );
    expect(revalidatedDraw).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(afterConversion);
    expect(portfolioContainsGeneralScoreNeed(portfolio)).toBe(false);
  });

  it("does not invent a generic card-development root without an exact parent need", () => {
    resetResidentPlanPortfolioMemory();
    const pacifica = visibleCard("pacifica", "corp", "asset", {
      definitionId: 546,
      title: "Pacifica Regional AI",
    });
    const installNewRemote = legalAction(
      "install-pacifica-new-remote",
      "corp",
      "install_card",
      "Install Pacifica Regional AI in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: pacifica.instanceId,
        payload: {
          cardId: pacifica.instanceId,
          serverId: "new_remote",
          placement: "root",
        },
      },
    );
    const installExistingRemote = legalAction(
      "install-pacifica-remote-1",
      "corp",
      "install_card",
      "Install Pacifica Regional AI in remote 1",
      { credits: 0, clicks: 1 },
      {
        source: pacifica.instanceId,
        payload: {
          cardId: pacifica.instanceId,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const input = aiInput("corp", [installNewRemote, installExistingRemote]);
    input.playerView.own.gripOrHq = [pacifica];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
    ];

    expect(() => liveContext().chooseSemanticRuntimeAction(input, {})).toThrow(
      expect.objectContaining({ code: "missing_plan_module_coverage" }),
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) =>
          instance.moduleId === "corp.hand_and_agenda_management" &&
          instance.dedupeKey.startsWith("develop:"),
      ) ?? false,
    ).toBe(false);
  });

  it("binds score-acceleration setup to the exact blocked score parent and need", () => {
    resetResidentPlanPortfolioMemory();
    const agenda = visibleCard("agenda", "corp", "agenda", {
      definitionId: 413,
      title: "Executive Extraction",
      advancementRequirement: 3,
      agendaPoints: 2,
    });
    const chicago = visibleCard("chicago", "corp", "asset", {
      definitionId: 524,
      title: "Chicago Branch",
    });
    const installAgenda = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install Executive Extraction in remote 1",
      { credits: 0, clicks: 1 },
      {
        source: agenda.instanceId,
        payload: {
          cardId: agenda.instanceId,
          serverId: "r1",
          placement: "root",
        },
      },
    );
    const installChicago = legalAction(
      "install-chicago",
      "corp",
      "install_card",
      "Install Chicago Branch in remote 2",
      { credits: 3, clicks: 1 },
      {
        source: chicago.instanceId,
        payload: {
          cardId: chicago.instanceId,
          serverId: "r2",
          placement: "root",
        },
      },
    );
    const input = aiInput("corp", [installAgenda, installChicago]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [agenda, chicago];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1"),
      server("r2"),
    ];
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    input.playerView.legalActions = input.legalActions;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const parentInstanceId = planInstanceIdForProposal({ moduleId: "corp.score_agenda", dedupeKey: "agenda:agenda:r1" });
    const parentNeedId = "score-setup:agenda:agenda:r1:chicago";

    expect(decision).toMatchObject({
      actionId: installChicago.actionId,
      reasonCode: "plan_first.corp.hand_and_agenda_management",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        `plan_first_root:${parentInstanceId}`,
        `plan_first_executor:${planInstanceIdForProposal({ moduleId: "corp.hand_and_agenda_management", dedupeKey: "score-setup:agenda:agenda:r1:chicago" })}`,
        "plan_priority_class:P4",
        `plan_priority_delegated_from:${parentInstanceId}`,
        `plan_priority_need:${parentNeedId}`,
        "plan_assessment_evidence:corp_score_acceleration_campaign_setup:524:agenda:agenda:r1",
      ]),
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.instanceId === parentInstanceId,
      ),
    ).toMatchObject({
      openNeedIds: [parentNeedId],
      viability: "ready",
    });
  });

  it.each([
    ["missing definition", "missing_card_definition", false],
    ["missing projected type", "invalid_player_view_card_projection", true],
  ] as const)(
    "fails closed for a known own card with %s",
    (_label, expectedCode, removeType) => {
      resetResidentPlanPortfolioMemory();
      const draw = legalAction("draw", "corp", "draw_card", "Draw a card", {
        credits: 0,
        clicks: 1,
      });
      const input = aiInput("corp", [draw]);
      const card = visibleCard("invalid-card", "corp", "operation", {
        definitionId: removeType
          ? 507
          : syntheticCardDefinitionId("missing-definition"),
      });
      if (removeType) delete card.type;
      input.playerView.own.gripOrHq = [card];

      expect(() =>
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toThrowError(expectedCode);
    },
  );

  it("fails closed when a projected agenda value is not finite", () => {
    resetResidentPlanPortfolioMemory();
    const agenda = visibleCard("agenda-with-wrong-points", "corp", "agenda", {
      definitionId: 406,
      agendaPoints: Number.NaN,
    });
    const install = legalAction(
      "install-agenda",
      "corp",
      "install_card",
      "Install agenda",
      { credits: 0, clicks: 1 },
      {
        source: agenda.instanceId,
        payload: { serverId: "new_remote", placement: "root" },
      },
    );
    const input = aiInput("corp", [install]);
    input.playerView.own.gripOrHq = [agenda];

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("invalid_player_view_card_projection");
  });

  it("fails closed when a legal score action omits its agenda target", () => {
    resetResidentPlanPortfolioMemory();
    const input = aiInput("corp", [
      legalAction("score-without-target", "corp", "score_agenda", "Score", {
        credits: 0,
      }),
    ]);

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_action_semantics");
  });

  it("routes a sole zero-click EndTurn through the explicit completion plan", () => {
    resetResidentPlanPortfolioMemory();
    const action = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      {
        credits: 0,
        clicks: 0,
      },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [action]);
    input.playerView.own.clicks = 0;
    input.playerView.opponent.deckCount = 1;
    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "end",
      reasonCode: "plan_first.runner.complete_turn",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain("plan_priority_reason:turn_completion");
    expect(decision.evidence).toContain("plan_within_class_value:-10000");
  });

  it("keeps a finite basic-credit economy action productive when no parent-bound development route exists", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [credit, end]);
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 4;
    input.playerView.opponent.deckCount = 10;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("retains Loan from Chiba instead of treating its card EndTurn as standard completion", () => {
    resetResidentPlanPortfolioMemory();
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const loanEnd = legalAction(
      "runner.loan.end_turn",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          sourceDefinitionId: 380,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 454,
          cardImplementationAbilityKey: "trash_at_end_of_turn",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "unpayable",
        },
      },
    );
    const input = aiInput("runner", [loanEnd, standardEnd]);
    input.playerView.own.clicks = 0;
    input.playerView.own.credits = 9;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: standardEnd.actionId,
      reasonCode: "plan_first.runner.complete_turn",
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:runner_resource_leave_unpayable_without_action_capacity",
    );
  });

  it("funds an exact unpayable Loan lifecycle parent through a guaranteed same-turn route", () => {
    resetResidentPlanPortfolioMemory();
    const loanEnd = legalAction(
      "runner.loan.end_turn",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          sourceDefinitionId: 380,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 454,
          cardImplementationAbilityKey: "trash_at_end_of_turn",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "unpayable",
        },
      },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [loanEnd, credit, standardEnd]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 9;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      decisionDebug: {
        planKind: "runner.economy",
        planFirstDecision: {
          priority: {
            effectiveClass: "P5",
            reasonCode: "development_need",
            parentNeedId: "resource-lifecycle-support:loan-1",
          },
          selectedPlan: {
            parentInstanceId: loanLifecycleId,
            parentNeedId: "resource-lifecycle-support:loan-1",
          },
          route: { actionId: credit.actionId },
        },
      },
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      `plan_first_executor:${loanSupportId}`,
    );
    expect(decision.evidence).toContain("plan_priority_class:P5");
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: loanLifecycleId,
      executorInstanceId: loanSupportId,
      instances: expect.arrayContaining([
        expect.objectContaining({
          instanceId: loanLifecycleId,
          openNeedIds: ["resource-lifecycle-support:loan-1"],
        }),
        expect.objectContaining({
          instanceId: loanSupportId,
          parentInstanceId: loanLifecycleId,
          parentNeedId: "resource-lifecycle-support:loan-1",
        }),
      ]),
    });
  });

  it("requires a full exact Loan funding route instead of shortening the lifecycle gap", () => {
    resetResidentPlanPortfolioMemory();
    const loanEnd = legalAction(
      "runner.loan.end_turn",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "unpayable",
        },
      },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [loanEnd, credit, standardEnd]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 8;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe(credit.actionId);
    expect(decision.reasonCode).toBe("plan_first.runner.economy");
    expect((decision.evidence ?? []).join("\n")).not.toContain(
      "resource-lifecycle-support:loan-1",
    );
    expect(decision.evidence).toContain(
      `plan_portfolio_blocked_evidence:${loanLifecycleId}:runner_resource_exact_funding_route_unavailable`,
    );
  });

  it("does not create lifecycle funding or leave play without an exact payment quote", () => {
    resetResidentPlanPortfolioMemory();
    const loanEnd = legalAction(
      "runner.loan.end_turn",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          cardImplementationLifecycleAction: "end_of_runner_turn",
        },
      },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [loanEnd, credit, standardEnd]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 9;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe(credit.actionId);
    expect(decision.reasonCode).toBe("plan_first.runner.economy");
    expect(decision.actionId).not.toBe(loanEnd.actionId);
    expect((decision.evidence ?? []).join("\n")).not.toContain(
      "resource-lifecycle-support:loan-1",
    );
    expect(decision.evidence).toContain(
      `plan_portfolio_blocked_evidence:${loanLifecycleId}:runner_resource_leave_payment_quote_unknown`,
    );
  });

  it("uses Loan from Chiba's card EndTurn only as a profitable lifecycle step after clicks are spent", () => {
    resetResidentPlanPortfolioMemory();
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const loanEnd = legalAction(
      "runner.loan.end_turn",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          sourceDefinitionId: 380,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 454,
          cardImplementationAbilityKey: "trash_at_end_of_turn",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "payable",
        },
      },
    );
    const input = aiInput("runner", [loanEnd, standardEnd]);
    input.playerView.own.clicks = 0;
    input.playerView.own.credits = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: loanEnd.actionId,
      reasonCode: "plan_first.runner.resource_lifecycle",
      decisionDebug: { planKind: "runner.resource_lifecycle" },
    });
  });

  it("keeps an unquoted voluntary resource self-trash fail-closed inside resource lifecycle while another exact route acts", () => {
    resetResidentPlanPortfolioMemory();
    const selfTrash = legalAction(
      "runner.crash-space.self-trash",
      "runner",
      "activated_card_ability",
      "Trash installed resource",
      { credits: 0, clicks: 1 },
      {
        source: "resource-1",
        payload: {
          cardId: "resource-1",
          sourceDefinitionId: 48,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "trash_source_action",
          cardImplementationAbilityId: canonicalCapabilityId(
            48,
            capabilityKey("trash_source_action"),
          ),
          cardImplementationAbilityTiming: "runner_main",
          cardImplementationTrashesSource: true,
        },
      },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [selfTrash, credit, standardEnd]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 3;
    input.playerView.opponent.deckCount = 23;
    const unquotedResource = visibleCard("resource-1", "runner", "resource");
    delete unquotedResource.definitionId;
    input.playerView.own.rig = [unquotedResource];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === selfTrash.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        "assessment_unknown:runner.resource_lifecycle:runner_resource_self_trash_assessment_unknown:trash_source_action",
      ]),
    });
  });

  it("retains a positive-lifecycle self-trash resource and completes the turn when no visible hazard exists", () => {
    resetResidentPlanPortfolioMemory();
    const selfTrash = legalAction(
      "runner.crash-space.self-trash",
      "runner",
      "activated_card_ability",
      "Crash Space trashen",
      { credits: 0, clicks: 1 },
      {
        source: "crash-space",
        payload: {
          cardId: "crash-space",
          sourceDefinitionId: 48,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: "trash_source_action",
          cardImplementationAbilityId: 63,
          cardImplementationAbilityTiming: "runner_main",
          cardImplementationTrashesSource: true,
        },
      },
    );
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [selfTrash, standardEnd]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 11;
    input.playerView.opponent.deckCount = 19;
    input.playerView.own.rig = [
      visibleCard("crash-space", "runner", "resource", {
        definitionId: 48,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: standardEnd.actionId,
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === selfTrash.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        "explicitly_nonproductive:runner.resource_lifecycle:runner_resource_self_trash_deferred_without_visible_hazard",
      ]),
    });
  });

  it("retains a payable Loan while spending its remaining productive click", () => {
    resetResidentPlanPortfolioMemory();
    const loanEnd = legalAction(
      "runner.loan.end_turn",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          sourceDefinitionId: 380,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 454,
          cardImplementationAbilityKey: "trash_at_end_of_turn",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "payable",
        },
      },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [loanEnd, credit, standardEnd]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe(credit.actionId);
    expect(decision.reasonCode).toBe("plan_first.runner.economy");
    expect(decision.actionId).not.toBe(loanEnd.actionId);
    expect(decision.evidence).toContain(
      `plan_portfolio_blocked_evidence:${loanLifecycleId}:runner_resource_leave_deferred_until_capacity_spent`,
    );
  });

  it("keeps two profitable Loan from Chiba EndTurns covered by separate lifecycle plans", () => {
    resetResidentPlanPortfolioMemory();
    const standardEnd = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const firstLoanEnd = legalAction(
      "runner.loan-1.end_turn",
      "runner",
      "end_turn",
      "Trash first Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-1",
        payload: {
          cardId: "loan-1",
          sourceDefinitionId: 380,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 454,
          cardImplementationAbilityKey: "trash_at_end_of_turn",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "payable",
        },
      },
    );
    const secondLoanEnd = legalAction(
      "runner.loan-2.end_turn",
      "runner",
      "end_turn",
      "Trash second Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      {
        source: "loan-2",
        payload: {
          cardId: "loan-2",
          sourceDefinitionId: 380,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 454,
          cardImplementationAbilityKey: "trash_at_end_of_turn",
          cardImplementationLifecycleAction: "end_of_runner_turn",
          cardImplementationLifecycleLeavePlayPaymentAmount: 10,
          cardImplementationLifecycleLeavePlayPaymentStatus: "payable",
        },
      },
    );
    const input = aiInput("runner", [firstLoanEnd, secondLoanEnd, standardEnd]);
    input.playerView.own.clicks = 0;
    input.playerView.own.credits = 20;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
      visibleCard("loan-2", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect([firstLoanEnd.actionId, secondLoanEnd.actionId]).toContain(
      decision.actionId,
    );
    expect(decision).toMatchObject({
      reasonCode: "plan_first.runner.resource_lifecycle",
      decisionDebug: { planKind: "runner.resource_lifecycle" },
    });
  });

  it("reconciles older resident memory before completing an exhausted turn [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const context = liveContext();
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const first = aiInput("runner", [credit]);
    first.playerView.own.credits = 0;
    context.chooseSemanticRuntimeAction(first, {});

    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      {
        credits: 1,
        clicks: 0,
      },
      { source: "game_rule" },
    );
    const later = aiInput("runner", [end]);
    later.decisionId = first.decisionId;
    later.playerView.stateVersion = first.playerView.stateVersion + 10;
    bindFixtureActionsToCurrentDecision(later);
    later.playerView.own.clicks = 0;
    later.playerView.opponent.deckCount = 1;

    expect(
      context.chooseSemanticRuntimeAction(later, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "end",
      reasonCode: "plan_first.runner.complete_turn",
      fallbackUsed: false,
    });
  });

  it("fails closed when only EndTurn remains despite unused clicks", () => {
    resetResidentPlanPortfolioMemory();
    const action = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      {
        credits: 0,
        clicks: 0,
      },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [action]);
    input.playerView.own.clicks = 3;
    input.playerView.opponent.deckCount = 1;

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("selects the standard turn completion instead of an unsafe card-scoped EndTurn", () => {
    resetResidentPlanPortfolioMemory();
    const unsafeCardEndTurn = legalAction(
      "r9.loan",
      "runner",
      "end_turn",
      "Trash Loan from Chiba and end turn",
      { credits: 0, clicks: 0 },
      { source: "loan-1", payload: { cardId: "loan-1" } },
    );
    const standardEndTurn = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [unsafeCardEndTurn, standardEndTurn]);
    input.playerView.own.clicks = 0;
    input.playerView.own.credits = 0;
    input.playerView.opponent.deckCount = 1;
    input.playerView.own.rig = [
      visibleCard("loan-1", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "r9",
      reasonCode: "plan_first.runner.complete_turn",
      fallbackUsed: false,
    });
  });

  it("does not select EndTurn while a productive LegalAction remains", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction("end", "runner", "end_turn", "End turn", {
      credits: 0,
      clicks: 0,
    });
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [end, credit]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 0;
    input.playerView.opponent.deckCount = 10;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("uses finite P6 reserve and converts otherwise unused current-turn capacity into exact basic liquidity", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [end, credit]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 2;
    input.playerView.opponent.deckCount = 10;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      decisionDebug: {
        planKind: "runner.economy",
        planFirstDecision: {
          priority: {
            effectiveClass: "P6",
            p6Contract: "bounded_plan_contract",
          },
          route: { actionId: credit.actionId },
        },
      },
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:runner_finite_portfolio_credit_reserve",
    );
    expect(decision.evidence).toContain("plan_priority_class:P6");

    resetResidentPlanPortfolioMemory();
    const reserveSatisfied = aiInput("runner", [end, credit]);
    reserveSatisfied.playerView.own.clicks = 3;
    reserveSatisfied.playerView.own.credits = 20;
    reserveSatisfied.playerView.opponent.deckCount = 10;
    const remainingCapacity = liveContext().chooseSemanticRuntimeAction(
      reserveSatisfied,
      {},
    );
    expect(remainingCapacity).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          priority: {
            effectiveClass: "P6",
            p6Contract: "bounded_plan_contract",
          },
          route: { actionId: credit.actionId },
        },
      },
    });
    expect(remainingCapacity.evidence ?? []).toContain(
      "plan_assessment_evidence:runner_engine_certified_remaining_capacity_liquidity",
    );
    expectSelectedRunnerLiquidity(residentPlanPortfolioSnapshot(reserveSatisfied));
  });

  it("keeps a stronger cost-free installed credit action after the reserve is satisfied", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction("credit", "runner", "gain_credit", "1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const tool = legalAction(
      "installed-credit-tool",
      "runner",
      "activated_card_ability",
      "2 Credits",
      { credits: 0, clicks: 1 },
      {
        source: "installed-tool",
        payload: {
          cardId: "installed-tool",
          gainCreditsAmount: 2,
          effectKind: "gain_credits",
        },
      },
    );
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [credit, tool, end]);
    input.playerView.own.credits = 20;
    input.playerView.own.clicks = 3;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.rig = [
      visibleCard("installed-tool", "runner", "program", {
        definitionId: 257,
      }),
    ];
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: tool.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("opens one bounded option-development draw after a saturated all-liquidity Runner turn", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end-liquidity-saturation",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit-liquidity-saturation",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction(
      "draw-liquidity-saturation",
      "runner",
      "draw_card",
      "Draw 1 card",
      { credits: 0, clicks: 1 },
      { source: "basic_action" },
    );
    const context = liveContext({
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 5,
        fundingNeed: false,
        evidence: ["test_reserve_satisfied"],
      }),
    });
    const input = aiInput("runner", [end, credit, draw]);
    input.playerView.turnSerial = 12;
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 20;
    input.playerView.own.stackOrRdCount = 30;
    input.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, index) =>
      visibleCard(`saturated-grip-${index}`, "runner", "event"),
    );
    input.playerView.opponent.deckCount = 20;
    input.eventTail = Array.from({ length: 4 }, (_, index) => ({
      eventId: index + 1 + 1,
      type: "gain_credit",
      stateVersionBefore: index,
      stateVersionAfter: index + 1,
      turnSerial: 10,
      stateHashAfter: `fnv1a:previous-liquidity-${index}`,
      visibilityClass: "private_to_side" as const,
      publicPayload: { actor: "runner" as const, actionType: "gain_credit" },
    }));

    const developmentDecision = context.chooseSemanticRuntimeAction(input, {});
    expect(developmentDecision).toMatchObject({
      actionId: draw.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
        planFirstDecision: {
          priority: { effectiveClass: "P5" },
          route: { actionId: draw.actionId },
        },
      },
    });
    expect(developmentDecision.evidence).toContain("plan_priority_class:P5");
    const optionPortfolio = residentPlanPortfolioSnapshot(input);
    const expectSaturationDraw = (portfolio: typeof optionPortfolio) =>
      expect(portfolio?.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )).toMatchObject({
        moduleId: "runner.develop_board_and_hand",
        moduleState: {
          kind: "development",
          signal: {
            evidenceCode: "runner_repeated_liquidity_saturation_opens_option_development",
            actionIds: expect.arrayContaining([draw.actionId]),
          },
        },
      });
    expectSaturationDraw(optionPortfolio);

    input.playerView.stateVersion += 1;
    input.playerView.own.clicks = 3;
    input.playerView.own.stackOrRdCount = 29;
    input.eventTail.push({
      eventId: input.playerView.stateVersion + 1,
      type: "draw_card",
      stateVersionBefore: input.playerView.stateVersion - 1,
      stateVersionAfter: input.playerView.stateVersion,
      turnSerial: 12,
      visibilityClass: "private_to_side",
      publicPayload: { actor: "runner", actionType: "draw_card" },
    });
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.economy" },
    });

    for (let index = 0; index < 3; index += 1) {
      input.eventTail.push({
        eventId: input.playerView.stateVersion + index + 1 + 1,
        type: "gain_credit",
        stateVersionBefore: input.playerView.stateVersion + index,
        stateVersionAfter: input.playerView.stateVersion + index + 1,
        turnSerial: 12,
        visibilityClass: "private_to_side",
        publicPayload: { actor: "runner", actionType: "gain_credit" },
      });
    }
    input.playerView.stateVersion += 3;
    input.playerView.turnSerial = 14;
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 23;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: draw.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
        planFirstDecision: { route: { actionId: draw.actionId } },
      },
    });
  });

  it("does not call a mixed previous Runner turn liquidity saturation", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end-mixed-liquidity-turn",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit-mixed-liquidity-turn",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction(
      "draw-mixed-liquidity-turn",
      "runner",
      "draw_card",
      "Draw 1 card",
      { credits: 0, clicks: 1 },
      { source: "basic_action" },
    );
    const input = aiInput("runner", [end, credit, draw]);
    input.playerView.turnSerial = 12;
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 20;
    input.playerView.own.stackOrRdCount = 30;
    input.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, index) =>
      visibleCard(`mixed-grip-${index}`, "runner", "event"),
    );
    input.playerView.opponent.deckCount = 20;
    input.eventTail = [
      ...Array.from({ length: 3 }, (_, index) => ({
        eventId: index + 1 + 1,
        type: "gain_credit",
        stateVersionBefore: index,
        stateVersionAfter: index + 1,
        turnSerial: 10,
        stateHashAfter: `fnv1a:mixed-liquidity-${index}`,
        visibilityClass: "private_to_side" as const,
        publicPayload: { actor: "runner" as const, actionType: "gain_credit" },
      })),
      {
        eventId: 5,
        type: "install_card",
        stateVersionBefore: 3,
        stateVersionAfter: 4,
        turnSerial: 10,
        visibilityClass: "public" as const,
        publicPayload: {
          actor: "runner" as const,
          actionType: "install_card",
        },
      },
    ];

    expect(
      liveContext({
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 5,
          fundingNeed: false,
          evidence: ["test_reserve_satisfied"],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("keeps the finite turn-liquidity target stable through all remaining normal clicks", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const context = liveContext({
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 5,
        desiredCreditReserve: 12,
        creditReservePolicy: {
          phase: "midgame",
          contestReserve: 0,
        },
        fundingNeed: true,
        evidence: ["test_midgame_reserve"],
      }),
    });
    const input = aiInput("runner", [end, credit]);
    input.playerView.turnSerial = 12;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 14;
    input.playerView.opponent.deckCount = 10;

    for (const [offset, credits, clicks] of [
      [0, 14, 3],
      [1, 15, 2],
      [2, 16, 1],
    ] as const) {
      input.playerView.stateVersion += offset === 0 ? 0 : 1;
      input.playerView.own.credits = credits;
      input.playerView.own.clicks = clicks;
      for (const action of input.legalActions) {
        action.expiresAtStateVersion = input.playerView.stateVersion;
      }
      const decision = context.chooseSemanticRuntimeAction(input, {});
      expect(decision).toMatchObject({
        actionId: credit.actionId,
        reasonCode: "plan_first.runner.economy",
        fallbackUsed: false,
      });
      expectSelectedRunnerLiquidity(residentPlanPortfolioSnapshot(input), 17);
    }
  });

  it("rebases completed turn liquidity after external credits leave normal clicks", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end-external-liquidity",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit-external-liquidity",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const context = liveContext();
    const input = aiInput("runner", [end, credit]);
    input.playerView.turnSerial = 13;
    input.playerView.own.stackOrRdCount = 30;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 14;
    input.playerView.opponent.deckCount = 10;

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expectSelectedRunnerLiquidity(residentPlanPortfolioSnapshot(input), 17);

    input.playerView.stateVersion += 1;
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 20;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.economy",
      },
    });
    expectSelectedRunnerLiquidity(residentPlanPortfolioSnapshot(input), 22);
  });

  it("ends the turn when every remaining install route is explicitly rejected", () => {
    resetResidentPlanPortfolioMemory();
    const cardInstanceId = "deferred-program";
    const directInstall = legalAction(
      "install-direct",
      "runner",
      "install_card",
      "Install deferred program",
      { credits: 0, clicks: 1 },
      { source: cardInstanceId, payload: { cardId: cardInstanceId } },
    );
    const replacementInstall = legalAction(
      "install-with-replacement",
      "runner",
      "install_card",
      "Install deferred program after trashing a program",
      { credits: 0, clicks: 1 },
      {
        source: cardInstanceId,
        payload: {
          cardId: cardInstanceId,
          trashBeforeInstall: "installed-program",
        },
      },
    );
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [directInstall, replacementInstall, end]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 12;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = [
      visibleCard(cardInstanceId, "runner", "program", {
        definitionId: syntheticCardDefinitionId("deferred-program-definition"),
      }),
    ];
    const deferred = handEvaluation({
      cardInstanceId,
      definitionId: syntheticCardDefinitionId("deferred-program-definition"),
      legalActionId: directInstall.actionId,
      priority: 500,
      deferReason: "preserve_credit_floor",
      duplicateRole: "none",
      finalInstallFit: -500,
    });

    expect(
      liveContext({
        evaluateRunnerHandDevelopment: () => [deferred],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: end.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
    });
  });

  it("uses its finite economy plan instead of generic option development when hand capacity is full", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction("draw", "runner", "draw_card", "Draw", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [end, credit, draw]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 4;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
      visibleCard("grip-4", "runner", "event"),
      visibleCard("grip-5", "runner", "event"),
    ];
    input.playerView.opponent.deckCount = 10;

    const context = liveContext();
    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("keeps only an exact current parent need on a shared-server coverage gap", () => {
    const requesterPlanInstanceId = rdPressurePlanId;
    const acceptedNeedId = "coverage:breaker_sentry:run:basic-rd";
    const alternativeNeedId = "coverage:breaker_sentry:run:event-rd";
    const gap = (gapId: string) =>
      ({
        gapId,
        requiredRole: "breaker_sentry",
        requesterModuleId: "runner.pressure_central",
        requesterPlanInstanceId,
        requesterNeedId: gapId,
        priorityClass: "P5",
        evidenceCode: "test_shared_server_coverage",
        deckHasAnswer: true,
        answerInHand: false,
        fundingActionIds: [],
        directSearchActionIds: [],
        searchEngineSetupActionIds: [],
        drawForAnswerActionIds: ["r8"],
      }) as never;

    const reconciled = reconcileRunnerCoverageRequesterBindings({
      coverageGaps: [gap(acceptedNeedId), gap(alternativeNeedId)],
      centralPressure: [
        {
          pressureId: "central:rd",
          serverId: "rd",
          purpose: "multiaccess",
          strategyLineIds: [],
          priorityClass: "P4",
          reachable: false,
          marginalValue: 60,
          evidenceCode: "test_parent_waits_for_exact_support",
          supportNeedId: acceptedNeedId,
          runActionIds: [],
          runActionValues: {},
          runActionEvidence: {},
        },
      ] as never,
      remoteContests: [],
    });

    expect(reconciled).toEqual([
      expect.objectContaining({
        gapId: acceptedNeedId,
        requesterPlanInstanceId,
        requesterNeedId: acceptedNeedId,
      }),
      expect.not.objectContaining({
        requesterPlanInstanceId: expect.anything(),
        requesterNeedId: expect.anything(),
      }),
    ]);
    expect(reconciled[1]).toMatchObject({ gapId: alternativeNeedId });
  });

  it("keeps a productive basic draw covered when spare hand capacity opens generic development", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction("draw", "runner", "draw_card", "Draw", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [end, credit, draw]);
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 6;
    input.playerView.own.stackOrRdCount = 26;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
    ];
    input.playerView.opponent.deckCount = 15;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          turnPlanning: {
            coverage: { status: "pass", coveragePercent: 100 },
          },
        },
      },
    });
  });

  it("binds productive non-run development to an unrealized recurring-economy horizon", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const draw = legalAction("draw", "runner", "draw_card", "Draw", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [end, credit, draw]);
    input.playerView.own.credits = 0;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = Array.from({ length: 6 }, (_, index) =>
      visibleCard(`grip-${index}`, "runner", "event"),
    );
    input.playerView.own.rig = [
      visibleCard("conference", "runner", "resource", {
        definitionId: 396,
        title: "Top Runners' Conference",
      }),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.economy",
      },
    });
  });

  it("installs a compatible recurring breaker-credit engine through its specialized owner", () => {
    resetResidentPlanPortfolioMemory();
    const vewy = visibleCard("vewy-in-grip", "runner", "program", {
      definitionId: 283,
      title: "Vewy Vewy Quiet",
      installCost: 4,
      memoryCost: 1,
    });
    const installVewy = legalAction(
      "install-vewy",
      "runner",
      "install_card",
      "Vewy Vewy Quiet installieren",
      { credits: 4, clicks: 1 },
      {
        source: vewy.instanceId,
        payload: { cardId: vewy.instanceId },
      },
    );
    const credit = legalAction(
      "credit-after-vewy",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [installVewy, credit]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 4;
    input.playerView.own.stackOrRdCount = 30;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 1;
    input.playerView.own.gripOrHq = [vewy];
    input.playerView.own.rig = [
      visibleCard("codecracker-installed", "runner", "program", {
        definitionId: 226,
        subtypes: ["icebreaker", "decoder"],
      }),
    ];

    const decision = liveContext({
      runnerStrategicIntentForInput: recurringProgramSearchIntent,
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: vewy.instanceId,
          definitionId: 283,
          legalActionId: installVewy.actionId,
          priority: 80,
          duplicateRole: "none",
          finalInstallFit: 80,
          cardType: "program",
          installCost: 4,
          memoryCost: 1,
          creditsAfterInstall: 6,
          currentNeed: "useful_now",
          developmentRole: "economy_engine",
          strategicFit: "strong",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 5,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installVewy.actionId,
      reasonCode: "plan_first.runner.recurring_economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.recurring_economy",
        planFirstDecision: {
          selectedPlan: {
            moduleId: "runner.recurring_economy",
            phase: "install",
          },
          route: {
            actionId: installVewy.actionId,
          },
        },
      },
    });
  });

  it("lets the recurring-economy owner install a declared killer-credit engine", () => {
    resetResidentPlanPortfolioMemory();
    const corolla = visibleCard("corolla-declared", "runner", "hardware", {
      definitionId: 336,
      title: "Corolla Speed Chip",
      installCost: 1,
    });
    const installCorolla = legalAction(
      "install-declared-corolla",
      "runner",
      "install_card",
      "Corolla Speed Chip installieren",
      { credits: 1, clicks: 1 },
      {
        source: corolla.instanceId,
        payload: { cardId: corolla.instanceId },
      },
    );
    const input = aiInput("runner", [
      installCorolla,
      legalAction(
        "credit-after-declared-corolla",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
      ),
    ]);
    input.playerView.own.credits = 8;
    input.playerView.own.clicks = 4;
    input.playerView.own.stackOrRdCount = 30;
    input.playerView.own.gripOrHq = [corolla];
    input.playerView.own.rig = [
      visibleCard("loony-goon-declared", "runner", "program", {
        definitionId: 252,
        subtypes: ["icebreaker", "killer"],
      }),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "declared-killer-credit-engine",
      side: "runner",
      cards: [
        { cardId: 252, quantity: 2 },
        { cardId: 336, quantity: 1 },
      ],
    });

    const decision = liveContext({
      runnerStrategicIntentForInput: () => ({
        ...recurringProgramSearchIntent(),
        engineProviders: [
          ...recurringProgramSearchIntent().engineProviders,
          {
            providerId: "runner.provider:336",
            cardId: 336,
            copies: 1,
            capabilities: ["runner.economy.recurring_breaker"],
            supportCapabilities: [],
            persistence: "persistent",
            additivity: "additive_to_compatible_demand",
            compatibleDemandIds: ["runner.demand.breaker_credit"],
            evidence: ["test:declared_killer_credit_provider"],
          },
        ],
      }),
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: corolla.instanceId,
          definitionId: 336,
          legalActionId: installCorolla.actionId,
          priority: 0,
          duplicateRole: "none",
          finalInstallFit: 0,
          cardType: "hardware",
          installCost: 1,
          creditsAfterInstall: 7,
          deferReason: "no_current_need",
          currentNeed: "none",
          developmentRole: "unknown",
          strategicFit: "weak",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 5,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installCorolla.actionId,
      reasonCode: "plan_first.runner.recurring_economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.recurring_economy",
        planFirstDecision: {
          selectedPlan: {
            moduleId: "runner.recurring_economy",
            phase: "install",
          },
          route: { actionId: installCorolla.actionId },
        },
      },
    });
  });

  it("leaves an undeclared restricted-credit card with the development owner", () => {
    resetResidentPlanPortfolioMemory();
    const corolla = visibleCard("corolla-in-grip", "runner", "hardware", {
      definitionId: 336,
      title: "Corolla Speed Chip",
      installCost: 1,
    });
    const installCorolla = legalAction(
      "install-corolla",
      "runner",
      "install_card",
      "Corolla Speed Chip installieren",
      { credits: 1, clicks: 1 },
      {
        source: corolla.instanceId,
        payload: { cardId: corolla.instanceId },
      },
    );
    const credit = legalAction(
      "credit-after-corolla",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [installCorolla, credit]);
    input.playerView.own.credits = 8;
    input.playerView.own.clicks = 4;
    input.playerView.own.stackOrRdCount = 30;
    input.playerView.own.gripOrHq = [corolla];
    input.playerView.own.rig = [
      visibleCard("loony-goon-installed", "runner", "program", {
        definitionId: 252,
        subtypes: ["icebreaker", "killer"],
      }),
    ];

    const decision = liveContext({
      runnerStrategicIntentForInput: recurringProgramSearchIntent,
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: corolla.instanceId,
          definitionId: 336,
          legalActionId: installCorolla.actionId,
          priority: 250,
          duplicateRole: "none",
          finalInstallFit: 80,
          cardType: "hardware",
          installCost: 1,
          creditsAfterInstall: 7,
          currentNeed: "acute",
          developmentRole: "breaker_or_rig_piece",
          strategicFit: "strong",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 5,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installCorolla.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
        planFirstDecision: {
          selectedPlan: { moduleId: "runner.develop_board_and_hand" },
          route: { actionId: installCorolla.actionId },
        },
      },
    });
  });

  it("lets a valuable visible run preempt the resident investment after its first payout", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd-after-payout",
      "runner",
      "start_run",
      "Run R&D after payout",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit-after-payout",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    const conference = visibleCard("conference", "runner", "resource", {
      definitionId: 396,
      title: "Top Runners' Conference",
    });
    input.playerView.own.rig = [conference];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    input.eventTail = [
      {
        eventId: 3,
        type: "automatic_effects_resolved",
        stateVersionBefore: 1,
        stateVersionAfter: 2,
        visibilityClass: "public",
        publicPayload: {
          resolvedEffects: [
            {
              effectId: 0,
              kind: "gain_credits",
              visibility: "public",
              side: "runner",
              amount: 2,
              reason: "start_of_turn",
              sourceCardInstanceId: conference.instanceId,
              sourceDefinitionId: 396,
            },
            {
              effectId: 1,
              kind: "gain_credits",
              visibility: "public",
              side: "runner",
              amount: 2,
              reason: "start_of_turn",
              sourceCardInstanceId: "earlier-conference-copy",
              sourceDefinitionId: 396,
            },
          ],
        },
      },
    ];
    const valuableRun = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      recommendation: "run_now" as const,
      pathPassability: "reachable" as const,
      score: 450,
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [valuableRun],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.pressure_central" },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.recurring_economy",
      ),
    ).toMatchObject({
      viability: "blocked",
      moduleState: {
        signal: {
          investmentHorizon: {
            realizedPayoutCount: 1,
            futureValueAtRisk: 2,
            bestVisibleRunPayoff: 450,
            decision: "allow_run",
          },
        },
      },
    });
  });

  it("returns execution to the existing run owner after the recurring investment horizon is recouped", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-hq-after-amortization",
      "runner",
      "start_run",
      "Run HQ after amortization",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "credit-after-amortization",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.stateVersion = 2;
    for (const action of [run, credit])
      action.expiresAtStateVersion = input.playerView.stateVersion;
    input.playerView.own.rig = [
      visibleCard("conference", "runner", "resource", {
        definitionId: 396,
        title: "Top Runners' Conference",
      }),
    ];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    input.eventTail = [
      {
        eventId: 3,
        type: "automatic_effects_resolved",
        stateVersionBefore: 1,
        stateVersionAfter: 2,
        visibilityClass: "public",
        publicPayload: {
          resolvedEffects: [0, 1].map((effectId) => ({
            effectId,
            kind: "gain_credits",
            visibility: "public" as const,
            amount: 2,
            side: "runner" as const,
            sourceCardInstanceId: "conference",
            reason: "start_of_turn",
            sourceDefinitionId: 396,
          })),
        },
      },
    ];
    const readyRun = {
      ...safeRuntimeRunTarget(run.actionId, "hq"),
      recommendation: "run_now" as const,
      pathPassability: "reachable" as const,
      score: 180,
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [readyRun],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.pressure_central" },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.recurring_economy",
      ),
    ).toMatchObject({
      viability: "blocked",
      moduleState: {
        signal: {
          investmentHorizon: {
            realizedValue: 4,
            decision: "allow_run",
          },
        },
      },
    });
  });

  it("does not invent recurring-economy ownership for a forged activated gain on an automatic turn-start source", () => {
    resetResidentPlanPortfolioMemory();
    const conference = visibleCard("conference", "runner", "resource", {
      definitionId: 396,
      title: "Top Runners' Conference",
    });
    const ownEconomyAction = legalAction(
      "conference-economy",
      "runner",
      "trigger_ability",
      "Use Conference economy",
      { credits: 0, clicks: 1 },
      {
        source: conference.instanceId,
        payload: {
          gainCreditsAmount: 2,
          cardImplementationAbilityLimit: "once_per_turn_per_source",
        },
      },
    );
    const basicCredit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [ownEconomyAction, basicCredit]);
    input.playerView.own.credits = 0;
    input.playerView.own.rig = [conference];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: ownEconomyAction.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.economy",
      },
    });
  });

  it("uses a P6 pressure plan when restricted action capacity permits only runs", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction("end", "runner", "end_turn", "End turn", {
      credits: 0,
      clicks: 0,
    });
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      {
        credits: 0,
        clicks: 1,
      },
      {
        payload: { serverId: "rd" },
      },
    );
    const input = aiInput("runner", [end, run]);
    input.playerView.own.clicks = 1;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
    ];

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [safeRuntimeRunTarget("run-rd", "rd")],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "run-rd",
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.pressure_central" },
    });
  });

  it("uses only the best admissible target for restricted run capacity", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const runRd = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const runRemote = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [end, runRemote, runRd]);
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
    ];
    input.playerView.opponent.deckCount = 10;
    const rd = safeRuntimeRunTarget("run-rd", "rd");
    const blockedRemote = {
      ...safeRuntimeRunTarget("run-remote", "r1"),
      targetKind: "remote",
      accessTargetKind: "remote",
      pathPassability: "blocked_missing_coverage",
      recommendation: "find_breaker_first",
      score: -320,
      knownAccessState: "known_no_current_payoff",
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [blockedRemote, rd],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "run-rd",
      reasonCode: "plan_first.runner.pressure_central",
    });
  });

  it("does not materialize restricted Archives run capacity against rules-proven empty Archives", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const runArchives = legalAction(
      "run-archives",
      "runner",
      "start_run",
      "Run Archives",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "archives" } },
    );
    const input = aiInput("runner", [end, runArchives]);
    input.playerView.own.clicks = 0;
    input.playerView.opponent.deckCount = 10;
    input.playerView.opponent.discardCount = 0;
    const stalePositiveProjection = {
      ...safeRuntimeRunTarget(runArchives.actionId, "archives"),
      knownAccessState: "fresh" as const,
      recommendation: "run_now" as const,
      score: 120,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [stalePositiveProjection],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "r9",
      reasonCode: "plan_first.runner.complete_turn",
      fallbackUsed: false,
    });
  });

  it("keeps an Engine-restricted multi-run sequence run-window-owned after ordinary central cadence was consumed", () => {
    resetResidentPlanPortfolioMemory();
    const runRd = legalAction(
      "rs.rd.bonus_run.multi-run-event",
      "runner",
      "start_run",
      "Continue sequence run on R&D",
      { credits: 0, clicks: 0 },
      {
        source: "game_rule",
        payload: {
          serverId: "rd",
          effectKind: "run",
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      },
    );
    const input = aiInput("runner", [runRd]);
    input.playerView.own.clicks = 0;
    input.playerView.opponent.deckCount = 10;
    input.playerView.opponent.discardCount = 0;
    input.playerView.turnSerial = 11;
    input.playerView.publicEvents = [
      {
        eventId: 10,
        type: "start_run",
        stateVersionBefore: 8,
        stateVersionAfter: 9,
        turnSerial: 11,
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "rd",
        },
      },
      {
        eventId: 11,
        type: "access_card",
        stateVersionBefore: 9,
        stateVersionAfter: 10,
        turnSerial: 11,
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
          serverId: "rd",
        },
      },
    ];
    input.eventTail = input.playerView.publicEvents;
    const noStandalonePayoff = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      knownAccessState: "known_no_current_payoff" as const,
      recommendation: "do_not_run_now" as const,
      score: -420,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [noStandalonePayoff],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: runRd.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
      },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.convert_run_window",
      ),
    ).toMatchObject({
      parentInstanceId: "rules.restricted_action_sequence",
      moduleState: {
        signal: {
          purposeCode: "continue_engine_restricted_run_sequence",
          evidenceCode: "runner_engine_restricted_run_sequence_continuation",
          actionAssessments: {
            [runRd.actionId]: {
              admissible: true,
            },
          },
        },
      },
    });
  });

  it("keeps an Engine-restricted run-window action exclusively owned when its remote is not independently productive", () => {
    resetResidentPlanPortfolioMemory();
    const runRemote = legalAction(
      "rs.r1.bonus_run.engine-grant",
      "runner",
      "start_run",
      "Continue the Engine-granted run on Remote 1",
      { credits: 0, clicks: 0 },
      {
        payload: {
          serverId: "r1",
          effectKind: "run",
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      },
    );
    const input = aiInput("runner", [runRemote]);
    input.playerView.own.clicks = 0;
    const noStandaloneRemotePayoff = {
      ...safeRuntimeRunTarget(runRemote.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      knownAccessState: "known_no_current_payoff" as const,
      recommendation: "gain_credits_first" as const,
      score: -420,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [noStandaloneRemotePayoff],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: runRemote.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
      },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.convert_run_window",
      ),
    ).toMatchObject({
      parentInstanceId: "rules.restricted_action_sequence",
      moduleState: {
        signal: {
          purposeCode: "continue_engine_restricted_run_sequence",
          actionAssessments: {
            [runRemote.actionId]: {
              admissible: true,
            },
          },
        },
      },
    });
  });

  it("keeps an optional restricted run with its run-window owner but rejects it when the exact route needs a damage buffer", () => {
    resetResidentPlanPortfolioMemory();
    const runRemote = legalAction(
      "rs.r3.wilson-grant",
      "runner",
      "start_run",
      "Wilson run on Remote 3",
      { credits: 0, clicks: 0 },
      {
        payload: {
          serverId: "r3",
          effectKind: "run",
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      },
    );
    const draw = legalAction("r8", "runner", "draw_card", "Draw card", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [runRemote, draw]);
    const unsafeRoute = {
      ...safeRuntimeRunTarget(runRemote.actionId, "r3"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "agenda" as const,
      accessPayoffContestable: false,
      knownAccessState: "known_payoff" as const,
      pathPassability: "blocked_unbreakable" as const,
      recommendation: "draw_for_damage_buffer" as const,
      score: -520,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [unsafeRoute],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: draw.actionId,
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.convert_run_window",
      ),
    ).toMatchObject({
      parentInstanceId: "rules.restricted_action_sequence",
      moduleState: {
        signal: {
          purposeCode: "continue_engine_restricted_run_sequence",
          actionAssessments: {
            [runRemote.actionId]: {
              admissible: false,
            },
          },
        },
      },
    });
  });

  it("declines a Bodyweight successful-run bonus through the existing run-window owner when every offered route is blocked", () => {
    resetResidentPlanPortfolioMemory();
    const bonusRuns = ["hq", "rd", "archives"].map((serverId) =>
      legalAction(
        `rs.${serverId}.bonus_run.onr_v1_123_bodyweight-data-creche`,
        "runner",
        "start_run",
        `Bodyweight run on ${serverId}`,
        { credits: 0, clicks: 0 },
        {
          payload: {
            serverId,
            bonusRunNoClick: true,
            optionalBonusRun: true,
            bonusRunSource: 335,
            restrictedActionGrantActionType: "start_run",
            restrictedActionGrantCostProfile: "no_click",
            restrictedActionGrantRemainingActions: 1,
          },
        },
      ),
    );
    const decline = legalAction(
      "rx.bodyweight.decline_successful_run_extra_run",
      "runner",
      "trigger_ability",
      "Decline Bodyweight bonus run",
      { credits: 0, clicks: 0 },
      {
        source: "bodyweight",
        payload: {
          runnerAbility: "decline_successful_run_extra_run",
          successfulRunExtraRunDecision: "decline",
        },
      },
    );
    const input = aiInput("runner", [...bonusRuns, decline]);
    input.playerView.own.clicks = 0;
    const blockedTargets = bonusRuns.map((run) => ({
      ...safeRuntimeRunTarget(
        run.actionId,
        String(run.payload?.serverId ?? "archives"),
      ),
      pathPassability: "blocked_unpayable" as const,
      recommendation: "gain_credits_first" as const,
      score: -420,
    }));

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => blockedTargets,
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: decline.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
      },
    });
  });

  it("keeps an executable successful-run bonus inside the run-window owner", () => {
    resetResidentPlanPortfolioMemory();
    const bonusRunHq = legalAction(
      "bodyweight-bonus-hq",
      "runner",
      "start_run",
      "Bonus-Run auf HQ",
      { credits: 0, clicks: 0 },
      {
        source: "basic_action",
        payload: {
          serverId: "hq",
          bonusRunNoClick: true,
          optionalBonusRun: true,
          bonusRunSource: 335,
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      },
    );
    const bonusRunRd = legalAction(
      "bodyweight-bonus-rd",
      "runner",
      "start_run",
      "Bonus-Run auf R&D",
      { credits: 0, clicks: 0 },
      {
        source: "basic_action",
        payload: {
          serverId: "rd",
          bonusRunNoClick: true,
          optionalBonusRun: true,
          bonusRunSource: 335,
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      },
    );
    const bonusRunArchives = legalAction(
      "bodyweight-bonus-archives",
      "runner",
      "start_run",
      "Bonus-Run auf Archives",
      { credits: 0, clicks: 0 },
      {
        source: "basic_action",
        payload: {
          serverId: "archives",
          bonusRunNoClick: true,
          optionalBonusRun: true,
          bonusRunSource: 335,
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      },
    );
    const decline = legalAction(
      "bodyweight-decline",
      "runner",
      "trigger_ability",
      "Keinen Bonus-Run starten",
      { credits: 0, clicks: 0 },
      {
        source: "bodyweight-data-creche",
        payload: {
          abilityId: "decline_successful_run_extra_run",
        },
      },
    );
    const input = aiInput("runner", [
      bonusRunHq,
      bonusRunRd,
      bonusRunArchives,
      decline,
    ]);
    input.playerView.own.clicks = 0;
    input.playerView.opponent.deckCount = 10;

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          safeRuntimeRunTarget(bonusRunHq.actionId, "hq"),
          safeRuntimeRunTarget(bonusRunRd.actionId, "rd"),
          safeRuntimeRunTarget(bonusRunArchives.actionId, "archives"),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: expect.stringMatching(/^bodyweight-bonus-/),
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
  });

  it("fails closed when a purported restricted run omits the Engine-certified remaining-action count", () => {
    resetResidentPlanPortfolioMemory();
    const incompleteRun = legalAction(
      "rs.rd.bonus_run.incomplete",
      "runner",
      "start_run",
      "Continue sequence run on R&D",
      { credits: 0, clicks: 0 },
      {
        source: "game_rule",
        payload: {
          serverId: "rd",
          effectKind: "run",
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
        },
      },
    );
    const input = aiInput("runner", [incompleteRun]);
    input.playerView.own.clicks = 0;
    input.playerView.opponent.deckCount = 10;
    const noStandalonePayoff = {
      ...safeRuntimeRunTarget(incompleteRun.actionId, "rd"),
      knownAccessState: "known_no_current_payoff" as const,
      recommendation: "do_not_run_now" as const,
      score: -420,
    };

    expect(() =>
      liveContext({
        evaluateRunnerRunTargets: () => [noStandalonePayoff],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
    expect(residentPlanPortfolioSnapshot(input)).toBeUndefined();
  });

  it("lets the safety plan exclusively forgo unsafe run-only capacity", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const runRemoteOne = legalAction(
      "run-remote-1",
      "runner",
      "start_run",
      "Run remote 1",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "r1" } },
    );
    const runRemoteTwo = legalAction(
      "run-remote-2",
      "runner",
      "start_run",
      "Run remote 2",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "r2" } },
    );
    const runRd = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [runRd, runRemoteOne, runRemoteTwo, end]);
    input.playerView.own.clicks = 0;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
    ];
    const blockedRemoteOne = {
      ...safeRuntimeRunTarget(runRemoteOne.actionId, "r1"),
      targetKind: "remote",
      accessTargetKind: "remote",
      pathPassability: "blocked_missing_coverage",
      recommendation: "find_breaker_first",
      score: -320,
      knownAccessState: "known_no_current_payoff",
    };
    const blockedRemoteTwo = {
      ...safeRuntimeRunTarget(runRemoteTwo.actionId, "r2"),
      targetKind: "remote",
      accessTargetKind: "remote",
      pathPassability: "blocked_missing_coverage",
      recommendation: "find_breaker_first",
      score: -420,
      knownAccessState: "known_no_current_payoff",
    };
    const unsafeInformationRun = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      accessPayoff: "unknown",
      knownAccessState: "unknown",
      unknownUnrezzedIceCount: 1,
      unavoidableVisibleIceHazardCount: 1,
      recommendation: "draw_for_damage_buffer",
      score: -200,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          unsafeInformationRun,
          blockedRemoteOne,
          blockedRemoteTwo,
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "r9",
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
    });
  });

  it("does not create strategic run funding when an already funded target says run now", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("funded-run-hand-1", "runner", "event"),
      visibleCard("funded-run-hand-2", "runner", "event"),
      visibleCard("funded-run-hand-3", "runner", "event"),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      pathCost: 1,
      creditsAfterRun: 9,
      recommendation: "run_now" as const,
      score: 180,
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 12,
        fundingNeed: true,
        buildEconomyBeforePressure: true,
        evidence: ["test_strategic_reserve"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "run-rd",
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(decision.evidence).not.toContain(
      "plan_assessment_evidence:runner_run_support_build_strategic_reserve:rd",
    );
  });

  it("funds the structured post-run reserve before an ordinary paid matchpoint central run", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-paid-matchpoint-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit-paid-matchpoint-rd",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("paid-matchpoint-hand-1", "runner", "event"),
      visibleCard("paid-matchpoint-hand-2", "runner", "event"),
      visibleCard("paid-matchpoint-hand-3", "runner", "event"),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "rd"),
      pathCost: 1,
      creditsAfterRun: 9,
      recommendation: "run_now" as const,
      score: 180,
      fundingNeed: {
        reason: "post_run_floor_gap" as const,
        routeFundingGap: 0,
        postRunFloorGap: 3,
        protectedLiquidReserve: 12,
      },
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 12,
        creditReservePolicy: {
          phase: "midgame",
          contestReserve: 0,
        },
        fundingNeed: true,
        evidence: ["test_structured_post_run_reserve"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:runner_run_support_fund_concrete_gap:rd:concrete_funding_gap_admitted",
    );
  });

  it("rejects debt financing as standalone board development without a bound parent", () => {
    resetResidentPlanPortfolioMemory();
    const loan = legalAction(
      "install-debt",
      "runner",
      "install_card",
      "Install credit exchange",
      { credits: 0, clicks: 1 },
      {
        source: "debt-card",
        payload: {
          cardId: "debt-card",
          gainCreditsAmount: 12,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [loan, credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("debt-card", "runner", "resource", {
        definitionId: 380,
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "debt-card",
          definitionId: 380,
          legalActionId: loan.actionId,
          priority: 9_000,
          currentNeed: "acute",
          strategicFit: "strong",
        }),
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expectExactRejectedOffer(
      decision.decisionDebug?.planFirstDecision?.dispositions,
      loan.actionId, "runner.economy", "strategic_exchange_requires_bound_parent",
    );
  });

  it.each([
    {
      label: "low payoff",
      accessPayoff: "fresh" as const,
      scoreThreat: false,
      unknownIce: 0,
      riskyCoverage: false,
    },
    {
      label: "uncovered unknown ICE",
      accessPayoff: "score_threat" as const,
      scoreThreat: true,
      unknownIce: 1,
      riskyCoverage: false,
    },
  ])(
    "does not bind debt financing to a $label run",
    ({ accessPayoff, scoreThreat, unknownIce, riskyCoverage }) => {
      resetResidentPlanPortfolioMemory();
      const run = legalAction(
        "run-remote",
        "runner",
        "start_run",
        "Run remote",
        { credits: 0, clicks: 1 },
        { payload: { serverId: "r1" } },
      );
      const loan = legalAction(
        "install-debt",
        "runner",
        "install_card",
        "Install credit exchange",
        { credits: 0, clicks: 1 },
        {
          source: "debt-card",
          payload: {
            cardId: "debt-card",
            sourceDefinitionId: 380,
            gainCreditsAmount: 12,
          },
        },
      );
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
      );
      const input = aiInput("runner", [run, loan, credit]);
      input.playerView.own.credits = 0;
      input.playerView.own.clicks = 2;
      input.playerView.own.gripOrHq = [
        visibleCard("debt-card", "runner", "resource", {
          definitionId: 380,
        }),
      ];
      const target = {
        ...safeRuntimeRunTarget(run.actionId, "r1"),
        targetKind: "remote" as const,
        accessTargetKind: "remote" as const,
        accessPayoff,
        knownAccessState: "unknown" as const,
        pathCost: 2,
        creditsAfterRun: -2,
        runCommitment: "probe_only" as const,
        unknownUnrezzedIceCount: unknownIce,
        riskyUniversalCoverage: riskyCoverage,
        scoreThreat,
        recommendation: "gain_credits_first" as const,
        score: 500,
      };
      const completeEconomy = buildRunnerEconomyPosture({
        input,
        handDevelopmentEvaluations: [],
      });

      const decision = liveContext({
        evaluateRunnerHandDevelopment: () => [],
        evaluateRunnerRunTargets: () => [target],
        buildRunnerEconomyPosture: () => ({
          ...completeEconomy,
          minimumCreditFloor: 0,
          desiredCreditReserve: 2,
          fundingNeed: true,
          buildEconomyBeforePressure: true,
          creditReservePolicy: {
            ...completeEconomy.creditReservePolicy,
            contestReserve: 2,
          },
          evidence: ["test_debt_parent_rejected"],
        }),
      }).chooseSemanticRuntimeAction(input, {});

      expect(decision.actionId).not.toBe(loan.actionId);
      expectExactRejectedOffer(
        decision.decisionDebug?.planFirstDecision?.dispositions,
        loan.actionId, "runner.economy", "strategic_exchange_requires_bound_parent",
      );
    },
  );

  it("rejects debt financing when its hand installation lacks the Engine source-zone binding", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const loan = legalAction(
      "install-debt",
      "runner",
      "install_card",
      "Install credit exchange",
      { credits: 0, clicks: 1 },
      {
        source: "debt-card",
        payload: {
          cardId: "debt-card",
          sourceDefinitionId: 380,
          gainCreditsAmount: 12,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, loan, credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("debt-card", "runner", "resource", {
        definitionId: 380,
      }),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "score_threat" as const,
      knownAccessState: "unknown" as const,
      pathCost: 2,
      creditsAfterRun: -2,
      runCommitment: "full_path" as const,
      unknownUnrezzedIceCount: 1,
      riskyUniversalCoverage: true,
      scoreThreat: true,
      recommendation: "gain_credits_first" as const,
      score: 500,
    };
    const completeEconomy = buildRunnerEconomyPosture({
      input,
      handDevelopmentEvaluations: [],
    });

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [],
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        ...completeEconomy,
        minimumCreditFloor: 0,
        desiredCreditReserve: 2,
        fundingNeed: true,
        buildEconomyBeforePressure: true,
        creditReservePolicy: {
          ...completeEconomy.creditReservePolicy,
          contestReserve: 2,
        },
        evidence: ["test_profitable_debt_parent"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    // A claimed profitable target cannot replace the Engine's hand-cost
    // binding. Real fully funded positive routes are covered by the
    // meta-434-debt-funding checkpoints, including parent/leaf ownership.
    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("rejects Do the 'Drine as standalone economy without a bound parent need", () => {
    resetResidentPlanPortfolioMemory();
    const drineOne = legalAction(
      "drine-1",
      "runner",
      "play_event",
      "Do the 'Drine: 1 Core Damage",
      { credits: 0, clicks: 1 },
      {
        source: "drine-card",
        payload: {
          cardId: "drine-card",
          sourceDefinitionId: 40,
          xValue: 1,
          damageType: "core",
          damageAmount: 1,
          damageCannotBePrevented: true,
          gainCreditsAmount: 4,
        },
      },
    );
    const drineTwo = legalAction(
      "drine-2",
      "runner",
      "play_event",
      "Do the 'Drine: 2 Core Damage",
      { credits: 0, clicks: 1 },
      {
        source: "drine-card",
        payload: {
          cardId: "drine-card",
          sourceDefinitionId: 40,
          xValue: 2,
          damageType: "core",
          damageAmount: 2,
          damageCannotBePrevented: true,
          gainCreditsAmount: 8,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [drineOne, drineTwo, credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("drine-card", "runner", "event", {
        definitionId: 40,
      }),
      visibleCard("buffer-1", "runner", "event"),
      visibleCard("buffer-2", "runner", "event"),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "drine-card",
          definitionId: 40,
          legalActionId: drineOne.actionId,
          priority: 300,
          currentNeed: "acute",
          strategicFit: "strong",
        }),
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    for (const action of [drineOne, drineTwo]) {
      expectExactRejectedOffer(
        decision.decisionDebug?.planFirstDecision?.dispositions,
        action.actionId, "runner.economy", "runner_self_damage_economy_requires_bound_parent_funding",
      );
    }
  });

  it("binds the smallest sufficient Do the 'Drine choice to an exact remote funding need", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const drine = (amount: 1 | 2) =>
      legalAction(
        `drine-${amount}`,
        "runner",
        "play_event",
        `Do the 'Drine: ${amount} Core Damage`,
        { credits: 0, clicks: 1 },
        {
          source: "drine-card",
          payload: {
            cardId: "drine-card",
            sourceDefinitionId: 40,
            xValue: amount,
            damageType: "core",
            damageAmount: amount,
            damageCannotBePrevented: true,
            gainCreditsAmount: amount * 4,
          },
        },
      );
    const drineOne = drine(1);
    const drineTwo = drine(2);
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, drineOne, drineTwo, credit]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 3;
    input.playerView.opponent.credits = 5;
    input.playerView.own.gripOrHq = [
      visibleCard("drine-card", "runner", "event", {
        definitionId: 40,
      }),
      visibleCard("buffer-1", "runner", "event"),
      visibleCard("buffer-2", "runner", "event"),
      visibleCard("buffer-3", "runner", "event"),
      visibleCard("buffer-4", "runner", "event"),
      visibleCard("buffer-5", "runner", "event"),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "score_threat" as const,
      knownAccessState: "unknown" as const,
      pathCost: 0,
      creditsAfterRun: 4,
      runCommitment: "probe_only" as const,
      unknownUnrezzedIceCount: 1,
      scoreThreat: true,
      recommendation: "gain_credits_first" as const,
      score: 500,
      prerunReserveQuote: {
        purpose: "contest" as const,
        status: "blocked" as const,
        riskTolerance: "standard" as const,
        knownPathCost: 0,
        creditsAfterKnownPath: 4,
        unknownIceCount: 1,
        unknownIcePositions: [],
        corpRezCredits: 5,
        visibleCoverage: "none" as const,
        requiredCredits: 8,
        creditGap: 4,
        requiredHandBuffer: 4,
        handBufferGap: 0,
        evidence: ["test_remote_funding_consumer_buffer"],
      },
      fundingNeed: {
        reason: "post_run_floor_gap" as const,
        routeFundingGap: 0,
        postRunFloorGap: 4,
        protectedLiquidReserve: 8,
      },
    };
    const completeEconomy = buildRunnerEconomyPosture({
      input,
      handDevelopmentEvaluations: [],
    });

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [],
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        ...completeEconomy,
        minimumCreditFloor: 3,
        desiredCreditReserve: 8,
        fundingNeed: true,
        buildEconomyBeforePressure: true,
        creditReservePolicy: {
          ...completeEconomy.creditReservePolicy,
          contestReserve: 8,
        },
        evidence: ["test_remote_score_threat"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: drineOne.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: remoteFundingPlanId,
    });
  });

  it.each([
    ["central", "hq", "runner.pressure_central"],
    ["remote", "r1", "runner.contest_remote"],
  ] as const)(
    "does not launch a %s information probe when its known path exceeds the encounter budget",
    (_kind, serverId, owner) => {
      resetResidentPlanPortfolioMemory();
      const run = legalAction(
        `run-${serverId}`,
        "runner",
        "start_run",
        `Run ${serverId}`,
        { credits: 0, clicks: 1 },
        { payload: { serverId } },
      );
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
      );
      const input = aiInput("runner", [run, credit]);
      input.playerView.own.credits = 5;
      input.playerView.own.clicks = 3;
      input.playerView.opponent.deckCount = 10;
      const target = {
        ...safeRuntimeRunTarget(run.actionId, serverId),
        targetKind: isRemoteServerId(serverId)
          ? ("remote" as const)
          : ("hq" as const),
        accessTargetKind: isRemoteServerId(serverId)
          ? ("remote" as const)
          : ("hq" as const),
        knownAccessState: "unknown" as const,
        accessPayoff: "unknown" as const,
        recommendation: "run_if_free" as const,
        pathCost: 2,
        routeQuote: {
          ...safeRuntimeRunTarget(run.actionId, serverId).routeQuote,
          knownCost: 2,
          guaranteedKnownCost: 2,
          availableCredits: 5,
          fundingGap: 0,
        },
        score: 180,
      };

      const decision = liveContext({
        evaluateRunnerRunTargets: () => [target],
      }).chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: credit.actionId,
        reasonCode: "plan_first.runner.economy",
        fallbackUsed: false,
      });
      expect(decision.reasonCode).not.toContain(owner);
    },
  );

  it.each([
    {
      label: "zero-cost score-threat probe",
      pathCost: 0,
      creditsAfterRun: 6,
      unknownIce: 1,
      expectedActionId: "credit",
      expectedPlanKind: "runner.economy",
      expectsFunding: true,
    },
    {
      label: "costly score-threat probe",
      pathCost: 6,
      creditsAfterRun: 3,
      unknownIce: 2,
      expectedActionId: "run-remote",
      expectedPlanKind: "runner.contest_remote",
      expectsFunding: false,
    },
  ])(
    "funds evaluator-deferred $label only when its explicit contest reserve is same-turn reachable",
    ({
      pathCost,
      creditsAfterRun,
      unknownIce,
      expectedActionId,
      expectedPlanKind,
      expectsFunding,
    }) => {
      resetResidentPlanPortfolioMemory();
      const run = legalAction(
        "run-remote",
        "runner",
        "start_run",
        "Run remote",
        { credits: 0, clicks: 1 },
        { payload: { serverId: "r1" } },
      );
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
        { payload: { gainCreditsAmount: 1 } },
      );
      const input = aiInput("runner", [run, credit]);
      input.playerView.own.credits = pathCost === 0 ? 6 : 9;
      input.playerView.own.clicks = pathCost === 0 ? 3 : 4;
      input.playerView.opponent.credits = pathCost === 0 ? 5 : 0;
      const target = {
        ...safeRuntimeRunTarget(run.actionId, "rd"),
        targetServerId: "r1",
        targetKind: "remote" as const,
        accessServerId: "r1",
        accessTargetKind: "remote" as const,
        accessPayoff: "score_threat" as const,
        knownAccessState: "unknown" as const,
        pathCost,
        creditsAfterRun,
        runCommitment: "probe_only" as const,
        unknownUnrezzedIceCount: unknownIce,
        scoreThreat: true,
        recommendation: "gain_credits_first" as const,
        score: 500,
        ...(pathCost === 0
          ? {
              fundingNeed: {
                reason: "post_run_floor_gap" as const,
                routeFundingGap: 0,
                postRunFloorGap: 2,
                protectedLiquidReserve: 8,
              },
            }
          : {}),
      };
      const completeEconomy = buildRunnerEconomyPosture({
        input,
        handDevelopmentEvaluations: [],
      });

      const decision = liveContext({
        evaluateRunnerRunTargets: () => [target],
        buildRunnerEconomyPosture: () => ({
          ...completeEconomy,
          minimumCreditFloor: 3,
          desiredCreditReserve: pathCost === 0 ? 8 : 20,
          fundingNeed: true,
          buildEconomyBeforePressure: true,
          creditReservePolicy: {
            ...completeEconomy.creditReservePolicy,
            contestReserve: 8,
          },
          evidence: ["test_remote_score_threat"],
        }),
      }).chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: expectedActionId,
        reasonCode: `plan_first.${expectedPlanKind}`,
        fallbackUsed: false,
      });
      const fundingEvidence =
        "plan_assessment_evidence:runner_run_support_fund_concrete_gap:r1:concrete_funding_gap_admitted";
      if (expectsFunding) {
        expect(decision.evidence).toContain(fundingEvidence);
        expect(decision.evidence).toContain("plan_priority_class:P2");
        expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
          rootForegroundInstanceId: remoteContestPlanId,
          executorInstanceId: remoteFundingPlanId,
          instances: expect.arrayContaining([
            expect.objectContaining({
              instanceId: remoteContestPlanId,
              openNeedIds: ["run-support:remote:r1"],
            }),
            expect.objectContaining({
              instanceId: remoteFundingPlanId,
              parentInstanceId: remoteContestPlanId,
              parentNeedId: "run-support:remote:r1",
            }),
          ]),
        });
      } else {
        expect(decision.evidence).not.toContain(fundingEvidence);
      }
    },
  );

  it("ends the turn when the only remaining run has no known payoff", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run empty remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [end, run]);
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
    ];
    input.playerView.opponent.deckCount = 10;
    const noPayoff = {
      ...safeRuntimeRunTarget("run-remote", "r1"),
      targetKind: "remote",
      accessTargetKind: "remote",
      knownAccessState: "known_no_current_payoff",
      recommendation: "do_not_run_now",
      score: -420,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [noPayoff],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: end.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
    });
  });

  it("ends the turn when the only remaining run has negative payoff", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run expensive remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [end, run]);
    input.playerView.own.credits = 46;
    input.playerView.own.clicks = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
    ];
    input.playerView.opponent.deckCount = 10;
    const negativePayoff = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote",
      accessTargetKind: "remote",
      accessPayoff: "trash_affordable",
      knownAccessState: "known_payoff",
      recommendation: "run_now",
      score: -1_000,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [negativePayoff],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: end.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
    });
  });

  it("fails closed when a positive reachable Remote action has no plan route", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [end, run]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
    ];
    input.playerView.opponent.deckCount = 10;
    const uncoveredPositiveRoute = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote",
      accessTargetKind: "remote",
      accessPayoff: "fresh",
      knownAccessState: "fresh",
      recommendation: "setup_first",
      score: 120,
    };

    expect(() =>
      liveContext({
        evaluateRunnerRunTargets: () => [uncoveredPositiveRoute],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("keeps a nonurgent gain-credits-first Remote bound to its funding step", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [end, run, credit]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 1;
    input.playerView.opponent.deckCount = 10;
    const waitingRemote = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote",
      accessTargetKind: "remote",
      accessPayoff: "unknown",
      knownAccessState: "unknown",
      recommendation: "gain_credits_first",
      score: 120,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [waitingRemote],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 5,
          fundingNeed: true,
          evidence: ["runner_credit_reserve_below_target"],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("fails closed instead of ending a normal click while only an unsafe run is represented", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [end, run]);
    input.playerView.own.clicks = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
    ];
    input.playerView.own.stackOrRdCount = 10;
    input.playerView.opponent.deckCount = 10;

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("keeps nonempty-Stack normal capacity on the P6 liquidity owner", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [end, credit]);
    input.playerView.own.clicks = 1;
    input.playerView.own.credits = 13;
    input.playerView.own.stackOrRdCount = 27;
    input.playerView.opponent.deckCount = 15;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.economy",
      },
    });
  });

  it("does not treat a composite draw action as hand-buffer progress when the Stack is empty", () => {
    resetResidentPlanPortfolioMemory();
    const saloon = legalAction(
      "r1.saloon.gain-and-draw",
      "runner",
      "activated_card_ability",
      "Silicon Saloon Franchise: 1 Credit nehmen und 1 Karte ziehen",
      { credits: 0, clicks: 1 },
      {
        source: "saloon",
        payload: {
          cardId: "saloon",
          sourceDefinitionId: 391,
          gainCreditsAmount: 1,
          drawCardsAmount: 1,
          effectKind: "gain_credits",
        },
      },
    );
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [saloon, end]);
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 28;
    input.playerView.own.stackOrRdCount = 0;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.gripOrHq = Array.from({ length: 2 }, (_, index) =>
      visibleCard(`grip-${index}`, "runner", "event"),
    );

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: end.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.defense_and_recovery" },
    });
  });

  it("does not admit the constrained-run mode while ordinary progress remains legal", () => {
    resetResidentPlanPortfolioMemory();
    const end = legalAction("end", "runner", "end_turn", "End turn", {
      credits: 0,
      clicks: 0,
    });
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      {
        credits: 0,
        clicks: 1,
      },
      {
        payload: { serverId: "rd" },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [end, run, credit]);
    input.playerView.own.clicks = 2;
    input.playerView.own.credits = 0;
    input.playerView.opponent.deckCount = 10;

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          runTargetEvaluation({
            actionId: "run-rd",
            targetServerId: "rd",
            knownAccessState: "known_no_current_payoff",
            score: -100,
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("does not open restricted install capacity without a productive follow-up", () => {
    resetResidentPlanPortfolioMemory();
    const valuPak = legalAction(
      "valu-pak",
      "runner",
      "play_event",
      "Play Valu-Pak",
      { credits: 0, clicks: 1 },
      {
        source: "valu-pak-card",
        payload: {
          cardId: "valu-pak-card",
          sourceDefinitionId: 329,
          gainActionsAmount: 5,
          actionCapacityTiming: "immediate",
          actionCapacityRestriction: "program_install_only",
          actionCapacityAllowedActionType: "install_card",
          actionCapacityReliability: "guaranteed",
        },
      },
    );
    const redundantProgram = legalAction(
      "install-redundant-program",
      "runner",
      "install_card",
      "Install redundant program",
      { credits: 0, clicks: 1 },
      {
        source: "program-card",
        payload: {
          cardId: "program-card",
          sourceDefinitionId: 257,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [valuPak, redundantProgram, credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("valu-pak-card", "runner", "event", {
        definitionId: 329,
      }),
      visibleCard("program-card", "runner", "program", {
        definitionId: 257,
      }),
    ];
    const handDevelopment = [
      handEvaluation({
        cardInstanceId: "valu-pak-card",
        definitionId: 329,
        legalActionId: "valu-pak",
        priority: 200,
      }),
      handEvaluation({
        cardInstanceId: "program-card",
        definitionId: 257,
        legalActionId: "install-redundant-program",
        priority: 20,
        deferReason: "duplicate",
        duplicateRole: "redundant_duplicate",
        finalInstallFit: -2_000,
      }),
    ];

    expect(
      liveContext({
        evaluateRunnerHandDevelopment: () => handDevelopment,
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
    });
  });

  it("keeps a liquid composite card in Development when Funding delegates another exact action", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "a-basic-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const composite = legalAction(
      "z-composite-card",
      "runner",
      "play_event",
      "Play liquid development card",
      { credits: 0, clicks: 1 },
      {
        source: "composite-card",
        payload: {
          cardId: "composite-card",
          sourceDefinitionId: syntheticCardDefinitionId(
            "test_composite_liquid_development",
          ),
          gainCreditsAmount: 1,
          drawCardsAmount: 1,
        },
      },
    );
    const input = aiInput("runner", [credit, composite]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("composite-card", "runner", "event", {
        definitionId: syntheticCardDefinitionId(
          "test_composite_liquid_development",
        ),
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "composite-card",
          definitionId: syntheticCardDefinitionId(
            "test_composite_liquid_development",
          ),
          legalActionId: composite.actionId,
          priority: 200,
          developmentRole: "run_event",
          strategicFit: "strong",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 5,
        fundingNeed: true,
        evidence: ["test_exact_funding_delegation"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: composite.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
  });

  it("keeps protected engine funding resident until the exact install target is reached", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "engine-funding-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const install = legalAction(
      "install-saloon-engine",
      "runner",
      "install_card",
      "Install Silicon Saloon Franchise",
      { credits: 8, clicks: 1 },
      {
        source: "saloon-engine-card",
        payload: {
          cardId: "saloon-engine-card",
          sourceDefinitionId: 391,
        },
      },
    );
    const planInstanceId = planInstanceIdForProposal({ moduleId: "runner.develop_board_and_hand", dedupeKey: "card:saloon-engine-card" });
    const fundingLeafInstanceId = planInstanceIdForProposal({ moduleId: "runner.economy", dedupeKey: "development-support:saloon-engine-card" });
    const expectedOwnedDecision = (
      actionId: string,
      phase: "fund" | "execute",
    ) => ({
      actionId,
      reasonCode:
        phase === "fund"
          ? "plan_first.runner.economy"
          : "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
      decisionDebug: {
        planKind:
          phase === "fund" ? "runner.economy" : "runner.develop_board_and_hand",
        planFirstDecision: {
          rootPlanInstanceId: planInstanceId,
          leafExecutorInstanceId:
            phase === "fund" ? fundingLeafInstanceId : planInstanceId,
          selectedPlan: {
            moduleId:
              phase === "fund"
                ? "runner.economy"
                : "runner.develop_board_and_hand",
            executionState: "executor",
          },
          route: {
            actionId,
            stepId:
              phase === "fund"
                ? `${fundingLeafInstanceId}:fund:development-support:saloon-engine-card`
                : `${planInstanceId}:execute`,
          },
        },
      },
    });
    let currentEvaluation = protectedEngineHandEvaluation(10, install.actionId);
    const context = liveContext({
      evaluateRunnerHandDevelopment: () => [currentEvaluation],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 2,
        desiredCreditReserve: 4,
        fundingNeed: false,
        evidence: [],
      }),
    });
    const input = aiInput("runner", [credit, install]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("saloon-engine-card", "runner", "resource", {
        definitionId: 391,
        installCost: 8,
      }),
    ];

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject(
      expectedOwnedDecision(credit.actionId, "fund"),
    );
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: planInstanceId,
      executorInstanceId: fundingLeafInstanceId,
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) =>
          instance.moduleId === "runner.develop_board_and_hand" &&
          instance.dedupeKey === "card:saloon-engine-card",
      ),
    ).toMatchObject({
      phase: "fund",
      moduleState: {
        signal: {
          fundingGap: 2,
          supportNeedId: "development-support:saloon-engine-card",
          developmentFundingMilestone: {
            targetCredits: 12,
            observedCredits: 10,
            remainingGap: 2,
            priorityClass: "P4",
          },
        },
      },
    });

    const second = structuredClone(input);
    second.playerView.stateVersion = 2;
    second.decisionId = "protected-engine-funding:2:runner";
    second.playerView.own.credits = 11;
    second.playerView.own.clicks = 3;
    for (const action of second.legalActions) action.expiresAtStateVersion = 2;
    second.playerView.legalActions = second.legalActions;
    currentEvaluation = protectedEngineHandEvaluation(11, install.actionId);
    expect(context.chooseSemanticRuntimeAction(second, {})).toMatchObject(
      expectedOwnedDecision(credit.actionId, "fund"),
    );
    expect(residentPlanPortfolioSnapshot(second)).toMatchObject({
      rootForegroundInstanceId: planInstanceId,
      executorInstanceId: fundingLeafInstanceId,
    });
    expect(
      residentPlanPortfolioSnapshot(second)?.instances.find(
        (instance) => instance.dedupeKey === "card:saloon-engine-card",
      ),
    ).toMatchObject({ phase: "fund" });

    const ready = structuredClone(second);
    ready.playerView.stateVersion = 3;
    ready.decisionId = "protected-engine-funding:3:runner";
    ready.playerView.own.credits = 12;
    ready.playerView.own.clicks = 2;
    for (const action of ready.legalActions) action.expiresAtStateVersion = 3;
    ready.playerView.legalActions = ready.legalActions;
    currentEvaluation = protectedEngineHandEvaluation(12, install.actionId);
    expect(context.chooseSemanticRuntimeAction(ready, {})).toMatchObject(
      expectedOwnedDecision(install.actionId, "execute"),
    );
    expect(residentPlanPortfolioSnapshot(ready)).toMatchObject({
      rootForegroundInstanceId: planInstanceId,
      executorInstanceId: planInstanceId,
    });
  });

  it("lets a terminal remote contest preempt bounded development saving", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "development-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const run = legalAction(
      "run-terminal-remote",
      "runner",
      "start_run",
      "Run terminal remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const install = legalAction(
      "install-saloon-engine",
      "runner",
      "install_card",
      "Install Silicon Saloon Franchise",
      { credits: 8, clicks: 1 },
      {
        source: "saloon-engine-card",
        payload: {
          cardId: "saloon-engine-card",
          sourceDefinitionId: 391,
        },
      },
    );
    const input = aiInput("runner", [credit, run, install]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 3;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.own.gripOrHq = [
      visibleCard("saloon-engine-card", "runner", "resource", {
        definitionId: 391,
        installCost: 8,
      }),
    ];
    const terminalRemote = server("r1");
    terminalRemote.root = [
      {
        instanceId: "advanced-terminal-remote-card",
        known: false,
        advancementCounters: 2,
      },
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      terminalRemote,
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        protectedEngineHandEvaluation(10, install.actionId),
      ],
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "r1"),
          targetKind: "remote" as const,
          accessTargetKind: "remote" as const,
          scoreThreat: true,
          recommendation: "run_now" as const,
          score: 500,
        },
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 2,
        desiredCreditReserve: 4,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain("plan_priority_class:P2");
  });

  it("uses an exact burst-credit provider before a terminal remote contest instead of exposing two owners", () => {
    resetResidentPlanPortfolioMemory();
    const networking = legalAction(
      "play-networking-for-terminal-remote",
      "runner",
      "play_event",
      "Play Networking",
      { credits: 3, clicks: 2 },
      {
        source: "networking-card",
        payload: {
          cardId: "networking-card",
          sourceDefinitionId: 45,
          gainCreditsAmount: 9,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 59,
          cardImplementationAbilityKey: "on_play_gain_nine_credits",
        },
      },
    );
    const run = legalAction(
      "run-funded-terminal-remote",
      "runner",
      "start_run",
      "Run terminal remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit-funded-terminal-remote",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [networking, run, credit]);
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 4;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.own.gripOrHq = [
      visibleCard("networking-card", "runner", "event", {
        definitionId: 45,
        title: "Networking",
      }),
      ...[1, 2, 3, 4].map((n) =>
        visibleCard(`networking-buffer-${n}`, "runner", "event"),
      ),
    ];
    input.playerView.own.rig = [
      visibleCard("funding-krash", "runner", "program", {
        definitionId: 251,
        strength: 0,
        subtypes: ["icebreaker"],
      }),
    ];
    const terminalRemote = server("r1");
    terminalRemote.ice = [1, 2, 3].map((n) =>
      quotedFixtureIce({
        instanceId: `funding-wall-${n}`,
        definitionId: 449,
        title: "Data Wall",
        strength: 0,
        subtypes: ["wall"],
      }),
    );
    terminalRemote.root = [
      {
        instanceId: "advanced-funded-terminal-remote-card",
        known: false,
        advancementCounters: 2,
      },
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      terminalRemote,
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      scoreThreat: false,
      pathCost: 6,
      pathPassability: "blocked_unpayable" as const,
      creditsAfterRun: -2,
      routeQuote: {
        ...safeRuntimeRunTarget(run.actionId, "r1").routeQuote,
        knownCost: 6,
        guaranteedKnownCost: 6,
        availableCredits: 4,
        fundingGap: 2,
        reachability: "no_access" as const,
        noAccessReason: "insufficient_credits" as const,
      },
      recommendation: "gain_credits_first" as const,
      score: 500,
      fundingNeed: {
        reason: "route_funding_gap" as const,
        routeFundingGap: 2,
        postRunFloorGap: 0,
        protectedLiquidReserve: 0,
      },
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 7,
        fundingNeed: true,
        buildEconomyBeforePressure: true,
        evidence: ["test_terminal_remote_exact_funding"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: networking.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        expect.stringContaining(
          "runner_run_support_terminal_last_chance_known_path_gap:r1:2",
        ),
      ]),
    );
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: remoteFundingPlanId,
    });
  });

  it("keeps an exact executable run above the repeated matchpoint-remote focus placeholder", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-repeated-matchpoint-remote",
      "runner",
      "start_run",
      "Run repeated matchpoint remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit-repeated-matchpoint-remote",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 15;
    input.playerView.own.clicks = 4;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.agendaPointsToWin = 7;
    const repeatedRemote = server("r1");
    repeatedRemote.root = [
      {
        instanceId: "unknown-repeated-remote-root",
        known: false,
        advancementCounters: 0,
      },
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      repeatedRemote,
    ];
    input.playerView.publicEvents = [
      {
        eventId: 10,
        type: "score_agenda",
        stateVersionBefore: 8,
        stateVersionAfter: 9,
        turnSerial: 3,
        publicPayload: {
          actor: "corp",
          actionType: "score_agenda",
          targets: { scoredFromServerId: "r1" },
        },
      },
    ];
    input.eventTail = input.playerView.publicEvents;

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "r1"),
          targetKind: "remote" as const,
          accessTargetKind: "remote" as const,
          knownAccessState: "unknown" as const,
          accessPayoff: "unknown" as const,
          scoreThreat: false,
          recommendation: "run_if_free" as const,
          score: 155,
        },
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 12,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        expect.stringContaining("runner_terminal_remote_contest_mandatory"),
      ]),
    );
  });

  it.each([false, true])(
    "spends the full affordable reserve on a reused matchpoint remote instead of saving for a later turn (restricted capacity: %s)",
    (restrictedCapacity) => {
      resetResidentPlanPortfolioMemory();
      const run = legalAction(
        "run-affordable-matchpoint-remote",
        "runner",
        "start_run",
        "Run affordable matchpoint remote",
        { credits: 0, clicks: 1 },
        {
          payload: {
            serverId: "r1",
            ...(restrictedCapacity
              ? {
                  restrictedActionGrantActionType: "start_run",
                  restrictedActionGrantCostProfile: "extra_click",
                  restrictedActionGrantRemainingActions: 1,
                  actionCapacitySelfFinancing: true,
                  gainActionsAmount: 1,
                }
              : {}),
          },
        },
      );
      const credit = legalAction(
        "credit-affordable-matchpoint-remote",
        "runner",
        restrictedCapacity ? "end_turn" : "gain_credit",
        restrictedCapacity ? "End turn" : "Gain 1 Credit",
        { credits: 0, clicks: restrictedCapacity ? 0 : 1 },
      );
      const input = aiInput("runner", [run, credit]);
      input.playerView.own.credits = 10;
      input.playerView.own.clicks = restrictedCapacity ? 0 : 3;
      input.playerView.own.gripOrHq = Array.from({ length: 4 }, (_, index) =>
        visibleCard(`reserve-contest-grip-${index}`, "runner", "event"),
      );
      input.playerView.opponent.agendaPoints = 6;
      input.playerView.opponent.deckCount = 20;
      input.playerView.agendaPointsToWin = 7;
      const reusedRemote = server("r1");
      reusedRemote.root = [
        {
          instanceId: "unknown-affordable-matchpoint-root",
          known: false,
          advancementCounters: 0,
        },
      ];
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
        reusedRemote,
      ];
      input.playerView.publicEvents = [
        {
          eventId: 10,
          type: "score_agenda",
          stateVersionBefore: 8,
          stateVersionAfter: 9,
          turnSerial: 3,
          publicPayload: {
            actor: "corp",
            actionType: "score_agenda",
            targets: { scoredFromServerId: "r1" },
          },
        },
      ];
      input.eventTail = input.playerView.publicEvents;
      const target = {
        ...safeRuntimeRunTarget(run.actionId, "r1"),
        targetKind: "remote" as const,
        accessTargetKind: "remote" as const,
        knownAccessState: "unknown" as const,
        accessPayoff: "unknown" as const,
        scoreThreat: false,
        pathCost: 10,
        creditsAfterRun: 0,
        recommendation: "gain_credits_first" as const,
        score: -690,
        fundingNeed: {
          reason: "post_run_floor_gap" as const,
          routeFundingGap: 0,
          postRunFloorGap: 10,
          protectedLiquidReserve: 10,
        },
        routeQuote: {
          ...safeRuntimeRunTarget(run.actionId, "r1").routeQuote!,
          knownCost: 10,
          guaranteedKnownCost: 10,
          availableCredits: 10,
          fundingGap: 0,
        },
      };

      const decision = liveContext({
        evaluateRunnerRunTargets: () => [target],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 10,
          fundingNeed: true,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: run.actionId,
        reasonCode: "plan_first.runner.contest_remote",
        fallbackUsed: false,
      });
      expect(decision.evidence).toEqual(
        expect.arrayContaining([
          "plan_priority_class:P2",
          expect.stringContaining("runner_terminal_remote_contest_mandatory"),
        ]),
      );
      expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
        rootForegroundInstanceId: remoteContestPlanId,
        executorInstanceId: remoteContestPlanId,
      });
      if (restrictedCapacity) {
        expect(
          residentPlanPortfolioSnapshot(input)?.instances.find(
            (instance) => instance.moduleId === "runner.convert_run_window",
          ),
        ).toMatchObject({
          moduleState: {
            signal: {
              actionAssessments: { [run.actionId]: { admissible: false } },
            },
          },
        });
      }
    },
  );

  it("keeps a probe-limited event run contest-owned when it has an exact affordable trash payoff", () => {
    resetResidentPlanPortfolioMemory();
    const eventRun = legalAction(
      "lucidrine-known-remote-payoff",
      "runner",
      "play_event",
      "Run the known-payoff remote with temporary credits",
      { credits: 0, clicks: 1 },
      {
        source: "lucidrine-card",
        payload: {
          cardId: "lucidrine-card",
          sourceDefinitionId: 310,
          serverId: "r1",
          runnerEventRun: true,
          runTemporaryCredits: 9,
          afterRunUnpreventableCoreDamage: 1,
        },
      },
    );
    const credit = legalAction(
      "credit-known-remote-payoff",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [eventRun, credit]);
    input.playerView.own.credits = 21;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("lucidrine-card", "runner", "event", {
        definitionId: 310,
      }),
    ];
    const knownPayoffRemote = server("r1");
    knownPayoffRemote.root = [
      visibleCard("known-payoff-asset", "corp", "asset", {
        definitionId: syntheticCardDefinitionId("test-known-trashable-asset"),
        title: "Known trashable asset",
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      knownPayoffRemote,
    ];
    const target = {
      ...safeRuntimeRunTarget(eventRun.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "trash_affordable" as const,
      accessFacts: {
        knownTargetDefinitionIds: [
          syntheticCardDefinitionId("test-known-trashable-asset"),
        ],
        trashBudget: 0,
      },
      knownAccessState: "known_payoff" as const,
      accessPayoffContestable: true,
      pathCost: 3,
      creditsAfterRun: 21,
      runCommitment: "probe_only" as const,
      recommendation: "run_now" as const,
      score: 300,
      runActionProjection: {
        actionId: eventRun.actionId,
        sourceKind: "event" as const,
        targetServerId: "r1",
        temporaryRunCredits: 9,
        postRunSelfDamage: 1,
      },
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [target],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 12,
          fundingNeed: false,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: eventRun.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
    });
  });

  it("does not bind saving to an expensive weak development card", () => {
    resetResidentPlanPortfolioMemory();
    const credit = legalAction(
      "weak-card-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [credit]);
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("weak-expensive-card", "runner", "resource", {
        definitionId: syntheticCardDefinitionId("test_weak_expensive_resource"),
        installCost: 10,
      }),
    ];

    liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "weak-expensive-card",
          definitionId: syntheticCardDefinitionId(
            "test_weak_expensive_resource",
          ),
          legalActionId: "install-weak-expensive-card",
          priority: 1_000,
          availability: "missing_credits",
          deferReason: "missing_credits",
          missingCredits: 8,
          targetCredits: 10,
          installCost: 10,
          developmentRole: "economy_engine",
          strategicFit: "weak",
          currentNeed: "useful_now",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 2,
        desiredCreditReserve: 4,
        fundingNeed: true,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) =>
          instance.moduleId === "runner.develop_board_and_hand" &&
          instance.dedupeKey === "card:weak-expensive-card",
      ),
    ).toBe(false);
  });

  it("keeps an information event on the existing hand-development owner and exact action", () => {
    resetResidentPlanPortfolioMemory();
    const guide = legalAction(
      "play-ice-and-data-guide",
      "runner",
      "play_event",
      "Play Ice and Data's Guide to the Net",
      { credits: 0, clicks: 1 },
      {
        source: "guide-card",
        payload: {
          cardId: "guide-card",
          sourceDefinitionId: 304,
        },
      },
    );
    const credit = legalAction(
      "guide-test-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [guide, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("guide-card", "runner", "event", {
        definitionId: 304,
        title: "Ice and Data’s Guide to the Net",
      }),
    ];

    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "guide-card",
          definitionId: 304,
          legalActionId: guide.actionId,
          priority: 900,
          availability: "legal_now",
          deferReason: "none",
          developmentRole: "access_payoff",
          strategicFit: "strong",
          currentNeed: "useful_now",
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: guide.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.develop_board_and_hand",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.develop_board_and_hand",
          ),
          selectedPlan: {
            moduleId: "runner.develop_board_and_hand",
          },
          route: {
            actionId: guide.actionId,
          },
        },
      },
    });
  });

  it("does not replace an installed Smarteye with a duplicate for the information plan", () => {
    resetResidentPlanPortfolioMemory();
    const duplicateInstall = legalAction(
      "rc.smarteye-2.smarteye-2.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Install Smarteye and trash a program",
      { credits: 2, clicks: 1 },
      {
        source: "smarteye-2",
        payload: {
          cardId: "smarteye-2",
          sourceDefinitionId: 277,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const credit = legalAction(
      "smarteye-duplicate-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [duplicateInstall, credit]);
    input.playerView.own.credits = 12;
    input.playerView.own.clicks = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("smarteye-2", "runner", "program", {
        definitionId: 277,
        installCost: 2,
        memoryCost: 1,
      }),
    ];
    input.playerView.own.rig = [
      visibleCard("smarteye-1", "runner", "program", {
        definitionId: 277,
        installCost: 2,
        memoryCost: 1,
      }),
    ];
    const hiddenIce: VisibleCard = {
      instanceId: "hidden-rd-ice",
      owner: "corp",
      controller: "corp",
      type: "ice",
      known: false,
      rezzed: false,
      advancementCounters: 0,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [hiddenIce]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(decision.decisionDebug?.planKind).not.toBe(
      "runner.expose_information",
    );
  });

  it("binds a same-turn access event to a productive central pressure plan", () => {
    resetResidentPlanPortfolioMemory();
    const prepareAccess = legalAction(
      "prepare-access",
      "runner",
      "play_event",
      "Play access preparation",
      { credits: 2, clicks: 1 },
      {
        source: "access-event",
        payload: {
          cardId: "access-event",
          sourceDefinitionId: 177,
        },
      },
    );
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [prepareAccess, run, credit]);
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.stackOrRdCount = 20;
    input.playerView.own.credits = 6;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      ...Array.from({ length: 3 }, (_, index) =>
        visibleCard(`preparation-buffer-${index}`, "runner", "event"),
      ),
      visibleCard("access-event", "runner", "event", {
        definitionId: 177,
      }),
    ];
    const development = {
      ...handEvaluation({
        cardInstanceId: "access-event",
        definitionId: 177,
        legalActionId: "prepare-access",
        priority: 220,
      }),
      developmentRole: "run_event" as const,
      strategicFit: "strong" as const,
      currentNeed: "useful_now" as const,
      activationPrerequisites: [
        { kind: "same_turn_access" as const, satisfied: true },
      ],
    };
    expect(buildActionSemanticCandidates(input)).toContainEqual(
      expect.objectContaining({
        actionId: "prepare-access",
        sourceDefinitionId: 177,
      }),
    );

    expect(
      liveContext({
        evaluateRunnerHandDevelopment: () => [development],
        buildRunnerEconomyPosture,
        evaluateRunnerRunTargets,
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "prepare-access",
      reasonCode: "plan_first.runner.pressure_central",
      decisionDebug: { planKind: "runner.pressure_central" },
    });
  });

  it("leaves an unowned same-turn access event unselected while an exact economy route acts", () => {
    resetResidentPlanPortfolioMemory();
    const prepareAccess = legalAction(
      "prepare-access",
      "runner",
      "play_event",
      "Play access preparation",
      { credits: 2, clicks: 1 },
      {
        source: "access-event",
        payload: {
          cardId: "access-event",
          sourceDefinitionId: 177,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [prepareAccess, credit]);
    input.playerView.own.credits = 6;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("access-event", "runner", "event", {
        definitionId: 177,
      }),
    ];
    const development = {
      ...handEvaluation({
        cardInstanceId: "access-event",
        definitionId: 177,
        legalActionId: "prepare-access",
        priority: 220,
      }),
      developmentRole: "run_event" as const,
      strategicFit: "strong" as const,
      currentNeed: "useful_now" as const,
      activationPrerequisites: [
        { kind: "same_turn_access" as const, satisfied: true },
      ],
    };
    const accessDecision = liveContext({
      evaluateRunnerHandDevelopment: () => [development],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});
    expect(accessDecision).toMatchObject({
      actionId: "credit",
      fallbackUsed: false,
      reasonCode: "plan_first.runner.economy",
      decisionDebug: {
        planKind: "runner.economy",
      },
    });
    expect(accessDecision.evidence).toContain(
      "plan_assessment_evidence:runner_engine_certified_immediate_liquidity_development",
    );
  });

  it("opens Valu-Pak only for a concrete multi-program commitment [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const valuPak = legalAction(
      "valu-pak",
      "runner",
      "play_event",
      "Play Valu-Pak",
      { credits: 0, clicks: 1 },
      {
        source: "valu-pak-card",
        payload: {
          cardId: "valu-pak-card",
          sourceDefinitionId: 329,
          gainActionsAmount: 5,
          actionCapacityTiming: "immediate",
          actionCapacityRestriction: "program_install_only",
          actionCapacityAllowedActionType: "install_card",
          actionCapacityAllowedCardType: "program",
          actionCapacityTemporaryCredits: 1,
          actionCapacityReliability: "guaranteed",
        },
      },
    );
    const firstProgram = legalAction(
      "install-program-a",
      "runner",
      "install_card",
      "Install program A",
      { credits: 2, clicks: 1 },
      {
        source: "program-a",
        payload: {
          cardId: "program-a",
          sourceDefinitionId: 257,
        },
      },
    );
    const secondProgram = legalAction(
      "install-program-b",
      "runner",
      "install_card",
      "Install program B",
      { credits: 3, clicks: 1 },
      {
        source: "program-b",
        payload: {
          cardId: "program-b",
          sourceDefinitionId: 219,
        },
      },
    );
    const input = aiInput("runner", [valuPak, firstProgram, secondProgram]);
    input.playerView.own.credits = 6;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("valu-pak-card", "runner", "event", {
        definitionId: 329,
      }),
      visibleCard("program-a", "runner", "program", {
        definitionId: 257,
      }),
      visibleCard("program-b", "runner", "program", {
        definitionId: 219,
      }),
      visibleCard("hand-buffer-card", "runner", "event", {
        definitionId: syntheticCardDefinitionId("onr_v1_029_special-order"),
      }),
    ];
    const handDevelopment = [
      handEvaluation({
        cardInstanceId: "valu-pak-card",
        definitionId: 329,
        legalActionId: "valu-pak",
        priority: 200,
      }),
      handEvaluation({
        cardInstanceId: "program-a",
        definitionId: 257,
        legalActionId: "install-program-a",
        priority: 80,
        duplicateRole: "none",
        finalInstallFit: 100,
        cardType: "program",
        installCost: 2,
        memoryCost: 1,
        creditsAfterInstall: 4,
      }),
      handEvaluation({
        cardInstanceId: "program-b",
        definitionId: 219,
        legalActionId: "install-program-b",
        priority: 70,
        duplicateRole: "none",
        finalInstallFit: 90,
        cardType: "program",
        installCost: 3,
        memoryCost: 1,
        creditsAfterInstall: 3,
      }),
    ];

    const context = liveContext({
      evaluateRunnerHandDevelopment: () => handDevelopment,
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    });
    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "valu-pak",
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });

    const source = buildActionSemanticCandidates({
      legalActions: [valuPak],
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
    })[0]!;
    const moreOptions = Array.from({ length: 19 }, (_, index) =>
      handEvaluation({
        cardInstanceId: `additional-program-${index}`,
        definitionId: 219,
        legalActionId: `additional-install-${index}`,
        priority: 50,
        duplicateRole: "none",
        finalInstallFit: 50,
        cardType: "program",
        installCost: 6,
        memoryCost: 1,
        creditsAfterInstall: 0,
      }),
    );
    const largerHand = {
      ...input,
      playerView: {
        ...input.playerView,
        own: {
          ...input.playerView.own,
          gripOrHq: [
            ...input.playerView.own.gripOrHq,
            ...moreOptions.map((option) =>
              visibleCard(option.cardInstanceId, "runner", "program", {
                definitionId: 219,
              }),
            ),
          ],
        },
      },
    };
    expect(
      runnerRestrictedProgramInstallSequenceCommitment(
        largerHand,
        source,
        [...handDevelopment, ...moreOptions],
        0,
      )?.targetSteps.map((step) => step.cardInstanceId),
    ).toEqual(["program-a", "program-b"]);
    expect(() =>
      runnerRestrictedProgramInstallSequenceCommitment(
        largerHand,
        {
          ...source,
          actionCapacityProjection: {
            ...source.actionCapacityProjection!,
            temporaryCredits: 2,
          },
        },
        handDevelopment,
        0,
      ),
    ).toThrow("stale_or_future_action_reference");

    const restrictedPayload = {
      actionCapacityRestriction: "program_install_only",
      actionCapacityAllowedActionType: "install_card",
      actionCapacityAllowedCardType: "program",
      actionCapacityReliability: "guaranteed",
      actionCapacityExpiresAt: "side_turn_end",
      restrictedActionGrantActionType: "install_card",
      restrictedActionGrantCostProfile: "temporary_credit_bundle",
      restrictedActionGrantRemainingActions: 5,
    };
    const restrictedProgramA = legalAction(
      "restricted-install-program-a",
      "runner",
      "install_card",
      "Install program A",
      { credits: 2, clicks: 1 },
      {
        source: "program-a",
        payload: {
          ...restrictedPayload,
          cardId: "program-a",
          sourceDefinitionId: 257,
        },
      },
    );
    const restrictedProgramB = legalAction(
      "restricted-install-program-b",
      "runner",
      "install_card",
      "Install program B",
      { credits: 3, clicks: 1 },
      {
        source: "program-b",
        payload: {
          ...restrictedPayload,
          cardId: "program-b",
          sourceDefinitionId: 219,
        },
      },
    );
    const stop = legalAction(
      "stop-valu-pak",
      "runner",
      "stop_restricted_action_sequence",
      "Stop Valu-Pak sequence",
      { credits: 0, clicks: 0 },
      { source: "game_rule", payload: restrictedPayload },
    );
    const afterOpen = aiInput("runner", [
      restrictedProgramA,
      restrictedProgramB,
      stop,
    ]);
    afterOpen.playerView.stateVersion = 2;
    for (const action of afterOpen.legalActions)
      action.expiresAtStateVersion = 2;
    afterOpen.playerView.own.clicks = 7;
    afterOpen.playerView.own.credits = 7;
    afterOpen.playerView.own.memoryLimit = 4;
    afterOpen.playerView.own.memoryUsed = 0;
    afterOpen.playerView.own.gripOrHq = [
      visibleCard("program-a", "runner", "program", {
        definitionId: 257,
      }),
      visibleCard("program-b", "runner", "program", {
        definitionId: 219,
      }),
    ];
    expect(
      context.chooseSemanticRuntimeAction(afterOpen, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "restricted-install-program-a",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.develop_board_and_hand",
      },
    });

    const afterFirstInstall = aiInput("runner", [restrictedProgramB, stop]);
    afterFirstInstall.playerView.stateVersion = 3;
    for (const action of afterFirstInstall.legalActions)
      action.expiresAtStateVersion = 3;
    afterFirstInstall.playerView.own.clicks = 6;
    afterFirstInstall.playerView.own.credits = 5;
    afterFirstInstall.playerView.own.memoryLimit = 4;
    afterFirstInstall.playerView.own.memoryUsed = 1;
    afterFirstInstall.playerView.own.rig = [
      visibleCard("program-a", "runner", "program", {
        definitionId: 257,
      }),
    ];
    afterFirstInstall.playerView.own.gripOrHq = [
      visibleCard("program-b", "runner", "program", {
        definitionId: 219,
      }),
    ];
    expect(
      context.chooseSemanticRuntimeAction(afterFirstInstall, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "restricted-install-program-b",
      fallbackUsed: false,
    });

    const afterSecondInstall = aiInput("runner", [stop]);
    afterSecondInstall.playerView.stateVersion = 4;
    for (const action of afterSecondInstall.legalActions)
      action.expiresAtStateVersion = 4;
    afterSecondInstall.playerView.own.clicks = 5;
    afterSecondInstall.playerView.own.credits = 2;
    afterSecondInstall.playerView.own.memoryLimit = 4;
    afterSecondInstall.playerView.own.memoryUsed = 2;
    afterSecondInstall.playerView.own.rig = [
      visibleCard("program-a", "runner", "program", {
        definitionId: 257,
      }),
      visibleCard("program-b", "runner", "program", {
        definitionId: 219,
      }),
    ];
    expect(
      context.chooseSemanticRuntimeAction(afterSecondInstall, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "stop-valu-pak",
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
  });

  it("rejects Valu-Pak when only a resource and a deferred non-bridge program are available", () => {
    resetResidentPlanPortfolioMemory();
    const capacityPayload = {
      cardId: "valu-pak-card",
      sourceDefinitionId: 329,
      gainActionsAmount: 5,
      actionCapacityTiming: "immediate",
      actionCapacityRestriction: "program_install_only",
      actionCapacityAllowedActionType: "install_card",
      actionCapacityAllowedCardType: "program",
      actionCapacityTemporaryCredits: 1,
      actionCapacityReliability: "guaranteed",
    };
    const valuPak = legalAction(
      "valu-pak",
      "runner",
      "play_event",
      "Play Valu-Pak",
      { credits: 0, clicks: 1 },
      {
        source: "valu-pak-card",
        payload: capacityPayload,
      },
    );
    const wilson = legalAction(
      "install-wilson",
      "runner",
      "install_card",
      "Install Wilson",
      { credits: 4, clicks: 1 },
      {
        source: "wilson-card",
        payload: {
          cardId: "wilson-card",
          sourceDefinitionId: syntheticCardDefinitionId(
            "onr_v1_038_wilson-weeflerunner",
          ),
        },
      },
    );
    const blink = legalAction(
      "install-blink",
      "runner",
      "install_card",
      "Install Blink",
      { credits: 5, clicks: 1 },
      {
        source: "blink-card",
        payload: {
          cardId: "blink-card",
          sourceDefinitionId: 219,
        },
      },
    );
    const input = aiInput("runner", [valuPak, wilson, blink]);
    input.playerView.own.credits = 6;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("valu-pak-card", "runner", "event", {
        definitionId: 329,
      }),
      visibleCard("wilson-card", "runner", "resource", {
        definitionId: syntheticCardDefinitionId(
          "onr_v1_038_wilson-weeflerunner",
        ),
      }),
      visibleCard("blink-card", "runner", "program", {
        definitionId: 219,
      }),
    ];
    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "valu-pak-card",
          definitionId: 329,
          legalActionId: "valu-pak",
          priority: 970,
        }),
        handEvaluation({
          cardInstanceId: "wilson-card",
          definitionId: syntheticCardDefinitionId(
            "onr_v1_038_wilson-weeflerunner",
          ),
          legalActionId: "install-wilson",
          priority: 1_000,
          duplicateRole: "none",
          finalInstallFit: 100,
          cardType: "resource",
          installCost: 4,
          creditsAfterInstall: 2,
        }),
        handEvaluation({
          cardInstanceId: "blink-card",
          definitionId: 219,
          legalActionId: "install-blink",
          priority: 1_000,
          deferReason: "preserve_credit_floor",
          duplicateRole: "none",
          finalInstallFit: 350,
          cardType: "program",
          installCost: 5,
          memoryCost: 1,
          creditsAfterInstall: 1,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 5,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "install-wilson",
      fallbackUsed: false,
    });
    expect(decision.actionId).not.toBe("valu-pak");
  });

  it("does not open Valu-Pak speculatively for programs that exist only in the deck strategy", () => {
    resetResidentPlanPortfolioMemory();
    const valuPak = legalAction(
      "valu-pak",
      "runner",
      "play_event",
      "Play Valu-Pak",
      { credits: 0, clicks: 1 },
      {
        source: "valu-pak-card",
        payload: {
          cardId: "valu-pak-card",
          sourceDefinitionId: 329,
          gainActionsAmount: 5,
          actionCapacityTiming: "immediate",
          actionCapacityRestriction: "program_install_only",
          actionCapacityAllowedActionType: "install_card",
          actionCapacityAllowedCardType: "program",
          actionCapacityTemporaryCredits: 1,
          actionCapacityReliability: "guaranteed",
        },
      },
    );
    const credit = legalAction(
      "gain-credit",
      "runner",
      "gain_credit",
      "Gain 1 credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action" },
    );
    const endTurn = legalAction(
      "end-turn",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [valuPak, credit, endTurn]);
    input.playerView.own.credits = 6;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("valu-pak-card", "runner", "event", {
        definitionId: 329,
      }),
    ];

    expect(
      liveContext({
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "valu-pak-card",
            definitionId: 329,
            legalActionId: "valu-pak",
            priority: 970,
            strategicFit: "strong",
          }),
        ],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 0,
          fundingNeed: false,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("keeps Valu-Pak in preparation when visible programs have only later value", () => {
    resetResidentPlanPortfolioMemory();
    const valuPak = legalAction(
      "valu-pak",
      "runner",
      "play_event",
      "Play Valu-Pak",
      { credits: 0, clicks: 1 },
      {
        source: "valu-pak-card",
        payload: {
          cardId: "valu-pak-card",
          sourceDefinitionId: 329,
          gainActionsAmount: 5,
          actionCapacityTiming: "immediate",
          actionCapacityRestriction: "program_install_only",
          actionCapacityAllowedActionType: "install_card",
          actionCapacityAllowedCardType: "program",
          actionCapacityTemporaryCredits: 1,
          actionCapacityReliability: "guaranteed",
        },
      },
    );
    const firstProgram = legalAction(
      "install-program-a",
      "runner",
      "install_card",
      "Install program A",
      { credits: 1, clicks: 1 },
      {
        source: "program-a",
        payload: {
          cardId: "program-a",
          sourceDefinitionId: 257,
        },
      },
    );
    const secondProgram = legalAction(
      "install-program-b",
      "runner",
      "install_card",
      "Install program B",
      { credits: 1, clicks: 1 },
      {
        source: "program-b",
        payload: {
          cardId: "program-b",
          sourceDefinitionId: 219,
        },
      },
    );
    const input = aiInput("runner", [valuPak, firstProgram, secondProgram]);
    input.playerView.own.credits = 6;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("valu-pak-card", "runner", "event", {
        definitionId: 329,
      }),
      visibleCard("program-a", "runner", "program", {
        definitionId: 257,
      }),
      visibleCard("program-b", "runner", "program", {
        definitionId: 219,
      }),
    ];
    const decision = liveContext({
      evaluateRunnerHandDevelopment: () => [
        handEvaluation({
          cardInstanceId: "valu-pak-card",
          definitionId: 329,
          legalActionId: "valu-pak",
          priority: 970,
          strategicFit: "strong",
        }),
        handEvaluation({
          cardInstanceId: "program-a",
          definitionId: 257,
          legalActionId: "install-program-a",
          priority: 20,
          currentNeed: "later",
          duplicateRole: "none",
          finalInstallFit: 80,
          cardType: "program",
          installCost: 1,
          memoryCost: 1,
        }),
        handEvaluation({
          cardInstanceId: "program-b",
          definitionId: 219,
          legalActionId: "install-program-b",
          priority: 20,
          currentNeed: "later",
          duplicateRole: "none",
          finalInstallFit: 80,
          cardType: "program",
          installCost: 1,
          memoryCost: 1,
        }),
      ],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).not.toBe("valu-pak");
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      instances: expect.arrayContaining([
        expect.objectContaining({
          instanceId: planInstanceIdForProposal({ moduleId: "runner.develop_board_and_hand", dedupeKey: "card:valu-pak-card" }),
          viability: "blocked",
          phase: "prepare_restricted_sequence",
        }),
      ]),
    });
  });

  it("allows one Valu-Pak target only as an acute exact temporary-credit bridge", () => {
    resetResidentPlanPortfolioMemory();
    const valuPak = legalAction(
      "valu-pak",
      "runner",
      "play_event",
      "Play Valu-Pak",
      { credits: 0, clicks: 1 },
      {
        source: "valu-pak-card",
        payload: {
          cardId: "valu-pak-card",
          sourceDefinitionId: 329,
          gainActionsAmount: 5,
          actionCapacityTiming: "immediate",
          actionCapacityRestriction: "program_install_only",
          actionCapacityAllowedActionType: "install_card",
          actionCapacityAllowedCardType: "program",
          actionCapacityTemporaryCredits: 1,
          actionCapacityReliability: "guaranteed",
        },
      },
    );
    const input = aiInput("runner", [valuPak]);
    input.playerView.own.credits = 4;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("valu-pak-card", "runner", "event", {
        definitionId: 329,
      }),
      visibleCard("acute-program", "runner", "program", {
        definitionId: 219,
      }),
      visibleCard("hand-buffer-card", "runner", "event", {
        definitionId: syntheticCardDefinitionId("onr_v1_029_special-order"),
      }),
    ];

    expect(
      liveContext({
        evaluateRunnerHandDevelopment: () => [
          handEvaluation({
            cardInstanceId: "valu-pak-card",
            definitionId: 329,
            legalActionId: "valu-pak",
            priority: 970,
          }),
          handEvaluation({
            cardInstanceId: "acute-program",
            definitionId: 219,
            legalActionId: "install-after-valu-pak",
            priority: 1_000,
            deferReason: "missing_credits",
            duplicateRole: "none",
            finalInstallFit: 400,
            cardType: "program",
            installCost: 5,
            memoryCost: 1,
            availability: "missing_credits",
            missingCredits: 1,
            currentNeed: "acute",
            strategicFit: "strong",
          }),
        ],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 0,
          fundingNeed: false,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "valu-pak",
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
  });

  it.each([
    ["temporary credits", Number.NaN, 1, 1],
    ["program install cost", 1, Number.POSITIVE_INFINITY, 1],
    ["program MU", 1, 1, Number.NaN],
  ] as const)(
    "fails closed for non-finite Valu-Pak %s",
    (_label, temporaryCredits, installCost, memoryCost) => {
      resetResidentPlanPortfolioMemory();
      const fixture = valuPakNumericContractFixture({
        temporaryCredits,
        installCost,
        memoryCost,
      });

      expect(() =>
        liveContext({
          evaluateRunnerHandDevelopment: () => fixture.evaluations,
          buildRunnerEconomyPosture: () => ({
            minimumCreditFloor: 0,
            desiredCreditReserve: 0,
            fundingNeed: false,
            evidence: [],
          }),
        }).chooseSemanticRuntimeAction(fixture.input, {}),
      ).toThrowError("missing_card_definition");
    },
  );

  it("uses the active Valu-Pak sequence B instead of completed sequence A [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = activeRestrictedValuPakInput();
    const completedA = restrictedSequencePlanInstance(
      restrictedSequenceCommitment("valu-pak-a", "program-a", 1),
      "complete_restricted_sequence",
      5,
      false,
    );
    const activeB = restrictedSequencePlanInstance(
      restrictedSequenceCommitment("valu-pak-b", "program-b", 4),
      "execute_restricted_sequence",
      5,
      true,
    );
    rememberResidentPlanPortfolio(input, {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: 5,
      rootForegroundInstanceId: activeB.instanceId,
      executorInstanceId: activeB.instanceId,
      instances: [completedA, activeB],
      completionHistory: [],
      transitions: [],
    });

    expect(
      liveContext().chooseSemanticRuntimeAction(input, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "restricted-install-program-b",
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
  });

  it.each(["temporaryInstallCredits", "installCost", "memoryCost"] as const)(
    "invalidates an active Valu-Pak commitment with non-finite %s",
    (field) => {
      resetResidentPlanPortfolioMemory();
      const input = activeRestrictedValuPakInput();
      const commitment = restrictedSequenceCommitment(
        "valu-pak-b",
        "program-b",
        4,
      );
      if (field === "temporaryInstallCredits") {
        commitment.temporaryInstallCredits = Number.NaN;
      } else {
        commitment.targetSteps[0]![field] = Number.POSITIVE_INFINITY;
      }
      const active = restrictedSequencePlanInstance(
        commitment,
        "execute_restricted_sequence",
        5,
        true,
      );
      rememberResidentPlanPortfolio(input, {
        schemaVersion: "resident-plan-portfolio-v2",
        side: "runner",
        stateVersion: 5,
        rootForegroundInstanceId: active.instanceId,
        executorInstanceId: active.instanceId,
        instances: [active],
        completionHistory: [],
        transitions: [],
      });

      expect(() =>
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toThrowError("commitment_invalidated");
    },
  );

  it.each(["missing", "ambiguous"] as const)(
    "fails closed for a %s active Valu-Pak executor binding",
    (binding) => {
      resetResidentPlanPortfolioMemory();
      const input = activeRestrictedValuPakInput();
      const historicalA = restrictedSequencePlanInstance(
        restrictedSequenceCommitment("valu-pak-a", "program-a", 1),
        "complete_restricted_sequence",
        5,
        binding === "ambiguous",
      );
      const sequenceB = restrictedSequencePlanInstance(
        restrictedSequenceCommitment("valu-pak-b", "program-b", 4),
        "execute_restricted_sequence",
        5,
        binding === "ambiguous",
      );
      const rememberAmbiguousFixture = () =>
        rememberResidentPlanPortfolio(input, {
          schemaVersion: "resident-plan-portfolio-v2",
          side: "runner",
          stateVersion: 5,
          ...(binding === "ambiguous"
            ? {
                rootForegroundInstanceId: sequenceB.instanceId,
                executorInstanceId: sequenceB.instanceId,
              }
            : {}),
          instances: [historicalA, sequenceB],
          completionHistory: [],
          transitions: [],
        });
      if (binding === "ambiguous") {
        expect(rememberAmbiguousFixture).toThrowError(
          expect.objectContaining({ code: "executor_invariant_broken" }),
        );
        return;
      }
      rememberAmbiguousFixture();

      expect(() =>
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toThrowError("commitment_invalidated");
    },
  );

  it("fails hard when an active Valu-Pak sequence has no preflight commitment", () => {
    resetResidentPlanPortfolioMemory();
    const restrictedPayload = {
      actionCapacityRestriction: "program_install_only",
      actionCapacityAllowedActionType: "install_card",
      actionCapacityAllowedCardType: "program",
      actionCapacityReliability: "guaranteed",
      actionCapacityExpiresAt: "side_turn_end",
      restrictedActionGrantActionType: "install_card",
      restrictedActionGrantCostProfile: "temporary_credit_bundle",
      restrictedActionGrantRemainingActions: 5,
    };
    const install = legalAction(
      "restricted-install-program",
      "runner",
      "install_card",
      "Install program",
      { credits: 1, clicks: 1 },
      {
        source: "program-card",
        payload: {
          ...restrictedPayload,
          cardId: "program-card",
          sourceDefinitionId: 219,
        },
      },
    );
    const stop = legalAction(
      "stop-valu-pak",
      "runner",
      "stop_restricted_action_sequence",
      "Stop Valu-Pak sequence",
      { credits: 0, clicks: 0 },
      { source: "game_rule", payload: restrictedPayload },
    );
    const input = aiInput("runner", [install, stop]);
    input.playerView.stateVersion = 2;
    for (const action of input.legalActions) action.expiresAtStateVersion = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("program-card", "runner", "program", {
        definitionId: 219,
      }),
    ];

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("commitment_invalidated");
  });

  it("permits early EndTurn only through the rules-proven Corp deckout plan [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const action = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [action]);
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    input.legalActions.push(credit);
    input.playerView.own.clicks = 3;
    input.playerView.opponent.deckCount = 0;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {
      runnerTurnPlannerMode: "legacy_compare",
    });
    expect(decision).toMatchObject({
      actionId: "end",
      reasonCode: "plan_first.runner.secure_terminal_win",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.secure_terminal_win" },
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:transient_plan_signal_guarantee:rules_proven",
    );
  });

  it.each([
    {
      label: "two unknown ICE",
      handSize: 3,
      unknownIce: 2,
      multiaccess: false,
      expectedActionId: "draw",
      expectedPlan: "runner.defense_and_recovery",
    },
    {
      label: "high-risk multiaccess",
      handSize: 4,
      unknownIce: 2,
      multiaccess: true,
      expectedActionId: "draw",
      expectedPlan: "runner.defense_and_recovery",
    },
    {
      label: "a completed four-card buffer",
      handSize: 4,
      unknownIce: 2,
      multiaccess: false,
      expectedActionId: "run-rd",
      expectedPlan: "runner.pressure_central",
    },
  ])(
    "builds the risk-adjusted hand buffer before $label",
    ({ handSize, unknownIce, multiaccess, expectedActionId, expectedPlan }) => {
      resetResidentPlanPortfolioMemory();
      const run = legalAction(
        "run-rd",
        "runner",
        "start_run",
        "Run R&D",
        { credits: 0, clicks: 1 },
        { payload: { serverId: "rd" } },
      );
      const draw = legalAction("draw", "runner", "draw_card", "Draw", {
        credits: 0,
        clicks: 1,
      });
      const input = aiInput("runner", [run, draw]);
      input.playerView.own.credits = 10;
      input.playerView.own.stackOrRdCount = 20;
      input.playerView.own.gripOrHq = Array.from(
        { length: handSize },
        (_, index) => visibleCard(`grip-${index}`, "runner", "event"),
      );
      const target = {
        ...safeRuntimeRunTarget("run-rd", "rd"),
        unknownUnrezzedIceCount: unknownIce,
        unrezzedIceRisk: 0.9,
        multiaccessAvailable: multiaccess,
        score: 400,
      };

      const decision = liveContext({
        evaluateRunnerRunTargets: () => [target],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 0,
          fundingNeed: false,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {});
      expect(decision).toMatchObject({
        actionId: expectedActionId,
        reasonCode: `plan_first.${expectedPlan}`,
        fallbackUsed: false,
      });
      if (expectedPlan === "runner.defense_and_recovery") {
        expect(decision.evidence).toContain(
          "plan_assessment_evidence:transient_plan_signal_plan:runner.defense_and_recovery",
        );
      }
    },
  );

  it("does not route a draw as hand-buffer progress above the effective maximum hand size", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const draw = legalAction("draw", "runner", "draw_card", "Draw", {
      credits: 0,
      clicks: 1,
    });
    const end = legalAction(
      "r9",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [run, draw, end]);
    input.playerView.own.credits = 10;
    input.playerView.own.maxHandSize = 2;
    input.playerView.opponent.deckCount = 10;
    input.playerView.own.gripOrHq = Array.from({ length: 3 }, (_, index) =>
      visibleCard(`grip-${index}`, "runner", "event"),
    );

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          {
            ...safeRuntimeRunTarget("run-rd", "rd"),
            unknownUnrezzedIceCount: 2,
            unrezzedIceRisk: 0.9,
            score: 400,
          },
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
  });

  it.each([20, 50, 80])(
    "requires generic heap recovery to improve a full retained hand: %s",
    (targetValue) => {
      resetResidentPlanPortfolioMemory();
      const recovery = legalAction(
        "recover-top",
        "runner",
        "activated_card_ability",
        "Recover top card",
        { credits: 1, clicks: 1 },
        {
          source: "bbs",
          payload: {
            cardId: "bbs",
            sourceDefinitionId: 377,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey:
              "abilities_activated_runner_main_move_top_trash_to_grip",
            cardImplementationAbilityId: 450,
            cardImplementationEffectKind: "move_top_trash_to_grip",
            cardImplementationTopTrashTargetId: "target",
            targetCardId: "target",
          },
        },
      );
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain credit",
        { credits: 0, clicks: 1 },
      );
      const input = aiInput("runner", [recovery, credit]);
      input.playerView.own.credits = 15;
      input.playerView.own.clicks = 3;
      input.playerView.own.maxHandSize = 5;
      input.playerView.opponent.deckCount = 10;
      input.playerView.own.gripOrHq = Array.from({ length: 5 }, (_, i) =>
        visibleCard(`held-${i}`, "runner", "event", {
          definitionId: 311,
        }),
      );
      input.playerView.own.rig = [
        visibleCard("bbs", "runner", "resource", {
          definitionId: 377,
        }),
      ];
      input.playerView.own.heapOrArchives = [
        visibleCard("target", "runner", "hardware", {
          definitionId: 333,
        }),
      ];
      const decision = liveContext({
        discardKeepScore: (_input: AiDecisionInput, card: VisibleCard) => ({
          total: card.instanceId === "target" ? targetValue : 50,
        }),
      }).chooseSemanticRuntimeAction(input, {});
      expect(decision.actionId).toBe(
        targetValue > 50 ? recovery.actionId : credit.actionId,
      );
      expect(decision.reasonCode).toBe(
        targetValue > 50
          ? "plan_first.runner.develop_board_and_hand"
          : "plan_first.runner.economy",
      );
    },
  );

  it("dispositions top-heap recovery when the exact defense hand-buffer route is closed at maximum hand size", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const recovery = legalAction(
      "recover-top-heap-at-hand-maximum",
      "runner",
      "activated_card_ability",
      "Recover the top card of the heap",
      { credits: 1, clicks: 1 },
      {
        source: "recovery-resource",
        payload: {
          cardId: "recovery-resource",
          sourceDefinitionId: 377,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_move_top_trash_to_grip",
          cardImplementationAbilityId: 450,
          cardImplementationEffectKind: "move_top_trash_to_grip",
          targetCardId: "top-heap-card",
          targetCardDefinitionId: 388,
          cardImplementationTopTrashTargetId: "top-heap-card",
        },
      },
    );
    const input = aiInput("runner", [run, recovery]);
    input.playerView.own.credits = 7;
    input.playerView.own.clicks = 2;
    input.playerView.own.maxHandSize = 4;
    input.playerView.own.gripOrHq = Array.from({ length: 4 }, (_, index) =>
      visibleCard(`grip-${index}`, "runner", "event"),
    );
    input.playerView.own.heapOrArchives = [
      visibleCard("top-heap-card", "runner", "resource", {
        definitionId: 388,
        title: "The Shell Traders",
      }),
    ];
    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "rd"),
          unknownUnrezzedIceCount: 2,
          unrezzedIceRisk: 0.9,
          multiaccessAvailable: true,
          score: 400,
        },
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === recovery.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        expect.stringContaining(
          "runner.defense_and_recovery:runner_top_heap_recovery_has_no_active_hand_or_coverage_need",
        ),
      ]),
    });
  });

  it("dispositions top-heap recovery above the required hand buffer even with spare hand capacity", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd-above-buffer",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const recovery = legalAction(
      "recover-top-heap-above-buffer",
      "runner",
      "activated_card_ability",
      "Recover the top card of the heap",
      { credits: 1, clicks: 1 },
      {
        source: "recovery-resource",
        payload: {
          cardId: "recovery-resource",
          sourceDefinitionId: 377,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_move_top_trash_to_grip",
          cardImplementationAbilityId: 450,
          cardImplementationEffectKind: "move_top_trash_to_grip",
          targetCardId: "top-heap-event",
          targetDefinitionId: 317,
          cardImplementationTopTrashTargetId: "top-heap-event",
        },
      },
    );
    const input = aiInput("runner", [run, recovery]);
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 1;
    input.playerView.own.maxHandSize = 5;
    input.playerView.own.gripOrHq = Array.from({ length: 4 }, (_, index) =>
      visibleCard(`grip-${index}`, "runner", "event"),
    );
    input.playerView.own.heapOrArchives = [
      visibleCard("top-heap-event", "runner", "event", {
        definitionId: 317,
        title: "Priority Wreck",
      }),
    ];

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "rd"),
          score: 400,
        },
      ],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === recovery.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        expect.stringContaining(
          "runner.defense_and_recovery:runner_top_heap_recovery_has_no_active_hand_or_coverage_need",
        ),
      ]),
    });
  });

  it("does not let terminal central pressure overwrite a negative exact run quote", () => {
    resetResidentPlanPortfolioMemory();
    const runHq = legalAction(
      "run-hq-negative-terminal",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "credit-negative-terminal",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "end-negative-terminal",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [runHq, credit, endTurn]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 5;
    input.playerView.opponent.deckCount = 10;

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          {
            ...safeRuntimeRunTarget(runHq.actionId, "hq"),
            recommendation: "run_if_free" as const,
            score: -195,
          },
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("takes the currently reachable central last chance while the remote still has unknown ICE", () => {
    resetResidentPlanPortfolioMemory();
    const runRd = legalAction(
      "run-rd-terminal-funding-alternative",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const runRemote = legalAction(
      "run-remote-terminal-known-path-gap",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit-terminal-known-path-gap",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("runner", [runRd, runRemote, credit]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 6;
    input.playerView.opponent.agendaPoints = 4;
    input.playerView.opponent.credits = 3;
    input.playerView.opponent.deckCount = 8;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          visibleCard("remote-known-ice", "corp", "ice"),
          {
            instanceId: "remote-hidden-ice",
            owner: "corp",
            controller: "corp",
            type: "ice",
            known: false,
          },
        ],
        [
          {
            instanceId: "terminal-remote-root",
            owner: "corp",
            controller: "corp",
            type: "agenda",
            known: false,
            advancementCounters: 1,
          },
        ],
      ),
    ];
    const rdTarget = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      accessPayoff: "unknown" as const,
      knownAccessState: "unknown" as const,
      recommendation: "gain_credits_first" as const,
      score: -40,
    };
    const remoteTarget = {
      ...safeRuntimeRunTarget(runRemote.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "score_threat" as const,
      knownAccessState: "unknown" as const,
      pathPassability: "blocked_unpayable" as const,
      pathCost: 7,
      creditsAfterRun: -1,
      unknownUnrezzedIceCount: 1,
      scoreThreat: true,
      recommendation: "gain_credits_first" as const,
      score: -80,
      routeQuote: {
        ...safeRuntimeRunTarget(runRemote.actionId, "r1").routeQuote,
        reachability: "no_access" as const,
        knownCost: 7,
        guaranteedKnownCost: 7,
        availableCredits: 6,
        fundingGap: 1,
        unknownIceCount: 1,
        noAccessReason: "insufficient_credits" as const,
      },
      fundingNeed: {
        reason: "route_funding_gap" as const,
        routeFundingGap: 1,
        postRunFloorGap: 17,
        protectedLiquidReserve: 16,
      },
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [rdTarget, remoteTarget],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: runRd.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    const { plan } = expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      executor: "runner.pressure_central",
      target: { kind: "server", id: "rd" },
    });
    expect(plan.priority?.effectiveClass).toBe("P2");
    expect(plan.assessmentEvidenceCodes).toContain(
      "runner_terminal_remote_unreachable_central_last_chance:rd",
    );
    expect(remoteTarget.routeQuote.unknownIceCount).toBeGreaterThan(0);
    expect(remoteTarget.routeQuote.fundingGap).toBeGreaterThan(0);
    // One extra credit cannot prove access through the still unknown ICE.
    expect(
      plan.turnPlanning!.heads.some(
        (h) =>
          h.moduleId === "runner.economy" && h.actionId === credit.actionId,
      ),
    ).toBe(true);
  });

  it("uses existing central pressure for a last-chance access when the terminal remote is unreachable", () => {
    resetResidentPlanPortfolioMemory();
    const runHq = legalAction(
      "run-hq-terminal-alternative",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const runRd = legalAction(
      "run-rd-terminal-alternative",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const runRemote = legalAction(
      "run-remote-terminal-blocked",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit-terminal-alternative",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [runHq, runRd, runRemote, credit]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.clicks = 4;
    input.playerView.own.credits = 18;
    input.playerView.own.stackOrRdCount = 10;
    input.playerView.opponent.agendaPoints = 5;
    input.playerView.opponent.credits = 1;
    input.playerView.opponent.deckCount = 14;
    const hiddenTerminalRemoteRoot: VisibleCard = {
      instanceId: "terminal-remote-root",
      definitionId: syntheticCardDefinitionId("terminal-remote-root"),
      title: "terminal-remote-root",
      owner: "corp",
      controller: "corp",
      type: "agenda",
      known: false,
      advancementCounters: 2,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [hiddenTerminalRemoteRoot]),
    ];
    const hqTarget = {
      ...safeRuntimeRunTarget(runHq.actionId, "hq"),
      accessPayoff: "unknown" as const,
      knownAccessState: "unknown" as const,
      recommendation: "gain_credits_first" as const,
      score: -60,
    };
    const rdTarget = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      accessPayoff: "unknown" as const,
      knownAccessState: "unknown" as const,
      recommendation: "gain_credits_first" as const,
      score: -55,
    };
    const remoteTarget = {
      ...safeRuntimeRunTarget(runRemote.actionId, "hq"),
      targetServerId: "r1",
      targetKind: "remote" as const,
      accessServerId: "r1",
      accessTargetKind: "remote" as const,
      accessPayoff: "score_threat" as const,
      knownAccessState: "unknown" as const,
      runActionProjection: {
        ...safeRuntimeRunTarget(runRemote.actionId, "hq").runActionProjection,
        targetServerId: "r1",
        targetKind: "remote" as const,
        accessServerId: "r1",
        accessPayoffSignals: ["score_threat"],
      },
      pathPassability: "blocked_unpayable" as const,
      pathCost: 28,
      routeQuote: {
        ...safeRuntimeRunTarget(runRemote.actionId, "hq").routeQuote,
        reachability: "no_access" as const,
        knownCost: 28,
        guaranteedKnownCost: 28,
        availableCredits: 18,
        fundingGap: 10,
        noAccessReason: "insufficient_credits",
      },
      creditsAfterRun: -10,
      scoreThreat: true,
      recommendation: "gain_credits_first" as const,
      score: 300,
      evidence: [
        "path_passability:blocked_unpayable",
        "access_payoff:score_threat",
      ],
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [hqTarget, rdTarget, remoteTarget],
    }).chooseSemanticRuntimeAction(input, {});

    expect([runHq.actionId, runRd.actionId]).toContain(decision.actionId);
    expect(decision).toMatchObject({
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.pressure_central",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.pressure_central",
            "central:",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.pressure_central",
            "central:",
          ),
          selectedStep: {
            stepId: expect.stringMatching(/:pressure:(hq|rd)$/),
          },
        },
        evidence: expect.arrayContaining([
          expect.stringContaining(
            "runner_terminal_remote_unreachable_central_last_chance",
          ),
        ]),
      },
    });
    const origin = decision.decisionDebug?.planFirstDecision?.executionOrigin;
    expect(origin).toMatchObject({
      rootPlanInstanceId:
        decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      leafPlanInstanceId:
        decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
      side: "runner",
      windowKind: "run",
    });
  });

  it("preserves independently positive liquidity before certifying match-point deck-pressure waiting", () => {
    resetResidentPlanPortfolioMemory();
    const runRd = legalAction(
      "run-rd-deck-pressure-wait",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit-deck-pressure-wait",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "end-deck-pressure-wait",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [runRd, credit, endTurn]);
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.stackOrRdCount = 13;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 13;
    input.playerView.opponent.deckCount = 13;
    const blockedRun = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: -320,
      routeQuote: {
        ...safeRuntimeRunTarget(runRd.actionId, "rd").routeQuote,
        reachability: "no_access" as const,
        noAccessReason: "missing_breaker_coverage",
        evidence: [
          "route_reachability:no_access",
          "route_funding_gap:0",
          "route_unknown_ice_count:0",
        ],
      },
      evidence: [
        "path_passability:blocked_missing_coverage",
        "missing_breaker_coverage:wall",
      ],
    };

    const context = liveContext({
      evaluateRunnerRunTargets: () => [blockedRun],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 3,
        desiredCreditReserve: 10,
        fundingNeed: false,
        evidence: ["test_visible_liquidity_demand_satisfied"],
      }),
    });
    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.economy" },
    });

    // An actual absence of independently productive liquidity still permits
    // the existing complete rejection proof, including equal positive deck sizes.
    resetResidentPlanPortfolioMemory();
    input.legalActions = [runRd, endTurn];
    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: endTurn.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.defense_and_recovery",
        evidence: expect.arrayContaining([
          expect.stringContaining("forgo_terminal_deck_pressure"),
        ]),
      },
    });
  });

  it("does not wait on deck pressure below match point", () => {
    resetResidentPlanPortfolioMemory();
    const runRd = legalAction(
      "run-rd-no-deck-pressure-wait",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit-no-deck-pressure-wait",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "end-no-deck-pressure-wait",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [runRd, credit, endTurn]);
    input.playerView.own.agendaPoints = 5;
    input.playerView.own.stackOrRdCount = 13;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 13;
    input.playerView.opponent.deckCount = 5;
    const blockedRun = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: -320,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [blockedRun],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 3,
          desiredCreditReserve: 10,
          fundingNeed: false,
          evidence: ["test_visible_liquidity_demand_satisfied"],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("lets a positive current route quote, not no-access action history, govern a 6/7 terminal central probe [legacy_compare]", () => {
    const runHq = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "end-turn",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [runHq, credit, endTurn]);
    reissueActionsAtStateVersion(input, 20);
    input.playerView.turnSerial = 9;
    input.playerView.own.agendaPoints = 6;
    input.playerView.own.clicks = 3;
    input.playerView.own.credits = 5;
    input.playerView.opponent.deckCount = 10;
    const terminalProbe = {
      ...safeRuntimeRunTarget(runHq.actionId, "hq"),
      recommendation: "run_if_free" as const,
      score: 40,
    };
    let routeIsBlocked = false;
    const blockedTerminalProbe = {
      ...terminalProbe,
      pathPassability: "blocked_missing_coverage" as const,
      routeQuote: {
        ...terminalProbe.routeQuote,
        reachability: "no_access" as const,
        noAccessReason: "missing_breaker_coverage",
        evidence: [
          "route_reachability:no_access",
          "route_funding_gap:0",
          "route_unknown_ice_count:0",
        ],
      },
      recommendation: "find_breaker_first" as const,
      evidence: [
        "path_passability:blocked_missing_coverage",
        "missing_breaker_coverage:sentry",
      ],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        routeIsBlocked ? blockedTerminalProbe : terminalProbe,
      ],
    });

    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(input, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runHq.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });

    const noAccess = structuredClone(input);
    reissueActionsAtStateVersion(noAccess, 22);
    noAccess.eventTail = [
      {
        eventId: 22,
        type: "start_run",
        stateVersionBefore: 20,
        stateVersionAfter: 21,
        turnSerial: 9,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "hq",
        },
      },
      {
        eventId: 23,
        type: "jack_out",
        stateVersionBefore: 21,
        stateVersionAfter: 22,
        turnSerial: 9,
        visibilityClass: "public",
        publicPayload: { actor: "runner", actionType: "jack_out" },
      },
    ];
    routeIsBlocked = true;
    resetResidentPlanPortfolioMemory();
    const noAccessDecision = context.chooseSemanticRuntimeAction(noAccess, {
      runnerTurnPlannerMode: "legacy_compare",
    });
    expect(noAccessDecision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(noAccessDecision.actionId).not.toBe(runHq.actionId);

    const developedAfterNoAccess = structuredClone(noAccess);
    reissueActionsAtStateVersion(developedAfterNoAccess, 23);
    developedAfterNoAccess.playerView.own.clicks = 2;
    developedAfterNoAccess.playerView.own.credits = 6;
    developedAfterNoAccess.eventTail.push({
      eventId: 24,
      type: "gain_credit",
      stateVersionBefore: 22,
      stateVersionAfter: 23,
      turnSerial: 9,
      visibilityClass: "public",
      publicPayload: { actor: "runner", actionType: "gain_credit" },
    });
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(developedAfterNoAccess, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });

    routeIsBlocked = false;
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(developedAfterNoAccess, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runHq.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });

    const accessed = structuredClone(input);
    reissueActionsAtStateVersion(accessed, 22);
    accessed.eventTail = [
      {
        eventId: 20,
        type: "start_run",
        stateVersionBefore: 18,
        stateVersionAfter: 19,
        turnSerial: 9,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "hq",
        },
      },
      {
        eventId: 22,
        type: "access_card",
        stateVersionBefore: 19,
        stateVersionAfter: 21,
        turnSerial: 9,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
    ];
    const dtoAccessed = buildAiDecisionInputDto({
      side: accessed.side,
      playerView: accessed.playerView,
      eventTail: accessed.eventTail,
      legalActions: accessed.legalActions,
      difficulty: accessed.difficulty,
      variationKey: accessed.variationKey,
      decisionId: accessed.decisionId,
      actionNumber: accessed.actionNumber,
      profileId: accessed.profileId,
    });
    expect(dtoAccessed.eventTail.map((event) => event.turnSerial)).toEqual([
      9, 9,
    ]);
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(dtoAccessed, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });

    const stateVersionOnly = structuredClone(dtoAccessed);
    reissueActionsAtStateVersion(stateVersionOnly, 40);
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(stateVersionOnly, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });

    const missingTurn = structuredClone(input);
    delete missingTurn.playerView.turnSerial;
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(missingTurn, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });

    const malformedEventTurns = [
      {
        label: "missing",
        mutate: (event: (typeof accessed.eventTail)[number]) => {
          delete event.turnSerial;
        },
      },
      {
        label: "invalid",
        mutate: (event: (typeof accessed.eventTail)[number]) => {
          event.turnSerial = Number.NaN;
        },
      },
    ];
    for (const malformed of malformedEventTurns) {
      const malformedHistory = structuredClone(dtoAccessed);
      malformed.mutate(malformedHistory.eventTail[0]!);
      resetResidentPlanPortfolioMemory();
      const decision = context.chooseSemanticRuntimeAction(malformedHistory, {
        runnerTurnPlannerMode: "legacy_compare",
      });
      expect(decision, malformed.label).toMatchObject({
        actionId: credit.actionId,
        reasonCode: "plan_first.runner.economy",
        fallbackUsed: false,
      });
      expect(decision.evidence, malformed.label).toContain(
        `plan_portfolio_blocked_evidence:${hqPressurePlanId}:runner_central_pressure_cadence_event_turn_invalid:hq:` +
          malformedHistory.eventTail[0]!.eventId,
      );
    }

    const refreshed = structuredClone(dtoAccessed);
    reissueActionsAtStateVersion(refreshed, 24);
    refreshed.eventTail.push({
      eventId: 24,
      type: "draw_card",
      stateVersionBefore: 22,
      stateVersionAfter: 23,
      turnSerial: 9,
      visibilityClass: "private_to_side",
      publicPayload: {
        actor: "corp",
        actionType: "draw_card",
      },
    });
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(refreshed, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runHq.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });

    const nextTurn = structuredClone(dtoAccessed);
    nextTurn.playerView.turnSerial = 10;
    reissueActionsAtStateVersion(nextTurn, 30);
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(nextTurn, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runHq.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
  });

  it("consumes 5/7 matchpoint central pressure per server instead of reopening a repeat loop [legacy_compare]", () => {
    const runHq = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const runRd = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [runHq, runRd, credit]);
    reissueActionsAtStateVersion(input, 32);
    input.playerView.turnSerial = 12;
    input.playerView.own.agendaPoints = 5;
    input.playerView.own.clicks = 3;
    input.eventTail = [
      {
        eventId: 30,
        type: "start_run",
        stateVersionBefore: 28,
        stateVersionAfter: 29,
        turnSerial: 12,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "hq",
        },
      },
      {
        eventId: 32,
        type: "access_card",
        stateVersionBefore: 30,
        stateVersionAfter: 31,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
    ];
    const hq = {
      ...safeRuntimeRunTarget(runHq.actionId, "hq"),
      recommendation: "run_if_free" as const,
      score: 1,
    };
    const rd = {
      ...safeRuntimeRunTarget(runRd.actionId, "rd"),
      recommendation: "run_if_free" as const,
      multiaccessAvailable: true,
      score: 1,
    };
    const context = liveContext({
      evaluateRunnerRunTargets: () => [hq, rd],
    });

    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(input, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runRd.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });

    const bothConsumed = structuredClone(input);
    reissueActionsAtStateVersion(bothConsumed, 36);
    bothConsumed.eventTail.push(
      {
        eventId: 33,
        type: "start_run",
        stateVersionBefore: 31,
        stateVersionAfter: 32,
        turnSerial: 12,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "rd",
        },
      },
      {
        eventId: 34,
        type: "access_card",
        stateVersionBefore: 32,
        stateVersionAfter: 33,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
      {
        eventId: 35,
        type: "access_card",
        stateVersionBefore: 33,
        stateVersionAfter: 34,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
      {
        eventId: 36,
        type: "decline_trash",
        stateVersionBefore: 34,
        stateVersionAfter: 35,
        turnSerial: 12,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "decline_trash",
        },
      },
    );
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(bothConsumed, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });

    const converted = structuredClone(bothConsumed);
    reissueActionsAtStateVersion(converted, 38);
    converted.eventTail.push({
      eventId: 38,
      type: "trash_accessed_card",
      stateVersionBefore: 36,
      stateVersionAfter: 37,
      turnSerial: 12,
      visibilityClass: "hidden_info_barrier",
      publicPayload: {
        actor: "runner",
        actionType: "trash_accessed_card",
      },
    });
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(converted, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runRd.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });

    const convertedDuringMultiaccess = structuredClone(input);
    reissueActionsAtStateVersion(convertedDuringMultiaccess, 36);
    convertedDuringMultiaccess.eventTail.push(
      {
        eventId: 33,
        type: "start_run",
        stateVersionBefore: 31,
        stateVersionAfter: 32,
        turnSerial: 12,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "rd",
        },
      },
      {
        eventId: 34,
        type: "access_card",
        stateVersionBefore: 32,
        stateVersionAfter: 33,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
      {
        eventId: 35,
        type: "steal_agenda",
        stateVersionBefore: 33,
        stateVersionAfter: 34,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "steal_agenda",
        },
      },
      {
        eventId: 36,
        type: "access_card",
        stateVersionBefore: 34,
        stateVersionAfter: 35,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
    );
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(convertedDuringMultiaccess, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: runRd.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });

    const laterUnconvertedRun = structuredClone(convertedDuringMultiaccess);
    reissueActionsAtStateVersion(laterUnconvertedRun, 39);
    laterUnconvertedRun.eventTail.push(
      {
        eventId: 38,
        type: "start_run",
        stateVersionBefore: 36,
        stateVersionAfter: 37,
        turnSerial: 12,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "rd",
        },
      },
      {
        eventId: 39,
        type: "access_card",
        stateVersionBefore: 37,
        stateVersionAfter: 38,
        turnSerial: 12,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
        },
      },
    );
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(laterUnconvertedRun, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("creates a run-window plan for legal access choices even without a stale run snapshot", () => {
    resetResidentPlanPortfolioMemory();
    const decline = legalAction(
      "decline",
      "runner",
      "decline_trash",
      "Decline trash",
      { credits: 0, clicks: 0 },
    );
    const steal = legalAction(
      "steal",
      "runner",
      "steal_agenda",
      "Steal agenda",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [decline, steal]);

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      fallbackUsed: false,
      reasonCode: "plan_first.runner.convert_run_window",
      decisionDebug: { planKind: "runner.convert_run_window" },
    });
  });

  it("owns the exact post-pass derez-and-end-run ability inside the active run plan", () => {
    resetResidentPlanPortfolioMemory();
    const derez = legalAction(
      "rx.disgruntled-derez",
      "runner",
      "trigger_ability",
      "Disgruntled Ice Technician: ICE derezzen und Run beenden",
      { credits: 0, clicks: 0 },
      {
        source: "disgruntled-event",
        payload: {
          cardId: "disgruntled-event",
          sourceDefinitionId: 164,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "post_pass_derez_fully_broken_ice_end_run",
          cardImplementationAbilityId: 227,
          abilityId: "derez_fully_broken_passed_ice_and_end_run",
          targetIceId: "banpei",
          targetIceDefinitionId: 435,
          runnerUtilityAbility: "derez_fully_broken_passed_ice_and_end_run",
          paymentAmount: 0,
        },
      },
    );
    const input = aiInput("runner", [derez]);
    input.playerView.timingPoint = "run.jack_out_window";
    for (const action of [derez])
      action.timingPoint = input.playerView.timingPoint;
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("banpei", "corp", "ice", {
          definitionId: 435,
          rezzed: true,
        }),
      ]),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: derez.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          rootPlanInstanceId: expect.any(String),
          leafExecutorInstanceId: expect.any(String),
          route: {
            actionId: derez.actionId,
            stepId: expect.any(String),
          },
          turnPlanning: {
            coverage: {
              status: "pass",
              coveragePercent: 100,
            },
          },
        },
      },
    });
  });

  it("fails closed when a post-pass trigger has no bound functional ability", () => {
    resetResidentPlanPortfolioMemory();
    const incompleteDerez = legalAction(
      "rx.incomplete-post-pass-derez",
      "runner",
      "trigger_ability",
      "Post-pass derez without ability binding",
      { credits: 0, clicks: 0 },
      {
        source: "incomplete-event",
        payload: {
          cardId: "incomplete-event",
          sourceDefinitionId: 164,
          targetIceId: "banpei",
          targetIceDefinitionId: 435,
          paymentAmount: 0,
        },
      },
    );
    const continueRun = legalAction(
      "r5.incomplete-post-pass-control",
      "runner",
      "continue_run",
      "Continue",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [incompleteDerez, continueRun]);
    input.playerView.timingPoint = "run.jack_out_window";
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("banpei", "corp", "ice", {
          definitionId: 435,
          rezzed: true,
        }),
      ]),
      server("archives"),
    ];

    expect(() => liveContext().chooseSemanticRuntimeAction(input, {})).toThrow(
      expect.objectContaining({ code: "missing_plan_module_coverage" }),
    );
  });

  it("keeps the exactly paid post-pass derez inside its exclusive run-plan route at the server", () => {
    resetResidentPlanPortfolioMemory();
    const derez = legalAction(
      "rx.post-pass-at-server",
      "runner",
      "trigger_ability",
      "Derez the passed ICE and end the run",
      { credits: 0, clicks: 0 },
      {
        source: "disgruntled-event",
        payload: {
          cardId: "disgruntled-event",
          sourceDefinitionId: 164,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "post_pass_derez_fully_broken_ice_end_run",
          cardImplementationAbilityId: 227,
          abilityId: "derez_fully_broken_passed_ice_and_end_run",
          targetIceId: "data-wall",
          targetIceDefinitionId: 449,
          paymentAmount: 0,
        },
      },
    );
    const continueRun = legalAction(
      "r5.post-pass-at-server",
      "runner",
      "continue_run",
      "Continue to R&D access",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [derez, continueRun]);
    input.playerView.timingPoint = "run.jack_out_window";
    for (const action of [derez, continueRun])
      action.timingPoint = input.playerView.timingPoint;
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "server", serverId: "rd" },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("data-wall", "corp", "ice", {
          definitionId: 449,
          rezzed: true,
        }),
      ]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: derez.actionId,
      fallbackUsed: false,
      reasonCode: "plan_first.runner.convert_run_window",
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          route: {
            actionId: derez.actionId,
            stepId: expect.any(String),
          },
          turnPlanning: {
            coverage: { status: "pass", coveragePercent: 100 },
          },
        },
      },
    });
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual([]);
  });

  it("owns a generic run-remainder strength boost that does not claim a CardSpec source", () => {
    resetResidentPlanPortfolioMemory();
    const boost = legalAction(
      "rx.generic-run-strength-boost",
      "runner",
      "trigger_ability",
      "Run support: breaker +2",
      { credits: 0, clicks: 0 },
      {
        source: "generic-run-support",
        payload: {
          cardId: "generic-run-support",
          targetCardId: "generic-breaker",
          runnerAbility: "boost_icebreaker_for_run",
        },
      },
    );
    const input = aiInput("runner", [boost]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.own.rig = [
      visibleCard("generic-run-support", "runner", "program", {
        definitionId: syntheticCardDefinitionId("test-generic-run-support"),
      }),
      visibleCard("generic-breaker", "runner", "program", {
        definitionId: syntheticCardDefinitionId("test-generic-breaker"),
        subtypes: ["icebreaker"],
      }),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: boost.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          leafExecutorInstanceId: expect.any(String),
          route: {
            actionId: boost.actionId,
            stepId: expect.any(String),
          },
        },
      },
    });
  });

  it("keeps an exact encounter subtype change inside the active run-window owner", () => {
    resetResidentPlanPortfolioMemory();
    const chooseCodeGate = legalAction(
      "rx.fubar.code_gate",
      "runner",
      "trigger_ability",
      "Fubar: Code Gate wählen",
      { credits: 0, clicks: 0 },
      {
        source: "fubar",
        payload: {
          cardId: "fubar",
          runnerAbility: "change_icebreaker_subtype",
          selectedSubtype: "code_gate",
          abilityId: "change_icebreaker_subtype",
        },
      },
    );
    const chooseSentry = legalAction(
      "rx.fubar.sentry",
      "runner",
      "trigger_ability",
      "Fubar: Sentry wählen",
      { credits: 0, clicks: 0 },
      {
        source: "fubar",
        payload: {
          cardId: "fubar",
          runnerAbility: "change_icebreaker_subtype",
          selectedSubtype: "sentry",
          abilityId: "change_icebreaker_subtype",
        },
      },
    );
    const continueUnbroken = legalAction(
      "r5.quandary",
      "runner",
      "continue_run",
      "Subroutinen auslösen (Run endet)",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
          sourceDefinitionId: 473,
        },
        encounterSubroutineIds: ["0"],
      },
    );
    const input = aiInput("runner", [
      chooseCodeGate,
      chooseSentry,
      continueUnbroken,
    ]);
    input.playerView.timingPoint = "run.encounter_ice";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.run = {
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      encounteredIce: visibleCard("quandary", "corp", "ice", {
        definitionId: 473,
        rezzed: true,
        subtypes: ["code_gate"],
      }),
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        visibleCard("quandary", "corp", "ice", {
          definitionId: 473,
          rezzed: true,
          subtypes: ["code_gate"],
          effectiveRunQuote: {
            iceInstanceId: "quandary",
            iceDefinitionId: 473,
            effectiveStrength: 2,
            subroutines: [
              {
                id: "0",
                type: "end_the_run",
                sourceDefinitionId: 473,
              },
            ],
          },
        }),
      ]),
    ];
    input.playerView.own.rig = [
      visibleCard("fubar", "runner", "program", {
        definitionId: 146,
        subtypes: ["icebreaker", "noisy"],
        strength: 3,
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: chooseCodeGate.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          route: {
            actionId: chooseCodeGate.actionId,
            stepId: expect.any(String),
          },
          turnPlanning: {
            coverage: { status: "pass", coveragePercent: 100 },
          },
        },
      },
    });
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionId: chooseSentry.actionId,
          disposition: "explicitly_nonproductive",
          ownerModuleId: "runner.convert_run_window",
        }),
      ]),
    );

    resetResidentPlanPortfolioMemory();
    const unfunded = structuredClone(input);
    unfunded.playerView.stateVersion += 1;
    unfunded.actionNumber += 1;
    unfunded.playerView.own.credits = 0;
    expect(() =>
      liveContext().chooseSemanticRuntimeAction(unfunded, {}),
    ).toThrow(
      expect.objectContaining({ code: "missing_plan_module_coverage" }),
    );
  });

  it("explicitly rejects post-pass derez when it would abandon a visible agenda", () => {
    resetResidentPlanPortfolioMemory();
    const derez = legalAction(
      "rx.disgruntled-derez",
      "runner",
      "trigger_ability",
      "Disgruntled Ice Technician: ICE derezzen und Run beenden",
      { credits: 0, clicks: 0 },
      {
        source: "disgruntled-event",
        payload: {
          cardId: "disgruntled-event",
          sourceDefinitionId: 164,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "post_pass_derez_fully_broken_ice_end_run",
          cardImplementationAbilityId: 227,
          abilityId: "derez_fully_broken_passed_ice_and_end_run",
          targetIceId: "banpei",
          targetIceDefinitionId: 435,
          runnerUtilityAbility: "derez_fully_broken_passed_ice_and_end_run",
          paymentAmount: 0,
        },
      },
    );
    const continueRun = legalAction(
      "r5.remote",
      "runner",
      "continue_run",
      "Continue to remote",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [derez, continueRun]);
    input.playerView.timingPoint = "run.jack_out_window";
    for (const action of [derez, continueRun])
      action.timingPoint = input.playerView.timingPoint;
    input.playerView.run = {
      attackedServerId: "r1",
      phase: "movement",
      position: { kind: "server", serverId: "r1" },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          visibleCard("banpei", "corp", "ice", {
            definitionId: 435,
            rezzed: true,
          }),
        ],
        [
          visibleCard("visible-agenda", "corp", "agenda", {
            definitionId: 415,
          }),
        ],
      ),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: continueRun.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          turnPlanning: {
            coverage: {
              status: "pass",
              coveragePercent: 100,
            },
          },
        },
      },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.convert_run_window",
      ),
    ).toMatchObject({
      moduleState: {
        signal: {
          actionAssessments: {
            [derez.actionId]: {
              admissible: false,
              evidenceCodes: [
                "runner_post_pass_derez_and_end_run_would_abandon_known_agenda",
                "runner_run_target:r1",
              ],
            },
          },
        },
      },
    });
  });

  it("revalidates a parent run and jacks out before witnessed future-encounter damage", () => {
    resetResidentPlanPortfolioMemory();
    const jackOut = legalAction("jack-out", "runner", "jack_out", "Jack out", {
      credits: 0,
      clicks: 0,
    });
    const continueRun = legalAction(
      "continue",
      "runner",
      "continue_run",
      "Continue",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [continueRun, jackOut]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.gripOrHq = Array.from({ length: 4 }, (_, index) =>
      visibleCard(`grip-${index}`, "runner", "event"),
    );
    input.playerView.run = {
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "ice", serverId: "hq", iceIndex: 1 },
      successful: false,
    };
    input.eventTail = [
      {
        eventId: 19,
        type: "start_run",
        stateVersionBefore: 17,
        stateVersionAfter: 18,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
        },
      },
      {
        eventId: 20,
        type: "continue_run",
        stateVersionBefore: 18,
        stateVersionAfter: 19,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "continue_run",
          sourceDefinitionId: 454,
          unbrokenSubroutineCount: 1,
          resolvedEffects: [
            {
              effectId: 0,
              kind: "resolve_subroutine",
              visibility: "public",
              side: "runner",
              reason: "ice_subroutine",
              sourceDefinitionId: 454,
              amount: 3,
            },
          ],
        },
      },
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "jack-out",
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
  });

  it("keeps runner.convert_run_window ownership while jacking out before visible lethal ICE damage", () => {
    resetResidentPlanPortfolioMemory();
    const jackOut = legalAction("jack-out", "runner", "jack_out", "Jack out", {
      credits: 0,
      clicks: 0,
    });
    const continueRun = legalAction(
      "continue",
      "runner",
      "continue_run",
      "Continue",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [continueRun, jackOut]);
    input.playerView.timingPoint = "run.jack_out_window";
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
    ];
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("brain-drain", "corp", "ice", {
          definitionId: 11,
          rezzed: true,
          strength: 3,
          subtypes: ["sentry", "black_ice", "ap"],
          effectiveRunQuote: {
            iceInstanceId: "brain-drain",
            iceDefinitionId: 11,
            effectiveStrength: 3,
            subroutines: [
              {
                id: "brain-drain-random-damage",
                type: "random_damage",
                amount: 3,
                damageType: "core",
                sourceDefinitionId: 11,
              },
            ],
          },
        }),
      ]),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: jackOut.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          rootPlanInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
          route: {
            actionId: jackOut.actionId,
            stepId: expect.any(String),
          },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "runner_visible_lethal_ice_damage_requires_jack_out",
        ),
      ]),
    );
  });

  it("keeps visible lethal ICE damage inside run-target ownership instead of restarting the run", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction(
      "rb.visible-lethal",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { payload: { gainCreditsAmount: 1 } },
    );
    const endTurn = legalAction(
      "r9.visible-lethal",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [run, credit, endTurn]);
    input.playerView.own.credits = 0;
    input.playerView.opponent.deckCount = 20;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("brain-drain", "corp", "ice", {
          definitionId: 11,
          rezzed: true,
          strength: 3,
          subtypes: ["sentry", "black_ice", "ap"],
          effectiveRunQuote: {
            iceInstanceId: "brain-drain",
            iceDefinitionId: 11,
            effectiveStrength: 3,
            subroutines: [
              {
                id: "brain-drain-random-damage",
                type: "random_damage",
                amount: 3,
                damageType: "core",
                sourceDefinitionId: 11,
              },
            ],
          },
        }),
      ]),
      server("archives"),
    ];

    const decision = liveContext({
      buildRunnerEconomyPosture,
      evaluateRunnerRunTargets,
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.economy",
        planFirstDecision: {
          route: { actionId: credit.actionId },
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          `plan_portfolio_blocked:${rdPressurePlanId}`,
        ),
      ]),
    );
  });

  it("keeps a safety-aborted server plan blocked until the Runner develops its route [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.stateVersion = 21;
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.credits = 0;
    input.eventTail = [
      {
        eventId: 18,
        type: "end_turn",
        stateVersionBefore: 16,
        stateVersionAfter: 17,
        visibilityClass: "private_to_side",
        publicPayload: { actor: "corp", actionType: "end_turn" },
      },
      {
        eventId: 19,
        type: "start_run",
        stateVersionBefore: 17,
        stateVersionAfter: 18,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "r1",
        },
      },
      {
        eventId: 20,
        type: "continue_run",
        stateVersionBefore: 18,
        stateVersionAfter: 19,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "continue_run",
          sourceDefinitionId: 454,
          unbrokenSubroutineCount: 1,
          resolvedEffects: [
            {
              effectId: 0,
              kind: "resolve_subroutine",
              visibility: "public",
              side: "runner",
              reason: "ice_subroutine",
              sourceDefinitionId: 454,
              amount: 3,
            },
          ],
        },
      },
      {
        eventId: 21,
        type: "jack_out",
        stateVersionBefore: 19,
        stateVersionAfter: 20,
        visibilityClass: "private_to_side",
        publicPayload: { actor: "runner", actionType: "jack_out" },
      },
    ];
    const target = {
      ...safeRuntimeRunTarget("run-remote", "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      score: 400,
    };

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [target],
      }).chooseSemanticRuntimeAction(input, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("uses the current Remote route quote instead of a hidden same-turn no-access cadence [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.stateVersion = 22;
    input.playerView.turnSerial = 9;
    run.expiresAtStateVersion = 22;
    credit.expiresAtStateVersion = 22;
    input.playerView.own.credits = 5;
    input.playerView.servers = [server("r1")];
    input.eventTail = [
      {
        eventId: 22,
        type: "start_run",
        stateVersionBefore: 20,
        stateVersionAfter: 21,
        turnSerial: 9,
        visibilityClass: "public",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "r1",
        },
      },
      {
        eventId: 23,
        type: "jack_out",
        stateVersionBefore: 21,
        stateVersionAfter: 22,
        turnSerial: 9,
        visibilityClass: "public",
        publicPayload: { actor: "runner", actionType: "jack_out" },
      },
    ];
    const reachableTarget = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      scoreThreat: true,
      score: 400,
    };
    const blockedTarget = {
      ...reachableTarget,
      pathPassability: "blocked_missing_coverage" as const,
      routeQuote: {
        ...reachableTarget.routeQuote,
        reachability: "no_access" as const,
        noAccessReason: "missing_breaker_coverage",
        evidence: [
          "route_reachability:no_access",
          "route_funding_gap:0",
          "route_unknown_ice_count:0",
        ],
      },
      recommendation: "find_breaker_first" as const,
      evidence: [
        "path_passability:blocked_missing_coverage",
        "missing_breaker_coverage:sentry",
      ],
    };
    let routeIsBlocked = true;

    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        routeIsBlocked ? blockedTarget : reachableTarget,
      ],
    });
    const blockedDecision = context.chooseSemanticRuntimeAction(input, {
      runnerTurnPlannerMode: "legacy_compare",
    });

    expect(blockedDecision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          turnPlanning: {
            coverage: {
              status: "pass",
              coveragePercent: 100,
            },
          },
        },
      },
    });

    routeIsBlocked = false;
    resetResidentPlanPortfolioMemory();
    expect(
      context.chooseSemanticRuntimeAction(input, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
    });
  });

  it("does not let a safety-aborted run parent authorize higher-class funding [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.stateVersion = 21;
    bindFixtureActionsToCurrentDecision(input);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 4;
    input.eventTail = [
      {
        eventId: 19,
        type: "start_run",
        stateVersionBefore: 17,
        stateVersionAfter: 18,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: "r1",
        },
      },
      {
        eventId: 20,
        type: "continue_run",
        stateVersionBefore: 18,
        stateVersionAfter: 19,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "continue_run",
          sourceDefinitionId: 454,
        },
      },
      {
        eventId: 21,
        type: "jack_out",
        stateVersionBefore: 19,
        stateVersionAfter: 20,
        visibilityClass: "private_to_side",
        publicPayload: { actor: "runner", actionType: "jack_out" },
      },
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_unpayable" as const,
      creditsAfterRun: -3,
      recommendation: "gain_credits_first" as const,
      score: 400,
      routeQuote: {
        reachability: "no_access" as const,
        knownCost: 3,
        guaranteedKnownCost: 3,
        availableCredits: 0,
        fundingGap: 3,
        unknownIceCount: 0,
        effects: [],
        conditionalReasons: [],
        evidence: ["test_safety_blocked_funding_gap"],
      },
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {
      runnerTurnPlannerMode: "legacy_compare",
    });

    expect(decision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain("plan_priority_class:P6");
    expect((decision.evidence ?? []).join("\n")).not.toContain(
      "run-support:remote",
    );
  });

  it.each([
    [],
    ["translated access explanation"],
    ["hq_known_trash_definition:wrong-target", "hq_known_trash_cost:999"],
  ])(
    "carries the typed HQ trash commitment through the exact pressure/access owners despite evidence %j [legacy_compare]",
    (...evidence) => {
      resetResidentPlanPortfolioMemory();
      const run = legalAction(
        "run-hq",
        "runner",
        "start_run",
        "Run HQ",
        {
          credits: 0,
          clicks: 1,
        },
        {
          payload: { serverId: "hq" },
        },
      );
      const credit = legalAction(
        "credit",
        "runner",
        "gain_credit",
        "Gain 1 Credit",
        { credits: 0, clicks: 1 },
      );
      const runInput = aiInput("runner", [run, credit]);
      runInput.playerView.opponent.deckCount = 10;
      const target = {
        ...safeRuntimeRunTarget(run.actionId, "hq"),
        accessPayoff: "trash_affordable" as const,
        accessFacts: {
          knownTargetDefinitionIds: [542],
          trashBudget: 2,
        },
        knownAccessState: "known_payoff" as const,
        multiaccessAvailable: true,
        score: 300,
        evidence,
      };
      const context = liveContext({
        evaluateRunnerRunTargets: (params: {
          input: { legalActions: Array<{ type: string }> };
        }) =>
          params.input.legalActions.some(
            (action) => action.type === "start_run",
          )
            ? [target]
            : [],
      });

      expect(context.chooseSemanticRuntimeAction(runInput, {})).toMatchObject({
        actionId: "run-hq",
        reasonCode: "plan_first.runner.pressure_central",
      });

      expect(
        residentPlanPortfolioSnapshot(runInput)?.instances.find(
          (instance) =>
            instance.moduleId === "runner.pressure_central" &&
            instance.target?.id === "hq",
        ),
      ).toMatchObject({
        moduleState: {
          signal: {
            accessCommitment: {
              intendedAction: "trash",
              knownTargetDefinitionIds: [542],
              trashBudget: 2,
            },
          },
        },
      });

      const trash = legalAction(
        "trash-krumz",
        "runner",
        "trash_accessed_card",
        "Trash Krumz",
        { credits: 2, clicks: 0 },
        { source: "corp-krumz" },
      );
      const decline = legalAction(
        "decline",
        "runner",
        "decline_trash",
        "Decline trash",
        { credits: 0, clicks: 0 },
      );
      const accessInput = aiInput("runner", [decline, trash]);
      accessInput.playerView.stateVersion = 2;
      for (const action of [decline, trash]) action.expiresAtStateVersion = 2;
      accessInput.playerView.timingPoint = "access.resolve_card";
      bindFixtureActionsToCurrentDecision(accessInput);
      accessInput.playerView.run = {
        attackedServerId: "hq",
        phase: "access",
        position: { kind: "server", serverId: "hq" },
        successful: true,
      };
      accessInput.playerView.servers = [
        server(
          "hq",
          [],
          [
            visibleCard("corp-krumz", "corp", "asset", {
              definitionId: 542,
            }),
          ],
        ),
      ];

      expect(
        context.chooseSemanticRuntimeAction(accessInput, {
          runnerTurnPlannerMode: "legacy_compare",
        }),
      ).toMatchObject({
        actionId: "trash-krumz",
        reasonCode: "plan_first.runner.convert_run_window",
        fallbackUsed: false,
      });
    },
  );

  it("creates a structured access-step trash commitment after an information run reveals a relevant card [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const runInput = aiInput("runner", [run]);
    runInput.playerView.opponent.deckCount = 10;
    const context = liveContext({
      evaluateRunnerRunTargets: (params: {
        input: { legalActions: Array<{ type: string }> };
      }) =>
        params.input.legalActions.some((action) => action.type === "start_run")
          ? [safeRuntimeRunTarget(run.actionId, "hq")]
          : [],
    });

    expect(context.chooseSemanticRuntimeAction(runInput, {})).toMatchObject({
      actionId: "run-hq",
      reasonCode: "plan_first.runner.pressure_central",
    });

    const trash = legalAction(
      "trash-krumz",
      "runner",
      "trash_accessed_card",
      "Trash Krumz",
      { credits: 2, clicks: 0 },
      {
        source: "corp-krumz",
        payload: {
          accessTrashBaseCost: 2,
          accessTrashCostModifier: 0,
          accessTrashTotalCost: 2,
        },
      },
    );
    const decline = legalAction(
      "decline",
      "runner",
      "decline_trash",
      "Decline trash",
      { credits: 0, clicks: 0 },
    );
    const accessInput = aiInput("runner", [decline, trash]);
    const krumz = visibleCard("corp-krumz", "corp", "asset", {
      definitionId: 542,
      counters: { bit: 1 },
    });
    accessInput.playerView.stateVersion = 2;
    for (const action of [decline, trash]) action.expiresAtStateVersion = 2;
    accessInput.playerView.own.credits = 10;
    accessInput.playerView.timingPoint = "access.resolve_card";
    for (const action of [decline, trash])
      action.timingPoint = accessInput.playerView.timingPoint;
    accessInput.playerView.run = {
      attackedServerId: "hq",
      phase: "access",
      position: { kind: "server", serverId: "hq" },
      accessedCard: krumz,
      successful: true,
    };
    accessInput.playerView.servers = [server("hq", [], [krumz])];

    expect(
      context.chooseSemanticRuntimeAction(accessInput, {
        runnerTurnPlannerMode: "legacy_compare",
      }),
    ).toMatchObject({
      actionId: "trash-krumz",
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
    });
  });

  it("trashes a high-impact stored campaign whose visible value justifies the liquid-credit cost", () => {
    resetResidentPlanPortfolioMemory();
    const trash = legalAction(
      "trash-visible-campaign",
      "runner",
      "trash_accessed_card",
      "Trash visible campaign",
      { credits: 4, clicks: 0 },
      {
        source: "visible-campaign",
        payload: {
          accessTrashBaseCost: 4,
          accessTrashCostModifier: 0,
          accessTrashTotalCost: 4,
        },
      },
    );
    const decline = legalAction(
      "decline-visible-campaign",
      "runner",
      "decline_trash",
      "Decline trash",
      { credits: 0, clicks: 0 },
    );
    const input = aiInput("runner", [decline, trash]);
    const campaign = visibleCard("visible-campaign", "corp", "asset", {
      definitionId: 521,
      counters: { bit: 14 },
    });
    input.playerView.own.credits = 5;
    input.playerView.timingPoint = "access.resolve_card";
    for (const action of [decline, trash])
      action.timingPoint = input.playerView.timingPoint;
    input.playerView.run = {
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      accessedCard: campaign,
      successful: true,
    };
    input.playerView.servers = [server("r1", [], [campaign])];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: trash.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          route: { actionId: trash.actionId },
          leafExecutorInstanceId: planReferenceMatching(
            residentPlanPortfolioSnapshot(input)?.instances,
            "runner.convert_run_window",
          ),
        },
      },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:convert_active_run_window",
      ]),
    );
  });

  it("admits a visibly known agenda remote directly as a witnessed contest plan", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const draw = legalAction("draw", "runner", "draw_card", "Draw", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [run, draw]);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [visibleCard("agenda", "corp", "agenda")]),
    ];

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [
        {
          ...safeRuntimeRunTarget(run.actionId, "r1"),
          targetKind: "remote",
          accessTargetKind: "remote",
          runActionProjection: {
            ...safeRuntimeRunTarget(run.actionId, "r1").runActionProjection,
            targetKind: "remote",
          },
          scoreThreat: true,
          accessPayoff: "agenda",
          knownAccessState: "known_payoff",
          score: 1_000,
        },
      ],
    }).chooseSemanticRuntimeAction(input, {});
    expect(decision).toMatchObject({
      actionId: "run-remote",
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.contest_remote" },
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:transient_plan_signal_plan:runner.contest_remote",
    );
  });

  it("reads a known Archives agenda from the Archives server projection", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-archives",
      "runner",
      "start_run",
      "Run Archives",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "archives" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.opponent.discardCount = 1;
    input.playerView.opponent.discardCards = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server(
        "archives",
        [],
        [visibleCard("discarded-agenda", "corp", "agenda")],
      ),
    ];

    const reachableArchives = {
      ...safeRuntimeRunTarget(run.actionId, "archives"),
      targetKind: "archives" as const,
      accessTargetKind: "archives" as const,
      accessPayoff: "agenda" as const,
      knownAccessState: "known_payoff" as const,
      score: 1_000,
      evidence: ["visible_known_agenda_in_archives"],
    };
    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [reachableArchives],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "run-archives",
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
  });

  it("does not invent Archives reachability for a visible agenda behind a blocked exact route", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-blocked-archives",
      "runner",
      "start_run",
      "Run blocked Archives",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "archives" } },
    );
    const credit = legalAction(
      "credit-after-blocked-archives",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 10;
    input.playerView.opponent.discardCount = 1;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server(
        "archives",
        [],
        [visibleCard("blocked-discarded-agenda", "corp", "agenda")],
      ),
    ];
    const blockedArchives = {
      ...safeRuntimeRunTarget(run.actionId, "archives"),
      targetKind: "archives" as const,
      accessTargetKind: "archives" as const,
      accessPayoff: "agenda" as const,
      knownAccessState: "known_payoff" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      score: -320,
      evidence: [
        "visible_known_agenda_in_archives",
        "missing_coverage:ap|sentry",
      ],
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [blockedArchives],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) =>
          instance.moduleId === "runner.pressure_central" &&
          instance.target?.id === "archives",
      ),
    ).toMatchObject({
      viability: "blocked",
      moduleState: {
        signal: {
          reachable: false,
          evidenceCode: "visible_known_agenda_in_archives",
        },
      },
    });
  });

  it("does not infer an Archives agenda from a non-authoritative discard mirror", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-archives",
      "runner",
      "start_run",
      "Run Archives",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "archives" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 0;
    input.playerView.opponent.discardCount = 0;
    input.playerView.opponent.discardCards = [
      visibleCard("mirror-agenda", "corp", "agenda"),
    ];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("rejects generic Archives pressure when the visible discard has no agenda", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-archives",
      "runner",
      "start_run",
      "Run Archives",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "archives" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 0;
    input.playerView.opponent.discardCount = 1;
    input.playerView.opponent.discardCards = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server(
        "archives",
        [],
        [visibleCard("discarded-operation", "corp", "operation")],
      ),
    ];
    const target = safeRuntimeRunTarget(run.actionId, "archives");
    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        {
          actionId: "run-archives",
          installedRunPayoff: target.installedRunPayoff,
          accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
          targetKind: "archives",
          accessTargetKind: "archives",
          targetServerId: "archives",
          pathPassability: "reachable",
          recommendation: "run_if_free",
          score: 50,
          multiaccessAvailable: false,
          knownAccessState: "unknown",
          creditsAfterRun: input.playerView.own.credits,
          fundingNeed: target.fundingNeed,
          evidence: ["test_generic_archives_pressure"],
          runActionProjection: {
            ...target.runActionProjection,
            targetKind: "archives",
          },
        },
      ],
    });

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("does not let a high action score invent Archives payoff without visible evidence", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-archives",
      "runner",
      "start_run",
      "Run Archives",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "archives" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const end = legalAction(
      "end",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    const input = aiInput("runner", [run, credit, end]);
    input.playerView.own.credits = 9;
    input.playerView.own.agendaPoints = 6;
    input.playerView.opponent.deckCount = 30;
    input.playerView.opponent.discardCount = 0;
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    const target = safeRuntimeRunTarget(run.actionId, "archives");
    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        {
          actionId: "run-archives",
          installedRunPayoff: target.installedRunPayoff,
          accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
          targetKind: "archives",
          accessTargetKind: "archives",
          targetServerId: "archives",
          pathPassability: "reachable",
          recommendation: "run_if_free",
          score: 160,
          multiaccessAvailable: false,
          knownAccessState: "unknown",
          accessPayoff: "unknown",
          creditsAfterRun: input.playerView.own.credits,
          fundingNeed: target.fundingNeed,
          evidence: ["test_high_score_without_archives_payoff"],
          runActionProjection: {
            ...target.runActionProjection,
            targetKind: "archives",
          },
        },
      ],
    });

    expect(context.chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
  });

  it("rejects HQ pressure when the current hand is fully known without payoff", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 0;

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          runTargetEvaluation({
            actionId: "run-hq",
            targetServerId: "hq",
            knownAccessState: "known_no_current_payoff",
            score: 300,
          }),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
    });
  });

  it("keeps match-like known R&D multiaccess repetition blocked inside runner.pressure_central", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "rs.rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const credit = legalAction("rb", "runner", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("runner", [run, credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("grip-1", "runner", "event"),
      visibleCard("grip-2", "runner", "event"),
      visibleCard("grip-3", "runner", "event"),
    ];
    input.playerView.own.rig = [
      visibleCard("rd-interface", "runner", "hardware", {
        definitionId: 351,
        title: "R&D Interface",
      }),
    ];
    input.playerView.opponent.deckCount = 20;
    input.playerView.servers = [server("hq"), server("rd")];

    const accessedDefinitions = [596, 588, 90, 599, 507];
    const publicEvents: PublicGameEvent[] = [];
    let stateVersion = 0;
    for (const [
      accessIndex,
      cardDefinitionId,
    ] of accessedDefinitions.entries()) {
      publicEvents.push({
        eventId: stateVersion + 1 + 1,
        type: "access_card",
        stateVersionBefore: stateVersion,
        stateVersionAfter: stateVersion + 1,
        stateHashAfter: `hash_access_${accessIndex}`,
        visibilityClass: "hidden_info_barrier",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
          serverId: "rd",
          cardDefinitionId,
          accessIndex,
          effectiveAccessCount: accessedDefinitions.length,
        },
      } as PublicGameEvent);
      stateVersion += 1;
      if (accessIndex === 1 || accessIndex === 3) {
        publicEvents.push({
          eventId: stateVersion + 1 + 1,
          type: "steal_agenda",
          stateVersionBefore: stateVersion,
          stateVersionAfter: stateVersion + 1,
          stateHashAfter: `hash_steal_${accessIndex}`,
          visibilityClass: "hidden_info_barrier",
          publicPayload: {
            actor: "runner",
            actionType: "steal_agenda",
            serverId: "rd",
            cardDefinitionId,
            accessIndex,
          },
        } as PublicGameEvent);
        stateVersion += 1;
      }
    }
    publicEvents.push({
      eventId: stateVersion + 1 + 1,
      type: "mandatory_draw",
      stateVersionBefore: stateVersion,
      stateVersionAfter: stateVersion + 1,
      stateHashAfter: "hash_corp_draw",
      visibilityClass: "hidden_info_barrier",
      publicPayload: {
        actor: "corp",
        actionType: "mandatory_draw",
        corpRdDrawnToHqCount: 1,
      },
    } as PublicGameEvent);
    stateVersion += 1;
    input.playerView.stateVersion = stateVersion;
    input.playerView.publicEvents = publicEvents;
    input.eventTail = publicEvents;
    input.legalActions.forEach((action) => {
      action.expiresAtStateVersion = stateVersion;
    });
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });

    expect(evaluateRunnerRunTargets({ input })[0]).toMatchObject({
      actionId: "rs.rd",
      targetServerId: "rd",
      knownAccessState: "known_no_current_payoff",
      recommendation: "do_not_run_now",
    });
    const decision = liveContext({
      buildRunnerEconomyPosture,
      evaluateRunnerRunTargets,
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === run.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        expect.stringContaining("runner.pressure_central"),
        expect.stringContaining(
          "runner_central_run_not_active_pressure_route:rd:reachable:do_not_run_now",
        ),
      ]),
    });
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      instances: expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.pressure_central",
          target: { kind: "server", id: "rd" },
          viability: "blocked",
        }),
      ]),
    });
  });

  it("keeps HQ pressure when current memory contains a payoff", () => {
    resetResidentPlanPortfolioMemory();
    const run = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [run, credit]);

    expect(
      liveContext({
        evaluateRunnerRunTargets: () => [
          runTargetEvaluation({
            actionId: "run-hq",
            targetServerId: "hq",
            knownAccessState: "known_payoff",
            score: 300,
          }),
        ],
        buildRunnerEconomyPosture: () => ({
          minimumCreditFloor: 0,
          desiredCreditReserve: 0,
          fundingNeed: false,
          evidence: [],
        }),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "run-hq",
      reasonCode: "plan_first.runner.pressure_central",
    });
  });

  it("does not invoke legacy semantic choice or tactical override selection", () => {
    resetResidentPlanPortfolioMemory();
    const legacyChoices = vi.fn(() => {
      throw new Error("legacy_semantic_selection_invoked");
    });
    const legacyOverride = vi.fn(() => {
      throw new Error("legacy_override_invoked");
    });
    const action = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [action]);
    input.playerView.own.credits = 0;
    const context = liveContext({
      semanticRuntimeChoices: legacyChoices,
      bestSemanticRuntimeChoiceForTacticalPlanOverride: legacyOverride,
    });

    expect(context.chooseSemanticRuntimeAction(input, {}).actionId).toBe(
      "credit",
    );
    expect(legacyChoices).not.toHaveBeenCalled();
    expect(legacyOverride).not.toHaveBeenCalled();
  });

  it("does not search another breaker definition after all breaker classes are already covered", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationAbilityId: 410,
          cardImplementationAbilityKey:
            "abilities_on_play_search_stack_to_grip",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [temple, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 3;
    input.playerView.own.rig = fullNonNoisyBreakerRig();
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "redundant-breaker-program-search",
      side: "runner",
      cards: [
        { cardId: 326, quantity: 1 },
        { cardId: 259, quantity: 1 },
      ],
    });

    const decision = liveContext({
      runnerStrategicIntentForInput: recurringProgramSearchIntent,
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === "play-temple",
      )?.whyNot,
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "runner_program_search_has_no_bound_useful_target",
        ),
      ]),
    );
  });

  it("selects the Shell Traders source install through runner.develop_board_and_hand", () => {
    resetResidentPlanPortfolioMemory();
    const installShellTraders = legalAction(
      "install-shell-traders-source",
      "runner",
      "install_card",
      "The Shell Traders installieren",
      { credits: 0, clicks: 1 },
      {
        source: "shell-traders-hand",
        payload: {
          cardId: "shell-traders-hand",
          cardDefinitionId: 388,
        },
      },
    );
    const credit = legalAction(
      "credit-instead-of-shell-traders",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [installShellTraders, credit]);
    input.playerView.own.credits = 8;
    input.playerView.own.clicks = 4;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("shell-traders-hand", "runner", "resource", {
        definitionId: 388,
        title: "The Shell Traders",
        installCost: 0,
      }),
      visibleCard("rent-i-con-hand", "runner", "program", {
        definitionId: 35,
        title: "Rent-I-Con",
        installCost: 5,
        memoryCost: 2,
        subtypes: ["icebreaker"],
      }),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "shell-traders-source-install",
      side: "runner",
      cards: [
        { cardId: 388, quantity: 3 },
        { cardId: 35, quantity: 3 },
      ],
    });

    const decision = liveContext({
      deckCapabilitiesForInput: buildDeckCapabilityProfileFromInput,
      runnerStrategicIntentForInput: shellTradersIntent,
      evaluateRunnerHandDevelopment,
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        creditReservePolicy: { phase: "opening", contestReserve: 0 },
        fundingNeed: false,
        evidence: ["test_shell_traders_funded"],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installShellTraders.actionId,
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(
      portfolio?.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )?.moduleId,
    ).toBe("runner.develop_board_and_hand");
  });

  it("binds a useful recurring-breaker-economy program before playing the search", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationAbilityId: 410,
          cardImplementationAbilityKey:
            "abilities_on_play_search_stack_to_grip",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [temple, credit]);
    input.decisionId = "recurring-program-search:1";
    input.playerView.stateVersion = 1;
    temple.expiresAtStateVersion = 1;
    credit.expiresAtStateVersion = 1;
    input.playerView.own.credits = 5;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.memoryUsed = 3;
    input.playerView.own.rig = fullNonNoisyBreakerRig();
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "recurring-program-search",
      side: "runner",
      cards: [
        { cardId: 326, quantity: 1 },
        { cardId: 259, quantity: 1 },
        { cardId: 283, quantity: 2 },
      ],
    });

    const decision = liveContext({
      runnerStrategicIntentForInput: recurringProgramSearchIntent,
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "play-temple",
      reasonCode: "plan_first.runner.develop_board_and_hand",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(executor?.moduleId).toBe("runner.develop_board_and_hand");
    expect(
      (
        executor?.moduleState as
          | {
              signal?: {
                programSearchCommitment?: Record<string, unknown>;
              };
            }
          | undefined
      )?.signal?.programSearchCommitment,
    ).toMatchObject({
      sourceCardInstanceId: "temple-card",
      sourceDefinitionId: 326,
      targetDefinitionId: 283,
      targetPurpose: "recurring_breaker_economy",
      plannedAtStateVersion: 1,
      selectedActionId: "play-temple",
      selectedAtStateVersion: 1,
    });

    const resolve = legalAction(
      "resolve-temple-search",
      "runner",
      "resolve_choice",
      "Choose a program",
      { credits: 0, clicks: 0 },
    );
    const choiceInput = aiInput("runner", [resolve]);
    resolve.expiresAtStateVersion = 2;
    choiceInput.decisionId = "recurring-program-search:2";
    choiceInput.playerView.stateVersion = 2;
    choiceInput.playerView.pendingChoice = {
      choiceId: "recurring-program-search-choice",
      side: "runner",
      kind: "select_cards",
      source:
        "p3_37.search_stack_to_grip:temple-card:326:program:reveal:shuffle:2",
      sourceCardInstanceId: "temple-card",
      sourceCardDefinitionId: 326,
      prompt: "Choose a program",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
      options: [
        {
          id: "choose-pile-driver",
          label: "Pile Driver",
          card: visibleCard("pile-driver-option", "runner", "program", {
            definitionId: 259,
            subtypes: ["icebreaker", "fracter"],
          }),
        },
        {
          id: "choose-vewy",
          label: "Vewy Vewy Quiet",
          card: visibleCard("vewy-option", "runner", "program", {
            definitionId: 283,
            installCost: 4,
            memoryCost: 1,
          }),
        },
      ],
      cardSearchPresentation: {
        sourceZone: "stack",
        destination: "grip",
        reveal: "hidden",
        shuffleAfter: true,
        selectableFilter: "program",
        showNonMatchingCards: false,
      },
    };
    bindTestChoiceOffer(choiceInput, resolve);
    expect(
      selectedChoicesForDecision(choiceInput, resolve, {
        evaluateCorpOpeningHand: () => ({ decision: "keep" }),
        evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
        discardKeepScore: () => ({ total: 0 }),
        selectedRunnerProgramInstallTrashOptionIds: () => [],
        selectedRunnerForcedProgramTrashOptionIds: () => [],
        selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
        extractAiFeatures: () => ({
          credits: 4,
          memoryRemaining: 1,
          hasInstalledNonNoisyIcebreaker: true,
          rigRoles: new Set([
            "breaker_fracter",
            "breaker_decoder",
            "breaker_killer",
          ]),
          rigDefinitionIds: new Set([141, 226, 252]),
        }),
        rolesForCardId: (definitionId) =>
          definitionId === 283
            ? ["recurring_non_noisy_breaker_credits"]
            : ["breaker_fracter"],
        effectsForCardId: () => [],
      } as Parameters<typeof selectedChoicesForDecision>[2]),
    ).toEqual({
      choiceId: "recurring-program-search-choice",
      selectedOptionIds: ["choose-vewy"],
    });
  });

  it("routes a universal breaker tutor through an exact coverage-search continuation", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [temple, credit]);
    input.decisionId = "universal-coverage-search:1";
    input.playerView.stateVersion = 1;
    input.playerView.winner = null;
    input.playerView.own.credits = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];

    const runtime = liveContext({
      runnerStrategicIntentForInput: () => ({
        primaryWinIntent: "runner.access_agendas",
        setupEngine: ["runner.rig_first"],
      }),
      deckCapabilitiesForInput: () => universalCoverageSearchCapabilities(true),
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 0,
        fundingNeed: false,
        evidence: [],
      }),
    });
    const decision = runtime.chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "play-temple",
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^plan_step_capability:search_answer_breaker_/),
      ]),
    );
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    const moduleState = executor?.moduleState as
      | {
          phase?: string;
          selectedSearchActionId?: string;
          gap?: {
            directSearchActionIds?: string[];
            rejectedSearchActionIds?: string[];
            drawForAnswerActionIds?: string[];
          };
        }
      | undefined;
    expect(moduleState).toMatchObject({
      phase: "search_answer",
      selectedSearchActionId: "play-temple",
      gap: {
        directSearchActionIds: ["play-temple"],
        rejectedSearchActionIds: [],
      },
    });
    expect(moduleState?.gap?.drawForAnswerActionIds).not.toContain(
      "play-temple",
    );
    expect(portfolio).toMatchObject({ side: "runner", stateVersion: 1 });
    expect(portfolio?.pendingRunnerCostPenaltySupportOrigin).toMatchObject({
      rootPlanInstanceId: executor?.instanceId,
      executorInstanceId: executor?.instanceId,
      originalActionId: "play-temple",
      selectedAtStateVersion: 1,
    });

    const continuation = structuredClone(temple);
    continuation.payload = {
      ...continuation.payload,
      runnerCostPenaltySupportContinuation: true,
      runnerCostPenaltySupportWindowId: 2,
    };
    continuation.expiresAtStateVersion = 2;
    const continuationInput = aiInput("runner", [continuation]);
    continuationInput.decisionId = "universal-coverage-search:2";
    continuationInput.playerView.stateVersion = 2;
    continuationInput.playerView.winner = null;
    continuationInput.legalActions[0]!.expiresAtStateVersion = 2;

    expect(
      runtime.chooseSemanticRuntimeAction(continuationInput, {}),
    ).toMatchObject({
      actionId: "play-temple",
      fallbackUsed: false,
    });
    const continuedPortfolio = residentPlanPortfolioSnapshot(continuationInput);
    const continuedExecutor = continuedPortfolio?.instances.find(
      (instance) =>
        instance.instanceId === continuedPortfolio.executorInstanceId,
    );
    expect(continuedPortfolio).toMatchObject({
      rootForegroundInstanceId: executor?.instanceId,
      executorInstanceId: executor?.instanceId,
      stateVersion: 2,
    });
    expect(continuedExecutor?.moduleState).toMatchObject({
      kind: "coverage",
      phase: "search_answer",
      selectedSearchActionId: "play-temple",
      selectedSearchStateVersion: 2,
    });

    const resolve = legalAction(
      "resolve-temple-search",
      "runner",
      "resolve_choice",
      "Choose a program",
      { credits: 0, clicks: 0 },
    );
    resolve.expiresAtStateVersion = 3;
    const choiceInput = aiInput("runner", [resolve]);
    choiceInput.decisionId = "universal-coverage-search:3";
    choiceInput.playerView.stateVersion = 3;
    choiceInput.playerView.winner = null;
    choiceInput.playerView.pendingChoice = {
      choiceId: "temple-search-choice",
      side: "runner",
      kind: "select_cards",
      source:
        "p3_37.search_stack_to_grip:temple-card:326:program:reveal:shuffle:3",
      sourceCardInstanceId: "temple-card",
      sourceCardDefinitionId: 326,
      prompt: "Choose a program",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 3,
      visibility: "hidden_info_barrier",
      options: [
        {
          id: "choose-blink",
          label: "Blink",
          card: visibleCard("blink-option", "runner", "program", {
            definitionId: 219,
          }),
        },
        {
          id: "choose-economy",
          label: "Economy Program",
          card: visibleCard("economy-option", "runner", "program", {
            definitionId: syntheticCardDefinitionId("test-economy-program"),
          }),
        },
      ],
    };
    bindTestChoiceOffer(choiceInput, resolve);
    expect(
      selectedChoicesForDecision(choiceInput, resolve, {
        evaluateCorpOpeningHand: () => ({ decision: "keep" }),
        evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
        discardKeepScore: () => ({ total: 0 }),
        selectedRunnerProgramInstallTrashOptionIds: () => [],
        selectedRunnerForcedProgramTrashOptionIds: () => [],
        selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
        extractAiFeatures: () => ({
          credits: 0,
          memoryRemaining: 4,
          hasInstalledNonNoisyIcebreaker: false,
          rigRoles: new Set(),
          rigDefinitionIds: new Set(),
        }),
        rolesForCardId: (definitionId) =>
          definitionId === 219 ? ["breaker_universal"] : [],
        effectsForCardId: () => [],
      } as Parameters<typeof selectedChoicesForDecision>[2]),
    ).toEqual({
      choiceId: "temple-search-choice",
      selectedOptionIds: ["choose-blink"],
    });
  });

  it("binds Black Widow to the cheapest known HQ path even while the immediate run is unfunded", () => {
    resetResidentPlanPortfolioMemory();
    const coyoteInstall = legalAction(
      "install-black-widow-coyote",
      "runner",
      "install_card",
      "Black Widow: Coyote wählen",
      { credits: 3, clicks: 1 },
      {
        source: "black-widow",
        payload: {
          cardId: "black-widow",
          selectedCardId: "coyote",
        },
      },
    );
    const mastermindInstall = legalAction(
      "install-black-widow-mastermind",
      "runner",
      "install_card",
      "Black Widow: Mastermind wählen",
      { credits: 3, clicks: 1 },
      {
        source: "black-widow",
        payload: {
          cardId: "black-widow",
          selectedCardId: "mastermind",
        },
      },
    );
    for (const action of [coyoteInstall, mastermindInstall]) {
      action.targetRequirements = [
        {
          id: "targetIce",
          kind: "card",
          side: "corp",
          zoneScope: ["corp.servers.ice"],
          visibility: "public",
        },
      ];
    }
    const runHq = legalAction(
      "rs.hq",
      "runner",
      "start_run",
      "Run auf HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const input = aiInput("runner", [coyoteInstall, mastermindInstall, runHq]);
    input.decisionId = "black-widow-mastermind-coverage:1";
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [
      visibleCard("black-widow", "runner", "program", {
        definitionId: 138,
        installCost: 3,
        subtypes: ["icebreaker", "killer"],
      }),
    ];
    attachOwnDeckSnapshot(input, {
      deckSnapshotId: "black-widow-mastermind-coverage",
      side: "runner",
      cards: [{ cardId: 138, quantity: 1 }],
    });
    input.playerView.servers = [
      server("hq", [
        visibleCard("mastermind", "corp", "ice", {
          definitionId: 88,
          rezzed: true,
          strength: 2,
          subtypes: ["sentry"],
          effectiveRunQuote: {
            iceInstanceId: "mastermind",
            iceDefinitionId: 88,
            effectiveStrength: 2,
            subroutines: [
              {
                id: "mastermind:damage",
                type: "do_damage",
                amount: 2,
                unbrokenRunEffect: { causesDamageOrProgramTrash: true },
              },
              { id: "mastermind:etr", type: "end_the_run" },
            ],
          },
        }),
        visibleCard("coyote", "corp", "ice", {
          definitionId: 74,
          rezzed: true,
          strength: 3,
          subtypes: ["sentry"],
          effectiveRunQuote: {
            iceInstanceId: "coyote",
            iceDefinitionId: 74,
            effectiveStrength: 3,
            subroutines: [
              {
                id: "coyote:strength",
                type: "set_run_future_strength_bonus",
                amount: 1,
                unbrokenRunEffect: { increasesFutureIceStrength: 1 },
              },
            ],
          },
        }),
        visibleCard("coyote-2", "corp", "ice", {
          definitionId: 74,
          rezzed: true,
          strength: 3,
          subtypes: ["sentry"],
          effectiveRunQuote: {
            iceInstanceId: "coyote-2",
            iceDefinitionId: 74,
            effectiveStrength: 3,
            subroutines: [
              {
                id: "coyote-2:strength",
                type: "set_run_future_strength_bonus",
                amount: 1,
                unbrokenRunEffect: { increasesFutureIceStrength: 1 },
              },
            ],
          },
        }),
      ]),
    ];
    const target = {
      ...safeRuntimeRunTarget("rs.hq", "hq"),
      targetKind: "central" as const,
      accessTargetKind: "hq" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: false,
      score: 200,
      evidence: ["missing_coverage:breaker_sentry"],
    };
    const sanitized = buildAiDecisionInputDto({
      side: input.side,
      playerView: input.playerView,
      eventTail: input.eventTail,
      legalActions: input.legalActions,
      difficulty: input.difficulty,
      variationKey: input.variationKey,
      decisionId: input.decisionId,
      actionNumber: input.actionNumber,
      profileId: input.profileId,
    });
    input.legalActions = sanitized.legalActions;
    input.playerView.legalActions = sanitized.legalActions;

    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [],
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "install-black-widow-mastermind",
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
  });

  // Follow-up regression for act-2026-05-17-runner-ai-breaker-acquisition-strategy.
  it("funds and installs a visible cheaper breaker for an exact known path", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-ramming-piston",
      "runner",
      "install_card",
      "Install Ramming Piston",
      { credits: 4, clicks: 1 },
      { source: "ramming-piston" },
    );
    const run = costIneffectiveWallRunAction();
    const credit = costIneffectiveCoverageCreditAction();
    const input = costIneffectiveWallInput([run, credit]);
    input.playerView.own.credits = 3;
    input.playerView.own.gripOrHq = [costEffectiveWallBreakerInHand()];
    const context = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_hand"),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    });

    const fundingDecision = context.chooseSemanticRuntimeAction(input, {});

    expect(fundingDecision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(fundingDecision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:fund_install_breaker_wall",
        "plan_assessment_evidence:cost_ineffective_coverage:hq:10",
      ]),
    );
    const fundingCoverage = residentPlanPortfolioSnapshot(
      input,
    )?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    expect(fundingCoverage?.moduleState).toMatchObject({
      phase: "fund_answer",
      gap: {
        needKind: "cost_ineffective_coverage",
        targetServerId: "hq",
        requesterModuleId: "runner.pressure_central",
        currentKnownPathCost: 10,
        currentPathFundingGap: 6,
        recoveryMode: "install_visible_answer",
        fundingGap: 1,
      },
    });

    const funded = structuredClone(input);
    funded.decisionId = "cost-effective-coverage-funded:2";
    funded.playerView.stateVersion = 2;
    funded.playerView.own.credits = 4;
    funded.playerView.own.clicks = 2;
    install.expiresAtStateVersion = 2;
    run.expiresAtStateVersion = 2;
    funded.legalActions = [install, run];
    funded.playerView.legalActions = funded.legalActions;

    const installDecision = context.chooseSemanticRuntimeAction(funded, {});

    expect(installDecision).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(installDecision.evidence).toContain(
      "plan_step_capability:install_breaker_wall",
    );
    const installCoverage = residentPlanPortfolioSnapshot(
      funded,
    )?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    expect(installCoverage?.moduleState).toMatchObject({
      phase: "install_answer",
      gap: { installActionIds: [install.actionId] },
    });
  });

  it("keeps a burst economy event with hand development when coverage already exposes its install step", () => {
    resetResidentPlanPortfolioMemory();
    const install = legalAction(
      "install-ramming-piston-with-payment-support",
      "runner",
      "install_card",
      "Install Ramming Piston",
      { credits: 4, clicks: 1 },
      {
        source: "ramming-piston",
        payload: {
          cardId: "ramming-piston",
          sourceDefinitionId: 265,
        },
      },
    );
    const panzerRun = legalAction(
      "play-panzer-before-supported-install",
      "runner",
      "play_event",
      "Play Panzer Run",
      { credits: 1, clicks: 2 },
      {
        source: "panzer-card",
        payload: {
          cardId: "panzer-card",
          sourceDefinitionId: 46,
          gainCreditsAmount: 4,
          drawCardsAmount: 2,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 60,
          cardImplementationAbilityKey: "on_play_gain_credits_and_draw",
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const input = costIneffectiveWallInput([install, panzerRun, run]);
    input.playerView.own.credits = 1;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      costEffectiveWallBreakerInHand(),
      visibleCard("panzer-card", "runner", "event", {
        definitionId: 46,
        title: "Panzer Run",
      }),
    ];

    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: {
        "ramming-piston": 265,
        "panzer-card": 46,
      },
    });
    const baseDomain = {
      fundingNeeds: [],
      coverageGaps: [
        {
          gapId: "coverage:breaker_wall",
          requiredRole: "breaker_wall",
          answerInHand: true,
          fundingGap: 3,
          installActionIds: [install.actionId],
          fundingActionIds: [panzerRun.actionId],
          directSearchActionIds: [],
          searchEngineSetupActionIds: [],
          drawForAnswerActionIds: [],
        },
      ],
      defense: {
        activeTags: 0,
        forgoUnsafeRunCapacity: false,
        handBufferActionIds: [],
      },
      resourceLifecycle: [],
      centralPressure: [],
      remoteContests: [],
      developments: [],
    } as never;

    expect(
      runnerDelegatedFundingActionIds(
        input,
        baseDomain,
        candidates,
        input.playerView.stateVersion,
      ),
    ).not.toContain(panzerRun.actionId);

    const sameTurnDomain = structuredClone(baseDomain) as unknown as {
      coverageGaps: Array<{
        sameTurnRunConversion?: {
          targetRunActionId: string;
          requiredCredits: number;
          requiredClicksAfterFunding: number;
          projectedKnownPathCost: number;
          postRunCreditFloor: number;
          installProjection: "current_legal_action";
        };
      }>;
    };
    sameTurnDomain.coverageGaps[0]!.sameTurnRunConversion = {
      targetRunActionId: run.actionId,
      requiredCredits: 8,
      requiredClicksAfterFunding: 2,
      projectedKnownPathCost: 10,
      postRunCreditFloor: 1,
      installProjection: "current_legal_action",
    };
    expect(
      runnerDelegatedFundingActionIds(
        input,
        sameTurnDomain as never,
        candidates,
        input.playerView.stateVersion,
      ),
    ).toContain(panzerRun.actionId);
  });

  it("binds burst economy, breaker install, and run as one urgent remote conversion", () => {
    resetResidentPlanPortfolioMemory();
    const livewire = legalAction(
      "play-livewire-urgent-remote",
      "runner",
      "play_event",
      "Play Livewire's Contacts",
      { credits: 0, clicks: 1 },
      {
        source: "livewire-card",
        payload: {
          cardId: "livewire-card",
          sourceDefinitionId: 309,
          gainCreditsAmount: 3,
        },
      },
    );
    const install = legalAction(
      "install-corrosion-urgent-remote",
      "runner",
      "install_card",
      "Install Corrosion",
      { credits: 3, clicks: 1 },
      {
        source: "corrosion-card",
        payload: {
          cardId: "corrosion-card",
          sourceDefinitionId: 141,
        },
      },
    );
    const run = legalAction(
      "run-urgent-remote",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "credit-urgent-remote",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const corrosion = visibleCard("corrosion-card", "runner", "program", {
      definitionId: 141,
      title: "Corrosion",
      installCost: 3,
      strength: 0,
      subtypes: ["icebreaker", "worm"],
      rulesText: "[0]: Break wall subroutine. [1]: +1 strength",
    });
    const input = aiInput("runner", [livewire, install, run, credit]);
    input.decisionId = "urgent-coverage-conversion:1";
    input.playerView.turnSerial = 15;
    input.playerView.own.credits = 3;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      corrosion,
      visibleCard("livewire-card", "runner", "event", {
        definitionId: 309,
        title: "Livewire's Contacts",
      }),
    ];
    input.playerView.servers = [
      server(
        "r1",
        [
          quotedFixtureIce({
            instanceId: "urgent-remote-wall",
            definitionId: 491,
            title: "Wall of Static",
            strength: 2,
            subtypes: ["wall"],
          }),
        ],
        [
          {
            ...visibleCard("urgent-remote-root", "corp", "agenda", {
              advancementCounters: 2,
            }),
            known: false,
          },
        ],
      ),
      server("hq"),
      server("rd"),
      server("archives"),
    ];
    const blockedTarget = {
      ...safeRuntimeRunTarget(run.actionId, "hq"),
      targetServerId: "r1",
      targetKind: "remote" as const,
      accessServerId: "r1",
      accessTargetKind: "remote" as const,
      accessPayoff: "score_threat" as const,
      knownAccessState: "unknown" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 500,
      runActionProjection: {
        ...safeRuntimeRunTarget(run.actionId, "hq").runActionProjection,
        targetServerId: "r1",
        targetKind: "remote" as const,
        accessServerId: "r1",
      },
      evidence: ["missing_coverage:breaker_wall"],
    };
    expect(
      buildActionSemanticCandidates(input).find(
        (candidate) => candidate.actionId === livewire.actionId,
      ),
    ).toMatchObject({
      semanticActionType: "economy.gain_credit",
      economyProjection: {
        kind: "immediate_liquid",
        timing: "immediate",
        creditRestriction: "general",
        netLiquidCreditGain: 3,
        reliability: "guaranteed",
      },
    });
    expect(
      assessKnownRezzedIcePath(
        input.playerView.servers[0]!.ice,
        [corrosion],
        Number.MAX_SAFE_INTEGER,
        input.playerView.servers[0]!.root,
        input.playerView.opponent.credits,
      ),
    ).toMatchObject({
      blocked: false,
      canReachAccess: true,
      visibleBreakCost: 2,
    });
    let coverageInstalled = false;
    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        coverageInstalled
          ? {
              ...blockedTarget,
              pathPassability: "reachable" as const,
              pathCost: 2,
              creditsAfterRun: 1,
              recommendation: "run_now" as const,
              routeQuote: {
                ...blockedTarget.routeQuote,
                reachability: "guaranteed_access" as const,
                knownCost: 2,
                guaranteedKnownCost: 2,
                availableCredits: 3,
                fundingGap: 0,
              },
              evidence: ["test_urgent_remote_reachable"],
            }
          : blockedTarget,
      ],
    });

    const fundingDecision = context.chooseSemanticRuntimeAction(input, {});
    expect(fundingDecision).toMatchObject({
      actionId: livewire.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(fundingDecision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        "plan_priority_reason:survival_threat",
        "plan_step_capability:fund_install_breaker_wall",
        `plan_priority_delegated_from:${remoteContestPlanId}`,
      ]),
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "fund_answer",
      gap: {
        requesterModuleId: "runner.contest_remote",
        fundingGap: 3,
        sameTurnRunConversion: {
          targetRunActionId: run.actionId,
          requiredCredits: 6,
          requiredClicksAfterFunding: 2,
          projectedKnownPathCost: 2,
          postRunCreditFloor: 1,
        },
      },
    });

    const funded = structuredClone(input);
    funded.playerView.stateVersion = 2;
    funded.playerView.own.credits = 6;
    funded.playerView.own.clicks = 3;
    funded.playerView.own.gripOrHq = [corrosion];
    funded.legalActions = [install, run, credit];
    funded.playerView.legalActions = funded.legalActions;
    for (const action of funded.legalActions) action.expiresAtStateVersion = 2;
    expect(context.chooseSemanticRuntimeAction(funded, {})).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });

    coverageInstalled = true;
    const installed = structuredClone(funded);
    installed.playerView.stateVersion = 3;
    installed.playerView.own.credits = 3;
    installed.playerView.own.clicks = 2;
    installed.playerView.own.rig = [corrosion];
    installed.playerView.own.gripOrHq = [];
    installed.legalActions = [run, credit];
    installed.playerView.legalActions = installed.legalActions;
    for (const action of installed.legalActions) {
      action.expiresAtStateVersion = 3;
    }
    expect(context.chooseSemanticRuntimeAction(installed, {})).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
    });
  });

  it("keeps an urgent remote as root while funding a not-yet-legal breaker install", () => {
    resetResidentPlanPortfolioMemory();
    const runRemote = legalAction(
      "run-urgent-code-gate-remote",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const runHq = legalAction(
      "run-hq-instead-of-urgent-remote",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "credit-for-urgent-code-gate-remote",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const install = legalAction(
      "install-wizards-book-for-urgent-remote",
      "runner",
      "install_card",
      "Install Wizard's Book",
      { credits: 5, clicks: 1 },
      {
        source: "wizards-book-card",
        payload: {
          cardId: "wizards-book-card",
          sourceDefinitionId: 285,
        },
      },
    );
    const wizardsBook = visibleCard("wizards-book-card", "runner", "program", {
      definitionId: 285,
      title: "Wizard's Book",
      installCost: 5,
      memoryCost: 1,
      strength: 2,
      subtypes: ["icebreaker"],
      rulesText: "[0]: Break code gate subroutine. [2]: +1 strength.",
    });
    const input = aiInput("runner", [runRemote, runHq, credit]);
    input.decisionId = "urgent-credit-install-rerun:1";
    input.playerView.turnSerial = 9;
    input.playerView.own.credits = 4;
    input.playerView.own.clicks = 3;
    input.playerView.own.memoryUsed = 2;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.gripOrHq = [wizardsBook];
    input.playerView.servers = [
      server(
        "r1",
        [
          quotedFixtureIce({
            instanceId: "urgent-remote-code-gate",
            definitionId: 473,
            title: "Quandary",
            strength: 2,
            subtypes: ["code_gate"],
          }),
        ],
        [
          {
            ...visibleCard("urgent-hidden-remote-root", "corp", "agenda", {
              advancementCounters: 1,
            }),
            known: false,
          },
        ],
      ),
      server("hq"),
      server("rd"),
      server("archives"),
    ];
    const blockedRemote = {
      ...safeRuntimeRunTarget(runRemote.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "score_threat" as const,
      knownAccessState: "unknown" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 500,
      evidence: ["missing_coverage:breaker_code_gate"],
    };
    let coverageInstalled = false;
    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        coverageInstalled
          ? {
              ...blockedRemote,
              pathPassability: "reachable" as const,
              pathCost: 0,
              creditsAfterRun: 0,
              recommendation: "gain_credits_first" as const,
              fundingNeed: {
                reason: "post_run_floor_gap" as const,
                routeFundingGap: 0,
                postRunFloorGap: 1,
                protectedLiquidReserve: 1,
              },
              routeQuote: {
                ...blockedRemote.routeQuote,
                reachability: "guaranteed_access" as const,
                knownCost: 0,
                guaranteedKnownCost: 0,
                availableCredits: 0,
                fundingGap: 0,
              },
              evidence: ["test_urgent_remote_reachable_after_install"],
            }
          : blockedRemote,
        safeRuntimeRunTarget(runHq.actionId, "hq"),
      ],
    });

    const fundingDecision = context.chooseSemanticRuntimeAction(input, {});

    expect(fundingDecision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(fundingDecision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        "plan_priority_reason:survival_threat",
        "plan_step_capability:fund_install_breaker_code_gate",
        `plan_priority_delegated_from:${remoteContestPlanId}`,
      ]),
    );
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: planReferenceMatching(
        residentPlanPortfolioSnapshot(input)?.instances,
        "runner.rig_and_coverage",
        "coverage:breaker_code_gate",
      ),
      instances: expect.arrayContaining([
        expect.objectContaining({
          instanceId: remoteContestPlanId,
          openNeedIds: expect.arrayContaining([
            expect.stringContaining("coverage:breaker_code_gate"),
          ]),
        }),
        expect.objectContaining({
          moduleId: "runner.rig_and_coverage",
          parentInstanceId: remoteContestPlanId,
          moduleState: expect.objectContaining({
            phase: "fund_answer",
            gap: expect.objectContaining({
              fundingGap: 1,
              sameTurnRunConversion: expect.objectContaining({
                targetRunActionId: runRemote.actionId,
                requiredCredits: 5,
                requiredClicksAfterFunding: 2,
                projectedKnownPathCost: 0,
                postRunCreditFloor: 0,
                installProjection: "card_spec_requires_rematerialization",
              }),
            }),
          }),
        }),
      ]),
    });

    const funded = structuredClone(input);
    funded.decisionId = "urgent-credit-install-rerun:2";
    funded.playerView.stateVersion = 2;
    funded.playerView.own.credits = 5;
    funded.playerView.own.clicks = 2;
    funded.legalActions = [install, runRemote, runHq, credit];
    funded.playerView.legalActions = funded.legalActions;
    for (const action of funded.legalActions) action.expiresAtStateVersion = 2;

    expect(context.chooseSemanticRuntimeAction(funded, {})).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(residentPlanPortfolioSnapshot(funded)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: planReferenceMatching(
        residentPlanPortfolioSnapshot(funded)?.instances,
        "runner.rig_and_coverage",
        "coverage:breaker_code_gate",
      ),
    });

    coverageInstalled = true;
    const installed = structuredClone(funded);
    installed.decisionId = "urgent-credit-install-rerun:3";
    installed.playerView.stateVersion = 3;
    installed.playerView.own.credits = 0;
    installed.playerView.own.clicks = 1;
    installed.playerView.own.rig = [wizardsBook];
    installed.playerView.own.gripOrHq = [];
    installed.legalActions = [runRemote, runHq, credit];
    installed.playerView.legalActions = installed.legalActions;
    for (const action of installed.legalActions)
      action.expiresAtStateVersion = 3;

    expect(context.chooseSemanticRuntimeAction(installed, {})).toMatchObject({
      actionId: runRemote.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      fallbackUsed: false,
    });
    expect(residentPlanPortfolioSnapshot(installed)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: remoteContestPlanId,
    });
  });

  it("uses a legal tutor for a cheaper known deck-coverage role", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple-for-efficient-wall-breaker",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const input = costIneffectiveWallInput([
      temple,
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];
    const baseCapabilities = costIneffectiveCoverageCapabilities("in_deck");
    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        ...baseCapabilities,
        runner: {
          ...baseCapabilities.runner!,
          searchAccess: {
            tools: [
              {
                cardId: 326,
                title: "Temple Microcode Outlet",
                status: "in_hand" as const,
                canSearchPrograms: true,
                canSearchBreakers: true,
                legalNow: true,
                confidence: "high" as const,
                evidence: ["test_tutor_visible"],
              },
            ],
            canSearchProgramsNow: true,
            canSearchBreakersNow: true,
            evidence: ["test_tutor_visible"],
          },
        },
      }),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: temple.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:search_answer_breaker_wall",
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "search_answer",
      gap: {
        recoveryMode: "search_known_alternative",
        directSearchActionIds: [temple.actionId],
      },
    });
  });

  it("rejects a legal tutor when the only deck answer duplicates installed coverage", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple-for-duplicate-wall-breaker",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const credit = costIneffectiveCoverageCreditAction();
    const input = costIneffectiveWallInput([temple, run, credit]);
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];
    const capabilities = costIneffectiveCoverageCapabilities("none");
    capabilities.runner!.searchAccess = {
      tools: [
        {
          cardId: 326,
          title: "Temple Microcode Outlet",
          status: "in_hand",
          canSearchPrograms: true,
          canSearchBreakers: true,
          legalNow: true,
          confidence: "high",
          evidence: ["test_tutor_visible"],
        },
      ],
      canSearchProgramsNow: true,
      canSearchBreakersNow: true,
      evidence: ["test_tutor_visible"],
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => capabilities,
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === temple.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        expect.stringContaining(
          "runner_program_search_has_no_bound_useful_target",
        ),
      ]),
    });
  });

  it("binds a strongly amortizing breaker upgrade to sustained Central pressure", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple-for-wall-upgrade",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const credit = costIneffectiveCoverageCreditAction();
    const input = costIneffectiveWallInput([temple, run, credit]);
    input.playerView.stateVersion = 12;
    input.playerView.turnSerial = 3;
    input.playerView.own.credits = 20;
    input.playerView.own.clicks = 4;
    input.playerView.own.memoryUsed = 1;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];
    for (const action of input.legalActions) action.expiresAtStateVersion = 12;
    input.playerView.legalActions = input.legalActions;
    const capabilities = costIneffectiveCoverageCapabilities("in_deck");
    capabilities.runner!.breakerInventory.push(
      alternativeWallBreakerForUpgradeSelection(),
    );
    capabilities.runner!.searchAccess = {
      tools: [
        {
          cardId: 326,
          title: "Temple Microcode Outlet",
          status: "in_hand",
          canSearchPrograms: true,
          canSearchBreakers: true,
          legalNow: true,
          confidence: "high",
          evidence: ["test_tutor_visible"],
        },
      ],
      canSearchProgramsNow: true,
      canSearchBreakersNow: true,
      evidence: ["test_tutor_visible"],
    };
    const blockedTarget = costIneffectiveWallTarget(run.actionId);
    const target = {
      ...blockedTarget,
      pathPassability: "reachable" as const,
      recommendation: "run_now" as const,
      creditsAfterRun: 10,
      score: 220,
      runActionProjection: {
        ...blockedTarget.runActionProjection,
        sourceKind: "basic_action" as const,
      },
      routeQuote: {
        ...blockedTarget.routeQuote,
        reachability: "guaranteed_access" as const,
        availableCredits: 20,
        fundingGap: 0,
      },
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => capabilities,
      buildRunnerEconomyPosture: midgameUpgradeEconomyPosture,
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: temple.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:search_answer_breaker_wall",
        `plan_priority_delegated_from:${hqPressurePlanId}`,
        "plan_assessment_evidence:coverage_upgrade:hq:265",
      ]),
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "search_answer",
      gap: {
        needKind: "coverage_upgrade",
        targetServerId: "hq",
        requesterModuleId: "runner.pressure_central",
        recoveryMode: "search_known_upgrade",
        directSearchActionIds: [temple.actionId],
        directSearchChoiceBindings: [
          {
            actionId: temple.actionId,
            targetDefinitionId: 265,
          },
        ],
        upgradeQuote: {
          schemaVersion: "runner-breaker-upgrade-economic-quote-v2",
          targetDefinitionId: 265,
          currentKnownPathCost: 10,
          savingsPerRun: expect.any(Number),
          plannedRunHorizon: 2,
          desiredCreditReserve: 10,
        },
      },
    });
  });

  it("prepares the cheapest sufficient MU support for an amortizing breaker upgrade", () => {
    resetResidentPlanPortfolioMemory();
    const wuTech = legalAction(
      "install-wutech-for-wall-upgrade",
      "runner",
      "install_card",
      "Install WuTech Mem Chip",
      { credits: 1, clicks: 1 },
      {
        source: "wutech-card",
        payload: {
          cardId: "wutech-card",
          sourceDefinitionId: 357,
        },
      },
    );
    const tycho = legalAction(
      "install-tycho-for-wall-upgrade",
      "runner",
      "install_card",
      "Install Tycho Mem Chip",
      { credits: 5, clicks: 1 },
      {
        source: "tycho-card",
        payload: {
          cardId: "tycho-card",
          sourceDefinitionId: 356,
        },
      },
    );
    const rammingPiston = legalAction(
      "install-ramming-piston.runner_program_trash_before_install",
      "runner",
      "install_card",
      "Trash a program and install Ramming Piston",
      { credits: 4, clicks: 1 },
      {
        source: "ramming-piston-card",
        payload: {
          cardId: "ramming-piston-card",
          sourceDefinitionId: 265,
          runnerProgramTrashBeforeInstall: true,
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const credit = costIneffectiveCoverageCreditAction();
    const input = costIneffectiveWallInput([
      wuTech,
      tycho,
      rammingPiston,
      run,
      credit,
    ]);
    input.playerView.stateVersion = 12;
    input.playerView.turnSerial = 3;
    input.playerView.own.credits = 22;
    input.playerView.own.clicks = 4;
    input.playerView.own.memoryUsed = 4;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("ramming-piston-card", "runner", "program", {
        definitionId: 265,
        title: "Ramming Piston",
        installCost: 4,
        memoryCost: 1,
        strength: 5,
        subtypes: ["icebreaker", "noisy"],
      }),
      visibleCard("wutech-card", "runner", "hardware", {
        definitionId: 357,
        title: "WuTech Mem Chip",
        installCost: 1,
        memoryLimitBonus: 1,
      }),
      visibleCard("tycho-card", "runner", "hardware", {
        definitionId: 356,
        title: "Tycho Mem Chip",
        installCost: 5,
        memoryLimitBonus: 3,
      }),
    ];
    for (const action of input.legalActions) action.expiresAtStateVersion = 12;
    input.playerView.legalActions = input.legalActions;
    const blockedTarget = costIneffectiveWallTarget(run.actionId);
    const target = {
      ...blockedTarget,
      pathPassability: "reachable" as const,
      recommendation: "run_now" as const,
      creditsAfterRun: 12,
      score: 220,
      runActionProjection: {
        ...blockedTarget.runActionProjection,
        sourceKind: "basic_action" as const,
      },
      routeQuote: {
        ...blockedTarget.routeQuote,
        reachability: "guaranteed_access" as const,
        availableCredits: 22,
        fundingGap: 0,
      },
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_hand"),
      buildRunnerEconomyPosture: midgameUpgradeEconomyPosture,
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: wuTech.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.rig_and_coverage" },
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:prepare_breaker_wall",
        "plan_assessment_evidence:coverage_upgrade_memory_support:357",
      ]),
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "prepare_coverage",
      gap: {
        needKind: "coverage_upgrade",
        memorySupportActionIds: [wuTech.actionId],
        preparationActionIds: [wuTech.actionId],
        upgradeQuote: {
          schemaVersion: "runner-breaker-upgrade-economic-quote-v2",
          targetDefinitionId: 265,
          memoryAvailable: 0,
          memorySupportAdditionalMu: 1,
          memorySupportCreditCost: 1,
          projectedMemoryAvailable: 1,
        },
      },
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === tycho.actionId,
      )?.selected,
    ).not.toBe(true);
  });

  it("does not let Central-plan priority rescue a non-amortizing upgrade", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple-for-marginal-wall-upgrade",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const input = costIneffectiveWallInput([
      temple,
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    input.playerView.stateVersion = 12;
    input.playerView.turnSerial = 3;
    input.playerView.own.credits = 20;
    input.playerView.own.clicks = 4;
    input.playerView.own.memoryUsed = 1;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
      visibleCard("buffer-rdi-1", "runner", "hardware", {
        definitionId: 351,
      }),
      visibleCard("buffer-rdi-2", "runner", "hardware", {
        definitionId: 351,
      }),
    ];
    for (const action of input.legalActions) action.expiresAtStateVersion = 12;
    input.playerView.legalActions = input.legalActions;
    const capabilities = costIneffectiveCoverageCapabilities("in_deck");
    capabilities.runner!.searchAccess = {
      tools: [
        {
          cardId: 326,
          title: "Temple Microcode Outlet",
          status: "in_hand",
          canSearchPrograms: true,
          canSearchBreakers: true,
          legalNow: true,
          confidence: "high",
          evidence: ["test_tutor_visible"],
        },
      ],
      canSearchProgramsNow: true,
      canSearchBreakersNow: true,
      evidence: ["test_tutor_visible"],
    };
    const blockedTarget = costIneffectiveWallTarget(run.actionId);
    const target = {
      ...blockedTarget,
      pathPassability: "reachable" as const,
      pathCost: 4,
      recommendation: "run_now" as const,
      creditsAfterRun: 16,
      score: 220,
      runActionProjection: {
        ...blockedTarget.runActionProjection,
        sourceKind: "basic_action" as const,
      },
      routeQuote: {
        ...blockedTarget.routeQuote,
        reachability: "guaranteed_access" as const,
        knownCost: 4,
        guaranteedKnownCost: 4,
        availableCredits: 20,
        fundingGap: 0,
      },
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => capabilities,
      buildRunnerEconomyPosture: midgameUpgradeEconomyPosture,
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: run.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === temple.actionId,
      ),
    ).toMatchObject({
      excluded: true,
      whyNot: expect.arrayContaining([
        expect.stringContaining(
          "runner_program_search_has_no_bound_useful_target",
        ),
      ]),
    });
  });

  it("quotes a searched breaker across the complete known multi-ICE path", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple-for-rent-i-con",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const run = costIneffectiveWallRunAction();
    const input = costIneffectiveWallInput([
      temple,
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];
    input.playerView.servers[0] = server("hq", [
      quotedFixtureIce({
        instanceId: "hq-keeper",
        definitionId: 464,
        title: "Keeper",
        strength: 4,
        subtypes: ["code gate"],
      }),
      quotedFixtureIce({
        instanceId: "hq-wall-of-static",
        definitionId: 491,
        title: "Wall of Static",
        strength: 2,
        subtypes: ["wall"],
      }),
    ]);
    const target = costIneffectiveWallTarget(run.actionId);
    target.pathCost = 12;
    target.routeQuote = {
      ...target.routeQuote,
      knownCost: 12,
      guaranteedKnownCost: 12,
      fundingGap: 8,
    };
    target.evidence = [
      "path_passability:blocked_unpayable",
      "path_cost:12",
      "visible_break_cost:12",
    ];
    const capabilities = costIneffectiveCoverageCapabilities("in_deck");
    capabilities.runner!.breakerInventory = [
      capabilities.runner!.breakerInventory[0]!,
      {
        cardId: 35,
        title: "Rent-I-Con",
        coverage: ["universal"],
        installCost: 3,
        baseStrength: 2,
        breakCost: 1,
        pumpCost: 1,
        risks: ["temporary_resource"],
        restrictions: [],
        quantityKnownInDeck: 2,
        locations: ["in_deck"],
        confidence: "high",
        evidence: ["test_known_rent_i_con"],
      },
    ];
    capabilities.runner!.searchAccess = {
      tools: [
        {
          cardId: 326,
          title: "Temple Microcode Outlet",
          status: "in_hand",
          canSearchPrograms: true,
          canSearchBreakers: true,
          legalNow: true,
          confidence: "high",
          evidence: ["test_tutor_visible"],
        },
      ],
      canSearchProgramsNow: true,
      canSearchBreakersNow: true,
      evidence: ["test_tutor_visible"],
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => capabilities,
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: temple.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    const coverage = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    expect(coverage?.moduleState).toMatchObject({
      phase: "search_answer",
      gap: {
        recoveryEvidenceCodes: expect.arrayContaining([
          "coverage_efficiency_deck_alternative:35",
          "coverage_efficiency_deck_alternative_operating_cost:4",
          "coverage_efficiency_deck_alternative_total_known_cost:7",
        ]),
        directSearchChoiceBindings: [
          {
            actionId: temple.actionId,
            targetDefinitionId: 35,
          },
        ],
      },
    });
  });

  it("draws only from side-safe deck-role knowledge when no tutor is legal", () => {
    resetResidentPlanPortfolioMemory();
    const run = costIneffectiveWallRunAction();
    const draw = legalAction(
      "draw-for-efficient-wall-breaker",
      "runner",
      "draw_card",
      "Draw 1",
      { credits: 0, clicks: 1 },
    );
    const input = costIneffectiveWallInput([
      draw,
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    const currentTurnSerial = input.playerView.turnSerial!;
    input.playerView.own.gripOrHq = [
      visibleCard("coverage-draw-buffer-1", "runner", "event"),
      visibleCard("coverage-draw-buffer-2", "runner", "event"),
      visibleCard("coverage-draw-buffer-3", "runner", "event"),
    ];
    const decision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_deck"),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: draw.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:draw_for_answer_breaker_wall",
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "draw_for_answer",
      gap: {
        recoveryMode: "draw_for_known_role",
        deckHasAnswer: true,
        answerInHand: false,
      },
    });
    expect(residentPlanPortfolioSnapshot(input)?.instances).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instanceId: hqPressurePlanId,
          openNeedIds: [
            "coverage:breaker_wall:efficiency:hq:run:run-costly-hq-wall",
          ],
        }),
        expect.objectContaining({
          instanceId: "p71cmemj9qvcmv3668j49ua5l",
          parentInstanceId: hqPressurePlanId,
          parentNeedId:
            "coverage:breaker_wall:efficiency:hq:run:run-costly-hq-wall",
        }),
      ]),
    );

    const afterDraw = structuredClone(input);
    afterDraw.playerView.publicEvents = [
      {
        eventId: afterDraw.playerView.stateVersion + 1,
        type: "draw_card",
        stateVersionBefore: afterDraw.playerView.stateVersion - 1,
        stateVersionAfter: afterDraw.playerView.stateVersion,
        turnSerial: currentTurnSerial,
        publicPayload: {
          actor: "runner",
          actionType: "draw_card",
        },
      },
    ];
    afterDraw.eventTail = afterDraw.playerView.publicEvents;
    resetResidentPlanPortfolioMemory();
    const decisionAfterDraw = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_deck"),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(afterDraw, {});

    expect(decisionAfterDraw).toMatchObject({
      actionId: "credit-for-costly-hq-wall",
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(afterDraw)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      gap: {
        drawForAnswerActionIds: [],
        recoveryEvidenceCodes: expect.arrayContaining([
          `runner_coverage_draw_cadence_consumed:${currentTurnSerial}`,
        ]),
      },
    });
  });

  it("binds Jack 'n' Joe to coverage only while a matching visible deck role remains", () => {
    resetResidentPlanPortfolioMemory();
    const run = costIneffectiveWallRunAction();
    const jack = legalAction(
      "jack-draw-for-wall-answer",
      "runner",
      "play_event",
      "Play Jack 'n' Joe",
      { credits: 0, clicks: 1 },
      {
        source: "jack-card",
        payload: {
          cardId: "jack-card",
          sourceDefinitionId: 307,
          drawCardsAmount: 3,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 391,
          cardImplementationAbilityKey: "abilities_on_play_draw_cards",
        },
      },
    );
    const input = costIneffectiveWallInput([
      jack,
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    input.playerView.own.gripOrHq = [
      visibleCard("jack-card", "runner", "event", {
        definitionId: 307,
        title: "Jack 'n' Joe",
      }),
      visibleCard("coverage-draw-buffer-1", "runner", "event"),
      visibleCard("coverage-draw-buffer-2", "runner", "event"),
    ];

    const decision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_deck"),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: jack.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.rig_and_coverage" },
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:draw_for_answer_breaker_wall",
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "draw_for_answer",
      gap: {
        deckHasAnswer: true,
        drawForAnswerActionIds: [jack.actionId],
      },
    });
  });

  it("binds an independently useful multi-draw tag-removal event to the existing coverage plan when no tags exist", () => {
    resetResidentPlanPortfolioMemory();
    const run = costIneffectiveWallRunAction();
    const meatUpgrade = legalAction(
      "meat-upgrade-draw-for-wall-answer",
      "runner",
      "play_event",
      "Play Meat Upgrade",
      { credits: 2, clicks: 2 },
      {
        source: "meat-upgrade-card",
        payload: {
          cardId: "meat-upgrade-card",
          sourceDefinitionId: 44,
          drawCardsAmount: 3,
          cardImplementationEffectKind: "remove_tags",
          cardImplementationTagMode: "up_to_amount",
          cardImplementationTagAmount: 2,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 58,
          cardImplementationAbilityKey: "on_play_remove_tags_and_draw",
        },
      },
    );
    const input = costIneffectiveWallInput([
      meatUpgrade,
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    input.playerView.own.tags = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("meat-upgrade-card", "runner", "event", {
        definitionId: 44,
        title: "Meat Upgrade",
      }),
      visibleCard("coverage-draw-buffer-1", "runner", "event"),
      visibleCard("coverage-draw-buffer-2", "runner", "event"),
    ];

    const [candidate] = buildActionSemanticCandidates({
      legalActions: [meatUpgrade],
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
      visibleSourceDefinitionsByInstanceId: {
        "meat-upgrade-card": 44,
      },
    });
    expect(candidate).toMatchObject({
      sourceKind: "card",
      semanticActionType: "tag.remove",
      tagEffectProfile: { acuteTagRemoval: true },
      economyProjection: { cardsDrawn: 3 },
    });
    const dispositions = runnerActionDispositions(
      input,
      [candidate!],
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [
          {
            gapId: "coverage:breaker_code_gate",
            requiredRole: "breaker_code_gate",
            priorityClass: "P4",
            evidenceCode: "test_code_gate_coverage",
            deckHasAnswer: true,
            answerInHand: false,
            directSearchActionIds: [],
            searchEngineSetupActionIds: [],
            drawForAnswerActionIds: [meatUpgrade.actionId],
          },
        ],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
        },
      } as never,
      [
        {
          legalActionId: meatUpgrade.actionId,
          cardInstanceId: "meat-upgrade-card",
          definitionId: 44,
          availability: "not_relevant_now",
          deferReason: "no_current_need",
        },
      ] as never,
      [],
      () => undefined,
    ).filter((entry) => entry.actionId === meatUpgrade.actionId);
    expect(dispositions).toEqual([]);

    const decision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_deck"),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: meatUpgrade.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.rig_and_coverage" },
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:draw_for_answer_breaker_wall",
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "draw_for_answer",
      gap: {
        deckHasAnswer: true,
        drawForAnswerActionIds: [meatUpgrade.actionId],
      },
    });

    resetResidentPlanPortfolioMemory();
    const taggedInput = structuredClone(input);
    taggedInput.playerView.own.tags = 2;
    const taggedDecision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_deck"),
      evaluateRunnerRunTargets: () => [costIneffectiveWallTarget(run.actionId)],
    }).chooseSemanticRuntimeAction(taggedInput, {});

    expect(taggedDecision).toMatchObject({
      actionId: meatUpgrade.actionId,
      reasonCode: "plan_first.runner.defense_and_recovery",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.defense_and_recovery" },
    });
  });

  it("retains quantified parent funding when no better breaker route is known", () => {
    resetResidentPlanPortfolioMemory();
    const run = costIneffectiveWallRunAction();
    const credit = costIneffectiveCoverageCreditAction();
    const input = costIneffectiveWallInput([run, credit]);
    input.playerView.own.credits = 9;
    const target = costIneffectiveWallTarget(run.actionId);
    target.creditsAfterRun = -1;
    target.routeQuote = {
      ...target.routeQuote,
      availableCredits: 9,
      fundingGap: 1,
      evidence: [
        "route_reachability:no_access",
        "route_funding_gap:1",
        "route_unknown_ice_count:0",
      ],
    };
    const decision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("none"),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      ),
    ).toBe(false);
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.dedupeKey === "run-support:central:hq",
      )?.moduleState,
    ).toMatchObject({
      need: {
        targetCredits: 13,
        gap: 4,
        parentPlanInstanceId: hqPressurePlanId,
      },
    });
  });

  it("does not open efficiency recovery for a known payoffless server", () => {
    resetResidentPlanPortfolioMemory();
    const run = costIneffectiveWallRunAction();
    const input = costIneffectiveWallInput([
      run,
      costIneffectiveCoverageCreditAction(),
    ]);
    const target = {
      ...costIneffectiveWallTarget(run.actionId),
      accessPayoff: "known_low_value" as const,
      knownAccessState: "known_no_current_payoff" as const,
      recommendation: "do_not_run_now" as const,
      score: -100,
    };
    const decision = liveContext({
      deckCapabilitiesForInput: () =>
        costIneffectiveCoverageCapabilities("in_deck"),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision.reasonCode).not.toBe("plan_first.runner.rig_and_coverage");
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      ),
    ).toBe(false);
  });

  it("binds a heap search to the concrete breaker gap, server, source and recovery target", () => {
    resetResidentPlanPortfolioMemory();
    const gideon = legalAction(
      "play-gideons-pawnshop",
      "runner",
      "play_event",
      "Gideon's Pawnshop spielen",
      { credits: 1, clicks: 1 },
      {
        source: "gideon-card",
        payload: {
          cardId: "gideon-card",
          sourceDefinitionId: 301,
          cardImplementationEffectKind: "search_trash_to_grip",
          cardImplementationSearchFilter: "any_card",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-hq",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const input = aiInput("runner", [run, gideon, credit]);
    input.decisionId = "heap-coverage-search:1";
    input.playerView.stateVersion = 1;
    input.playerView.own.credits = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("gideon-card", "runner", "event", {
        definitionId: 301,
      }),
    ];
    input.playerView.own.heapOrArchives = [
      visibleCard("rent-i-con-heap", "runner", "program", {
        definitionId: 35,
        title: "Rent-I-Con",
        subtypes: ["icebreaker", "ai"],
        rulesText: "1 credit: Break 1 ice subroutine.",
      }),
    ];
    input.playerView.servers = [
      server("hq", [
        quotedFixtureIce({
          instanceId: "hq-code-gate",
          definitionId: syntheticCardDefinitionId("test-hq-code-gate"),
          title: "HQ Code Gate",
          strength: 3,
          subtypes: ["code gate"],
        }),
      ]),
      server("rd"),
      server("archives"),
    ];
    const target = {
      ...safeRuntimeRunTarget("run-hq", "hq"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 500,
      evidence: ["missing_coverage:breaker_code_gate"],
    };
    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 35,
              title: "Rent-I-Con",
              coverage: ["universal"],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["discarded"],
              confidence: "high",
              evidence: ["test_visible_heap_breaker"],
            },
          ],
          searchAccess: {
            tools: [],
            canSearchProgramsNow: false,
            canSearchBreakersNow: false,
            evidence: [],
          },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: gideon.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_step_capability:search_answer_breaker_code_gate",
        "plan_priority_class:P4",
        `plan_priority_delegated_from:${hqPressurePlanId}`,
      ]),
    );
    const executor = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    expect(executor?.moduleState).toMatchObject({
      phase: "search_answer",
      gap: {
        requiredRole: "breaker_code_gate",
        targetServerId: "hq",
        directSearchActionIds: [gideon.actionId],
        directSearchChoiceBindings: [
          {
            actionId: gideon.actionId,
            sourceCardInstanceId: "gideon-card",
            sourceDefinitionId: 301,
            targetCardInstanceId: "rent-i-con-heap",
            targetDefinitionId: 35,
          },
        ],
      },
    });

    const resolve = legalAction(
      "resolve-gideon-search",
      "runner",
      "resolve_choice",
      "Choose a heap card",
      { credits: 0, clicks: 0 },
    );
    const choiceInput = aiInput("runner", [resolve]);
    choiceInput.decisionId = "heap-coverage-search:2";
    choiceInput.playerView.stateVersion = 2;
    choiceInput.playerView.pendingChoice = {
      choiceId: "gideon-search-choice",
      side: "runner",
      kind: "select_cards",
      source: "p3_37.search_trash_to_grip:gideon-card:301:any_card:private:2",
      sourceCardInstanceId: "gideon-card",
      sourceCardDefinitionId: 301,
      prompt: "Choose a heap card",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
      options: [
        {
          id: "choose-bound-rent-i-con",
          label: "Rent-I-Con",
          card: visibleCard("rent-i-con-heap", "runner", "program", {
            definitionId: 35,
          }),
        },
        {
          id: "choose-other-breaker",
          label: "Other universal breaker",
          card: visibleCard("other-breaker", "runner", "program", {
            definitionId: 219,
          }),
        },
      ],
    };
    bindTestChoiceOffer(choiceInput, resolve);
    expect(
      selectedChoicesForDecision(choiceInput, resolve, {
        evaluateCorpOpeningHand: () => ({ decision: "keep" }),
        evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
        discardKeepScore: () => ({ total: 0 }),
        selectedRunnerProgramInstallTrashOptionIds: () => [],
        selectedRunnerForcedProgramTrashOptionIds: () => [],
        selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
        extractAiFeatures: () => ({
          credits: 4,
          memoryRemaining: 4,
          hasInstalledNonNoisyIcebreaker: false,
          rigRoles: new Set(),
          rigDefinitionIds: new Set(),
        }),
        rolesForCardId: () => ["breaker_universal"],
        effectsForCardId: () => [],
      } as Parameters<typeof selectedChoicesForDecision>[2]),
    ).toEqual({
      choiceId: "gideon-search-choice",
      selectedOptionIds: ["choose-bound-rent-i-con"],
    });
  });

  it("binds a temporary program search to the visible coverage answer in the heap", () => {
    resetResidentPlanPortfolioMemory();
    const sneak = legalAction(
      "play-sneak-preview",
      "runner",
      "play_event",
      "Play Sneak Preview",
      { credits: 1, clicks: 1 },
      {
        source: "sneak-card",
        payload: {
          cardId: "sneak-card",
          sourceDefinitionId: 322,
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const runRd = legalAction(
      "run-rd",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const input = aiInput("runner", [sneak, credit, runRd]);
    input.playerView.own.credits = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("sneak-card", "runner", "event", {
        definitionId: 322,
      }),
    ];
    input.playerView.own.heapOrArchives = [
      visibleCard("rent-i-con-heap", "runner", "program", {
        definitionId: 35,
        title: "Rent-I-Con",
        subtypes: ["icebreaker", "ai"],
        rulesText: "1 credit: Break 1 ice subroutine.",
      }),
      visibleCard("invisibility-heap", "runner", "program", {
        definitionId: 247,
        subtypes: ["stealth"],
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        visibleCard("rd-code-gate", "corp", "ice", {
          definitionId: 464,
          rezzed: true,
          subtypes: ["code gate"],
          strength: 4,
          effectiveRunQuote: {
            iceInstanceId: "rd-code-gate",
            iceDefinitionId: 464,
            effectiveStrength: 4,
            subroutines: [{ id: "rd-code-gate:etr", type: "end_the_run" }],
          },
        }),
      ]),
      server("archives"),
    ];
    const blockedRd = {
      ...safeRuntimeRunTarget("run-rd", "rd"),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 180,
      evidence: ["missing_coverage:breaker_code_gate"],
    };

    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 35,
              title: "Rent-I-Con",
              coverage: ["universal"],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["discarded"],
              confidence: "high",
              evidence: [],
            },
          ],
          searchAccess: { tools: [], evidence: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [blockedRd],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: sneak.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
    });
    const executor = residentPlanPortfolioSnapshot(input)?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    expect(executor?.moduleState).toMatchObject({
      phase: "search_answer",
      gap: {
        requiredRole: "breaker_code_gate",
        directSearchChoiceBindings: [
          {
            actionId: sneak.actionId,
            targetCardInstanceId: "rent-i-con-heap",
            targetDefinitionId: 35,
          },
        ],
      },
    });
  });

  it("binds exact top-heap recovery only when that target closes the current breaker gap", () => {
    resetResidentPlanPortfolioMemory();
    const junkyard = legalAction(
      "use-junkyard-bbs",
      "runner",
      "activated_card_ability",
      "Junkyard BBS nutzen",
      { credits: 1, clicks: 1 },
      {
        source: "junkyard-bbs",
        payload: {
          cardId: "junkyard-bbs",
          sourceDefinitionId: 377,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_move_top_trash_to_grip",
          cardImplementationAbilityId: 450,
          cardImplementationEffectKind: "move_top_trash_to_grip",
          targetCardId: "rent-i-con-top",
          targetCardDefinitionId: 35,
          cardImplementationTopTrashTargetId: "rent-i-con-top",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [run, junkyard, credit]);
    input.playerView.own.credits = 4;
    input.playerView.own.rig = [
      visibleCard("junkyard-bbs", "runner", "resource", {
        definitionId: 377,
      }),
    ];
    input.playerView.own.heapOrArchives = [
      visibleCard("rent-i-con-top", "runner", "program", {
        definitionId: 35,
        title: "Rent-I-Con",
        subtypes: ["icebreaker", "ai"],
        rulesText: "1 credit: Break 1 ice subroutine.",
      }),
    ];
    input.playerView.servers = [
      server(
        "r1",
        [
          quotedFixtureIce({
            instanceId: "visible-wall",
            definitionId: 449,
            title: "Data Wall",
            strength: 2,
            subtypes: ["wall"],
            subroutineType: "end_the_run",
          }),
        ],
        [
          visibleCard("visible-remote-agenda", "corp", "agenda", {
            definitionId: syntheticCardDefinitionId(
              "test-visible-remote-agenda",
            ),
            advancementCounters: 1,
          }),
        ],
      ),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 500,
      evidence: ["missing_coverage:breaker_wall"],
    };
    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 35,
              title: "Rent-I-Con",
              coverage: ["universal"],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["discarded"],
              confidence: "high",
              evidence: ["test_visible_top_heap_breaker"],
            },
          ],
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: junkyard.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:search_answer_breaker_wall",
    );

    resetResidentPlanPortfolioMemory();
    const wrongTop = structuredClone(input);
    wrongTop.playerView.own.heapOrArchives = [
      visibleCard("economy-top", "runner", "event", {
        definitionId: 41,
      }),
    ];
    const rejected = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: 35,
              title: "Rent-I-Con",
              coverage: ["universal"],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["discarded"],
              confidence: "high",
              evidence: ["test_visible_top_heap_breaker"],
            },
          ],
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(wrongTop, {});
    expect(rejected.reasonCode).not.toBe("plan_first.runner.rig_and_coverage");
    expect(rejected.evidence).not.toContain(
      "plan_step_capability:search_answer_breaker_wall",
    );
  });

  it("prioritizes an exact recovery route for a publicly advanced matchpoint remote over generic economy", () => {
    resetResidentPlanPortfolioMemory();
    const junkyard = legalAction(
      "use-junkyard-bbs",
      "runner",
      "activated_card_ability",
      "Junkyard BBS nutzen",
      { credits: 1, clicks: 1 },
      {
        source: "junkyard-bbs",
        payload: {
          cardId: "junkyard-bbs",
          sourceDefinitionId: 377,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_move_top_trash_to_grip",
          cardImplementationAbilityId: 450,
          cardImplementationEffectKind: "move_top_trash_to_grip",
          targetCardId: "rent-i-con-top",
          targetCardDefinitionId: 35,
          cardImplementationTopTrashTargetId: "rent-i-con-top",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [run, junkyard, credit]);
    input.playerView.own.credits = 11;
    input.playerView.own.clicks = 3;
    input.playerView.own.memoryUsed = 0;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("temple", "runner", "event", {
        definitionId: 326,
      }),
      visibleCard("livewire", "runner", "event", {
        definitionId: 309,
      }),
      visibleCard("bodyweight", "runner", "event", {
        definitionId: 291,
      }),
    ];
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.own.rig = [
      visibleCard("junkyard-bbs", "runner", "resource", {
        definitionId: 377,
      }),
    ];
    input.playerView.own.heapOrArchives = [
      visibleCard("rent-i-con-top", "runner", "program", {
        definitionId: 35,
        title: "Rent-I-Con",
        subtypes: ["icebreaker", "ai"],
        rulesText: planningCardFactsByDefinitionId(35)!.rulesText,
        installCost: 3,
        memoryCost: 2,
        strength: 2,
      }),
    ];
    const remote = server("r1", [
      quotedFixtureIce({
        instanceId: "remote-wall",
        definitionId: 449,
        title: "Data Wall",
        strength: 0,
        subtypes: ["wall"],
      }),
    ]);
    remote.root = [
      {
        instanceId: "advanced-remote-root",
        known: false,
        advancementCounters: 2,
      },
    ];
    remote.runnerAgendaStealCostQuote = {
      stateVersion: input.playerView.stateVersion,
      serverId: remote.id,
      minimumCreditCost: 0,
      complete: true,
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      remote,
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: false,
      score: 150,
      evidence: ["missing_coverage:breaker_wall"],
    };

    const decision = liveContext({
      deckCapabilitiesForInput: (current: AiDecisionInput) =>
        buildDeckCapabilityProfileFromInput(current, {
          deckSnapshotId: "exact-top-heap-recovery",
          side: "runner",
          cards: [{ cardId: 35, quantity: 1 }],
        }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: junkyard.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        "plan_assessment_evidence:terminal_remote_coverage:r1",
        "plan_step_capability:search_answer_breaker_wall",
      ]),
    );

    resetResidentPlanPortfolioMemory();
    const unadvanced = structuredClone(input);
    unadvanced.playerView.servers.find(
      (candidate) => candidate.id === "r1",
    )!.root[0]!.advancementCounters = 0;
    liveContext({
      deckCapabilitiesForInput: (current: AiDecisionInput) =>
        buildDeckCapabilityProfileFromInput(current, {
          deckSnapshotId: "exact-top-heap-recovery",
          side: "runner",
          cards: [{ cardId: 35, quantity: 1 }],
        }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(unadvanced, {});
    const unadvancedCoverage = residentPlanPortfolioSnapshot(
      unadvanced,
    )?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    )?.moduleState as
      | { gap?: { priorityClass?: string; evidenceCode?: string } }
      | undefined;
    expect(unadvancedCoverage?.gap).toMatchObject({
      priorityClass: "P4",
      evidenceCode: "runner_known_remote_coverage_project:r1",
    });

    resetResidentPlanPortfolioMemory();
    const repeatedScoringRemote = structuredClone(unadvanced);
    repeatedScoringRemote.playerView.publicEvents = [
      {
        eventId: 10,
        type: "score_agenda",
        stateVersionBefore: 8,
        stateVersionAfter: 9,
        turnSerial: 3,
        publicPayload: {
          actor: "corp",
          actionType: "score_agenda",
          targets: { scoredFromServerId: "r1" },
        },
      },
    ];
    repeatedScoringRemote.eventTail =
      repeatedScoringRemote.playerView.publicEvents;
    const unbreakableTarget = {
      ...target,
      pathPassability: "blocked_unbreakable" as const,
    };
    const focusedDecision = liveContext({
      deckCapabilitiesForInput: (current: AiDecisionInput) =>
        buildDeckCapabilityProfileFromInput(current, {
          deckSnapshotId: "exact-top-heap-recovery",
          side: "runner",
          cards: [{ cardId: 35, quantity: 1 }],
        }),
      evaluateRunnerRunTargets: () => [unbreakableTarget],
    }).chooseSemanticRuntimeAction(repeatedScoringRemote, {});

    expect(focusedDecision).toMatchObject({
      actionId: junkyard.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(focusedDecision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P2",
        "plan_assessment_evidence:terminal_remote_coverage:r1",
        "plan_step_capability:search_answer_breaker_wall",
        `plan_priority_delegated_from:${remoteContestPlanId}`,
      ]),
    );
    expect(residentPlanPortfolioSnapshot(repeatedScoringRemote)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: wallCoveragePlanId,
      instances: expect.arrayContaining([
        expect.objectContaining({
          instanceId: remoteContestPlanId,
          openNeedIds: ["coverage:breaker_wall"],
        }),
        expect.objectContaining({
          instanceId: wallCoveragePlanId,
          parentInstanceId: remoteContestPlanId,
          parentNeedId: "coverage:breaker_wall",
        }),
      ]),
    });

    resetResidentPlanPortfolioMemory();
    const visibleAgendaRemote = structuredClone(repeatedScoringRemote);
    visibleAgendaRemote.playerView.servers.find(
      (candidate) => candidate.id === "r1",
    )!.root = [
      visibleCard("advanced-remote-agenda", "corp", "agenda", {
        definitionId: 405,
        agendaPoints: planningCardFactsByDefinitionId(405)!.agendaPoints!,
        advancementCounters: 2,
        effectiveStealCostQuote: {
          stateVersion: input.playerView.stateVersion,
          serverId: "r1",
          agendaInstanceId: "advanced-remote-agenda",
          creditCost: 0,
          complete: true,
        },
      }),
    ];
    const visibleAgendaDecision = liveContext({
      deckCapabilitiesForInput: (current: AiDecisionInput) =>
        buildDeckCapabilityProfileFromInput(current, {
          deckSnapshotId: "exact-top-heap-recovery",
          side: "runner",
          cards: [{ cardId: 35, quantity: 1 }],
        }),
      evaluateRunnerRunTargets: () => [unbreakableTarget],
    }).chooseSemanticRuntimeAction(visibleAgendaRemote, {});

    expect(visibleAgendaDecision).toMatchObject({
      actionId: junkyard.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(residentPlanPortfolioSnapshot(visibleAgendaRemote)).toMatchObject({
      rootForegroundInstanceId: remoteContestPlanId,
      executorInstanceId: wallCoveragePlanId,
      instances: expect.arrayContaining([
        expect.objectContaining({
          instanceId: remoteContestPlanId,
          openNeedIds: ["coverage:breaker_wall"],
        }),
      ]),
    });
  });

  it("binds an exact pre-run breaker subtype change to rig and coverage", () => {
    resetResidentPlanPortfolioMemory();
    const change = legalAction(
      "morphing-tool-to-sentry",
      "runner",
      "trigger_ability",
      "Choose Sentry coverage",
      { credits: 1, clicks: 1 },
      {
        source: "morphing-tool",
        payload: {
          cardId: "morphing-tool",
          runnerAbility: "change_icebreaker_subtype",
          selectedSubtype: "sentry",
          abilityId: "change_icebreaker_subtype",
        },
      },
    );
    const redundantWallChange = legalAction(
      "morphing-tool-to-wall",
      "runner",
      "trigger_ability",
      "Choose Wall coverage",
      { credits: 1, clicks: 1 },
      {
        source: "morphing-tool",
        payload: {
          cardId: "morphing-tool",
          runnerAbility: "change_icebreaker_subtype",
          selectedSubtype: "wall",
          abilityId: "change_icebreaker_subtype",
        },
      },
    );
    const run = legalAction(
      "run-hq-after-subtype-change",
      "runner",
      "start_run",
      "Run HQ",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "hq" } },
    );
    const credit = legalAction(
      "gain-credit-instead-of-subtype-change",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [change, redundantWallChange, run, credit]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 4;
    input.playerView.own.rig = [
      visibleCard("morphing-tool", "runner", "program", {
        definitionId: 150,
        title: "Morphing Tool",
        selectedSubtype: "code_gate",
        subtypes: ["icebreaker"],
      }),
      visibleCard("boring-bit", "runner", "program", {
        definitionId: 139,
        title: "Boring Bit",
        subtypes: ["icebreaker", "worm"],
      }),
    ];
    const target = {
      ...safeRuntimeRunTarget(run.actionId, "hq"),
      recommendation: "run_now" as const,
      score: 400,
      routeQuote: {
        ...safeRuntimeRunTarget(run.actionId, "hq").routeQuote!,
        preRunPreparation: {
          credits: 1,
          clicks: 1,
          subtypeChanges: [
            {
              sourceCardInstanceId: "morphing-tool",
              sourceDefinitionId: 150,
              selectedSubtype: "sentry",
            },
          ],
        },
      },
    };

    const decision = liveContext({
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: change.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
      decisionDebug: { planKind: "runner.rig_and_coverage" },
    });
    expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
      rootForegroundInstanceId: hqPressurePlanId,
      executorInstanceId: planReferenceMatching(
        residentPlanPortfolioSnapshot(input)?.instances,
        "runner.rig_and_coverage",
        "coverage:breaker_sentry:prepare-run",
      ),
      instances: expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.rig_and_coverage",
          parentInstanceId: hqPressurePlanId,
          moduleState: expect.objectContaining({
            phase: "prepare_coverage",
          }),
        }),
      ]),
    });
  });

  it("rejects breaker subtype changes without a bound run coverage need", () => {
    resetResidentPlanPortfolioMemory();
    const change = legalAction(
      "unbound-morphing-tool-to-sentry",
      "runner",
      "trigger_ability",
      "Choose Sentry coverage",
      { credits: 1, clicks: 1 },
      {
        source: "morphing-tool",
        payload: {
          cardId: "morphing-tool",
          runnerAbility: "change_icebreaker_subtype",
          selectedSubtype: "sentry",
          abilityId: "change_icebreaker_subtype",
        },
      },
    );
    const credit = legalAction(
      "gain-credit-without-subtype-need",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [change, credit]);
    input.playerView.own.credits = 2;
    input.playerView.own.rig = [
      visibleCard("morphing-tool", "runner", "program", {
        definitionId: 150,
        selectedSubtype: "code_gate",
        subtypes: ["icebreaker"],
      }),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    expectExactRejectedOffer(
      decision.decisionDebug?.planFirstDecision?.dispositions,
      change.actionId,
      "runner.rig_and_coverage",
      "runner_breaker_subtype_change_requires_bound_run_coverage_need",
    );
  });

  it("allows only one strategic coverage draw per runner turn", () => {
    resetResidentPlanPortfolioMemory();
    const draw = legalAction(
      "draw-for-code-gate-coverage",
      "runner",
      "draw_card",
      "Draw 1",
      { credits: 0, clicks: 1 },
    );
    const credit = legalAction(
      "gain-credit-after-coverage-draw",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [draw, credit]);
    input.playerView.turnSerial = 7;
    input.playerView.publicEvents = [];
    input.eventTail = [];
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 4;
    input.playerView.own.gripOrHq = [
      visibleCard("coverage-buffer-1", "runner", "event"),
      visibleCard("coverage-buffer-2", "runner", "event"),
      visibleCard("coverage-buffer-3", "runner", "event"),
      visibleCard("coverage-buffer-4", "runner", "event"),
      visibleCard("coverage-buffer-5", "runner", "event"),
    ];
    const dependencies = {
      runnerStrategicIntentForInput: () => ({
        primaryWinIntent: "runner.access_agendas" as const,
        setupEngine: ["runner.rig_first"],
      }),
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [
            {
              cardId: "test-code-gate-breaker",
              title: "Test Code Gate Breaker",
              coverage: ["code_gate" as const],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 1,
              locations: ["in_deck" as const],
              confidence: "high" as const,
              evidence: ["test_code_gate_breaker_in_deck"],
            },
          ],
          breakerCoverageMatrix: {
            code_gate: {
              coverage: "code_gate" as const,
              inDeckKnown: true,
              inHand: false,
              installed: false,
              searchableNow: false,
              drawOnly: true,
              missing: false,
              bestKnownCards: ["test-code-gate-breaker"],
              blockers: ["needs_draw"],
            },
          },
          searchAccess: { tools: [] },
          economyBankTools: [],
        },
      }),
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 0,
        desiredCreditReserve: 1,
        fundingNeed: true,
        evidence: [],
      }),
    };

    const firstDecision = liveContext(dependencies).chooseSemanticRuntimeAction(
      input,
      {},
    );
    expect(firstDecision).toMatchObject({
      actionId: draw.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });

    const afterDraw = structuredClone(input);
    afterDraw.playerView.publicEvents = [
      {
        eventId: afterDraw.playerView.stateVersion + 1,
        type: "draw_card",
        stateVersionBefore: afterDraw.playerView.stateVersion - 1,
        stateVersionAfter: afterDraw.playerView.stateVersion,
        turnSerial: 7,
        publicPayload: {
          actor: "runner",
          actionType: "draw_card",
        },
      },
    ];
    afterDraw.eventTail = afterDraw.playerView.publicEvents;
    resetResidentPlanPortfolioMemory();

    const secondDecision = liveContext(
      dependencies,
    ).chooseSemanticRuntimeAction(afterDraw, {});
    expect(secondDecision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.runner.economy",
      fallbackUsed: false,
    });
    const coverage = residentPlanPortfolioSnapshot(afterDraw)?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    expect(coverage?.moduleState).toMatchObject({
      gap: {
        drawForAnswerActionIds: [],
        recoveryEvidenceCodes: ["runner_coverage_draw_cadence_consumed:7"],
      },
    });
  });

  it("does not recycle a rejected coverage search as generic draw support", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [temple, credit]);
    input.playerView.own.credits = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];

    expect(
      liveContext({
        runnerStrategicIntentForInput: () => ({
          primaryWinIntent: "runner.access_agendas",
          setupEngine: ["runner.rig_first"],
        }),
        deckCapabilitiesForInput: () =>
          universalCoverageSearchCapabilities(false),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: "credit",
      reasonCode: "plan_first.runner.economy",
    });
    const coverageStates = residentPlanPortfolioSnapshot(input)
      ?.instances.filter(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )
      .map(
        (instance) =>
          instance.moduleState as {
            gap?: {
              rejectedSearchActionIds?: string[];
              drawForAnswerActionIds?: string[];
            };
          },
      );
    expect(coverageStates).not.toHaveLength(0);
    for (const state of coverageStates ?? []) {
      expect(state.gap?.rejectedSearchActionIds).toContain("play-temple");
      expect(state.gap?.drawForAnswerActionIds).not.toContain("play-temple");
    }
  });

  it("binds Temple to exact breaker coverage from the deck engine contribution without a productive pressure anchor", () => {
    resetResidentPlanPortfolioMemory();
    const temple = legalAction(
      "play-temple-from-engine-doctrine",
      "runner",
      "play_event",
      "Temple Microcode Outlet spielen",
      { credits: 1, clicks: 1 },
      {
        source: "temple-card",
        payload: {
          cardId: "temple-card",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [temple, credit]);
    input.playerView.own.credits = 2;
    input.playerView.own.gripOrHq = [
      visibleCard("temple-card", "runner", "event", {
        definitionId: 326,
      }),
    ];

    const decision = liveContext({
      runnerStrategicIntentForInput: () => ({
        primaryWinIntent: "runner.unknown",
        setupEngine: [],
        planContributions: [
          {
            contributionId: "runner.contribution.coverage",
            ownerModuleId: "runner.rig_and_coverage",
            objective: "maintain_required_coverage",
            capabilityIds: ["runner.coverage.breaker"],
            dependencyIds: ["runner.dependency.breaker_coverage"],
            activationConditionIds: ["runner.coverage.not_installed"],
            exitConditionIds: ["runner.coverage.installed"],
            evidence: ["test_engine_doctrine_coverage_owner"],
          },
        ],
      }),
      deckCapabilitiesForInput: () => universalCoverageSearchCapabilities(true),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: temple.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining("plan_step_capability:search_answer_breaker_"),
      ]),
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.moduleId === "runner.rig_and_coverage",
      )?.moduleState,
    ).toMatchObject({
      phase: "search_answer",
      gap: {
        directSearchActionIds: [temple.actionId],
        directSearchChoiceBindings: [
          {
            actionId: temple.actionId,
            targetDefinitionId: 219,
          },
        ],
      },
    });
  });

  it("fails before returning a choice-opening coverage action without an exact continuation", () => {
    resetResidentPlanPortfolioMemory();
    const unboundSearch = legalAction(
      "unbound-search",
      "runner",
      "play_event",
      "Unbound program search",
      { credits: 1, clicks: 1 },
      {
        source: "",
        payload: {
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const input = aiInput("runner", [unboundSearch]);
    input.playerView.own.credits = 1;

    expect(() =>
      liveContext({
        runnerStrategicIntentForInput: () => ({
          primaryWinIntent: "runner.access_agendas",
          setupEngine: ["runner.rig_first"],
        }),
        deckCapabilitiesForInput: () =>
          universalCoverageSearchCapabilities(true),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("binds a real AP search action and its choice to the producing coverage plan", () => {
    resetResidentPlanPortfolioMemory();
    const searchToolInstanceId = "search-tool-instance";
    const searchToolDefinitionId = 326;
    const alternateSearchToolInstanceId = "alternate-search-tool-instance";
    const alternateSearchToolDefinitionId = 326;
    const search = legalAction(
      "search-ap-action",
      "runner",
      "play_event",
      "Search the stack for a program",
      { credits: 1, clicks: 1 },
      {
        source: searchToolInstanceId,
        payload: {
          cardId: searchToolInstanceId,
          sourceDefinitionId: searchToolDefinitionId,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "gain-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const alternateSearch = legalAction(
      "search-ap-action-alternate",
      "runner",
      "play_event",
      "Search the stack for a program",
      { credits: 1, clicks: 1 },
      {
        source: alternateSearchToolInstanceId,
        payload: {
          cardId: alternateSearchToolInstanceId,
          sourceDefinitionId: alternateSearchToolDefinitionId,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [run, search, alternateSearch, credit]);
    input.decisionId = "coverage-search-e2e:1";
    input.playerView.stateVersion = 1;
    input.playerView.winner = null;
    input.playerView.own.credits = 2;
    input.playerView.own.gripOrHq = [
      visibleCard(searchToolInstanceId, "runner", "event", {
        definitionId: searchToolDefinitionId,
        title: "Program Search",
      }),
      visibleCard(alternateSearchToolInstanceId, "runner", "event", {
        definitionId: alternateSearchToolDefinitionId,
        title: "Alternate Program Search",
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          quotedFixtureIce({
            instanceId: "ap-ice",
            definitionId: syntheticCardDefinitionId("test-ap-ice"),
            title: "AP ICE",
            strength: 3,
            subtypes: ["ap"],
            subroutineType: "do_damage",
          }),
        ],
        [
          visibleCard("ap-remote-agenda", "corp", "agenda", {
            definitionId: syntheticCardDefinitionId("test-ap-remote-agenda"),
            advancementCounters: 1,
          }),
        ],
      ),
    ];
    const target = {
      ...safeRuntimeRunTarget("run-remote", "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 400,
      evidence: ["missing_coverage:breaker_ap"],
    };
    const deckCapabilities = {
      runner: {
        breakerInventory: [
          {
            cardId: 35,
            title: "Rent-I-Con",
            coverage: ["universal"],
            risks: [],
            restrictions: [],
            installCost: 3,
            quantityKnownInDeck: 1,
            locations: ["in_deck"],
            confidence: "high",
            evidence: ["test_ap_breaker_in_deck"],
          },
        ],
        searchAccess: {
          tools: [
            {
              cardId: searchToolDefinitionId,
              title: "Program Search",
              status: "installed",
              canSearchPrograms: true,
              canSearchBreakers: true,
              legalNow: true,
              confidence: "high",
              evidence: ["test_search_tool_legal"],
            },
            {
              cardId: alternateSearchToolDefinitionId,
              title: "Alternate Program Search",
              status: "installed",
              canSearchPrograms: true,
              canSearchBreakers: true,
              legalNow: true,
              confidence: "high",
              evidence: ["test_alternate_search_tool_legal"],
            },
          ],
          canSearchProgramsNow: true,
          canSearchBreakersNow: true,
          evidence: ["test_search_tool_legal"],
        },
        economyBankTools: [],
      },
    };
    const decision = liveContext({
      deckCapabilitiesForInput: () => deckCapabilities,
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});
    const selectedSearch =
      decision.actionId === search.actionId
        ? {
            actionId: search.actionId,
            instanceId: searchToolInstanceId,
            definitionId: searchToolDefinitionId,
          }
        : {
            actionId: alternateSearch.actionId,
            instanceId: alternateSearchToolInstanceId,
            definitionId: alternateSearchToolDefinitionId,
          };
    const otherSearch =
      selectedSearch.actionId === search.actionId
        ? {
            instanceId: alternateSearchToolInstanceId,
            definitionId: alternateSearchToolDefinitionId,
          }
        : {
            instanceId: searchToolInstanceId,
            definitionId: searchToolDefinitionId,
          };

    expect(decision).toMatchObject({
      actionId: selectedSearch.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
    });
    expect(decision.evidence).toContain(
      "plan_step_capability:search_answer_breaker_ap",
    );
    expect(
      decision.decisionDebug?.planFirstDecision?.turnPlanning,
    ).toMatchObject({
      mode: "cutover",
      coverage: {
        status: "pass",
        coveragePercent: 100,
      },
      commitment: {
        rematerialization: {
          status: "executable",
          actionId: selectedSearch.actionId,
        },
      },
    });

    const resolve = legalAction(
      "resolve-search-choice",
      "runner",
      "resolve_choice",
      "Choose a program",
      { credits: 0, clicks: 0 },
    );
    const choiceInput = aiInput("runner", [resolve]);
    choiceInput.decisionId = "coverage-search-e2e:2";
    choiceInput.playerView.stateVersion = 2;
    choiceInput.playerView.winner = null;
    choiceInput.playerView.pendingChoice = {
      choiceId: "search-choice",
      side: "runner",
      kind: "select_cards",
      source: `p3_37.search_stack_to_grip:${selectedSearch.instanceId}:${selectedSearch.definitionId}:program:reveal:shuffle:2`,
      sourceCardInstanceId: selectedSearch.instanceId,
      sourceCardDefinitionId: selectedSearch.definitionId,
      prompt: "Choose a program",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
      options: [
        {
          id: "choose-trace",
          label: "A Trace Breaker",
          card: visibleCard("trace-option", "runner", "program", {
            definitionId: syntheticCardDefinitionId("trace-breaker-definition"),
          }),
        },
        {
          id: "choose-ap",
          label: "Z Rent-I-Con",
          card: visibleCard("ap-option", "runner", "program", {
            definitionId: 35,
          }),
        },
      ],
      cardSearchPresentation: {
        sourceZone: "stack",
        destination: "grip",
        reveal: "hidden",
        shuffleAfter: true,
        selectableFilter: "program",
        showNonMatchingCards: false,
      },
    };
    bindTestChoiceOffer(choiceInput, resolve);
    choiceInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r2", [
        visibleCard("trace-ice", "corp", "ice", {
          rezzed: true,
          title: "Trace ICE",
          subtypes: ["trace"],
        }),
      ]),
    ];
    const choiceDependencies = {
      evaluateCorpOpeningHand: () => ({ decision: "keep" }),
      evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
      discardKeepScore: () => ({ total: 0 }),
      selectedRunnerProgramInstallTrashOptionIds: () => [],
      selectedRunnerForcedProgramTrashOptionIds: () => [],
      selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
      extractAiFeatures: () => ({
        credits: 0,
        memoryRemaining: 4,
        hasInstalledNonNoisyIcebreaker: false,
        rigRoles: new Set(),
        rigDefinitionIds: new Set(),
      }),
      rolesForCardId: (definitionId) =>
        definitionId === 35
          ? ["breaker_universal"]
          : definitionId ===
              syntheticCardDefinitionId("trace-breaker-definition")
            ? ["breaker_trace"]
            : [],
      effectsForCardId: () => [],
    } as Parameters<typeof selectedChoicesForDecision>[2];
    const selected = selectedChoicesForDecision(
      choiceInput,
      resolve,
      choiceDependencies,
    );

    expect(selected).toEqual({
      choiceId: "search-choice",
      selectedOptionIds: ["choose-ap"],
    });
    choiceInput.playerView.pendingChoice = {
      ...choiceInput.playerView.pendingChoice,
      source: `p3_37.search_stack_to_grip:${otherSearch.instanceId}:${otherSearch.definitionId}:program:private:shuffle:2`,
      sourceCardInstanceId: otherSearch.instanceId,
      sourceCardDefinitionId: otherSearch.definitionId,
    };
    expect(() =>
      selectedChoicesForDecision(choiceInput, resolve, choiceDependencies),
    ).toThrowError("invalid_support_graph");
  });

  it("deduplicates one terminal remote AP-coverage need across multiple run actions", () => {
    resetResidentPlanPortfolioMemory();
    const basicRun = legalAction(
      "run-remote-basic",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const eventRun = legalAction(
      "run-remote-event",
      "runner",
      "play_event",
      "Event run on remote",
      { credits: 1, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const credit = legalAction(
      "gain-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = aiInput("runner", [basicRun, eventRun, credit]);
    input.playerView.own.credits = 25;
    input.playerView.own.clicks = 4;
    input.playerView.own.agendaPoints = 6;
    input.playerView.opponent.agendaPoints = 6;
    input.playerView.agendaPointsToWin = 7;
    input.playerView.servers = [
      server(
        "r1",
        [
          quotedFixtureIce({
            instanceId: "ap-ice",
            definitionId: syntheticCardDefinitionId("test-ap-ice"),
            title: "AP ICE",
            strength: 3,
            subtypes: ["ap"],
            subroutineType: "do_damage",
          }),
        ],
        [
          visibleCard("advanced-remote-card", "corp", "agenda", {
            advancementCounters: 1,
          }),
        ],
      ),
    ];
    const target = (actionId: string, score: number) => ({
      ...safeRuntimeRunTarget(actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score,
      evidence: ["missing_coverage:breaker_ap"],
    });

    expect(() =>
      liveContext({
        evaluateRunnerRunTargets: () => [
          target(eventRun.actionId, 380),
          target(basicRun.actionId, 400),
        ],
      }).chooseSemanticRuntimeAction(input, {}),
    ).not.toThrow();
    const coverage = residentPlanPortfolioSnapshot(input)?.instances.filter(
      (instance) =>
        instance.moduleId === "runner.rig_and_coverage" &&
        instance.dedupeKey === "coverage:breaker_ap",
    );
    expect(coverage).toHaveLength(1);
    expect(
      (
        coverage?.[0]?.moduleState as {
          gap?: { targetRunActionId?: string };
        }
      )?.gap?.targetRunActionId,
    ).toBe(basicRun.actionId);
  });

  it("does not authorize a special-coverage search without real deck-role evidence", () => {
    resetResidentPlanPortfolioMemory();
    const search = legalAction(
      "search-ap-action",
      "runner",
      "play_event",
      "Search the stack for a program",
      { credits: 1, clicks: 1 },
      {
        source: "search-tool-instance",
        payload: {
          cardId: "search-tool-instance",
          sourceDefinitionId: 326,
          cardImplementationEffectKind: "search_stack_to_grip",
          cardImplementationSearchFilter: "program",
        },
      },
    );
    const credit = legalAction(
      "gain-credit",
      "runner",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const run = legalAction(
      "run-remote",
      "runner",
      "start_run",
      "Run remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const input = aiInput("runner", [run, search, credit]);
    input.playerView.own.credits = 1;
    input.playerView.own.gripOrHq = [
      visibleCard("search-tool-instance", "runner", "event", {
        definitionId: 326,
      }),
    ];
    input.playerView.servers = [
      server("r1", [
        quotedFixtureIce({
          instanceId: "ap-ice",
          definitionId: syntheticCardDefinitionId("test-ap-ice"),
          title: "AP ICE",
          strength: 3,
          subtypes: ["ap"],
          subroutineType: "do_damage",
        }),
      ]),
    ];
    const target = {
      ...safeRuntimeRunTarget("run-remote", "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: true,
      score: 400,
      evidence: ["missing_coverage:breaker_ap"],
    };
    const decision = liveContext({
      deckCapabilitiesForInput: () => ({
        runner: {
          breakerInventory: [],
          searchAccess: {
            tools: [
              {
                cardId: 326,
                canSearchPrograms: true,
                canSearchBreakers: true,
                legalNow: true,
              },
            ],
          },
          economyBankTools: [],
        },
      }),
      evaluateRunnerRunTargets: () => [target],
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision.actionId).toBe("gain-credit");
    expect(decision.evidence).toContain("plan_priority_class:P6");
    expect(decision.actionId).not.toBe("search-ap-action");
  });
  it("uses cutover by default and preserves legacy comparison only as an explicit comparison mode [mode comparison]", () => {
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 1;

    resetResidentPlanPortfolioMemory();
    const cutover = liveContext().chooseSemanticRuntimeAction(input, {});
    const cutoverDebug = cutover.decisionDebug?.planFirstDecision?.turnPlanning;
    const stored = residentPlanPortfolioSnapshot(input);
    expect(cutover).toMatchObject({ actionId: credit.actionId });
    expect(cutover.decisionDebug?.planFirstDecision).toMatchObject({
      selectionAuthority: "turn_plan_commitment",
      turnPlanning: {
        mode: "cutover",
        commitment: {
          status: "active",
          rematerialization: {
            status: "executable",
            actionId: credit.actionId,
          },
        },
      },
    });
    expect(stored?.turnPlanCommitment?.status).toBe("active");
    expect(stored?.turnPlanExecutionLease).toMatchObject({
      commitmentId: stored?.turnPlanCommitment?.commitmentId,
      currentBinding: { actionId: credit.actionId },
    });

    const repeated = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(repeated.actionId).toBe(cutover.actionId);
    expect(
      repeated.decisionDebug?.planFirstDecision?.turnPlanning?.commitment,
    ).toEqual(cutoverDebug?.commitment);

    resetResidentPlanPortfolioMemory();
    const legacyComparison = liveContext().chooseSemanticRuntimeAction(input, {
      corpTurnPlannerMode: "legacy_compare",
    });
    expect(legacyComparison.decisionDebug?.planFirstDecision).toMatchObject({
      selectionAuthority: "resident_plan_instance",
      turnPlanning: {
        mode: "shadow",
        evidenceCodes: expect.arrayContaining([
          "corp_turn_planner_shadow_only",
          "shadow_result_never_controls_live_action",
        ]),
      },
    });
    expect(residentPlanPortfolioSnapshot(input)?.turnPlanCommitment).toBe(
      undefined,
    );
  });

  it("invalidates a persisted turn execution lease on restart and replans before acting", () => {
    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
      { source: "basic_action", payload: { gainCreditsAmount: 1 } },
    );
    const input = aiInput("corp", [credit]);
    input.playerView.own.credits = 0;
    input.playerView.own.clicks = 1;
    const deckSnapshotId = "turn-planner-restart-test";

    resetResidentPlanPortfolioMemory();
    liveContext().chooseSemanticRuntimeAction(input, {});
    const checkpoint = exportAiRuntimeCheckpoint(input, deckSnapshotId);
    expect(
      checkpoint.residentPlanPortfolio?.turnPlanExecutionLease,
    ).toBeDefined();

    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, checkpoint);
    const restored = residentPlanPortfolioSnapshot(input);
    expect(restored?.turnPlanCommitment).toMatchObject({
      status: "replanned",
      replanReason: "runtime_restarted",
    });
    expect(restored?.turnPlanExecutionLease).toBeUndefined();

    const replanned = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(replanned).toMatchObject({ actionId: credit.actionId });
    expect(
      replanned.decisionDebug?.planFirstDecision?.turnPlanning,
    ).toMatchObject({
      mode: "cutover",
      commitment: {
        status: "active",
        replanReason: "runtime_restarted",
        rematerialization: {
          status: "executable",
          actionId: credit.actionId,
        },
      },
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.turnPlanExecutionLease,
    ).toBeDefined();
  });
});

function recurringProgramSearchIntent() {
  return {
    primaryWinIntent: "runner.access_agendas",
    setupEngine: ["runner.search_breaker_setup"],
    engineLineIds: ["runner.engine.compatible_recurring_economy"],
    engineProviders: [
      {
        providerId: "runner.provider:283",
        cardId: 283,
        copies: 2,
        capabilities: ["runner.economy.recurring_breaker"],
        supportCapabilities: [],
        persistence: "persistent",
        additivity: "additive_to_compatible_demand",
        compatibleDemandIds: ["runner.demand.breaker_credit"],
        evidence: ["test_recurring_breaker_economy_provider"],
      },
    ],
  };
}

function shellTradersIntent(): RunnerStrategicIntentProfile {
  return {
    schemaVersion: "runner-strategic-intent-profile-v1",
    side: "runner",
    source: {
      deckStrategyProfile: "ai_internal_strategy_profile",
      deckCapabilities: "ai_internal",
      plannerEffect: "runtime_projection",
    },
    primaryWinIntent: "runner.steal_agendas_default",
    executionStyle: "runner.setup_first",
    setupEngine: ["runner.rig_first"],
    engineLineIds: ["runner.engine.delayed_install"],
    engineProviders: [
      {
        providerId: "runner.provider:388",
        cardId: 388,
        copies: 3,
        capabilities: ["runner.staging.delayed_install"],
        supportCapabilities: [],
        persistence: "persistent",
        additivity: "additive_by_trigger_cadence",
        compatibleDemandIds: [],
        evidence: ["test_shell_traders_provider"],
      },
    ],
    pressureVectors: [],
    riskProfile: [],
    rejectedIntents: [],
    confidence: "high",
    evidence: ["test_shell_traders_intent"],
  };
}

function fullNonNoisyBreakerRig() {
  return [
    visibleCard("corrosion-installed", "runner", "program", {
      definitionId: 141,
      subtypes: ["icebreaker", "fracter"],
    }),
    visibleCard("codecracker-installed", "runner", "program", {
      definitionId: 226,
      subtypes: ["icebreaker", "decoder"],
    }),
    visibleCard("loony-goon-installed", "runner", "program", {
      definitionId: 252,
      subtypes: ["icebreaker", "killer"],
    }),
  ];
}

function universalCoverageSearchCapabilities(includeUniversalAnswer: boolean) {
  const coverageState = (
    coverage:
      | "wall"
      | "code_gate"
      | "sentry"
      | "ap"
      | "trace"
      | "universal"
      | "subtype_limited"
      | "special",
    inDeckKnown: boolean,
  ) => ({
    coverage,
    inDeckKnown,
    inHand: false,
    installed: false,
    searchableNow: inDeckKnown,
    drawOnly: false,
    missing: !inDeckKnown,
    bestKnownCards: inDeckKnown ? [219] : [],
    blockers: [],
  });
  return {
    runner: {
      breakerInventory: includeUniversalAnswer
        ? [
            {
              cardId: 219,
              title: "Blink",
              coverage: ["universal"],
              risks: [],
              restrictions: [],
              quantityKnownInDeck: 3,
              locations: ["in_deck"],
              confidence: "high",
              evidence: ["test_universal_breaker_in_deck"],
            },
          ]
        : [],
      breakerCoverageMatrix: {
        wall: coverageState("wall", true),
        code_gate: coverageState("code_gate", true),
        sentry: coverageState("sentry", true),
        ap: coverageState("ap", false),
        trace: coverageState("trace", false),
        universal: coverageState("universal", includeUniversalAnswer),
        subtype_limited: coverageState(
          "subtype_limited",
          includeUniversalAnswer,
        ),
        special: coverageState("special", false),
      },
      searchAccess: {
        tools: [
          {
            cardId: 326,
            title: "Temple Microcode Outlet",
            status: "in_hand",
            canSearchPrograms: true,
            canSearchBreakers: true,
            legalNow: true,
            confidence: "high",
            evidence: ["test_temple_legal"],
          },
        ],
        canSearchProgramsNow: true,
        canSearchBreakersNow: true,
        evidence: ["test_temple_legal"],
      },
      economyBankTools: [],
    },
  };
}

describe("plan-bound approach-ICE information continuation", () => {
  it.each([
    {
      binding: "selected-origin",
      approachedIceKnown: false,
      rememberedIce: false,
    },
    {
      binding: "selected-origin",
      approachedIceKnown: true,
      rememberedIce: false,
    },
    {
      binding: "selected-origin",
      approachedIceKnown: false,
      rememberedIce: true,
    },
  ] as Array<{
    binding: "selected-origin" | "turn-plan-lease" | "continued-run-lease";
    approachedIceKnown: boolean;
    rememberedIce: boolean;
  }>)(
    "delegates Smarteye to expose-information and uses the exact ICE memory",
    ({ binding, approachedIceKnown, rememberedIce }) => {
      resetResidentPlanPortfolioMemory();
      const expose = legalAction(
        "rx.smarteye.expose",
        "runner",
        "trigger_ability",
        "Smarteye: Ice aufdecken",
        { credits: 0, clicks: 0 },
        {
          source: "runner_smarteye_1",
          visibility: "private_to_actor",
          payload: {
            cardId: "runner_smarteye_1",
            iceId: "corp_private_ice_1",
            approachedIceInstallation: "installed-position-v2:1",
            approachIceExposeDecision: "expose",
          },
        },
      );
      const decline = legalAction(
        "rx.smarteye.decline",
        "runner",
        "trigger_ability",
        "Smarteye: Nicht aufdecken",
        { credits: 0, clicks: 0 },
        {
          source: "runner_smarteye_1",
          visibility: "private_to_actor",
          payload: {
            cardId: "runner_smarteye_1",
            iceId: "corp_private_ice_1",
            approachedIceInstallation: "installed-position-v2:1",
            approachIceExposeDecision: "decline",
          },
        },
      );
      const input = aiInput("runner", [expose, decline]);
      input.playerView.stateVersion = 79;
      input.playerView.timingPoint = "run.approach_ice";
      for (const action of input.legalActions) {
        action.expiresAtStateVersion = 79;
        action.timingPoint = "run.approach_ice";
      }
      input.playerView.legalActions = input.legalActions;
      input.playerView.run = {
        runId: 79,
        attackedServerId: "r1",
        phase: "approach_ice",
        position: { kind: "ice", serverId: "r1", iceIndex: 1 },
        successful: false,
      };
      const outerIce = visibleCard("hidden_outer", "corp", "ice");
      const approachedIce = visibleCard(
        approachedIceKnown ? "corp_private_ice_1" : "hidden_approached",
        "corp",
        "ice",
      );
      approachedIce.known = approachedIceKnown;
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
        server("r1", [outerIce, approachedIce]),
      ];
      const sanitized = buildAiDecisionInputDto({
        side: input.side,
        playerView: input.playerView,
        eventTail: input.eventTail,
        legalActions: input.legalActions,
        difficulty: input.difficulty,
        variationKey: input.variationKey,
        decisionId: input.decisionId,
        actionNumber: input.actionNumber,
        profileId: input.profileId,
      });
      expect(sanitized.legalActions.map((action) => action.payload)).toEqual([
        expect.objectContaining({ approachIceExposeDecision: "expose" }),
        expect.objectContaining({ approachIceExposeDecision: "decline" }),
      ]);
      input.legalActions = sanitized.legalActions;
      input.playerView.legalActions = sanitized.legalActions;
      input.eventTail =
        binding === "turn-plan-lease"
          ? [
              {
                eventId: 80,
                type: "play_event",
                stateVersionBefore: 78,
                stateVersionAfter: 79,
                visibilityClass: "hidden_info_barrier",
                publicPayload: {
                  actor: "runner",
                  actionType: "play_event",
                },
              },
            ]
          : binding === "continued-run-lease"
            ? [
                {
                  eventId: 79,
                  type: "continue_run",
                  stateVersionBefore: 77,
                  stateVersionAfter: 78,
                  visibilityClass: "hidden_info_barrier",
                  publicPayload: {
                    actor: "runner",
                    actionType: "continue_run",
                  },
                },
                {
                  eventId: 80,
                  type: "decline_rez",
                  stateVersionBefore: 78,
                  stateVersionAfter: 79,
                  visibilityClass: "hidden_info_barrier",
                  publicPayload: {
                    actor: "corp",
                    actionType: "decline_rez",
                  },
                },
              ]
            : [];

      const priorInput = structuredClone(input);
      const priorStateVersion = binding === "continued-run-lease" ? 77 : 78;
      priorInput.playerView.stateVersion = priorStateVersion;
      priorInput.legalActions = [];
      priorInput.playerView.legalActions = [];
      const runPlanInstanceId = remoteContestPlanId;
      const executorInstanceId =
        binding === "continued-run-lease"
          ? planInstanceIdForProposal({ moduleId: "runner.convert_run_window", dedupeKey: "run:79" })
          : runPlanInstanceId;
      rememberResidentPlanPortfolio(priorInput, {
        schemaVersion: "resident-plan-portfolio-v2",
        side: "runner",
        stateVersion: priorStateVersion,
        rootForegroundInstanceId: runPlanInstanceId,
        executorInstanceId,
        instances: [
          ...(binding === "continued-run-lease"
            ? [
                {
                  ...choicePlanFixture(
                    "runner.contest_remote",
                    "remote:r1",
                    priorStateVersion,
                  ),
                  instanceId: runPlanInstanceId,
                  dedupeKey: "remote:r1",
                  moduleVersion: "1",
                  createdAtStateVersion: priorStateVersion,
                  updatedAtStateVersion: priorStateVersion,
                  side: "runner",
                  moduleId: "runner.contest_remote",
                  executionState: "idle",
                  target: { kind: "server", id: "r1" },
                  moduleState: {
                    kind: "remote_contest",
                    signal: {
                      contestId: "remote:r1",
                      serverId: "r1",
                      purpose: "information",
                      knownAgendaThreat: false,
                      reachable: true,
                      marginalValue: 100,
                      evidenceCode: "test_active_remote_information_run",
                      runActionAssessments: {},
                    },
                  },
                  openNeedIds: [],
                  evidenceRefs: [],
                  blockers: [],
                },
                {
                  instanceId: executorInstanceId,
                  dedupeKey: "run:79",
                  moduleVersion: "1",
                  createdAtStateVersion: priorStateVersion,
                  updatedAtStateVersion: priorStateVersion,
                  parentInstanceId: runPlanInstanceId,
                  side: "runner",
                  moduleId: "runner.convert_run_window",
                  executionState: "executor",
                  target: { kind: "server", id: "r1" },
                  moduleState: {
                    kind: "run_window",
                    signal: { serverId: "r1" },
                  },
                  openNeedIds: [],
                  evidenceRefs: [],
                  blockers: [],
                },
              ]
            : [
                {
                  ...choicePlanFixture(
                    "runner.contest_remote",
                    "remote:r1",
                    priorStateVersion,
                  ),
                  instanceId: runPlanInstanceId,
                  dedupeKey: "remote:r1",
                  moduleVersion: "1",
                  createdAtStateVersion: priorStateVersion,
                  updatedAtStateVersion: priorStateVersion,
                  side: "runner",
                  moduleId: "runner.contest_remote",
                  executionState: "executor",
                  target: { kind: "server", id: "r1" },
                  moduleState: {
                    kind: "remote_contest",
                    signal: {
                      contestId: "remote:r1",
                      serverId: "r1",
                      purpose: "information",
                      knownAgendaThreat: false,
                      reachable: true,
                      marginalValue: 100,
                      evidenceCode: "test_active_remote_information_run",
                      runActionAssessments: {},
                    },
                  },
                  openNeedIds: [],
                  evidenceRefs: [],
                  blockers: [],
                },
              ]),
        ],
        ...(rememberedIce
          ? {
              runnerExposeInformationMemory: [
                {
                  iceInstallation: "installed-position-v2:1",
                  serverId: "r1",
                  sourceCardInstanceId: "runner_smarteye_1",
                  selectedAtStateVersion: priorStateVersion - 1,
                },
              ],
            }
          : {}),
        ...(binding === "selected-origin"
          ? {
              selectedActionOrigin: {
                rootPlanInstanceId: runPlanInstanceId,
                executorInstanceId: runPlanInstanceId,
                selectedActionId: "rs.r1",
                selectedAtStateVersion: priorStateVersion,
                immediateChoicePolicy: "resolve_runner_run_start_order",
                continuedThroughStateVersion: priorStateVersion,
                sourceStepId: `${runPlanInstanceId}:contest`,
                sourceActionType: "start_run",
              },
            }
          : {
              ...committedRunFixture(
                priorInput,
                runPlanInstanceId,
                "runner.contest_remote",
                binding === "continued-run-lease"
                  ? "continue_run"
                  : "play_event",
                binding === "continued-run-lease" ? "r5" : "rh.inside-job.r1",
              ),
            }),
        completionHistory: [],
        transitions: [],
      } as never);

      expect(
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toMatchObject({
        actionId:
          approachedIceKnown || rememberedIce
            ? decline.actionId
            : expose.actionId,
        reasonCode: "plan_first.runner.expose_information",
        fallbackUsed: false,
        decisionDebug: {
          planKind: "runner.expose_information",
          planFirstDecision: {
            rootPlanInstanceId: runPlanInstanceId,
            leafExecutorInstanceId: exposeIcePlanId,
            executionOrigin: {
              rootPlanInstanceId: runPlanInstanceId,
              leafPlanInstanceId: exposeIcePlanId,
            },
          },
        },
      });
      const informationMemory =
        residentPlanPortfolioSnapshot(input)?.runnerExposeInformationMemory;
      if (!approachedIceKnown && !rememberedIce) {
        expect(informationMemory).toEqual([
          {
            iceInstallation: "installed-position-v2:1",
            serverId: "r1",
            sourceCardInstanceId: "runner_smarteye_1",
            selectedAtStateVersion: 79,
          },
        ]);
      } else if (rememberedIce) {
        expect(informationMemory?.[0]).toMatchObject({
          iceInstallation: "installed-position-v2:1",
          selectedAtStateVersion: priorStateVersion - 1,
        });
      } else {
        expect(informationMemory).toBeUndefined();
      }
    },
  );
});

describe("plan-bound Corp delayed-success continuation", () => {
  it.each([
    "resident",
    "active",
    "resident_remote",
    "reactive",
    "reactive_event",
    "post_turn_discard",
  ] as const)(
    "keeps Dr. Dreff on the %s defense owner across the opponent run",
    (planOrigin) => {
      resetResidentPlanPortfolioMemory();
      const attackedServerId = planOrigin === "resident_remote" ? "r1" : "hq";
      const choiceId = "p3_54_delayed_success_202";
      const resolveChoice = legalAction(
        "cn",
        "corp",
        "resolve_choice",
        "Dr. Dreff: Successful Run verzögern?",
        { credits: 0, clicks: 0 },
        { source: "game_rule", visibility: "private_to_actor" },
      );
      resolveChoice.timingPoint = "run.movement_rez_window";
      resolveChoice.expiresAtStateVersion = 202;
      resolveChoice.choiceRequirements = [
        {
          choiceId,
          minSelections: 1,
          maxSelections: 1,
          optionIds: ["decline", "ice_banpei"],
        },
      ];
      const input = aiInput("corp", [resolveChoice]);
      input.playerView.stateVersion = 202;
      input.playerView.turnSerial = 19;
      input.playerView.timingPoint = "run.movement_rez_window";
      input.legalActions[0]!.expiresAtStateVersion = 202;
      input.legalActions[0]!.timingPoint = "run.movement_rez_window";
      input.playerView.legalActions = input.legalActions;
      input.playerView.own.credits = 5;
      input.playerView.own.gripOrHq = [
        visibleCard("banpei", "corp", "ice", {
          definitionId: 435,
          title: "Banpei",
        }),
      ];
      input.playerView.run = {
        runId:
          planOrigin === "reactive"
            ? 200
            : planOrigin === "resident_remote" ||
                planOrigin === "post_turn_discard"
              ? 199
              : 198,
        attackedServerId,
        phase: "movement",
        position: { kind: "server", serverId: attackedServerId },
        successful: true,
      };
      const dreffRoot = [
        visibleCard("dr-dreff", "corp", "upgrade", {
          definitionId: 570,
          title: "Dr. Dreff",
          rezzed: true,
        }),
      ];
      input.playerView.servers = [
        server("hq", [], attackedServerId === "hq" ? dreffRoot : []),
        server("rd"),
        server("archives"),
        ...(attackedServerId === "r1" ? [server("r1", [], dreffRoot)] : []),
      ];
      input.playerView.pendingChoice = {
        choiceId,
        side: "corp",
        sourceCardInstanceId: "dr-dreff",
        sourceCardDefinitionId: 570,
        source: `p3_54.delayed_success:dr-dreff:temporary_hq_ice_encounter_after_successful_run:${attackedServerId}:202`,
        prompt: "Dr. Dreff: Successful Run verzögern?",
        kind: "select_option",
        options: [
          { id: "decline", label: "Nicht nutzen", value: "decline" },
          {
            id: "ice_banpei",
            label: "Banpei",
            value: "banpei",
            metadata: {
              creditCost: 2,
              temporaryEncounterSubroutineTypes: [
                "trash_installed_program",
                "end_the_run",
              ],
              temporaryEncounterHasAdditionalMechanics: false,
            },
          },
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 202,
        visibility: "hidden_info_barrier",
      };
      const event = (
        eventLabel: string,
        type: PublicGameEvent["type"],
        stateVersionBefore: number,
        stateVersionAfter: number,
        actor: "runner" | "corp",
        payload: Record<string, unknown> = {},
      ): PublicGameEvent => ({
        eventId: stateVersionAfter + 1,
        type,
        stateVersionBefore,
        stateVersionAfter,
        visibilityClass: "private_to_side",
        publicPayload: { actor, actionType: type, ...payload },
      });
      input.eventTail =
        planOrigin === "resident_remote"
          ? [
              event("evt-end-corp-turn", "end_turn", 196, 197, "corp"),
              event(
                "evt-runner-pre-run-ability",
                "activated_card_ability",
                197,
                198,
                "runner",
              ),
              event("evt-start-remote-run", "start_run", 198, 199, "runner", {
                serverId: attackedServerId,
              }),
              event("evt-decline-remote-rez", "decline_rez", 199, 200, "corp"),
              event(
                "evt-continue-remote-1",
                "continue_run",
                200,
                201,
                "runner",
              ),
              event(
                "evt-continue-remote-2",
                "continue_run",
                201,
                202,
                "runner",
              ),
            ]
          : planOrigin === "post_turn_discard"
            ? [
                event("evt-end-corp-turn", "end_turn", 196, 197, "corp"),
                event(
                  "evt-corp-discard-choice",
                  "resolve_choice",
                  197,
                  198,
                  "corp",
                ),
                event("evt-start-hq-run", "start_run", 198, 199, "runner", {
                  serverId: "hq",
                }),
                event(
                  "evt-break-hq-ice",
                  "break_subroutine",
                  199,
                  200,
                  "runner",
                ),
                event("evt-decline-hq-rez", "decline_rez", 200, 201, "corp"),
                event("evt-continue-hq", "continue_run", 201, 202, "runner"),
              ]
            : planOrigin === "reactive"
              ? [
                  event("evt-end-corp-turn", "end_turn", 196, 197, "corp"),
                  event(
                    "evt-runner-credit-1",
                    "gain_credit",
                    197,
                    198,
                    "runner",
                  ),
                  event(
                    "evt-runner-credit-2",
                    "gain_credit",
                    198,
                    199,
                    "runner",
                  ),
                  event("evt-start-hq-run", "start_run", 199, 200, "runner", {
                    serverId: "hq",
                  }),
                  event(
                    "evt-break-hq-ice",
                    "break_subroutine",
                    200,
                    201,
                    "runner",
                  ),
                  event("evt-continue-hq", "continue_run", 201, 202, "runner"),
                ]
              : planOrigin === "reactive_event"
                ? [
                    event("evt-end-corp-turn", "end_turn", 196, 197, "corp"),
                    event(
                      "evt-play-run-event",
                      "play_event",
                      197,
                      198,
                      "runner",
                    ),
                    event(
                      "evt-decline-hq-rez",
                      "decline_rez",
                      198,
                      199,
                      "corp",
                    ),
                    event(
                      "evt-continue-hq-1",
                      "continue_run",
                      199,
                      200,
                      "runner",
                    ),
                    event(
                      "evt-pump-breaker",
                      "pump_breaker",
                      200,
                      201,
                      "runner",
                    ),
                    event(
                      "evt-break-hq-ice",
                      "break_subroutine",
                      201,
                      202,
                      "runner",
                    ),
                  ]
                : [
                    event("evt-end-corp-turn", "end_turn", 196, 197, "corp"),
                    event("evt-start-hq-run", "start_run", 197, 198, "runner", {
                      serverId: "hq",
                    }),
                    event(
                      "evt-decline-hq-rez",
                      "decline_rez",
                      198,
                      199,
                      "corp",
                    ),
                    event(
                      "evt-continue-hq-1",
                      "continue_run",
                      199,
                      200,
                      "runner",
                    ),
                    event(
                      "evt-continue-hq-2",
                      "continue_run",
                      200,
                      201,
                      "runner",
                    ),
                    event(
                      "evt-continue-hq-3",
                      "continue_run",
                      201,
                      202,
                      "runner",
                    ),
                  ];

      const priorInput = structuredClone(input);
      const priorStateVersion =
        planOrigin === "active"
          ? 201
          : planOrigin === "post_turn_discard"
            ? 197
            : 196;
      priorInput.playerView.stateVersion = priorStateVersion;
      delete priorInput.playerView.pendingChoice;
      const defensePlanInstanceId = serverDefensePlanId;
      const completionPlanInstanceId = planInstanceIdForProposal({ moduleId: "corp.complete_turn", dedupeKey: "standard-turn-completion" });
      const handPlanInstanceId = planInstanceIdForProposal({ moduleId: "corp.hand_and_agenda_management", dedupeKey: "discard-window:test" });
      if (planOrigin === "reactive" || planOrigin === "reactive_event") {
        const endTurn = legalAction(
          "c9",
          "corp",
          "end_turn",
          "Zug beenden",
          { credits: 0, clicks: 0 },
          { source: "game_rule" },
        );
        endTurn.expiresAtStateVersion = priorStateVersion;
        endTurn.timingPoint = "corp_action.main";
        priorInput.playerView.timingPoint = "corp_action.main";
        priorInput.playerView.own.clicks = 0;
        delete priorInput.playerView.run;
        priorInput.eventTail = [];
        priorInput.legalActions = [endTurn];
        priorInput.playerView.legalActions = priorInput.legalActions;
        expect(
          liveContext().chooseSemanticRuntimeAction(priorInput, {}),
        ).toMatchObject({
          actionId: endTurn.actionId,
          reasonCode: "plan_first.corp.complete_turn",
        });
        expect(
          residentPlanPortfolioSnapshot(priorInput)?.instances.find(
            (instance) => instance.instanceId === defensePlanInstanceId,
          ),
        ).toMatchObject({
          moduleId: "corp.defend_servers",
          executionState: "idle",
          moduleState: {
            kind: "defense",
            signals: expect.arrayContaining([
              expect.objectContaining({
                evidenceCode:
                  "corp_resident_delayed_success_defense_source_rezzed_on_attacked_server",
              }),
            ]),
          },
        });
      } else {
        priorInput.legalActions = [];
        priorInput.playerView.legalActions = [];
        rememberResidentPlanPortfolio(priorInput, {
          schemaVersion: "resident-plan-portfolio-v2",
          side: "corp",
          stateVersion: priorStateVersion,
          rootForegroundInstanceId:
            planOrigin === "active"
              ? defensePlanInstanceId
              : planOrigin === "post_turn_discard"
                ? handPlanInstanceId
                : completionPlanInstanceId,
          executorInstanceId:
            planOrigin === "active"
              ? defensePlanInstanceId
              : planOrigin === "post_turn_discard"
                ? handPlanInstanceId
                : completionPlanInstanceId,
          instances:
            planOrigin === "active"
              ? [
                  {
                    ...choicePlanFixture(
                      "corp.defend_servers",
                      "server-defense-portfolio",
                      priorStateVersion,
                    ),
                    instanceId: defensePlanInstanceId,
                    side: "corp",
                    moduleId: "corp.defend_servers",
                    executionState: "executor",
                    moduleState: {
                      kind: "defense",
                      signals: [{ serverId: attackedServerId }],
                      hqHoldCadence: { turnKey: "corp:19" },
                    },
                    evidenceRefs: [],
                    blockers: [],
                  },
                ]
              : planOrigin === "post_turn_discard"
                ? [
                    {
                      ...choicePlanFixture(
                        "corp.hand_and_agenda_management",
                        "discard-window:test",
                        priorStateVersion,
                      ),
                      instanceId: handPlanInstanceId,
                      side: "corp",
                      moduleId: "corp.hand_and_agenda_management",
                      executionState: "executor",
                      moduleState: { kind: "hand" },
                      evidenceRefs: [],
                      blockers: [],
                    },
                    {
                      ...choicePlanFixture(
                        "corp.defend_servers",
                        "server-defense-portfolio",
                        priorStateVersion,
                      ),
                      instanceId: defensePlanInstanceId,
                      side: "corp",
                      moduleId: "corp.defend_servers",
                      executionState: "idle",
                      moduleState: { kind: "defense", signals: [] },
                      evidenceRefs: [],
                      blockers: [],
                    },
                  ]
                : [
                    {
                      ...choicePlanFixture(
                        "corp.complete_turn",
                        "standard-turn-completion",
                        priorStateVersion,
                      ),
                      instanceId: completionPlanInstanceId,
                      side: "corp",
                      moduleId: "corp.complete_turn",
                      executionState: "executor",
                      moduleState: { kind: "turn_completion" },
                      evidenceRefs: [],
                      blockers: [],
                    },
                    {
                      ...choicePlanFixture(
                        "corp.defend_servers",
                        "server-defense-portfolio",
                        priorStateVersion,
                      ),
                      instanceId: defensePlanInstanceId,
                      side: "corp",
                      moduleId: "corp.defend_servers",
                      executionState: "idle",
                      moduleState: { kind: "defense", signals: [] },
                      evidenceRefs: [],
                      blockers: [],
                    },
                  ],
          completionHistory: [],
          transitions: [],
        } as never);
      }

      const delayedSuccessDecision = liveContext({
        selectedChoicesForDecision: (
          decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
          selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
          portfolio: Parameters<typeof selectedChoicesForDecision>[3],
        ) =>
          selectedChoicesForDecision(
            decisionInput,
            selectedAction,
            {
              evaluateCorpOpeningHand: () => ({ decision: "keep" }),
              evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
              discardKeepScore: () => ({ total: 0 }),
              selectedRunnerProgramInstallTrashOptionIds: () => [],
              selectedRunnerForcedProgramTrashOptionIds: () => [],
              selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
              extractAiFeatures: () => ({
                credits: 0,
                memoryRemaining: 4,
                hasInstalledNonNoisyIcebreaker: false,
                rigRoles: new Set(),
                rigDefinitionIds: new Set(),
              }),
              rolesForCardId: () => [],
              effectsForCardId: () => [],
            },
            portfolio,
          ),
      }).chooseSemanticRuntimeAction(input, {});
      expect(delayedSuccessDecision).toMatchObject({
        actionId: resolveChoice.actionId,
        reasonCode: "plan_first.corp.defend_servers",
        fallbackUsed: false,
        selectedChoices: {
          choiceId,
          selectedOptionIds: ["ice_banpei"],
        },
        decisionDebug: {
          planKind: "corp.defend_servers",
          planFirstDecision: {
            rootPlanInstanceId: defensePlanInstanceId,
            leafExecutorInstanceId: defensePlanInstanceId,
            executionOrigin: {
              rootPlanInstanceId: defensePlanInstanceId,
              leafPlanInstanceId: defensePlanInstanceId,
            },
          },
        },
      });
    },
  );
});

describe("plan-bound broken-ICE virus-counter continuation", () => {
  it("keeps the action and executor fixed while the run plan binds the strongest ICE", () => {
    resetResidentPlanPortfolioMemory();
    const choiceId = "broken_ice_virus_counter_371";
    const weakerOptionId = "source_pattel_1_target_outer_ice";
    const strongerOptionId = "source_pattel_1_target_inner_ice";
    const resolveChoice = legalAction(
      "rn",
      "runner",
      "resolve_choice",
      "Pattel-Counter platzieren",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    resolveChoice.expiresAtStateVersion = 371;
    resolveChoice.timingPoint = "game.checkpoint";
    resolveChoice.choiceRequirements = [
      {
        choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: [weakerOptionId, strongerOptionId],
      },
    ];
    const input = aiInput("runner", [resolveChoice]);
    input.legalActions[0]!.expiresAtStateVersion = 371;
    input.legalActions[0]!.timingPoint = "game.checkpoint";
    input.playerView.legalActions = input.legalActions;
    input.playerView.stateVersion = 371;
    input.playerView.timingPoint = "game.checkpoint";
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [
        quotedFixtureIce({
          instanceId: "outer_ice",
          definitionId: syntheticCardDefinitionId("outer_ice_def"),
          title: "Outer ICE",
          strength: 2,
          subtypes: ["barrier"],
        }),
        quotedFixtureIce({
          instanceId: "inner_ice",
          definitionId: syntheticCardDefinitionId("inner_ice_def"),
          title: "Inner ICE",
          strength: 5,
          subtypes: ["sentry"],
        }),
      ]),
    ];
    input.playerView.pendingChoice = {
      choiceId,
      side: "runner",
      source: "broken_ice.virus_counter:371",
      prompt: "Für jede Pattel's-Virus-Quelle ein gebrochenes ICE wählen.",
      kind: "select_option",
      options: [
        {
          id: weakerOptionId,
          label: "Outer ICE",
          value: "outer_ice",
          metadata: {
            sourceCardInstanceId: "pattel_1",
            targetCardInstanceId: "outer_ice",
          },
        },
        {
          id: strongerOptionId,
          label: "Inner ICE",
          value: "inner_ice",
          metadata: {
            sourceCardInstanceId: "pattel_1",
            targetCardInstanceId: "inner_ice",
          },
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 371,
      visibility: "public",
    };
    const priorInput = structuredClone(input);
    priorInput.playerView.stateVersion = 370;
    delete priorInput.playerView.pendingChoice;
    priorInput.legalActions = [];
    priorInput.playerView.legalActions = [];
    const rootPlanInstanceId = choiceRemotePlanId;
    const executorInstanceId = planInstanceIdForProposal({ moduleId: "runner.convert_run_window", dedupeKey: "run:42" });
    rememberResidentPlanPortfolio(priorInput, {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: 370,
      rootForegroundInstanceId: rootPlanInstanceId,
      executorInstanceId,
      turnPlanCommitment: committedRunFixture(
        priorInput,
        rootPlanInstanceId,
        "runner.contest_remote",
        "start_run",
        "rs.r1",
      ).turnPlanCommitment,
      instances: [
        {
          ...choicePlanFixture("runner.contest_remote", "r1", 370),
          instanceId: rootPlanInstanceId,
          side: "runner",
          moduleId: "runner.contest_remote",
          executionState: "preempted",
          moduleState: {
            kind: "remote_contest",
            signal: { serverId: "r1" },
          },
        },
        {
          ...choicePlanFixture("runner.convert_run_window", "run:42", 370),
          instanceId: executorInstanceId,
          parentInstanceId: rootPlanInstanceId,
          side: "runner",
          moduleId: "runner.convert_run_window",
          executionState: "executor",
          moduleState: {
            kind: "run_window",
            signal: { serverId: "r1" },
          },
        },
      ],
      completionHistory: [],
      transitions: [],
    } as never);

    const decision = liveContext({
      selectedChoicesForDecision: (
        decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
        selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
        portfolio: Parameters<typeof selectedChoicesForDecision>[3],
      ) =>
        selectedChoicesForDecision(
          decisionInput,
          selectedAction,
          {
            evaluateCorpOpeningHand: () => ({ decision: "keep" }),
            evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
            discardKeepScore: () => ({ total: 0 }),
            selectedRunnerProgramInstallTrashOptionIds: () => [],
            selectedRunnerForcedProgramTrashOptionIds: () => [],
            selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
            extractAiFeatures: () => ({
              credits: 0,
              memoryRemaining: 4,
              hasInstalledNonNoisyIcebreaker: false,
              rigRoles: new Set(),
              rigDefinitionIds: new Set(),
            }),
            rolesForCardId: () => [],
            effectsForCardId: () => [],
          },
          portfolio,
        ),
    }).chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: resolveChoice.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      selectedChoices: {
        choiceId,
        selectedOptionIds: [strongerOptionId],
      },
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId,
          leafExecutorInstanceId: executorInstanceId,
          executionOrigin: {
            rootPlanInstanceId,
            leafPlanInstanceId: executorInstanceId,
          },
        },
      },
    });
  });
});

describe("plan-bound Trace Base-Link continuation", () => {
  it("keeps the exact resolve-choice action inside the resident run executor", () => {
    resetResidentPlanPortfolioMemory();
    const resolveChoice = legalAction(
      "rn",
      "runner",
      "resolve_choice",
      "Base-Link-Karte fuer Trace nutzen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    resolveChoice.choiceRequirements = [
      {
        choiceId: "1.base_link.70",
        minSelections: 1,
        maxSelections: 1,
        optionIds: ["pass", "trace_base_link_baedeker"],
      },
    ];
    const input = aiInput("runner", [resolveChoice]);
    resolveChoice.expiresAtStateVersion = 70;
    resolveChoice.timingPoint = "run.encounter_ice";
    input.playerView.stateVersion = 70;
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.run = {
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      successful: false,
    };
    input.playerView.trace = {
      traceId: 1,
      sourceDefinitionId: 463,
      profile: "modern_open",
      phase: "base_link",
      printedTrace: 5,
      effectiveTraceLimit: 5,
      bidsRevealed: true,
      corpBidCommitted: true,
      runnerBidCommitted: false,
      visibleOpponentBidCapacity: 4,
      corpBid: 0,
      corpStrength: 5,
      runnerLink: 0,
    };
    input.playerView.own.credits = 3;
    input.playerView.own.rig = [
      visibleCard("baedeker", "runner", "program", {
        definitionId: 215,
        title: "Baedeker's Net Map",
        baseLink: 1,
      }),
    ];
    input.playerView.own.runnerTraceSupportQuote = {
      traceCreditPool: 0,
      traceCreditSources: [],
      baseLinkOptions: [
        { baseLink: 0, activationCost: 0, safeForAccess: true },
        {
          baseLink: 1,
          activationCost: 0,
          safeForAccess: true,
          sourceDefinitionId: 215,
          sourceTitle: "Baedeker's Net Map",
        },
      ],
      postBidLinkOptions: [],
      traceSuccessCancelOptions: [],
    };
    input.playerView.pendingChoice = {
      choiceId: "1.base_link.70",
      side: "runner",
      source: "trace_base_link:1",
      prompt: "Base-Link-Karte fuer Trace nutzen",
      kind: "select_option",
      options: [
        { id: "pass", label: "Keine Base-Link-Karte nutzen" },
        {
          id: "trace_base_link_baedeker",
          label: "Baedeker's Net Map: Base Link 1",
          value: "baedeker",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 70,
      visibility: "public",
    };
    const priorInput = structuredClone(input);
    priorInput.playerView.stateVersion = 69;
    delete priorInput.playerView.pendingChoice;
    priorInput.legalActions = [];
    priorInput.playerView.legalActions = [];
    const runPlanInstanceId = choiceRemotePlanId;
    rememberResidentPlanPortfolio(priorInput, {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: 69,
      rootForegroundInstanceId: runPlanInstanceId,
      executorInstanceId: runPlanInstanceId,
      instances: [
        {
          ...choicePlanFixture("runner.contest_remote", "r1", 69),
          instanceId: runPlanInstanceId,
          side: "runner",
          moduleId: "runner.contest_remote",
          executionState: "executor",
          target: { kind: "server", id: "r1" },
          moduleState: {
            kind: "remote_contest",
            signal: { serverId: "r1" },
          },
        },
      ],
      completionHistory: [],
      transitions: [],
    } as never);

    expect(
      liveContext({
        selectedChoicesForDecision: (
          decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
          selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
          portfolio: Parameters<typeof selectedChoicesForDecision>[3],
        ) =>
          selectedChoicesForDecision(
            decisionInput,
            selectedAction,
            {
              evaluateCorpOpeningHand: () => ({ decision: "keep" }),
              evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
              discardKeepScore: () => ({ total: 0 }),
              selectedRunnerProgramInstallTrashOptionIds: () => [],
              selectedRunnerForcedProgramTrashOptionIds: () => [],
              selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
              extractAiFeatures: () => ({
                credits: 0,
                memoryRemaining: 4,
                hasInstalledNonNoisyIcebreaker: false,
                rigRoles: new Set(),
                rigDefinitionIds: new Set(),
              }),
              rolesForCardId: () => [],
              effectsForCardId: () => [],
            },
            portfolio,
          ),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: resolveChoice.actionId,
      reasonCode: "plan_first.runner.contest_remote",
      selectedChoices: {
        choiceId: "1.base_link.70",
        selectedOptionIds: ["trace_base_link_baedeker"],
      },
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          leafExecutorInstanceId: runPlanInstanceId,
          executionOrigin: {
            leafPlanInstanceId: runPlanInstanceId,
          },
        },
      },
    });
  });
});

describe("plan-bound Trace success-cancel continuation", () => {
  it("keeps the exact success-cancel choice inside the resident run executor", () => {
    resetResidentPlanPortfolioMemory();
    const resolveChoice = legalAction(
      "rn",
      "runner",
      "resolve_choice",
      "Trace-Erfolgseffekt canceln",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    resolveChoice.choiceRequirements = [
      {
        choiceId: "1.success_cancel.71",
        minSelections: 1,
        maxSelections: 1,
        optionIds: ["pass", "trace_success_cancel_back_door"],
      },
    ];
    const input = aiInput("runner", [resolveChoice]);
    resolveChoice.expiresAtStateVersion = 71;
    resolveChoice.timingPoint = "run.encounter_ice";
    input.playerView.stateVersion = 71;
    input.playerView.timingPoint = "run.encounter_ice";
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    input.playerView.trace = {
      traceId: 1,
      sourceDefinitionId: 448,
      profile: "modern_open",
      phase: "trace_success_cancel",
      printedTrace: 5,
      effectiveTraceLimit: 5,
      bidsRevealed: true,
      corpBidCommitted: true,
      runnerBidCommitted: true,
      visibleOpponentBidCapacity: 6,
      corpBid: 0,
      corpStrength: 5,
      runnerLink: 0,
      runnerBid: 0,
      runnerStrength: 0,
      postRevealLinkBonus: 0,
    };
    input.playerView.own.credits = 3;
    input.playerView.own.rig = [
      visibleCard("back-door", "runner", "resource", {
        definitionId: 187,
        title: "Back Door to Netwatch",
      }),
    ];
    input.playerView.own.runnerTraceSupportQuote = {
      traceCreditPool: 0,
      traceCreditSources: [],
      baseLinkOptions: [
        { baseLink: 0, activationCost: 0, safeForAccess: true },
      ],
      postBidLinkOptions: [],
      traceSuccessCancelOptions: [
        {
          sourceCardInstanceId: "back-door",
          sourceDefinitionId: 187,
          sourceTitle: "Back Door to Netwatch",
          activationCost: 3,
          tapSource: false,
          trashSource: true,
        },
      ],
    };
    input.playerView.pendingChoice = {
      choiceId: "1.success_cancel.71",
      side: "runner",
      source: "trace_success_cancel:1",
      prompt: "Trace-Erfolgseffekt canceln",
      kind: "select_option",
      options: [
        { id: "pass", label: "Trace-Effekt nicht canceln" },
        {
          id: "trace_success_cancel_back_door",
          label: "Back Door to Netwatch: Trace-Effekt canceln",
          value: "back-door",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 71,
      visibility: "hidden_info_barrier",
    };
    const priorInput = structuredClone(input);
    priorInput.playerView.stateVersion = 70;
    delete priorInput.playerView.pendingChoice;
    priorInput.legalActions = [];
    priorInput.playerView.legalActions = [];
    const runPlanInstanceId = planInstanceIdForProposal({ moduleId: "runner.pressure_central", dedupeKey: "rd" });
    rememberResidentPlanPortfolio(priorInput, {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: 70,
      rootForegroundInstanceId: runPlanInstanceId,
      executorInstanceId: runPlanInstanceId,
      instances: [
        {
          ...choicePlanFixture("runner.pressure_central", "rd", 70),
          instanceId: runPlanInstanceId,
          side: "runner",
          moduleId: "runner.pressure_central",
          executionState: "executor",
          target: { kind: "server", id: "rd" },
          moduleState: {
            kind: "central_pressure",
            signal: { serverId: "rd" },
          },
        },
      ],
      completionHistory: [],
      transitions: [],
    } as never);

    expect(
      liveContext({
        selectedChoicesForDecision: (
          decisionInput: Parameters<typeof selectedChoicesForDecision>[0],
          selectedAction: Parameters<typeof selectedChoicesForDecision>[1],
          portfolio: Parameters<typeof selectedChoicesForDecision>[3],
        ) =>
          selectedChoicesForDecision(
            decisionInput,
            selectedAction,
            {
              evaluateCorpOpeningHand: () => ({ decision: "keep" }),
              evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
              discardKeepScore: () => ({ total: 0 }),
              selectedRunnerProgramInstallTrashOptionIds: () => [],
              selectedRunnerForcedProgramTrashOptionIds: () => [],
              selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
              extractAiFeatures: () => ({
                credits: 0,
                memoryRemaining: 4,
                hasInstalledNonNoisyIcebreaker: false,
                rigRoles: new Set(),
                rigDefinitionIds: new Set(),
              }),
              rolesForCardId: () => [],
              effectsForCardId: () => [],
            },
            portfolio,
          ),
      }).chooseSemanticRuntimeAction(input, {}),
    ).toMatchObject({
      actionId: resolveChoice.actionId,
      reasonCode: "plan_first.runner.pressure_central",
      selectedChoices: {
        choiceId: "1.success_cancel.71",
        selectedOptionIds: ["trace_success_cancel_back_door"],
      },
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: runPlanInstanceId,
          leafExecutorInstanceId: runPlanInstanceId,
          executionOrigin: {
            rootPlanInstanceId: runPlanInstanceId,
            leafPlanInstanceId: runPlanInstanceId,
          },
        },
      },
    });
  });
});

describe("match_f291a822af543d48 Corp Ambush continuation", () => {
  it("keeps the resident Vacant Soulkiller plan as owner after a new-remote install", () => {
    resetResidentPlanPortfolioMemory();
    const source = visibleCard("c3g5", "corp", "asset", {
      definitionId: 558,
      title: "Vacant Soulkiller",
      advancementCounters: 0,
    });
    const support = visibleCard("cqt", "corp", "upgrade", {
      definitionId: 120,
      title: "Lesley Major",
    });
    const virusTestSite = visibleCard("c3gm", "corp", "asset", {
      definitionId: 560,
      title: "Virus Test Site",
      advancementCounters: 0,
    });
    const vaporOps = visibleCard("c3ge", "corp", "asset", {
      definitionId: 559,
      title: "Vapor Ops",
      advancementCounters: 0,
    });
    // The existing remotes persist through the install. This unmodified
    // board has a fixed two-credit rez price for the new asset.
    const rezCredits = planningCardFactsByDefinitionId(558)!.rezCost;
    expect(rezCredits).toBe(2);
    const install = legalAction(
      `cc.${source.instanceId}.new_remote.${source.instanceId}`,
      "corp",
      "install_card",
      "Install Vacant Soulkiller in a new remote",
      { credits: 0, clicks: 1 },
      {
        source: source.instanceId,
        payload: {
          cardId: source.instanceId,
          serverId: "new_remote",
          postInstallRezQuoteCardId: source.instanceId,
          postInstallRezQuoteTargetServerId: "new_remote",
          postInstallRezQuoteProjectedServerId: "r3",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCostKind: "fixed",
          postInstallRezQuoteBaseCredits: rezCredits!,
          postInstallRezQuoteFinalCredits: rezCredits!,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
          placement: "root",
        },
      },
    );
    const first = aiInput("corp", [install]);
    first.playerView.own.credits = 10;
    first.playerView.own.clicks = 2;
    first.playerView.own.gripOrHq = [source, support];
    first.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [virusTestSite]),
      server("r2", [], [vaporOps]),
    ];
    (first as AiDecisionInputWithDeckCapabilities).ownCorpStrategicIntent = {
      schemaVersion: "corp-strategic-intent-profile-v1",
      side: "corp",
      source: {
        deckStrategyProfile: "ai_internal_strategy_profile",
        deckCapabilities: "ai_internal",
        strategicIntentState: "strategic_intent_state_v1",
        plannerEffect: "runtime_projection",
      },
      primaryWinIntent: "corp.punish_runner",
      scorePlan: [],
      defensePlan: [],
      economyPlan: [],
      enginePlan: [],
      punishPlan: ["corp.ambush_bluff"],
      riskProfile: [],
      rejectedIntents: [],
      confidence: "high",
      evidence: ["match_f291_corp_ambush_strategy_active"],
    } satisfies CorpStrategicIntentProfile;
    const context = liveContext();

    expect(context.chooseSemanticRuntimeAction(first, {})).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
    const installedPortfolio = residentPlanPortfolioSnapshot(first);
    expect(installedPortfolio).toMatchObject({
      rootForegroundInstanceId: planReferenceMatching(
        installedPortfolio?.instances,
        "corp.ambush_and_bluff",
      ),
      executorInstanceId: planReferenceMatching(
        installedPortfolio?.instances,
        "corp.ambush_and_bluff",
      ),
      turnPlanExecutionLease: {
        currentBinding: { actionId: install.actionId },
      },
    });

    const advance = legalAction(
      `c2.${source.instanceId}.${source.instanceId}`,
      "corp",
      "advance_card",
      "Advance Vacant Soulkiller",
      { credits: 1, clicks: 1 },
      {
        source: source.instanceId,
        payload: { cardId: source.instanceId },
      },
    );
    const installSupport = legalAction(
      `cc.${support.instanceId}.r3.${support.instanceId}`,
      "corp",
      "install_card",
      "Install Lesley Major in Remote 3",
      { credits: 0, clicks: 1 },
      {
        source: support.instanceId,
        payload: {
          cardId: support.instanceId,
          serverId: "r3",
          placement: "root",
        },
      },
    );
    const advanceVirusTestSite = legalAction(
      `c2.${virusTestSite.instanceId}.${virusTestSite.instanceId}`,
      "corp",
      "advance_card",
      "Advance Virus Test Site",
      { credits: 1, clicks: 1 },
      {
        source: virusTestSite.instanceId,
        payload: { cardId: virusTestSite.instanceId },
      },
    );
    const advanceVaporOps = legalAction(
      `c2.${vaporOps.instanceId}.${vaporOps.instanceId}`,
      "corp",
      "advance_card",
      "Advance Vapor Ops",
      { credits: 1, clicks: 1 },
      {
        source: vaporOps.instanceId,
        payload: { cardId: vaporOps.instanceId },
      },
    );
    const second = structuredClone(first);
    second.playerView.stateVersion = 2;
    second.actionNumber = 2;
    second.playerView.own.clicks = 1;
    second.playerView.own.gripOrHq = [support];
    second.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [virusTestSite]),
      server("r2", [], [vaporOps]),
      server("r3", [], [source]),
    ];
    for (const action of [
      advance,
      advanceVirusTestSite,
      advanceVaporOps,
      installSupport,
    ]) {
      action.expiresAtStateVersion = 2;
    }
    second.legalActions = [
      advanceVirusTestSite,
      advanceVaporOps,
      advance,
      installSupport,
    ];
    second.playerView.legalActions = second.legalActions;
    Object.assign(second, {
      planningStateIdentity: buildPlanningStateIdentity(second),
    });

    // The completed new-remote setup leaf installed the source. The module's
    // current support phase now executes under that same resident Ambush root.
    expect(context.chooseSemanticRuntimeAction(second, {})).toMatchObject({
      actionId: installSupport.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: installedPortfolio?.rootForegroundInstanceId,
          leafExecutorInstanceId: installedPortfolio?.rootForegroundInstanceId,
          route: {
            actionId: installSupport.actionId,
            stateVersion: 2,
            planInstanceId: installedPortfolio?.rootForegroundInstanceId,
          },
        },
      },
    });
  });
});

function bindAuthoredFixedInstallRunQuotes(
  input: AiDecisionInput,
  authoredDefinitionIds: readonly number[] = [449],
): void {
  for (const action of input.legalActions) {
    if (action.type !== "install_card" || action.payload?.placement !== "ice")
      continue;
    const source = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    );
    if (
      !source?.definitionId ||
      !authoredDefinitionIds.includes(source.definitionId)
    )
      continue;
    if (action.payload!.postInstallRezQuoteComplete !== true) continue;
    const targetServerId = action.payload!
      .serverId as VisibleCorpIcePostInstallFortRunQuote["targetServerId"];
    const projectedServerId = action.payload!
      .postInstallRezQuoteProjectedServerId as VisibleCorpIcePostInstallFortRunQuote["projectedServerId"];
    const current = input.playerView.servers.find(
      (currentServer) => currentServer.id === action.payload!.serverId,
    );
    if ((!current && targetServerId !== "new_remote") || !projectedServerId)
      throw new Error(
        "Data Wall unit scene requires its declared existing or projected server",
      );
    const currentIce = targetServerId === "new_remote" ? [] : current!.ice;
    const cards = [...currentIce, { ...source, rezzed: false }];
    const ice = cards.map((card): VisibleCorpIcePostInstallFortIce => {
      const facts = planningCardFactsByDefinitionId(card.definitionId!);
      const quotedCost = card.effectiveRezCostQuote;
      const credits =
        card.rezCost ??
        (quotedCost?.complete === true && quotedCost.costKind === "fixed"
          ? quotedCost.finalCredits
          : undefined);
      const strength = card.strength ?? facts?.strength;
      if (
        !facts ||
        !authoredDefinitionIds.includes(card.definitionId!) ||
        !Number.isSafeInteger(strength) ||
        typeof credits !== "number" ||
        !Number.isSafeInteger(credits) ||
        credits < 0
      )
        throw new Error(
          "Authored fixed ICE scene requires known identity, fixed strength and exact rez credits",
        );
      const authoredRunQuote = card.rezzed
        ? card.effectiveRunQuote
        : card.effectivePostRezRunQuote?.complete === true
          ? card.effectivePostRezRunQuote.effectiveRunQuote
          : undefined;
      const effectiveRunQuote: VisibleEffectiveIceRunQuote = authoredRunQuote
        ? {
            ...authoredRunQuote,
            encounterStrength:
              authoredRunQuote.encounterStrength ??
              authoredRunQuote.effectiveStrength,
          }
        : {
            iceInstanceId: card.instanceId,
            iceDefinitionId: facts.id,
            effectiveStrength: strength!,
            encounterStrength: strength!,
            subroutines: (facts.subroutines ?? []).map((subroutine) =>
              structuredClone(subroutine),
            ),
          };
      const identity = {
        ...card,
        known: true as const,
        definitionId: facts.id,
        type: "ice" as const,
        owner: "corp" as const,
        strength: strength!,
        subtypes: facts.subtypes.slice(),
      };
      if (card.rezzed) return { ...identity, rezzed: true, effectiveRunQuote };
      const unrezzed: VisibleCorpIcePostInstallFortIce = {
        ...identity,
        rezzed: false,
        effectivePostRezRunQuote: {
          context: "installed_post_rez",
          cardId: card.instanceId,
          iceDefinitionId: facts.id,
          targetServerId: projectedServerId,
          projectedServerId,
          expiresAtStateVersion: input.playerView.stateVersion,
          complete: true,
          effectiveRunQuote,
        },
        effectiveRezCostQuote: {
          context: "installed",
          cardId: card.instanceId,
          targetServerId: projectedServerId,
          projectedServerId,
          expiresAtStateVersion: input.playerView.stateVersion,
          complete: true,
          costKind: "fixed",
          baseCredits: credits,
          finalCredits: credits,
          mandatoryAdditionalCosts: { agendaPoints: 0 },
        },
      };
      // The baseline and the installation receipt describe the same authored
      // fixed board; an existing unrezzed layer needs its current run fact too.
      if (card.instanceId !== source.instanceId)
        Object.assign(card, unrezzed, { effectiveRunQuote });
      return unrezzed;
    });
    const installedSource = ice.at(-1)!;
    if (installedSource.rezzed)
      throw new Error("Data Wall unit scene stages an unrezzed source");
    const quote: VisibleCorpIcePostInstallFortRunQuote = {
      schemaVersion: 1,
      context: "post_install_fort",
      actionId: action.actionId,
      cardId: source.instanceId,
      iceDefinitionId: source.definitionId,
      targetServerId,
      projectedServerId,
      expiresAtStateVersion: input.playerView.stateVersion,
      iceOrder: cards.map((card) => card.instanceId),
      complete: true,
      ice,
      rezComposition: { status: "independent_fixed_branches" },
    };
    const cost = installedSource.effectiveRezCostQuote;
    action.payload = {
      ...action.payload,
      cardId: source.instanceId,
      sourceDefinitionId: source.definitionId,
      postInstallRezQuoteCardId: source.instanceId,
      postInstallRezQuoteTargetServerId: targetServerId,
      postInstallRezQuoteProjectedServerId: projectedServerId,
      postInstallRezQuoteExpiresAtStateVersion: input.playerView.stateVersion,
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteCostKind: "fixed",
      postInstallRezQuoteBaseCredits: cost.baseCredits,
      postInstallRezQuoteFinalCredits: cost.finalCredits,
      postInstallRezQuoteMandatoryAgendaPointCost: 0,
      postInstallEffectiveRunQuoteJson: JSON.stringify(
        installedSource.effectivePostRezRunQuote.effectiveRunQuote,
      ),
      postInstallFortRunQuoteJson: JSON.stringify(quote),
      postInstallRezQuoteDomain: currentIce.every(
        (card) => card.rezzed === true,
      )
        ? "single_source_rez"
        : "joint_rez_composition",
    };
    if (action.payload.postInstallRezQuoteDomain === "single_source_rez") {
      const {
        context: _context,
        complete: _complete,
        ice: _ice,
        rezComposition: _composition,
        ...binding
      } = quote;
      action.payload.postInstallSourceRezBranchesQuoteJson = JSON.stringify(
        fixedSourceRezBranchFixture({
          binding,
          installedIce: ice.map((card) => {
            if (card.rezzed) return card;
            const {
              effectivePostRezRunQuote: _future,
              effectiveRezCostQuote: _cost,
              ...installed
            } = card;
            return installed;
          }),
          // Each caller declares the fixed ICE identities and current cost frame.
          afterSourceRezIce: ice.map((card) => ({
            ...card,
            rezzed: true,
            effectiveRunQuote: card.rezzed
              ? card.effectiveRunQuote
              : card.effectivePostRezRunQuote.effectiveRunQuote,
          })),
          availableCreditsAfterInstall:
            input.playerView.own.credits -
            action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
          sourceRezCredits: cost.finalCredits,
        }),
      );
    }
  }
}

function reissueActionsAtStateVersion(
  input: AiDecisionInput,
  stateVersion: number,
): void {
  input.playerView.stateVersion = stateVersion;
  input.legalActions = input.legalActions.map((action) => ({
    ...action,
    expiresAtStateVersion: stateVersion,
  }));
}

function bindFixtureActionsToCurrentDecision(input: AiDecisionInput): void {
  for (const action of input.legalActions) {
    action.timingPoint = input.playerView.timingPoint;
    action.expiresAtStateVersion = input.playerView.stateVersion;
  }
}

function liveContext(overrides: Record<string, unknown> = {}) {
  const dependencies = {
    buildActionSemanticCandidates,
    deckCapabilitiesForInput: () => ({}),
    runnerStrategicIntentForInput: () => ({
      primaryWinIntent: "runner.access_agendas",
    }),
    evaluateRunnerHandDevelopment: () => [],
    buildRunnerEconomyPosture: () => ({
      minimumCreditFloor: 3,
      desiredCreditReserve: 5,
      creditReservePolicy: {
        phase: "opening",
        contestReserve: 0,
      },
      fundingNeed: true,
      evidence: ["test_visible_funding_need"],
    }),
    evaluateRunnerRunTargets: () => [],
    runnerEncounterActionExclusion: () => undefined,
    runnerProgramInstallTrashAssessmentForAction: () => undefined,
    runnerProgramInstallTrashAssessmentForCard: () => ({
      memoryRequired: false,
      requiredMemoryToFree: 0,
      candidates: [],
      selectedCandidates: [],
      memoryFreedBySelectedCandidates: 0,
      canFreeRequiredMemory: true,
      evidence: [],
    }),
    semanticRuntimeChoices: () => [],
    selectedChoicesForDecision: () => undefined,
    practicalMicroRuntimeCandidates: () => [],
    ...overrides,
  } as unknown as SemanticRuntimeDecisionContextDependencies;
  const context = createSemanticRuntimeDecisionContext({
    ...dependencies,
    buildRunnerEconomyPosture: (params) =>
      completeRunnerEconomyFixturePolicy(
        dependencies.buildRunnerEconomyPosture(params),
        params.input.playerView.own.credits,
      ),
  });
  const chooseSemanticRuntimeAction = context.chooseSemanticRuntimeAction;
  return {
    ...context,
    chooseSemanticRuntimeAction: (
      input: AiDecisionInput,
      options: Parameters<typeof chooseSemanticRuntimeAction>[1],
    ) => {
      bindSyntheticAgendaInstallQuotes(input);
      return chooseSemanticRuntimeAction.call(context, input, options);
    },
  };
}

function liveContextWithTurnPlanQuote(input: AiDecisionInput) {
  input.matchId ??= "plan-first-live-runtime-test-match";
  const context = liveContext();
  const quoteRandomizedTurnPlanSelection = (
    request: EngineRandomizedTurnPlanSelectionRequest,
  ): EngineRandomizedTurnPlanSelectionQuoteResult => ({
    ok: true,
    quote: {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      visibility: "private_to_actor",
      complete: true,
      matchId: request.matchId,
      side: request.side,
      stateVersion: request.stateVersion,
      timingPoint: request.timingPoint,
      opportunityKey: request.opportunityKey,
      candidates: structuredClone(request.candidates),
      candidateFingerprint: `test:${request.opportunityKey}`,
    },
  });
  return {
    chooseSemanticRuntimeAction: (
      decisionInput: AiDecisionInput,
      options: Parameters<typeof context.chooseSemanticRuntimeAction>[1],
    ) =>
      context.chooseSemanticRuntimeAction(decisionInput, {
        ...options,
        quoteRandomizedTurnPlanSelection,
      }),
  };
}

function pacificaOverflowInstall(
  actionId: string,
  cardId: string,
  serverId: string,
) {
  return legalAction(
    actionId,
    "corp",
    "install_card",
    `Install Pacifica Regional AI in ${serverId}`,
    { credits: 0, clicks: 1 },
    {
      source: cardId,
      payload: {
        cardId,
        serverId,
        placement: "root",
      },
    },
  );
}

function pacificaCard(instanceId: string) {
  return visibleCard(instanceId, "corp", "asset", {
    definitionId: 546,
    title: "Pacifica Regional AI",
  });
}

function corpOverflowFillers(count: number) {
  return Array.from({ length: count }, (_, index) =>
    visibleCard(`overflow-filler-${index}`, "corp", "operation", {
      definitionId: 496,
    }),
  );
}

function hqOverflowReceipt(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
): Record<string, unknown> | undefined {
  const overflow = portfolio?.instances.find(
    (instance) =>
      instance.moduleId === "corp.hand_and_agenda_management" &&
      instance.dedupeKey === "resolve-hq-overflow:corp:0",
  );
  const state = overflow?.moduleState as
    | {
        signal?: {
          overflowResolutionState?: Record<string, unknown>;
        };
      }
    | undefined;
  return state?.signal?.overflowResolutionState;
}

function valuPakNumericContractFixture(params: {
  temporaryCredits: number;
  installCost: number;
  memoryCost: number;
}) {
  const valuPak = legalAction(
    "valu-pak",
    "runner",
    "play_event",
    "Play Valu-Pak",
    { credits: 0, clicks: 1 },
    {
      source: "valu-pak-card",
      payload: {
        cardId: "valu-pak-card",
        sourceDefinitionId: 329,
        gainActionsAmount: 5,
        actionCapacityTiming: "immediate",
        actionCapacityRestriction: "program_install_only",
        actionCapacityAllowedActionType: "install_card",
        actionCapacityAllowedCardType: "program",
        actionCapacityTemporaryCredits: params.temporaryCredits,
        actionCapacityReliability: "guaranteed",
      },
    },
  );
  const install = legalAction(
    "install-program",
    "runner",
    "install_card",
    "Install program",
    { credits: 1, clicks: 1 },
    {
      source: "program-card",
      payload: {
        cardId: "program-card",
        sourceDefinitionId: 219,
      },
    },
  );
  const input = aiInput("runner", [valuPak, install]);
  input.playerView.own.credits = 4;
  input.playerView.own.memoryLimit = 4;
  input.playerView.own.memoryUsed = 0;
  input.playerView.own.gripOrHq = [
    visibleCard("valu-pak-card", "runner", "event", {
      definitionId: 329,
    }),
    visibleCard("program-card", "runner", "program", {
      definitionId: 219,
    }),
  ];
  return {
    input,
    evaluations: [
      handEvaluation({
        cardInstanceId: "valu-pak-card",
        definitionId: 329,
        legalActionId: "valu-pak",
        priority: 970,
      }),
      handEvaluation({
        cardInstanceId: "program-card",
        definitionId: 219,
        legalActionId: "install-program",
        priority: 1_000,
        duplicateRole: "none",
        finalInstallFit: 400,
        cardType: "program",
        installCost: params.installCost,
        memoryCost: params.memoryCost,
        currentNeed: "acute",
        strategicFit: "strong",
      }),
    ],
  };
}

function activeRestrictedValuPakInput() {
  const restrictedPayload = {
    actionCapacityRestriction: "program_install_only",
    actionCapacityAllowedActionType: "install_card",
    actionCapacityAllowedCardType: "program",
    actionCapacityReliability: "guaranteed",
    actionCapacityExpiresAt: "side_turn_end",
    restrictedActionGrantActionType: "install_card",
    restrictedActionGrantCostProfile: "temporary_credit_bundle",
    restrictedActionGrantRemainingActions: 5,
  };
  const install = legalAction(
    "restricted-install-program-b",
    "runner",
    "install_card",
    "Install program B",
    { credits: 1, clicks: 1 },
    {
      source: "program-b",
      payload: {
        ...restrictedPayload,
        cardId: "program-b",
        sourceDefinitionId: 219,
      },
    },
  );
  const stop = legalAction(
    "stop-valu-pak-b",
    "runner",
    "stop_restricted_action_sequence",
    "Stop Valu-Pak sequence B",
    { credits: 0, clicks: 0 },
    { source: "game_rule", payload: restrictedPayload },
  );
  const input = aiInput("runner", [install, stop]);
  input.playerView.stateVersion = 5;
  for (const action of input.legalActions) action.expiresAtStateVersion = 5;
  input.playerView.own.credits = 5;
  input.playerView.own.clicks = 5;
  input.playerView.own.memoryLimit = 4;
  input.playerView.own.memoryUsed = 1;
  input.playerView.own.rig = [
    visibleCard("program-a", "runner", "program", {
      definitionId: 257,
    }),
  ];
  input.playerView.own.gripOrHq = [
    visibleCard("program-b", "runner", "program", {
      definitionId: 219,
    }),
  ];
  return input;
}

function restrictedSequenceCommitment(
  sourceCardInstanceId: string,
  targetCardInstanceId: string,
  plannedAtStateVersion: number,
): RunnerRestrictedProgramInstallSequenceCommitment {
  const targetDefinitionId = targetCardInstanceId === "program-a" ? 257 : 219;
  return {
    kind: "restricted_program_install_sequence",
    sourceActionId: `open-${sourceCardInstanceId}`,
    sourceCardInstanceId,
    sourceDefinitionId: 329,
    plannedAtStateVersion,
    runnerCreditsBeforeOpening: 5,
    grantedActionCount: 5,
    temporaryInstallCredits: 1,
    minimumCreditFloor: 0,
    minimumHandBuffer: 0,
    ordinaryClicksAfterOpening: 4,
    targetSteps: [
      {
        order: 0,
        cardInstanceId: targetCardInstanceId,
        definitionId: targetDefinitionId,
        installCost: 1,
        memoryCost: 1,
        projectedRunnerCreditsAfter: 5,
        projectedMemoryAvailableAfter: 3,
        projectedGripCountAfter: 0,
        purposeCode: `install_committed_program:${targetDefinitionId}`,
        evidenceCode: `restricted_program_target:${targetCardInstanceId}`,
      },
    ],
    admissionReason: "acute_temporary_credit_bridge",
    evidenceCodes: [`restricted_program_source:${sourceCardInstanceId}`],
  };
}

function restrictedSequencePlanInstance(
  commitment: RunnerRestrictedProgramInstallSequenceCommitment,
  phase:
    | "open_restricted_sequence"
    | "execute_restricted_sequence"
    | "complete_restricted_sequence",
  stateVersion: number,
  active: boolean,
): PlanInstance {
  const developmentId = `card:${commitment.sourceCardInstanceId}`;
  const instance = instantiatePlanProposal(
    {
      moduleId: "runner.develop_board_and_hand",
      moduleVersion: "1",
      dedupeKey: developmentId,
      side: "runner",
      strategyLineIds: [],
      executionClass: "bounded_sequence",
      initialViability: active ? "ready" : "dormant",
      persistencePolicy: "locked_sequence",
      retentionPolicy: {
        blockedStateVersionTtl: 3,
        dormantStateVersionTtl: 4,
        completedHistoryStateVersionTtl: 4,
        abandonWhenTargetMissing: false,
        protectedWhileNeedOpen: true,
        protectedWhileCommitted: true,
      },
      target: {
        kind: "capability",
        id: "restricted_program_install_sequence",
      },
      phase,
      milestone: "admitted",
      moduleState: {
        kind: "development",
        signal: {
          developmentId,
          definitionId: commitment.sourceDefinitionId,
          targetKind: "capability",
          phase,
          purposeCode: "execute_committed_program_install_sequence",
          assignedDomainPlanIds: [],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          semanticActionTypes: ["install.card"],
          actionIds: [],
          priorityClass: "P3",
          value: 1_000,
          evidenceCode: "restricted_program_sequence",
          restrictedProgramInstallCommitment: commitment,
        },
      },
      blockers: [],
      resumeConditions: [{ code: "route_becomes_available" }],
      completionConditions: [{ code: "sequence_completed" }],
      abandonmentConditions: [{ code: "commitment_invalidated" }],
      evidenceRefs: [
        {
          code: "restricted_program_sequence",
          source: "visible_state",
        },
      ],
    },
    stateVersion,
  );
  if (active) {
    instance.executionState = "executor";
    instance.portfolioRole = "foreground";
  }
  return instance;
}

function handEvaluation(params: {
  cardInstanceId: string;
  definitionId: number;
  legalActionId: string;
  priority: number;
  deferReason?:
    | "none"
    | "duplicate"
    | "missing_credits"
    | "no_current_need"
    | "preserve_credit_floor"
    | "stronger_override";
  duplicateRole?: "none" | "useful_backup" | "redundant_duplicate";
  finalInstallFit?: number;
  cardType?: "program" | "resource" | "hardware";
  installCost?: number;
  memoryCost?: number;
  creditsAfterInstall?: number;
  availability?: "legal_now" | "missing_credits";
  missingCredits?: number;
  targetCredits?: number;
  fundingReason?:
    | "cannot_pay"
    | "would_break_floor"
    | "would_break_run_reserve";
  currentNeed?: "acute" | "useful_now" | "setup" | "later" | "none";
  developmentRole?: RunnerHandDevelopmentRole;
  strategicFit?: "strong" | "medium" | "weak" | "blocked";
}): RunnerHandDevelopmentEvaluation {
  return {
    schemaVersion: "runner-hand-development-evaluation-v4" as const,
    cardInstanceId: params.cardInstanceId,
    definitionId: params.definitionId,
    ...(params.cardType !== undefined ? { cardType: params.cardType } : {}),
    availability: params.availability ?? "legal_now",
    developmentRole: params.developmentRole ?? "economy_engine",
    strategicFit: params.strategicFit ?? "weak",
    currentNeed: params.currentNeed ?? "useful_now",
    activationPrerequisites: [],
    priority: params.priority,
    deferReason: params.deferReason ?? "none",
    legalActionId: params.legalActionId,
    ...(params.missingCredits !== undefined
      ? {
          fundingNeed: {
            installOrPlayCost: params.installCost ?? 0,
            targetCredits: params.targetCredits ?? params.installCost ?? 0,
            missingCredits: params.missingCredits,
            reason: params.fundingReason ?? ("cannot_pay" as const),
          },
        }
      : {}),
    ...(params.duplicateRole
      ? {
          persistentInstallEvaluation: {
            schemaVersion: "runner-persistent-install-evaluation-v3" as const,
            actionId: params.legalActionId,
            cardId: params.definitionId,
            cardType: params.cardType ?? "program",
            installCost: params.installCost ?? 0,
            creditsAfterInstall: params.creditsAfterInstall ?? 0,
            handAfterInstall: 1,
            memoryCost: params.memoryCost ?? 0,
            installedSameDefinitionCount: 0,
            installedSameFunctionalGroupCount: 0,
            engineAssessment: {
              kind: "none",
              readiness: "not_applicable",
              outputCapabilities: [],
              repeatable: false,
              consumptionBlockers: [],
              deckCompatible: false,
              alreadySatisfied: false,
              evidence: [],
            },
            replacementAssessment: {
              status: "not_applicable",
              admitted: true,
              conflictingDefinitionIds: [],
              unassessedDefinitionIds: [],
              gainedFunctionalCoverage: [],
              lostFunctionalCoverage: [],
              evidence: [],
            },
            existingFunctionalCoverage: [],
            newFunctionalCoverage: [],
            capabilityDelta: "new_coverage",
            stackabilityClass: "unknown",
            duplicateRole: params.duplicateRole,
            marginalUtilityScore: 0,
            opportunityPenalty: 0,
            reservePenalty: 0,
            handBufferPenalty: 0,
            muPressurePenalty: 0,
            displacementPenalty: 0,
            finalInstallFit: params.finalInstallFit ?? 0,
            evidence: [],
          },
        }
      : {}),
    evidence: [],
  };
}

function protectedEngineHandEvaluation(
  currentCredits: number,
  legalActionId: string,
) {
  const fundingGap = Math.max(0, 12 - currentCredits);
  return handEvaluation({
    cardInstanceId: "saloon-engine-card",
    definitionId: 391,
    legalActionId,
    priority: 900,
    developmentRole: "economy_engine",
    strategicFit: "strong",
    currentNeed: "useful_now",
    cardType: "resource",
    installCost: 8,
    creditsAfterInstall: currentCredits - 8,
    duplicateRole: "none",
    finalInstallFit: 530,
    availability: "legal_now",
    deferReason: fundingGap > 0 ? "preserve_credit_floor" : "none",
    ...(fundingGap > 0
      ? {
          missingCredits: fundingGap,
          targetCredits: 12,
          fundingReason: "would_break_floor" as const,
        }
      : {}),
  });
}

function runTargetEvaluation(params: {
  actionId: string;
  targetServerId: "hq" | "rd" | "archives";
  knownAccessState?: "known_no_current_payoff" | "known_payoff";
  recommendation?: "run_now" | "gain_credits_first";
  score: number;
}): RunnerRunTargetEvaluation {
  return {
    schemaVersion: "runner-run-target-evaluation-v1" as const,
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "unknown" as const,
    },
    targetServerId: params.targetServerId,
    targetKind: params.targetServerId,
    accessServerId: params.targetServerId,
    accessTargetKind: params.targetServerId,
    actionId: params.actionId,
    accessPayoff: "agenda",
    knownAccessState: params.knownAccessState ?? "known_payoff",
    multiaccessAvailable: true,
    pathPassability: "reachable",
    pathCost: 0,
    creditsAfterRun: 5,
    runCommitment: "full_path",
    fundingNeed: {
      reason: "none",
      routeFundingGap: 0,
      postRunFloorGap: 0,
      protectedLiquidReserve: 0,
    },
    stealOrTrashAffordable: true,
    installedRunPayoff: {
      immediateAccessValue: 0,
      futureSetupValue: 0,
      purgeTaxValue: 0,
      economyValue: 0,
      riskPenalty: 0,
      scoreBonus: 0,
      multiaccessAvailable: true,
      evidence: [],
    },
    runActionPayoff: {
      immediateAccessValue: 0,
      futureSetupValue: 0,
      purgeTaxValue: 0,
      economyValue: 0,
      riskPenalty: 0,
      scoreBonus: 0,
      multiaccessAvailable: true,
      evidence: [],
    },
    runActionProjection: {
      actionId: params.actionId,
      actionType: "start_run",
      sourceKind: "basic_action",
      targetServerId: params.targetServerId,
      targetKind: params.targetServerId,
      accessServerId: params.targetServerId,
      structure: "direct_start_run",
      accessPayoffSignals: [],
      constraintSignals: [],
      riskSignals: [],
      noNoisyBreakers: false,
      bypassFirstIce: false,
      projectionStatus: "concrete_target",
      evidence: [],
    },
    riskyUniversalCoverage: false,
    scoreThreat: false,
    recommendation: params.recommendation ?? "run_now",
    score: params.score,
    evidence: ["test_run_target"],
  };
}

function bindTestChoiceOffer(
  input: AiDecisionInput,
  action: LegalAction,
): void {
  const choice = input.playerView.pendingChoice;
  if (!choice) throw new Error("Missing fixture choice.");
  action.source = "game_rule";
  action.timingPoint = input.playerView.timingPoint;
  action.expiresAtStateVersion = input.playerView.stateVersion;
  action.choiceRequirements = [
    {
      choiceId: choice.choiceId,
      minSelections: choice.minSelections,
      maxSelections: choice.maxSelections,
      optionIds: choice.options.map((option) => option.id),
    },
  ];
}

function planReferenceMatching(
  instances: readonly PlanInstance[] | undefined,
  moduleId: PlanInstance["moduleId"],
  dedupeFragment?: string,
) {
  return expect.toBeOneOf(
    (instances ?? [])
      .filter(
        (instance) =>
          instance.moduleId === moduleId &&
          (dedupeFragment === undefined ||
            instance.dedupeKey.includes(dedupeFragment)),
      )
      .map((instance) => instance.instanceId),
  );
}

function committedRunFixture(
  input: AiDecisionInput,
  rootPlanInstanceId: string,
  moduleId: PlanModuleId,
  actionType: LegalAction["type"],
  actionId: string,
) {
  const stateIdentity = buildPlanningStateIdentity(input);
  const rules = buildPlanningRulesContext({
    rulesBaseline: CURRENT_RULES_BASELINE,
    formatProfileId: "test-format",
    cardPoolSnapshotId: "test-pool",
  });
  const action: LegalAction = {
    ...legalAction(
      actionId,
      input.side,
      actionType,
      "Bound historical run action",
      { credits: 0, clicks: 0 },
    ),
    timingPoint: input.playerView.timingPoint,
    expiresAtStateVersion: stateIdentity.stateVersion,
  };
  const invocation = buildCanonicalLegalActionInvocation({
    stateIdentity,
    semanticActionType:
      actionType === "continue_run" ? "run.continue" : "run.start",
    boundTargets: [
      {
        slotId: "server",
        ordering: "single",
        values: [{ kind: "server", id: "r1" }],
      },
    ],
  });
  const currentBinding = {
    actionId,
    stateVersion: stateIdentity.stateVersion,
    invocationKey: invocation.invocationKey,
    semanticActionSetFingerprint: "fixture-historical-run-action-set",
  };
  const plan: TurnPlan = {
    schemaVersion: TURN_PLANNING_CONTRACT_SCHEMA_VERSION,
    planId: "fixture-run-plan",
    side: input.side,
    turnKey: `${input.side}:1`,
    stateIdentity,
    planningRulesFingerprint: rules.fingerprint,
    evaluationRegistryVersion: TURN_PLAN_EVALUATION_REGISTRY_VERSION,
    phases: [
      {
        phaseId: "fixture-run-phase",
        root: {
          planInstanceId: rootPlanInstanceId,
          moduleId,
          milestoneId: "run_started",
          provenance: "resident",
        },
        rootAssessmentFingerprint: "fixture-run-assessment",
        entryFrameKey: "fixture-run-frame",
        entryConditions: [],
        completionCondition: { code: "run_completed" },
        supportLeaves: [],
        nodes: [
          {
            nodeId: "fixture-run-node",
            invocation,
            executionBinding: currentBinding,
            expectedStateDeltaCodes: ["run_started"],
          },
        ],
        protectedValueClaimIds: [],
        transition: { kind: "turn_end" },
      },
    ],
    cursor: { phaseIndex: 0, nodeIndex: 0 },
    priorityObligations: [],
    campaignValueClaims: [],
    priorityCoverage: {
      requiredObligationIds: [],
      satisfiedObligationIds: [],
      violatedObligationIds: [],
      deferredObligationIds: [],
    },
  };
  const turnPlanCommitment = createTurnPlanCommitment({
    plan,
    rulesContext: rules,
    runtimeInstanceId: "runner-turn-planner-runtime-v1",
    nodeExpectations: [
      executionExpectationFromLegalAction({
        nodeId: "fixture-run-node",
        legalAction: action,
        expectedStateDeltaCodes: ["run_started"],
      }),
    ],
  });
  return {
    turnPlanCommitment,
    turnPlanExecutionLease: {
      leaseId: "fixture-run-lease",
      commitmentId: turnPlanCommitment.commitmentId,
      sourcePlanId: turnPlanCommitment.sourcePlanId,
      phaseId: "fixture-run-phase",
      nodeId: "fixture-run-node",
      routeKey: turnPlanCommitment.nextExpectedTransition.routeKey,
      stateIdentity,
      currentBinding,
      actionType,
      expectationId: turnPlanCommitment.nextExpectedTransition.expectationId,
    },
  };
}

function choicePlanFixture(
  moduleId: PlanModuleId,
  dedupeKey: string,
  stateVersion: number,
): PlanInstance {
  return instantiatePlanProposal(
    {
      moduleId,
      moduleVersion: "1",
      dedupeKey,
      side: moduleId.startsWith("corp.") ? "corp" : "runner",
      strategyLineIds: [],
      executionClass: "bounded_sequence",
      initialViability: "ready",
      persistencePolicy: "locked_sequence",
      retentionPolicy: {
        blockedStateVersionTtl: 8,
        dormantStateVersionTtl: 4,
        completedHistoryStateVersionTtl: 2,
        abandonWhenTargetMissing: true,
        protectedWhileNeedOpen: true,
        protectedWhileCommitted: true,
      },
      phase: "resolve_bound_choice",
      milestone: "bound_choice_resolved",
      moduleState: {},
      blockers: [],
      resumeConditions: [],
      completionConditions: [],
      abandonmentConditions: [],
      evidenceRefs: [],
    },
    stateVersion,
  );
}
function developmentClaimsExactCardAction(
  instance: PlanInstance,
  cardId: string,
  actionId?: string,
): boolean {
  if (instance.moduleId !== "runner.develop_board_and_hand") return false;
  const signal = (instance.moduleState as
    | { signal?: { developmentId?: string; actionIds?: string[] } }
    | undefined
  )?.signal;
  const cardKey = `card:${cardId}`;
  return instance.dedupeKey === cardKey ||
    signal?.developmentId === cardKey ||
    (actionId !== undefined && signal?.actionIds?.includes(actionId) === true);
}

function expectExactRejectedOffer(
  dispositions: unknown,
  actionId: string,
  ownerModuleId: string,
  evidenceCode: string,
) {
  expect(dispositions).toContainEqual({
    actionId,
    disposition: "explicitly_nonproductive",
    ownerModuleId,
    evidenceCode,
  });
}

function pressureClaimsExactPayoff(
  instance: PlanInstance,
  cardId: string,
  actionId: string,
  requireDevelopmentRoute = true,
): boolean {
  if (instance.moduleId !== "runner.pressure_central") return false;
  const signal = (instance.moduleState as
    | { signal?: { routePreparation?: string; accessPayoffCampaign?: { payoffCardInstanceId?: string }; preparationActionIds?: string[] } }
    | undefined
  )?.signal;
  return (!requireDevelopmentRoute || signal?.routePreparation === "develop_payoff") &&
    (signal?.accessPayoffCampaign?.payoffCardInstanceId === cardId ||
      signal?.preparationActionIds?.includes(actionId) === true);
}

function economyFundsExactDevelopment(instance: PlanInstance, cardId: string): boolean {
  if (instance.moduleId !== "runner.economy") return false;
  const cardKey = `card:${cardId}`;
  const needId = `development-support:${cardId}`;
  const parentId = expectedPlanId("runner.develop_board_and_hand", cardKey);
  const state = instance.moduleState as
    | { kind?: string; need?: { needId?: string; parentPlanInstanceId?: string; driver?: { kind?: string; targetId?: string } } }
    | undefined;
  return instance.dedupeKey === needId ||
    instance.parentNeedId === needId ||
    instance.parentInstanceId === parentId ||
    (state?.kind === "economy" && (
      state.need?.needId === needId ||
      state.need?.parentPlanInstanceId === parentId ||
      (state.need?.driver?.kind === "development" && state.need.driver.targetId === cardKey)
    ));
}

function corpDevelopLiquiditySignal(instance: PlanInstance | undefined) {
  const state = instance?.moduleState as EconomyState | undefined;
  return instance?.moduleId === "corp.economy" &&
    state?.kind === "economy" &&
    state.signal.kind === "develop_liquidity"
    ? state.signal
    : undefined;
}

function expectSelectedCorpDevelopLiquidity(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
  targetCredits?: number,
) {
  const signal = corpDevelopLiquiditySignal(portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  ));
  expect(signal).toMatchObject({
    kind: "develop_liquidity",
    ...(targetCredits !== undefined ? { targetCredits } : {}),
  });
}

function portfolioContainsGeneralScoreParent(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
): boolean {
  return portfolio?.rootForegroundInstanceId === generalScorePlanId ||
    portfolio?.executorInstanceId === generalScorePlanId ||
    (portfolio?.instances.some((instance) =>
      instance.instanceId === generalScorePlanId ||
      instance.parentInstanceId === generalScorePlanId,
    ) ?? false) ||
    (portfolio?.completionHistory.some((record) => record.instanceId === generalScorePlanId) ?? false) ||
    (portfolio?.transitions.some((record) => record.instanceId === generalScorePlanId) ?? false);
}

function portfolioContainsGeneralScoreNeed(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
): boolean {
  const needId = "score-material:general";
  return portfolio?.instances.some((instance) =>
    instance.parentNeedId === needId ||
    instance.target?.id === needId ||
    instance.openNeedIds.includes(needId),
  ) ?? false;
}

function portfolioContainsGeneralScoreMaterial(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
): boolean {
  return portfolioContainsGeneralScoreParent(portfolio) ||
    portfolioContainsGeneralScoreNeed(portfolio);
}

function corpHasParentFunding(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
): boolean {
  return portfolio?.instances.some((instance) => {
    const state = instance.moduleState as EconomyState | undefined;
    return instance.moduleId === "corp.economy" &&
      state?.kind === "economy" && state.signal.kind === "parent_funding";
  }) ?? false;
}

function corpScoreProjectState(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
  agendaId: string,
  serverId: string,
) {
  return portfolio?.instances.find((instance) => {
    const state = instance.moduleState as
      | { kind?: string; signal?: { agendaInstanceId?: string; serverId?: string } }
      | undefined;
    return instance.moduleId === "corp.score_agenda" &&
      state?.kind === "score" &&
      state.signal?.agendaInstanceId === agendaId &&
      state.signal?.serverId === serverId;
  })?.moduleState;
}

function expectSelectedRunnerLiquidity(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
  targetCredits?: number,
) {
  expect(portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  )).toMatchObject({
    moduleId: "runner.economy",
    moduleState: {
      kind: "economy",
      need: {
        kind: "develop_liquidity",
        ...(targetCredits !== undefined ? { targetCredits } : {}),
      },
    },
  });
}
