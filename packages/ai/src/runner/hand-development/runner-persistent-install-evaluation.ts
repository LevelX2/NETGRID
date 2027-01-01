import { visibleRunnerDrawTaxSourceCosts } from "@netgrid/engine";
import { publicRunnerTurnObservations } from "../../runtime/corp-fixed-tag-damage-operation-facts";
import { hasRunnerTrashCostReduction } from "../../actions/runner-trash-cost-reduction-facts";
import { onlyRunnerInstallationDraw } from "../../actions/runner-installation-reward-facts";
import { hasNormalMaintenanceDiscount } from "../../actions/maintenance-discount-profile";
import { isRemoteServerId } from "@netgrid/shared";
import {
  onlyNormalMaintenanceDraw,
  providesNormalMaintenanceFunding,
} from "../../actions/runner-normal-maintenance-preparation-facts";
import { sortedUnique } from "../../runtime/collection";
import type { CardDefinitionId } from "@netgrid/shared";
import { visibleRunnerThreat } from "../visible-runner-threat";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import { visibleRunnerPreparationIncomePerClick } from "@netgrid/engine";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate";
import type {
  BreakerCapability,
  BreakerCoverageKind,
  DeckCapabilityProfile,
} from "../../deck-capabilities";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import { AI_HINTS_BY_CARD, RUNTIME_CARDS } from "../../ai-hints";
import { randomBreakOrDamageRiskProfileForDefinitionId } from "../../actions/risk-action-projection";
import { persistentDevelopmentActionProjection } from "../../actions/persistent-development-action";
import { actionClickCost } from "../../runtime/action-cost";
import { breakerAcceptsCreditSource } from "../../run-analysis/stealth-credit-payment";
import { runnerRestrictedRunCreditProfile } from "../../runtime/runner-canonical-card-facts";
import { runnerReactiveDefenseOutputFacts } from "./reactive-defense-role-facts";
import { runnerTraceDefenseFunctionalCoverage } from "./runner-trace-defense-facts";
import { persistentEconomicFunctions } from "./persistent-economic-functions";
import { postPassCounterProfile } from "../../run-analysis/post-pass-counter-profile";
import {
  runnerEffectsProvideCorpForcedDraw,
  runnerEffectsHaveOnlyTagClearCreditPool,
  runnerEffectsOnlyTaxCorpIceInstalls,
  runnerEffectsHaveOnlySearchOutput,
  runnerHintProvidesDamagePrevention,
  runnerHintProvidesTagPrevention,
  runnerHintProvidesExposeInformation,
  runnerHintProvidesMultiaccess,
  runnerEffectsProvidePostBreakIceTrash,
  runnerEffectsProvideEncounterIceDerez,
  runnerHintProvidesNonNoisyBreakerCredits,
  runnerHintProvidesSearch,
  runnerHintProvidesTopTrashRecovery,
  runnerProgramReserveProfile,
} from "../../runner-canonical-hint-semantics";
import type {
  BreakerVariantAssessment,
  CardContext,
  CardSignals,
  PersistentFunctionalProfile,
} from "./runner-hand-development-internal-types";
import type {
  EvaluateRunnerHandDevelopmentParams,
  RunnerHandDevelopmentAvailability,
  RunnerHandDevelopmentCurrentNeed,
  RunnerHandDevelopmentDeferReason,
  RunnerHandDevelopmentEvaluation,
  RunnerHandDevelopmentRole,
  RunnerHandDevelopmentStrategicFit,
  RunnerPersistentInstallCapabilityDelta,
  RunnerPersistentInstallDuplicateRole,
  RunnerPersistentEngineAssessment,
  RunnerPersistentEngineCapability,
  RunnerPersistentEngineConsumptionBlocker,
  RunnerPersistentEngineKind,
  RunnerPersistentDeckReplacementAssessment,
  RunnerPersistentInstallEvaluation,
  RunnerPersistentInstallStackabilityClass,
} from "./runner-hand-development-types";
import {
  runnerHandTextHasAbsoluteLinkSignal,
  runnerHandTextHasAccessPayoffSignal,
  runnerHandTextHasActionEconomySignal,
  runnerHandTextHasApCoverageSignal,
  runnerHandTextHasBankToolSignal,
  runnerHandTextHasBreakerStrengthSupportSignal,
  runnerHandTextHasCodeGateCoverageSignal,
  runnerHandTextHasDefenseSignal,
  runnerHandTextHasDrawOrSearchSignal,
  runnerHandTextHasEconomyToolSignal,
  runnerHandTextHasHandSizeSignal,
  runnerHandTextHasHiddenZoneSearchSignal,
  runnerHandTextHasIceStrengthReductionSignal,
  runnerHandTextHasIceSubroutineBreakSignal,
  runnerHandTextHasMemorySupportSignal,
  runnerHandTextHasPlayableSignal,
  runnerHandTextHasRepeatUsefulSignal,
  runnerHandTextHasRiskyBreakerSignal,
  runnerHandTextHasRunEventSignal,
  runnerHandTextHasSentryCoverageSignal,
  runnerHandTextHasTemporaryCounterSignal,
  runnerHandTextHasTraceCoverageSignal,
  runnerHandTextHasWallCoverageSignal,
  runnerHandTextTokens,
  runnerHandTokensIncludeAny,
  runnerHandTokensIncludeInOrder,
} from "./runner-hand-text-signals";

export function signalsForCard(
  card: VisibleCard,
  candidates: readonly ActionSemanticCandidate[],
): CardSignals {
  const definition = card.definitionId
    ? runtimeDefinition(card.definitionId)
    : undefined;
  const hint = card.definitionId
    ? AI_HINTS_BY_CARD.get(card.definitionId)
    : undefined;
  const roles = sortedUnique([...(hint?.roles ?? [])]);
  const planRoles = sortedUnique([...(hint?.planRoles ?? [])]);
  const hintSignals = hint ? structuredHintSignals(hint) : [];
  const candidateSignals = sortedUnique(
    candidates.flatMap((candidate) => [
      candidate.semanticActionType,
      ...candidate.cardContextSignals,
      ...candidate.actionTacticSignals,
      ...candidate.strategySupport.map((support) => support.role),
      ...candidate.strategySupport.map((support) => support.strategyId),
    ]),
  );
  const effectTargets = sortedUnique([
    ...candidates.flatMap((candidate) => candidate.effectTargets ?? []),
    ...((hint?.effects ?? []) as readonly Record<string, unknown>[])
      .map((effect) => effect.target)
      .filter((target): target is string => typeof target === "string"),
  ]);
  const text = [
    card.type,
    ...(card.subtypes ?? []),
    card.rulesText,
    definition?.type,
    ...(definition?.subtypes ?? []),
    definition?.text,
    ...roles,
    ...planRoles,
    ...hintSignals,
    ...candidateSignals,
  ]
    .filter((entry): entry is string => typeof entry === "string")
    .join(" ")
    .toLowerCase();
  const requiresSameTurnAccess =
    (hint?.effects ?? []).some((effect) => effect.timing === "on_access") &&
    [card.rulesText, definition?.text].some(
      (rulesText) =>
        typeof rulesText === "string" && /\bthis turn\b/i.test(rulesText),
    );
  const requiresHostedIcebreaker =
    (hint?.effects ?? []).some((effect) => {
      const record = effect as unknown as Record<string, unknown>;
      return record.kind === "program_host" && record.target === "icebreaker";
    }) ||
    (hint?.targetProfiles ?? []).some((profile) => {
      const record = profile as unknown as Record<string, unknown>;
      return (
        record.kind === "hosted_install_target" &&
        record.targetType === "icebreaker"
      );
    });
  return {
    text,
    roles,
    planRoles,
    functionSignals: sortedUnique([...(hint?.functionSignals ?? [])]),
    candidateSignals,
    effectTargets,
    structuredEffects: [...(hint?.effects ?? [])],
    requiresSameTurnAccess,
    requiresHostedIcebreaker,
  };
}

export function hostableIcebreakerAvailableAfterInstall(
  input: AiDecisionInput,
  hostCard: VisibleCard,
  hostInstallAction: LegalAction | undefined,
): boolean {
  if (!hostInstallAction) return false;
  const remainingClicks =
    input.playerView.own.clicks - actionClickCost(hostInstallAction);
  if (remainingClicks < 1) return false;
  const remainingCredits =
    input.playerView.own.credits - (actionCreditCost(hostInstallAction) ?? 0);
  if (remainingCredits < 0) return false;
  return input.playerView.own.gripOrHq.some((candidate) => {
    if (
      candidate.instanceId === hostCard.instanceId ||
      candidate.known === false
    ) {
      return false;
    }
    const candidateText = signalsForCard(candidate, []).text;
    if (!looksLikeBreaker(candidate, candidateText)) return false;
    // Generic development rejects an already installed breaker definition.
    // That rejected copy cannot establish a productive consumer for a new host.
    if (
      candidate.definitionId !== undefined &&
      (input.playerView.own.rig ?? []).some(
        (installed) => installed.definitionId === candidate.definitionId,
      )
    ) {
      return false;
    }
    const installCost =
      visibleOrRuntimeNumber(candidate, "installCost") ??
      visibleOrRuntimeNumber(candidate, "cost") ??
      0;
    return installCost <= remainingCredits;
  });
}

export function persistentFunctionalProfileForCard(
  card: VisibleCard,
  text: string,
  includeInstallOutputs = false,
): PersistentFunctionalProfile {
  const breakerCoverage = breakerCoverageForPersistentCard(card, text);
  const randomBreakOrDamageProfile =
    randomBreakOrDamageRiskProfileForDefinitionId(card.definitionId);
  const hint = card.definitionId
    ? AI_HINTS_BY_CARD.get(card.definitionId)
    : undefined;
  const riskyBreaker =
    breakerCoverage.length > 0 &&
    (randomBreakOrDamageProfile !== undefined ||
      runnerHandTextHasRiskyBreakerSignal(text));
  const damagePrevention = runnerHintProvidesDamagePrevention(hint);
  const tagPrevention = runnerHintProvidesTagPrevention(hint);
  const handSizeSupport = runnerHandTextHasHandSizeSignal(text);
  const memorySupport = looksLikeMemorySupport(card, text);
  const breakerStrengthSupport =
    runnerHandTextHasBreakerStrengthSupportSignal(text);
  const iceStrengthReduction =
    runnerHandTextHasIceStrengthReductionSignal(text);
  const restrictedRunCreditProfile = runnerRestrictedRunCreditProfile(
    card.definitionId,
  );
  const recurringBreakerEconomy =
    restrictedRunCreditProfile !== undefined ||
    runnerHintProvidesNonNoisyBreakerCredits(hint);
  const runOnlyEconomyPool = cardHasRunOnlyEconomyPool(card);
  const postBreakIceTrash = runnerEffectsProvidePostBreakIceTrash(
    hint?.effects,
  );
  const encounterIceDerez = runnerEffectsProvideEncounterIceDerez(
    hint?.effects,
  );
  const corpIceInstallTax = runnerEffectsOnlyTaxCorpIceInstalls(hint?.effects);
  const tagClearCreditPool = runnerEffectsHaveOnlyTagClearCreditPool(
    hint?.effects,
  );
  const reactiveOutputs = runnerReactiveDefenseOutputFacts(hint?.effects);
  const independentEconomy =
    !runnerEffectsHaveOnlySearchOutput(hint?.effects) &&
    (reactiveOutputs === undefined || reactiveOutputs.economy);
  const economicFunctions = persistentEconomicFunctions(hint);
  const reserve = runnerProgramReserveProfile(hint);
  const bankTool =
    !runOnlyEconomyPool &&
    !tagClearCreditPool &&
    independentEconomy &&
    economicFunctions.permitsGeneralEconomy &&
    looksLikeBankTool(text);
  const economyTool =
    !runOnlyEconomyPool &&
    !tagClearCreditPool &&
    !postBreakIceTrash &&
    !encounterIceDerez &&
    !corpIceInstallTax &&
    independentEconomy &&
    economicFunctions.permitsGeneralEconomy &&
    breakerCoverage.length === 0 &&
    looksLikeEconomyTool(text);
  const actionEconomy =
    !runnerEffectsHaveOnlySearchOutput(hint?.effects) &&
    economicFunctions.permitsGeneralEconomy &&
    (reactiveOutputs === undefined || reactiveOutputs.actionEconomy) &&
    runnerHandTextHasActionEconomySignal(text);
  const corpForcedDraw = runnerEffectsProvideCorpForcedDraw(hint?.effects);
  const postPassCounter = postPassCounterProfile(card.definitionId);
  const accessSupport =
    hasRunnerTrashCostReduction(card.definitionId) ||
    postPassCounter !== undefined ||
    corpForcedDraw ||
    postBreakIceTrash ||
    encounterIceDerez ||
    hint?.planRoles?.includes("information") === true ||
    hint?.planRoles?.includes("protect_virus_counters") === true ||
    runnerHintProvidesExposeInformation(hint) ||
    runnerHintProvidesMultiaccess(hint) ||
    looksLikeAccessPayoff(text);
  const installationInspectionOnly =
    hint?.effects?.some(
      (effect) =>
        effect.kind === "topdeck_info" &&
        effect.scope === "stack" &&
        effect.timing === "install",
    ) === true &&
    hint.effects.every(
      (effect) =>
        (effect.kind === "topdeck_info" || effect.kind === "search") &&
        effect.timing === "install",
    );
  const searchSupport =
    !installationInspectionOnly &&
    !onlyNormalMaintenanceDraw(hint?.effects) &&
    !onlyRunnerInstallationDraw(hint?.effects) &&
    (reactiveOutputs === undefined || reactiveOutputs.drawOrSearch) &&
    (runnerHintProvidesSearch(hint) ||
      runnerHintProvidesTopTrashRecovery(hint) ||
      ((!corpForcedDraw ||
        hint?.effects?.some(
          (effect) => effect.kind === "draw" && effect.scope === "runner",
        ) === true) &&
        looksLikeDrawOrSearch(text)));
  const exclusiveHardwareDeck = Boolean(
    card.type === "hardware" &&
    (hint?.effects?.some(
      (effect) =>
        effect.kind === "hardware_trait" &&
        effect.timing === "persistent" &&
        effect.target === "deck_exclusive",
    ) === true ||
      hint?.functionSignals?.includes("setup.deck_exclusive") === true ||
      hint?.requiredMechanics?.includes("deck_unique_replacement") === true ||
      card.subtypes?.some((subtype) => subtype.toLowerCase() === "deck") ===
        true),
  );
  const persistentEngine = persistentEngineProfileForCard(card);
  const nonAdditiveUtilityFamilies = sortedUnique([
    ...nonAdditiveUtilityFamiliesForPersistentCard(card, text),
    ...(persistentEngine.coverage &&
    persistentEngine.kind !== "delayed_install_engine" &&
    !hint?.effects?.some((e) => e.tagCreditExchange)
      ? [persistentEngine.coverage]
      : []),
  ]);
  const actionGatedUtility =
    nonAdditiveUtilityFamilies.length > 0 || actionEconomy;
  const absoluteNonStackable =
    runnerHandTextHasAbsoluteLinkSignal(text) &&
    !runnerHandTextHasTemporaryCounterSignal(text);
  const functionalCoverage = sortedUnique([
    ...(persistentEngine.coverage ? [persistentEngine.coverage] : []),
    ...(reserve ? [`program_reserve:${reserve.server}`] : []),
    ...breakerCoverage.map((coverage) => `breaker:${coverage}`),
    ...nonAdditiveUtilityFamilies,
    ...runnerTraceDefenseFunctionalCoverage(hint?.effects),
    ...(memorySupport ? ["memory"] : []),
    ...(breakerStrengthSupport ? ["breaker_strength_support"] : []),
    ...(iceStrengthReduction ? ["ice_strength_reduction"] : []),
    ...(recurringBreakerEconomy ? ["breaker_recurring_economy"] : []),
    ...(damagePrevention ? ["damage_prevention"] : []),
    ...(tagPrevention ? ["tag_prevention"] : []),
    ...(tagClearCreditPool ? ["tag_clear_credit_support"] : []),
    ...(handSizeSupport ? ["hand_size"] : []),
    ...(bankTool ? ["bank_tool"] : []),
    ...(economyTool
      ? economicFunctions.coverage.length > 0
        ? economicFunctions.coverage
        : ["economy_engine"]
      : []),
    ...economicFunctions.coverage.filter((coverage) =>
      coverage.startsWith("install_discount:"),
    ),
    ...(corpIceInstallTax ? ["corp_ice_install_tax"] : []),
    ...(actionEconomy ? ["action_economy"] : []),
    ...(accessSupport ? ["access_support"] : []),
    ...(postPassCounter ? ["post_pass_counter_pressure"] : []),
    ...(searchSupport ? ["search_support"] : []),
    ...(installationInspectionOnly && includeInstallOutputs
      ? ["install_stack_inspection"]
      : []),
    ...(onlyRunnerInstallationDraw(hint?.effects)
      ? ["reinstallation_draw"]
      : []),
    ...(onlyNormalMaintenanceDraw(hint?.effects)
      ? ["normal_maintenance_draw"]
      : []),
    ...(providesNormalMaintenanceFunding(hint?.effects)
      ? ["normal_maintenance_funding"]
      : []),
    ...(hasNormalMaintenanceDiscount(card.definitionId)
      ? ["normal_maintenance_discount"]
      : []),
    ...(absoluteNonStackable ? ["absolute_link"] : []),
  ]);
  const primaryGroups = persistentEngine.coverage
    ? [persistentEngine.coverage]
    : functionalCoverage.length > 0
      ? functionalCoverage
      : [`type:${card.type ?? "unknown"}`];
  return {
    sourceCardInstanceId: card.instanceId,
    persistentEngineKind: persistentEngine.kind,
    ...(hint?.effects?.some((e) => e.tagCreditExchange)
      ? { receiptDependentRunIncome: true as const }
      : {}),
    persistentEngineCapabilities: persistentEngine.outputCapabilities,
    persistentEngineRepeatable: persistentEngine.repeatable,
    persistentEngineConsumptionBlockers: persistentEngine.consumptionBlockers,
    ...(persistentEngine.incomePerClick !== undefined
      ? { persistentIncomePerClick: persistentEngine.incomePerClick }
      : {}),
    ...(persistentEngine.coverage
      ? { persistentEngineCoverage: persistentEngine.coverage }
      : {}),
    exclusiveHardwareDeck,
    functionalCoverage,
    primaryGroups,
    nonAdditiveUtilityFamilies,
    breakerCoverage,
    riskyBreaker,
    ...(randomBreakOrDamageProfile
      ? {
          randomBreakOrDamageProfileId: randomBreakOrDamageProfile.profileId,
          randomBreakSuccessProbabilityPerAttempt:
            randomBreakOrDamageProfile.successProbabilityPerAttempt,
          randomBreakMaxSingleFailureDamage:
            randomBreakOrDamageProfile.maxSingleFailureDamage,
        }
      : {}),
    damagePrevention,
    handSizeSupport,
    memorySupport,
    breakerStrengthSupport,
    iceStrengthReduction,
    recurringBreakerEconomy,
    restrictedRunCreditUses: [...(restrictedRunCreditProfile?.uses ?? [])],
    bankTool,
    accessSupport,
    searchSupport,
    actionGatedUtility,
    absoluteNonStackable,
  };
}

export function persistentDeckReplacementAssessment(params: {
  candidateCard: VisibleCard;
  candidateProfile: PersistentFunctionalProfile;
  installed: readonly {
    card: VisibleCard;
    profile: PersistentFunctionalProfile;
  }[];
}): RunnerPersistentDeckReplacementAssessment {
  const sameDefinitionInstalled = params.installed.some(
    ({ card }) =>
      params.candidateCard.definitionId !== undefined &&
      card.definitionId === params.candidateCard.definitionId,
  );
  const conflicting = params.installed.filter(
    ({ card, profile }) =>
      profile.exclusiveHardwareDeck &&
      card.definitionId !== params.candidateCard.definitionId,
  );
  const conflictingDefinitionIds = sortedUnique(
    conflicting
      .map(({ card }) => card.definitionId)
      .filter((definitionId) => definitionId !== undefined),
  );
  const unassessedDefinitionIds = sortedUnique(
    conflicting
      .filter(({ profile }) => profile.functionalCoverage.length === 0)
      .map(({ card }) => card.definitionId)
      .filter((definitionId) => definitionId !== undefined),
  );
  let status: RunnerPersistentDeckReplacementAssessment["status"];
  let admitted: boolean;
  let gainedFunctionalCoverage: string[] = [];
  let lostFunctionalCoverage: string[] = [];
  if (!params.candidateProfile.exclusiveHardwareDeck) {
    status = "not_applicable";
    admitted = true;
  } else if (sameDefinitionInstalled) {
    status = "already_satisfied";
    admitted = false;
  } else if (conflicting.length === 0) {
    status = "no_conflict";
    admitted = true;
  } else if (unassessedDefinitionIds.length > 0) {
    status = "blocked_unvalued_loss";
    admitted = false;
  } else {
    const conflictingCards = new Set(
      conflicting.map(({ card }) => card.instanceId),
    );
    const coverageBefore = sortedUnique(
      params.installed.flatMap(({ profile }) => profile.functionalCoverage),
    );
    const coverageAfter = sortedUnique([
      ...params.installed
        .filter(({ card }) => !conflictingCards.has(card.instanceId))
        .flatMap(({ profile }) => profile.functionalCoverage),
      ...params.candidateProfile.functionalCoverage,
    ]);
    gainedFunctionalCoverage = coverageAfter.filter(
      (coverage) => !coverageBefore.includes(coverage),
    );
    lostFunctionalCoverage = coverageBefore.filter(
      (coverage) => !coverageAfter.includes(coverage),
    );
    if (
      gainedFunctionalCoverage.length > 0 &&
      lostFunctionalCoverage.length === 0
    ) {
      status = "positive_upgrade";
      admitted = true;
    } else if (
      gainedFunctionalCoverage.length === 0 &&
      lostFunctionalCoverage.length === 0
    ) {
      status = "already_satisfied";
      admitted = false;
    } else {
      status = "blocked_unvalued_loss";
      admitted = false;
    }
  }
  return {
    status,
    admitted,
    conflictingDefinitionIds,
    unassessedDefinitionIds,
    gainedFunctionalCoverage,
    lostFunctionalCoverage,
    evidence: [
      `deck_replacement_status:${status}`,
      `deck_replacement_admitted:${admitted}`,
      `deck_replacement_conflicts:${conflictingDefinitionIds.join("|") || "none"}`,
      `deck_replacement_unassessed:${unassessedDefinitionIds.join("|") || "none"}`,
      `deck_replacement_gained_coverage:${gainedFunctionalCoverage.join("|") || "none"}`,
      `deck_replacement_lost_coverage:${lostFunctionalCoverage.join("|") || "none"}`,
    ],
  };
}

type PersistentEngineProfile = {
  kind: RunnerPersistentEngineKind;
  outputCapabilities: RunnerPersistentEngineCapability[];
  repeatable: boolean;
  consumptionBlockers: RunnerPersistentEngineConsumptionBlocker[];
  coverage?: string;
  incomePerClick?: number;
};

export function persistentEngineProfileForCard(
  card: VisibleCard,
): PersistentEngineProfile {
  if (
    !["program", "hardware", "resource"].includes(card.type ?? "") ||
    !card.definitionId
  ) {
    return emptyPersistentEngineProfile();
  }
  const hint = AI_HINTS_BY_CARD.get(card.definitionId);
  if (!hint) return emptyPersistentEngineProfile();
  // The canonical quote proves one unlimited, unconditional one-action income
  // ability. A separate overload/trash mode does not consume this ordinary mode.
  const incomePerClick = visibleRunnerPreparationIncomePerClick([card]);
  if (incomePerClick > 1) {
    return {
      kind: "repeatable_income_engine",
      outputCapabilities: ["credits"],
      repeatable: true,
      consumptionBlockers: [],
      coverage: "persistent_engine:repeatable_income",
      incomePerClick,
    };
  }
  const consumptionBlockers = sortedUnique([
    ...(hint.roles.some((role) => role === "self_trash")
      ? ["role:self_trash"]
      : []),
    ...(hint.riskTags?.some((risk) =>
      ["self_trash", "trash_source"].includes(risk),
    )
      ? ["risk:self_trash"]
      : []),
    ...(hint.requiredMechanics?.includes("trash_source")
      ? ["mechanic:trash_source"]
      : []),
    ...(hint.requiredMechanics?.includes("source_counter_cost")
      ? ["mechanic:source_counter_cost"]
      : []),
    ...(hint.requiredMechanics?.some((mechanic) =>
      ["once_per_game", "once_per_game_limit"].includes(mechanic),
    )
      ? ["mechanic:once_per_game"]
      : []),
  ]) as RunnerPersistentEngineConsumptionBlocker[];
  const delayedInstallEngine = hint.effects?.some(
    (effect) =>
      effect.kind === "install" &&
      effect.timing === "persistent" &&
      effect.target === "setup.install_countdown" &&
      effect.repeatable === true,
  );
  if (delayedInstallEngine && consumptionBlockers.length === 0) {
    return {
      kind: "delayed_install_engine",
      outputCapabilities: ["install"],
      repeatable: true,
      consumptionBlockers,
      coverage: "persistent_engine:delayed_install",
    };
  }
  const repeatableActionCapability = hint.actionCapabilitySemantics
    ?.map((capability) => ({
      outputCapabilities: sortedUnique(
        (capability.effects ?? [])
          .filter((effect) => effect.timing === "action")
          .map(persistentActionOutputCapability)
          .filter(
            (output): output is RunnerPersistentEngineCapability =>
              output !== undefined,
          ),
      ) as RunnerPersistentEngineCapability[],
    }))
    .find(
      ({ outputCapabilities }) =>
        outputCapabilities.length >= 2 &&
        (hint.costProfile?.clicks ?? 0) >= 1 &&
        hint.requiredMechanics?.includes("activated") === true &&
        hint.requiredMechanics.includes("take_click_ability"),
    );
  if (repeatableActionCapability && consumptionBlockers.length === 0) {
    const outputCapabilities = repeatableActionCapability.outputCapabilities;
    return {
      kind: "multi_output_action_engine",
      outputCapabilities,
      repeatable: true,
      consumptionBlockers,
      coverage: `persistent_engine:multi_output_action:${outputCapabilities.join("+")}`,
    };
  }
  const successfulRunFollowup = hint.effects?.find(
    (effect) =>
      effect.kind === "future_run_effect" &&
      effect.timing === "after_successful_run" &&
      effect.target === "make_run" &&
      effect.repeatable === true &&
      hint.conditions?.some(
        (condition) => condition.kind === "requires_successful_run",
      ) === true,
  );
  const successfulRunCredits = hint.effects?.find(
    (effect) =>
      effect.kind === "economy" &&
      effect.timing === "after_successful_run" &&
      effect.target === "run.successful_run_credit_gain" &&
      effect.resource === "credits" &&
      effect.repeatable === true &&
      typeof effect.amount === "number" &&
      effect.amount > 0,
  );
  if (
    hint.effects?.some((e) => e.tagCreditExchange) &&
    consumptionBlockers.length === 0
  ) {
    return {
      kind: "successful_run_followup_engine",
      outputCapabilities: ["credits"],
      repeatable: true,
      consumptionBlockers,
      coverage: "persistent_engine:tag_credit_exchange",
    };
  }
  if (successfulRunCredits && consumptionBlockers.length === 0) {
    return {
      kind: "successful_run_followup_engine",
      outputCapabilities: ["credits"],
      repeatable: true,
      consumptionBlockers,
      coverage: "persistent_engine:successful_run_credits",
    };
  }
  if (successfulRunFollowup && consumptionBlockers.length === 0) {
    return {
      kind: "successful_run_followup_engine",
      outputCapabilities: ["conditional_run"],
      repeatable: true,
      consumptionBlockers,
      coverage: "persistent_engine:successful_run_followup",
    };
  }
  return {
    ...emptyPersistentEngineProfile(),
    consumptionBlockers,
  };
}

function emptyPersistentEngineProfile(): PersistentEngineProfile {
  return {
    kind: "none",
    outputCapabilities: [],
    repeatable: false,
    consumptionBlockers: [],
  };
}

function persistentActionOutputCapability(effect: {
  kind: string;
  resource?: string;
}): RunnerPersistentEngineCapability | undefined {
  if (
    effect.resource === "credits" ||
    effect.kind === "economy" ||
    effect.kind === "action_economy"
  ) {
    return "credits";
  }
  if (effect.resource === "cards" || effect.kind === "draw") return "cards";
  return undefined;
}

export function persistentEngineAssessmentForInstall(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  installedSameDefinitionCount: number;
  installedSameFunctionalGroupCount: number;
}): RunnerPersistentEngineAssessment {
  const { profile } = params;
  if (
    profile.persistentEngineKind === "repeatable_income_engine" &&
    (!Number.isSafeInteger(profile.persistentIncomePerClick) ||
      profile.persistentIncomePerClick! <= 1)
  )
    throw Error("repeatable_income_engine_missing_canonical_income");
  const alreadySatisfied =
    profile.persistentEngineKind === "repeatable_income_engine"
      ? visibleRunnerPreparationIncomePerClick(
          params.params.input.playerView.own.rig ?? [],
        ) >= profile.persistentIncomePerClick!
      : !profile.receiptDependentRunIncome &&
        profile.persistentEngineKind !== "none" &&
        profile.persistentEngineKind !== "delayed_install_engine" &&
        (params.installedSameDefinitionCount > 0 ||
          params.installedSameFunctionalGroupCount > 0);
  const setupEngine = new Set(params.params.strategicIntent?.setupEngine ?? []);
  const delayedInstallDoctrine = runnerHasDelayedInstallDoctrine(params.params);
  const delayedInstallVisibleDemand = runnerDelayedInstallDemandCount(
    params.params.input,
  );
  const delayedInstallStagedShellCounters = runnerStagedShellCounterDemand(
    params.params.input,
  );
  const deckCompatible =
    profile.persistentEngineKind === "delayed_install_engine"
      ? delayedInstallDoctrine ||
        delayedInstallVisibleDemand > 0 ||
        delayedInstallStagedShellCounters > 0
      : profile.persistentEngineKind === "repeatable_income_engine"
        ? !alreadySatisfied
        : profile.persistentEngineKind === "multi_output_action_engine"
          ? setupEngine.has("runner.economy_setup_before_pressure") ||
            setupEngine.has("runner.draw_or_search_setup") ||
            setupEngine.has("runner.search_breaker_setup")
          : profile.persistentEngineKind === "successful_run_followup_engine"
            ? profile.receiptDependentRunIncome === true ||
              intentHasPressure(params.params.strategicIntent) ||
              params.params.strategicIntent?.executionStyle ===
                "runner.run_event_tempo"
            : false;
  const readiness =
    profile.persistentEngineKind === "none"
      ? "not_applicable"
      : profile.persistentEngineConsumptionBlockers.length > 0 ||
          !profile.persistentEngineRepeatable
        ? "blocked"
        : alreadySatisfied
          ? "already_satisfied"
          : profile.persistentEngineKind === "delayed_install_engine" &&
              !deckCompatible
            ? "blocked"
            : profile.persistentEngineKind ===
                  "successful_run_followup_engine" && !deckCompatible
              ? "blocked"
              : profile.persistentEngineKind ===
                    "successful_run_followup_engine" &&
                  runnerNeedsCoverageFromHand(params.params.deckCapabilities)
                ? "setup"
                : deckCompatible
                  ? "ready_now"
                  : "setup";
  return {
    kind: profile.persistentEngineKind,
    readiness,
    outputCapabilities: profile.persistentEngineCapabilities,
    repeatable: profile.persistentEngineRepeatable,
    consumptionBlockers: profile.persistentEngineConsumptionBlockers,
    deckCompatible,
    alreadySatisfied,
    evidence: [
      `persistent_engine_kind:${profile.persistentEngineKind}`,
      `persistent_engine_readiness:${readiness}`,
      `persistent_engine_outputs:${profile.persistentEngineCapabilities.join("|") || "none"}`,
      `persistent_engine_repeatable:${profile.persistentEngineRepeatable}`,
      `persistent_engine_consumption_blockers:${profile.persistentEngineConsumptionBlockers.join("|") || "none"}`,
      `persistent_engine_deck_compatible:${deckCompatible}`,
      `persistent_engine_already_satisfied:${alreadySatisfied}`,
      ...(profile.persistentEngineKind === "delayed_install_engine"
        ? [
            `delayed_install_doctrine:${delayedInstallDoctrine}`,
            `delayed_install_visible_demand:${delayedInstallVisibleDemand}`,
            `delayed_install_staged_shell_counters:${delayedInstallStagedShellCounters}`,
          ]
        : []),
    ],
  };
}

function cardHasRunOnlyEconomyPool(card: VisibleCard): boolean {
  if (runnerRestrictedRunCreditProfile(card.definitionId)) return true;
  const hint = card.definitionId
    ? AI_HINTS_BY_CARD.get(card.definitionId)
    : undefined;
  return Boolean(
    hint?.effects?.some(
      (effect) =>
        effect.kind === "finite_economy_pool" &&
        effect.timing === "during_run" &&
        effect.target === "run_credit_pool",
    ),
  );
}

export function structuredHintSignals(hint: {
  effects?: readonly Record<string, unknown>[];
  targetProfiles?: readonly Record<string, unknown>[];
  lineSupport?: readonly string[];
}): string[] {
  return sortedUnique([
    ...(hint.effects ?? []).flatMap((effect) =>
      [
        effect.kind,
        effect.timing,
        effect.scope,
        effect.resource,
        effect.target,
      ].filter((value): value is string => typeof value === "string"),
    ),
    ...(hint.targetProfiles ?? []).flatMap((profile) =>
      // Preference/avoid text ranks targets after a capability is bound. It
      // cannot grant the source card income, access or another capability.
      [
        profile.kind,
        profile.timing,
        profile.targetType,
        profile.purpose,
        profile.hiddenInfoPolicy,
      ].filter((value): value is string => typeof value === "string"),
    ),
    ...(hint.lineSupport ?? []),
  ]);
}

export function nonAdditiveUtilityFamiliesForPersistentCard(
  card: VisibleCard,
  text: string,
): string[] {
  if (card.type !== "resource") return [];
  const families = new Set<string>();
  const hint = card.definitionId
    ? AI_HINTS_BY_CARD.get(card.definitionId)
    : undefined;
  const recovery = runnerHintProvidesTopTrashRecovery(hint);
  const searchEffects = hint?.effects?.filter(
    (effect) => effect.kind === "search",
  );
  const programSearch =
    searchEffects?.some((effect) => effect.target?.includes("program")) ??
    false;
  const stackSearch =
    searchEffects?.some((effect) => effect.scope === "stack") ?? false;
  const hiddenZoneSearch = runnerHandTextHasHiddenZoneSearchSignal(text);

  if (recovery) families.add("non_additive_utility:recovery");
  if (programSearch) families.add("non_additive_utility:program_search");
  if (stackSearch) families.add("non_additive_utility:stack_search");
  if (hiddenZoneSearch) families.add("non_additive_utility:hidden_zone_search");
  if (families.size > 0)
    families.add("non_additive_utility:action_gated_search");
  return [...families].sort();
}

export function breakerCoverageForPersistentCard(
  card: VisibleCard,
  text: string,
): BreakerCoverageKind[] {
  if (!looksLikeBreaker(card, text)) return [];
  const coverage = new Set<BreakerCoverageKind>();
  if (runnerHandTextHasWallCoverageSignal(text)) coverage.add("wall");
  if (runnerHandTextHasCodeGateCoverageSignal(text)) coverage.add("code_gate");
  if (runnerHandTextHasSentryCoverageSignal(text)) coverage.add("sentry");
  if (runnerHandTextHasApCoverageSignal(text)) coverage.add("ap");
  if (runnerHandTextHasTraceCoverageSignal(text)) coverage.add("trace");
  if (runnerHandTextHasIceSubroutineBreakSignal(text)) {
    coverage.add(coverage.size > 0 ? "subtype_limited" : "universal");
  }
  if (coverage.size === 0) coverage.add("special");
  return [...coverage].sort();
}

export function persistentCoverageAlreadyPresent(
  coverage: string,
  existingFunctionalCoverage: readonly string[],
): boolean {
  const existingCoverage = new Set(existingFunctionalCoverage);
  if (!coverage.startsWith("breaker:")) {
    return existingCoverage.has(coverage);
  }
  if (existingCoverage.has(coverage)) return true;
  const coverageKind = coverage.slice("breaker:".length);
  if (coverageKind === "subtype_limited") {
    return existingFunctionalCoverage.some(
      (existing) =>
        existing.startsWith("breaker:") && existing !== "breaker:special",
    );
  }
  return (
    coverageKind !== "universal" && existingCoverage.has("breaker:universal")
  );
}

export function persistentProfilesOverlap(
  candidate: PersistentFunctionalProfile,
  installed: PersistentFunctionalProfile,
): boolean {
  if (
    candidate.nonAdditiveUtilityFamilies.length > 0 &&
    installed.nonAdditiveUtilityFamilies.length > 0
  ) {
    return nonAdditiveUtilityProfilesOverlap(candidate, installed);
  }
  if (
    candidate.breakerCoverage.length > 0 &&
    installed.breakerCoverage.length > 0 &&
    breakerCoverageOverlaps(
      candidate.breakerCoverage,
      installed.breakerCoverage,
    )
  ) {
    return true;
  }
  const installedPrimaryGroups = new Set(installed.primaryGroups);
  return candidate.primaryGroups.some((group) =>
    installedPrimaryGroups.has(group),
  );
}

export function nonAdditiveUtilityProfilesOverlap(
  candidate: PersistentFunctionalProfile,
  installed: PersistentFunctionalProfile,
): boolean {
  const genericFamily = "non_additive_utility:action_gated_search";
  const candidateSpecificFamilies = candidate.nonAdditiveUtilityFamilies.filter(
    (family) => family !== genericFamily,
  );
  const installedSpecificFamilies = new Set(
    installed.nonAdditiveUtilityFamilies.filter(
      (family) => family !== genericFamily,
    ),
  );
  if (
    candidateSpecificFamilies.length > 0 &&
    installedSpecificFamilies.size > 0
  ) {
    return candidateSpecificFamilies.some((family) =>
      installedSpecificFamilies.has(family),
    );
  }
  const installedFamilies = new Set(installed.nonAdditiveUtilityFamilies);
  return candidate.nonAdditiveUtilityFamilies.some((family) =>
    installedFamilies.has(family),
  );
}

export function hasInstalledNonAdditiveUtilityOverlap(
  candidate: PersistentFunctionalProfile,
  installedProfiles: readonly PersistentFunctionalProfile[],
): boolean {
  return installedProfiles.some((installed) =>
    nonAdditiveUtilityProfilesOverlap(candidate, installed),
  );
}

export function breakerCoverageOverlaps(
  left: readonly BreakerCoverageKind[],
  right: readonly BreakerCoverageKind[],
): boolean {
  const leftCoverage = new Set(left);
  const rightCoverage = new Set(right);
  if (left.length === 0 || right.length === 0) return false;
  if (leftCoverage.has("universal") || rightCoverage.has("universal")) {
    return true;
  }
  return left.some((coverage) => rightCoverage.has(coverage));
}

export function breakerVariantAssessment(
  params: EvaluateRunnerHandDevelopmentParams,
  card: VisibleCard,
  profile: PersistentFunctionalProfile,
): BreakerVariantAssessment {
  const inventory = params.deckCapabilities?.runner?.breakerInventory;
  const matrix = params.deckCapabilities?.runner?.breakerCoverageMatrix;
  const candidate = card.definitionId
    ? inventory?.find((entry) => entry.cardId === card.definitionId)
    : undefined;
  const installedCapabilities = (params.input.playerView.own.rig ?? [])
    .filter((installed) => installed.known !== false && installed.definitionId)
    .filter((installed) => {
      const installedProfile = persistentFunctionalProfileForCard(
        installed,
        signalsForCard(installed, []).text,
      );
      return concreteBreakerCoverageOverlaps(
        profile.breakerCoverage,
        installedProfile.breakerCoverage,
      );
    })
    .map((installed) =>
      inventory?.find((entry) => entry.cardId === installed.definitionId),
    )
    .filter((entry): entry is BreakerCapability => entry !== undefined);
  const advantages = candidate
    ? sortedUnique(
        installedCapabilities.flatMap((installed) =>
          breakerVariantAdvantages(candidate, installed),
        ),
      )
    : [];
  const strategyAligned =
    params.strategicIntent?.confidence !== "low" &&
    (params.strategicIntent?.setupEngine.includes("runner.rig_first") ===
      true ||
      params.strategicIntent?.setupEngine.includes(
        "runner.search_breaker_setup",
      ) === true);
  const deckSnapshot = (params.input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot;
  const ownDeckCards =
    deckSnapshot?.side === "runner" ? deckSnapshot.cards : undefined;
  // Inventory quantity is the remaining stack supply, not the deck's composition.
  // Drawing the last copy must not erase the doctrine's original breaker pair.
  const deckContainsIntentionalPair =
    ownDeckCards?.some(
      (entry) => entry.cardId === candidate?.cardId && entry.quantity > 0,
    ) === true &&
    installedCapabilities.some(
      (installed) =>
        installed.cardId !== candidate?.cardId &&
        ownDeckCards?.some(
          (entry) => entry.cardId === installed.cardId && entry.quantity > 0,
        ) === true,
    );
  const pendingPrimaryCoverage = matrix
    ? (["wall", "code_gate", "sentry"] as const).filter((coverage) => {
        const state = matrix[coverage];
        return (
          !state.installed &&
          (state.inHand || state.inDeckKnown) &&
          !profile.breakerCoverage.includes(coverage)
        );
      })
    : [];
  const blockers = sortedUnique([
    ...(profile.breakerCoverage.length === 0 ? ["candidate_not_breaker"] : []),
    ...(!candidate ? ["candidate_missing_from_deck_inventory"] : []),
    ...(installedCapabilities.length === 0
      ? ["no_overlapping_installed_breaker_profile"]
      : []),
    ...(!ownDeckCards ? ["own_deck_snapshot_unavailable"] : []),
    ...(!deckContainsIntentionalPair
      ? ["deck_does_not_express_breaker_pair"]
      : []),
    ...(!strategyAligned ? ["strategy_does_not_support_rig_variants"] : []),
    ...(advantages.length === 0 ? ["no_concrete_variant_advantage"] : []),
    ...pendingPrimaryCoverage.map(
      (coverage) => `primary_coverage_not_installed:${coverage}`,
    ),
  ]);
  return {
    supported: blockers.length === 0,
    advantages,
    blockers,
    evidence: [
      `breaker_variant_supported:${blockers.length === 0}`,
      `breaker_variant_advantages:${advantages.join(",") || "none"}`,
      `breaker_variant_blockers:${blockers.join(",") || "none"}`,
      `breaker_variant_deck_pair:${deckContainsIntentionalPair}`,
      `breaker_variant_strategy_aligned:${strategyAligned}`,
    ],
  };
}

export function concreteBreakerCoverageOverlaps(
  left: readonly BreakerCoverageKind[],
  right: readonly BreakerCoverageKind[],
): boolean {
  if (left.length === 0 || right.length === 0) return false;
  if (left.includes("universal") || right.includes("universal")) return true;
  const concrete = new Set<BreakerCoverageKind>([
    "wall",
    "code_gate",
    "sentry",
    "ap",
    "trace",
  ]);
  return left.some(
    (coverage) => concrete.has(coverage) && right.includes(coverage),
  );
}

export function breakerVariantAdvantages(
  candidate: BreakerCapability,
  installed: BreakerCapability,
): string[] {
  return [
    ...(lowerKnownValue(candidate.breakCost, installed.breakCost)
      ? ["lower_break_cost"]
      : []),
    ...(lowerKnownValue(candidate.pumpCost, installed.pumpCost)
      ? ["lower_pump_cost"]
      : []),
    ...(higherKnownValue(candidate.baseStrength, installed.baseStrength)
      ? ["higher_base_strength"]
      : []),
    ...(candidate.risks.length < installed.risks.length ? ["lower_risk"] : []),
    ...(candidate.restrictions.length < installed.restrictions.length
      ? ["fewer_restrictions"]
      : []),
  ];
}

export function lowerKnownValue(
  candidate: number | undefined,
  installed: number | undefined,
): boolean {
  return (
    candidate !== undefined && installed !== undefined && candidate < installed
  );
}

export function higherKnownValue(
  candidate: number | undefined,
  installed: number | undefined,
): boolean {
  return (
    candidate !== undefined && installed !== undefined && candidate > installed
  );
}

export function stackabilityClassForPersistentInstall(
  params: EvaluateRunnerHandDevelopmentParams,
  profile: PersistentFunctionalProfile,
  installedProfiles: readonly PersistentFunctionalProfile[],
  installedSameDefinitionCount: number,
  installedSameFunctionalGroupCount: number,
): RunnerPersistentInstallStackabilityClass {
  if (profile.absoluteNonStackable) return "absolute_non_stackable";
  if (hasInstalledNonAdditiveUtilityOverlap(profile, installedProfiles)) {
    return "absolute_non_stackable";
  }
  if (profile.persistentEngineKind === "delayed_install_engine") {
    return "cumulative_capacity";
  }
  if (profile.receiptDependentRunIncome) return "cumulative_capacity";
  if (profile.persistentEngineKind !== "none") return "synergy_support";
  if (
    persistentInstallImprovesRandomBreakProbability(profile, installedProfiles)
  ) {
    return "risk_mitigation";
  }
  if (persistentInstallReducesRisk(profile, installedProfiles)) {
    return "risk_mitigation";
  }
  if (
    profile.memorySupport ||
    profile.damagePrevention ||
    profile.handSizeSupport
  ) {
    return "cumulative_capacity";
  }
  if (
    profile.breakerStrengthSupport ||
    profile.iceStrengthReduction ||
    profile.recurringBreakerEconomy
  ) {
    return "cumulative_capacity";
  }
  if (profile.bankTool) return "action_bank_parallel";
  if (profile.accessSupport || profile.searchSupport) return "synergy_support";
  if (profile.breakerCoverage.length > 0) {
    return installedSameDefinitionCount > 0 ||
      installedSameFunctionalGroupCount > 0
      ? "backup_redundancy"
      : "replacement_upgrade";
  }
  if (
    installedSameFunctionalGroupCount > 0 &&
    cumulativeNeedLevel(params, profile) !== "low"
  ) {
    return "cumulative_capacity";
  }
  return "unknown";
}

export function capabilityDeltaForPersistentInstall(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  installedProfiles: readonly PersistentFunctionalProfile[];
  existingFunctionalCoverage: readonly string[];
  newFunctionalCoverage: readonly string[];
  stackabilityClass: RunnerPersistentInstallStackabilityClass;
  installedSameDefinitionCount: number;
  installedSameFunctionalGroupCount: number;
  currentNeed: RunnerHandDevelopmentCurrentNeed;
  breakerVariant: BreakerVariantAssessment;
}): RunnerPersistentInstallCapabilityDelta {
  if (
    params.profile.absoluteNonStackable &&
    params.installedSameFunctionalGroupCount > 0
  ) {
    return "none";
  }
  if (
    hasInstalledNonAdditiveUtilityOverlap(
      params.profile,
      params.installedProfiles,
    )
  ) {
    return "backup_only";
  }
  if (
    persistentInstallImprovesRandomBreakProbability(
      params.profile,
      params.installedProfiles,
    )
  ) {
    return "risk_reduction";
  }
  if (persistentInstallReducesRisk(params.profile, params.installedProfiles)) {
    return "risk_reduction";
  }
  if (params.profile.receiptDependentRunIncome) return "synergy_support";
  if (params.newFunctionalCoverage.length > 0) {
    if (
      params.profile.breakerStrengthSupport ||
      params.profile.iceStrengthReduction
    ) {
      return "cost_upgrade";
    }
    if (params.profile.recurringBreakerEconomy) {
      return "cumulative_capacity";
    }
    if (
      params.profile.memorySupport ||
      params.profile.damagePrevention ||
      params.profile.handSizeSupport
    ) {
      return "cumulative_capacity";
    }
    return "new_coverage";
  }
  if (params.breakerVariant.supported) return "cost_upgrade";
  if (
    params.stackabilityClass === "cumulative_capacity" &&
    cumulativeNeedLevel(params.params, params.profile) !== "low"
  ) {
    return "cumulative_capacity";
  }
  if (
    params.stackabilityClass === "action_bank_parallel" &&
    params.currentNeed !== "none"
  ) {
    return "synergy_support";
  }
  if (
    params.installedSameDefinitionCount > 0 ||
    params.installedSameFunctionalGroupCount > 0
  ) {
    return "backup_only";
  }
  if (params.profile.functionalCoverage.length > 0) return "new_coverage";
  return "none";
}

export function duplicateRoleForPersistentInstall(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  installedProfiles: readonly PersistentFunctionalProfile[];
  capabilityDelta: RunnerPersistentInstallCapabilityDelta;
  installedSameDefinitionCount: number;
  installedSameFunctionalGroupCount: number;
  currentNeed: RunnerHandDevelopmentCurrentNeed;
  breakerVariant: BreakerVariantAssessment;
}): RunnerPersistentInstallDuplicateRole {
  if (
    params.installedSameDefinitionCount === 0 &&
    params.installedSameFunctionalGroupCount === 0
  ) {
    return "none";
  }
  if (
    hasInstalledNonAdditiveUtilityOverlap(
      params.profile,
      params.installedProfiles,
    )
  ) {
    return "redundant_duplicate";
  }
  if (
    params.capabilityDelta === "risk_reduction" ||
    params.capabilityDelta === "stable_upgrade" ||
    params.capabilityDelta === "cost_upgrade" ||
    params.capabilityDelta === "new_coverage" ||
    params.capabilityDelta === "synergy_support"
  ) {
    return "useful_backup";
  }
  if (
    params.capabilityDelta === "cumulative_capacity" &&
    cumulativeNeedLevel(params.params, params.profile) !== "low"
  ) {
    return "useful_backup";
  }
  if (
    params.capabilityDelta === "backup_only" &&
    params.currentNeed === "acute" &&
    !params.breakerVariant.blockers.some((blocker) =>
      blocker.startsWith("primary_coverage_not_installed:"),
    )
  ) {
    return "emergency_redundancy";
  }
  return "redundant_duplicate";
}

export function persistentInstallReducesRisk(
  profile: PersistentFunctionalProfile,
  installedProfiles: readonly PersistentFunctionalProfile[],
): boolean {
  return (
    profile.breakerCoverage.length > 0 &&
    !profile.riskyBreaker &&
    installedProfiles.some(
      (installed) =>
        installed.riskyBreaker &&
        breakerCoverageOverlaps(
          profile.breakerCoverage,
          installed.breakerCoverage,
        ),
    )
  );
}

export function persistentInstallImprovesRandomBreakProbability(
  profile: PersistentFunctionalProfile,
  installedProfiles: readonly PersistentFunctionalProfile[],
): boolean {
  return Boolean(
    profile.randomBreakOrDamageProfileId &&
    installedProfiles.some(
      (installed) =>
        installed.randomBreakOrDamageProfileId ===
        profile.randomBreakOrDamageProfileId,
    ),
  );
}

export function marginalUtilityScoreForPersistentInstall(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  capabilityDelta: RunnerPersistentInstallCapabilityDelta;
  duplicateRole: RunnerPersistentInstallDuplicateRole;
  installedSameFunctionalGroupCount: number;
  currentNeed: RunnerHandDevelopmentCurrentNeed;
  handSizeBonus: number;
}): number {
  switch (params.capabilityDelta) {
    case "new_coverage":
      return params.profile.breakerCoverage.length > 0 &&
        runnerNeedsCoverageFromHand(params.params.deckCapabilities)
        ? 1250
        : 950;
    case "stable_upgrade":
    case "risk_reduction":
      return 900;
    case "cost_upgrade":
      return 560;
    case "cumulative_capacity":
      return Math.round(
        (cumulativeNeedBaseScore(params.params, params.profile) +
          (params.profile.handSizeSupport ? params.handSizeBonus * 60 : 0)) *
          diminishingReturnFactor(params.installedSameFunctionalGroupCount),
      );
    case "synergy_support":
      return params.profile.bankTool ? 260 : 420;
    case "backup_only":
      return params.duplicateRole === "emergency_redundancy" ? 320 : 160;
    case "none":
      return params.duplicateRole === "redundant_duplicate" ? -900 : 80;
  }
}

export function cumulativeNeedBaseScore(
  params: EvaluateRunnerHandDevelopmentParams,
  profile: PersistentFunctionalProfile,
): number {
  switch (cumulativeNeedLevel(params, profile)) {
    case "high":
      return 760;
    case "medium":
      return 420;
    case "low":
      return 170;
  }
}

export function cumulativeNeedLevel(
  params: EvaluateRunnerHandDevelopmentParams,
  profile: PersistentFunctionalProfile,
): "high" | "medium" | "low" {
  if (profile.persistentEngineKind === "delayed_install_engine") {
    if (
      runnerDelayedInstallDemandCount(params.input) > 0 ||
      runnerStagedShellCounterDemand(params.input) > 0
    ) {
      return "high";
    }
    if (runnerHasDelayedInstallDoctrine(params)) return "medium";
  }
  if (profile.memorySupport) {
    const memory = params.deckCapabilities?.runner?.memoryProfile;
    if (memory?.missingMemoryPressure || (memory?.memoryAvailable ?? 99) <= 0) {
      return "high";
    }
    if (runnerUsefulProgramsInHandForPersistent(params.input) > 0)
      return "medium";
  }
  if (profile.damagePrevention || profile.handSizeSupport) {
    if (
      runnerHasRiskyInstalledBreaker(params.input) ||
      visibleRunnerThreat(params.input)
    ) {
      return "high";
    }
    if (
      profile.handSizeSupport &&
      params.input.playerView.own.gripOrHq.length <= 3
    ) {
      return "medium";
    }
  }
  if (profile.bankTool) {
    if (params.input.playerView.own.credits <= 2) return "high";
    if (params.input.playerView.own.credits <= 5) return "medium";
  }
  if (
    profile.breakerStrengthSupport ||
    profile.iceStrengthReduction ||
    profile.recurringBreakerEconomy
  ) {
    const hasBoundRestrictedRunCreditDemand =
      profile.recurringBreakerEconomy &&
      params.rigDemandProjection?.roleDemands.some(
        (demand) =>
          demand.capabilityId.startsWith("restricted_run_credit:") &&
          demand.providers.some(
            (p) => p.cardInstanceId === profile.sourceCardInstanceId,
          ) &&
          profile.restrictedRunCreditUses.some((use) =>
            demand.capabilityId.endsWith(use),
          ),
      ) === true;
    if (hasBoundRestrictedRunCreditDemand) return "high";
    const projection = params.rigDemandProjection;
    const retained = projection?.cardRetentionFacts.find(
      (fact) => fact.cardInstanceId === profile.sourceCardInstanceId,
    );
    // A preferred, admitted development milestone survives its memory setup.
    // It is finite support value for this exact hand card, not spare run cash.
    if (
      profile.recurringBreakerEconomy &&
      retained?.retentionValue === "preferred" &&
      retained.installReadiness === "next_milestone_legal" &&
      projection?.roleDemands.some(
        (demand) =>
          retained.boundDemandIds.includes(demand.demandId) &&
          demand.ownerModuleId === "runner.develop_board_and_hand" &&
          demand.sourceKind === "admission_checked_development" &&
          demand.capabilityId ===
            "strategic_support:recurring_breaker_credits" &&
          demand.requirement === "preferred_simultaneously" &&
          demand.providers.some(
            (provider) =>
              provider.cardInstanceId === profile.sourceCardInstanceId &&
              provider.acquisitionState === "in_hand",
          ),
      )
    ) {
      return "medium";
    }
    if (profile.recurringBreakerEconomy && params.rigDemandProjection) {
      return "low";
    }
    const sourceId = params.input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === profile.sourceCardInstanceId,
    )?.definitionId;
    const hasInstalledBreaker = (params.input.playerView.own.rig ?? []).some(
      (card) =>
        !card.maintenance &&
        (!profile.recurringBreakerEconomy ||
          breakerAcceptsCreditSource(sourceId, card.definitionId)) &&
        looksLikeBreaker(card, signalsForCard(card, []).text) &&
        restrictedRunCreditsCanUseBreaker(
          profile.restrictedRunCreditUses,
          card,
        ),
    );
    if (hasInstalledBreaker && params.input.playerView.own.credits <= 5) {
      return "high";
    }
    if (hasInstalledBreaker) return "medium";
  }
  if (
    profile.accessSupport &&
    (params.strategicIntent?.pressureVectors.length ?? 0) > 0
  ) {
    return "medium";
  }
  return "low";
}

function restrictedRunCreditsCanUseBreaker(
  uses: readonly string[],
  breaker: VisibleCard,
): boolean {
  if (uses.length === 0) return true;
  const signals = signalsForCard(breaker, []);
  const traits = new Set([
    ...(breaker.subtypes ?? []).map((subtype) =>
      subtype.toLocaleLowerCase("en-US"),
    ),
    ...signals.roles.map((role) => role.toLocaleLowerCase("en-US")),
  ]);
  return uses.some((use) =>
    use === "using_killer_during_run"
      ? traits.has("killer") || traits.has("breaker_killer")
      : use === "using_icebreaker_during_run_non_noisy"
        ? !traits.has("noisy") && !traits.has("breaker_noisy")
        : use === "using_icebreaker_during_run",
  );
}

export function runnerHasDelayedInstallDoctrine(
  params: EvaluateRunnerHandDevelopmentParams,
): boolean {
  const intent = params.strategicIntent;
  return Boolean(
    intent?.engineLineIds?.includes("runner.engine.delayed_install") &&
    intent.engineProviders?.some(
      (provider) =>
        provider.capabilities.includes("runner.staging.delayed_install") &&
        provider.persistence === "persistent" &&
        provider.additivity === "additive_by_trigger_cadence",
    ),
  );
}

export function runnerDelayedInstallDemandCount(
  input: AiDecisionInput,
): number {
  return input.playerView.own.gripOrHq.filter(
    (card) =>
      card.known !== false &&
      (card.type === "program" || card.type === "hardware") &&
      (visibleOrRuntimeNumber(card, "installCost") ??
        visibleOrRuntimeNumber(card, "cost") ??
        0) > 0,
  ).length;
}

export function runnerStagedShellCounterDemand(input: AiDecisionInput): number {
  return (input.playerView.specialZones?.setAside ?? []).reduce(
    (sum, card) => sum + Math.max(0, card.counters?.shell ?? 0),
    0,
  );
}

export function looksLikeDelayedInstallEngine(signals: CardSignals): boolean {
  return signals.structuredEffects.some(
    (effect) =>
      effect.kind === "install" &&
      effect.timing === "persistent" &&
      effect.target === "setup.install_countdown" &&
      effect.repeatable === true,
  );
}

export function diminishingReturnFactor(
  installedSameFunctionalGroupCount: number,
): number {
  if (installedSameFunctionalGroupCount <= 0) return 1;
  if (installedSameFunctionalGroupCount === 1) return 0.6;
  if (installedSameFunctionalGroupCount === 2) return 0.3;
  return 0.15;
}

export function opportunityPenaltyForPersistentInstall(params: {
  profile: PersistentFunctionalProfile;
  capabilityDelta: RunnerPersistentInstallCapabilityDelta;
  duplicateRole: RunnerPersistentInstallDuplicateRole;
  installCost: number;
  newFunctionalCoverage: readonly string[];
}): number {
  let penalty = 0;
  if (params.duplicateRole === "redundant_duplicate") penalty -= 480;
  if (params.duplicateRole === "useful_backup") penalty -= 80;
  if (params.profile.riskyBreaker && params.capabilityDelta === "backup_only") {
    penalty -= 260;
  }
  if (
    params.installCost > 0 &&
    params.newFunctionalCoverage.length === 0 &&
    (params.capabilityDelta === "backup_only" ||
      params.capabilityDelta === "none")
  ) {
    penalty -= 180;
  }
  return penalty;
}

/** Bounded conditional investment value, never current cash or future LegalActions.
 * Only the current exact installation may execute; income is revalidated after it. */
export function persistentIncomeInstallRecovery(
  input: AiDecisionInput,
  card: VisibleCard,
  action: LegalAction,
  installCost: number,
  creditsAfterInstall: number,
):
  | { incomePerClick: number; recoveryClicks: number; creditGain: number }
  | undefined {
  const own = input.playerView.own;
  if (
    input.side !== "runner" ||
    input.playerView.activeSide !== "runner" ||
    !Array.isArray(own.rig) ||
    !own.gripOrHq.some(
      (c) =>
        c.instanceId === card.instanceId &&
        c.definitionId === card.definitionId,
    ) ||
    input.playerView.timingPoint !== "runner_action.main" ||
    action.type !== "install_card" ||
    action.side !== "runner" ||
    action.source !== card.instanceId ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.timingPoint !== input.playerView.timingPoint ||
    !input.legalActions.some((a) => a.actionId === action.actionId) ||
    action.payload?.runnerProgramTrashBeforeInstall ||
    action.payload?.hostOnCardId ||
    action.targetRequirements.length > 1 ||
    action.targetRequirements.some(
      (target) =>
        target.kind !== "card" ||
        target.side !== "runner" ||
        target.zoneScope?.length !== 1 ||
        target.zoneScope[0] !== "runner.grip" ||
        target.visibility !== "known_to_actor",
    ) ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => k !== "clicks" && k !== "credits"),
    ) ||
    actionClickCost(action) !== 1 ||
    actionCreditCost(action) !== installCost ||
    !Number.isSafeInteger(creditsAfterInstall) ||
    creditsAfterInstall < 0 ||
    creditsAfterInstall !== own.credits - installCost ||
    !Number.isSafeInteger(own.clicks) ||
    !card.known ||
    card.controller !== "runner" ||
    own.tags > 0 ||
    runnerVisibleRemoteScoreThreat(input) ||
    own.agendaPoints >= input.playerView.agendaPointsToWin - 2 ||
    input.playerView.opponent.agendaPoints >=
      input.playerView.agendaPointsToWin - 2 ||
    (card.type === "program" &&
      (!Number.isSafeInteger(own.memoryUsed) ||
        !Number.isSafeInteger(own.memoryLimit) ||
        !Number.isSafeInteger(card.memoryCost) ||
        own.memoryUsed! + card.memoryCost! > own.memoryLimit!))
  )
    return undefined;
  const damage = runnerDamageThreatAssessment(input).flatlineRisk;
  if (damage.level === "critical" || damage.activeDeliverySourceCount > 0)
    return undefined;
  // A scored damage payoff is conditional. Keep one action for restoring
  // the existing grip floor, and do not spend a live run-response reserve.
  const replacesCard = own.gripOrHq.length - 1 < damage.recommendedHandFloor;
  if (
    damage.level === "confirmed" &&
    publicRunnerTurnObservations(input, input.playerView.turnSerial).runs > 0
  )
    return undefined;
  if (
    replacesCard &&
    (damage.level !== "confirmed" ||
      own.gripOrHq.length !== damage.recommendedHandFloor ||
      own.stackOrRdCount < 1 ||
      !input.legalActions.some(
        (a) =>
          a.type === "draw_card" &&
          a.source === "basic_action" &&
          a.expiresAtStateVersion === input.playerView.stateVersion &&
          a.payload?.projectedNetHandDelta === 1 &&
          visibleRunnerDrawTaxSourceCosts(input.playerView.servers).every((cost) => cost === 0) &&
          actionClickCost(a) === 1 &&
          a.costs.every((cost) =>
            Object.keys(cost).every(
              (key) =>
                key === "clicks" || (key === "credits" && cost.credits === 0),
            ),
          ),
      ))
  )
    return undefined;
  const currentIncome = visibleRunnerPreparationIncomePerClick(own.rig!);
  // The canonical Engine fact excludes conditional, finite, draw-linked and limited income.
  const incomePerClick = visibleRunnerPreparationIncomePerClick([card]);
  if (incomePerClick <= currentIncome) return undefined;
  const recoveryClicks = Math.max(
    0,
    Math.ceil(
      (desiredCreditReserveForPersistentEngine(input) - creditsAfterInstall) /
        incomePerClick,
    ),
  );
  if (
    recoveryClicks === 0 ||
    recoveryClicks > own.clicks - 1 - Number(replacesCard)
  )
    return undefined;
  return {
    incomePerClick,
    recoveryClicks,
    creditGain: recoveryClicks * incomePerClick,
  };
}

export function reservePenaltyForPersistentInstall(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  card: VisibleCard;
  action: LegalAction;
  installCost: number;
  creditsAfterInstall: number;
  handAfterInstall: number;
}): number {
  if (params.installCost <= 0) return 0;
  if (proactiveHandCapacitySetupMaySpendReserve(params)) return 0;
  const minimumCreditFloor = minimumCreditFloorForPersistentInstall(
    params.params.input,
  );
  const visibleRemoteScoreThreat = runnerVisibleRemoteScoreThreat(
    params.params.input,
  );
  const desiredCreditReserve = desiredCreditReserveForPersistentEngine(
    params.params.input,
  );
  const incomeRecovery = persistentIncomeInstallRecovery(
    params.params.input,
    params.card,
    params.action,
    params.installCost,
    params.creditsAfterInstall,
  );
  const creditsAfterRecovery =
    params.creditsAfterInstall + (incomeRecovery?.creditGain ?? 0);
  if (creditsAfterRecovery < minimumCreditFloor) return -900;
  if (visibleRemoteScoreThreat && creditsAfterRecovery < 6) return -1300;
  if (creditsAfterRecovery < desiredCreditReserve) return -420;
  return 0;
}

export function proactiveHandCapacitySetupMaySpendReserve(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  card: VisibleCard;
  action: LegalAction;
  installCost: number;
  creditsAfterInstall: number;
  handAfterInstall: number;
}): boolean {
  const handSizeBonus = Math.max(0, params.card.maxHandSizeBonus ?? 0);
  const input = params.params.input;
  return (
    params.profile.handSizeSupport &&
    handSizeBonus > 0 &&
    params.installCost <= handSizeBonus &&
    params.creditsAfterInstall >= 0 &&
    params.handAfterInstall >= 2 &&
    input.playerView.own.stackOrRdCount > 0 &&
    input.playerView.own.tags === 0 &&
    input.playerView.own.clicks - actionClickCost(params.action) >= 2 &&
    !visibleRunnerThreat(input) &&
    !runnerVisibleRemoteScoreThreat(input)
  );
}

export function desiredCreditReserveForPersistentEngine(
  input: AiDecisionInput,
): number {
  if (runnerVisibleRemoteScoreThreat(input)) return 6;
  return runnerHasRiskyInstalledBreaker(input) ? 5 : 4;
}

export function minimumCreditFloorForPersistentInstall(
  input: AiDecisionInput,
): number {
  if (runnerVisibleRemoteScoreThreat(input)) return 6;
  return runnerHasRiskyInstalledBreaker(input) ? 3 : 2;
}

export function handBufferPenaltyForPersistentInstall(params: {
  params: EvaluateRunnerHandDevelopmentParams;
  profile: PersistentFunctionalProfile;
  handAfterInstall: number;
  duplicateRole: RunnerPersistentInstallDuplicateRole;
}): number {
  if (params.profile.damagePrevention || params.profile.handSizeSupport)
    return 0;
  if (
    params.profile.randomBreakOrDamageProfileId &&
    params.duplicateRole !== "none" &&
    params.handAfterInstall <
      (params.profile.randomBreakMaxSingleFailureDamage ?? 1)
  ) {
    return -1800;
  }
  if (
    params.duplicateRole === "redundant_duplicate" &&
    params.profile.actionGatedUtility
  ) {
    if (params.handAfterInstall <= 0) return -1000;
    if (params.handAfterInstall <= 2) return -780;
    if (params.handAfterInstall <= 3) return -520;
    return -240;
  }
  const riskyContext =
    runnerHasRiskyInstalledBreaker(params.params.input) ||
    (params.profile.riskyBreaker && params.duplicateRole !== "none");
  if (!riskyContext) return 0;
  if (params.handAfterInstall <= 0) return -1000;
  if (params.handAfterInstall <= 2) return -780;
  if (params.handAfterInstall <= 3) return -520;
  return 0;
}

export function muPressurePenaltyForPersistentInstall(params: {
  memoryAfterInstall?: number;
  card: VisibleCard;
}): number {
  if (params.memoryAfterInstall === undefined) return 0;
  if (params.memoryAfterInstall < 0) return -820;
  if (params.card.type === "program" && params.memoryAfterInstall === 0) {
    return -320;
  }
  return 0;
}

export function persistentInstallEvidence(params: {
  profile: PersistentFunctionalProfile;
  engineAssessment: RunnerPersistentEngineAssessment;
  replacementAssessment: RunnerPersistentDeckReplacementAssessment;
  capabilityDelta: RunnerPersistentInstallCapabilityDelta;
  stackabilityClass: RunnerPersistentInstallStackabilityClass;
  duplicateRole: RunnerPersistentInstallDuplicateRole;
  installedSameDefinitionCount: number;
  installedSameFunctionalGroupCount: number;
  newFunctionalCoverage: readonly string[];
  installCost: number;
  creditsAfterInstall: number;
  handAfterInstall: number;
  memoryAfterInstall?: number;
  protectedCreditReserve?: number;
  safeInstallTargetCredits?: number;
  marginalUtilityScore: number;
  opportunityPenalty: number;
  reservePenalty: number;
  handBufferPenalty: number;
  muPressurePenalty: number;
  displacementPenalty: number;
  rigDemandFitScore: number;
  finalInstallFit: number;
  handSizeBonus: number;
  role: RunnerHandDevelopmentRole;
  installedSameRandomBreakProfileCount: number;
  breakerVariantEvidence: readonly string[];
}): string[] {
  const randomBreakProbability =
    params.profile.randomBreakSuccessProbabilityPerAttempt;
  const randomBreakProbabilityBefore =
    randomBreakProbability !== undefined
      ? combinedIndependentSuccessProbability(
          randomBreakProbability,
          params.installedSameRandomBreakProfileCount,
        )
      : undefined;
  const randomBreakProbabilityAfter =
    randomBreakProbability !== undefined
      ? combinedIndependentSuccessProbability(
          randomBreakProbability,
          params.installedSameRandomBreakProfileCount + 1,
        )
      : undefined;
  return [
    `persistent_install_role:${params.role}`,
    `persistent_functional_coverage:${params.profile.functionalCoverage.join("|") || "none"}`,
    `non_additive_utility_families:${params.profile.nonAdditiveUtilityFamilies.join("|") || "none"}`,
    `new_functional_coverage:${params.newFunctionalCoverage.join("|") || "none"}`,
    `stackability_class:${params.stackabilityClass}`,
    `capability_delta:${params.capabilityDelta}`,
    `duplicate_role:${params.duplicateRole}`,
    ...params.engineAssessment.evidence,
    ...params.replacementAssessment.evidence,
    ...(params.profile.randomBreakOrDamageProfileId
      ? [
          `random_break_or_damage_profile:${params.profile.randomBreakOrDamageProfileId}`,
          `random_break_attempts_before:${params.installedSameRandomBreakProfileCount}`,
          `random_break_success_probability_before:${formatProbability(randomBreakProbabilityBefore)}`,
          `random_break_success_probability_after:${formatProbability(randomBreakProbabilityAfter)}`,
          `random_break_success_probability_delta:${formatProbability(
            randomBreakProbabilityAfter !== undefined &&
              randomBreakProbabilityBefore !== undefined
              ? randomBreakProbabilityAfter - randomBreakProbabilityBefore
              : undefined,
          )}`,
        ]
      : []),
    ...params.breakerVariantEvidence,
    `install_cost:${params.installCost}`,
    `credits_after_install:${params.creditsAfterInstall}`,
    `hand_after_install:${params.handAfterInstall}`,
    ...(params.memoryAfterInstall !== undefined
      ? [`memory_after_install:${params.memoryAfterInstall}`]
      : []),
    ...(params.protectedCreditReserve !== undefined
      ? [`protected_credit_reserve:${params.protectedCreditReserve}`]
      : []),
    ...(params.safeInstallTargetCredits !== undefined
      ? [`safe_install_target_credits:${params.safeInstallTargetCredits}`]
      : []),
    `marginal_utility_score:${params.marginalUtilityScore}`,
    `opportunity_penalty:${params.opportunityPenalty}`,
    `reserve_penalty:${params.reservePenalty}`,
    `hand_buffer_penalty:${params.handBufferPenalty}`,
    `mu_pressure_penalty:${params.muPressurePenalty}`,
    `displacement_penalty:${params.displacementPenalty}`,
    `rig_demand_fit_score:${params.rigDemandFitScore}`,
    `final_install_fit:${params.finalInstallFit}`,
    ...(params.profile.handSizeSupport && params.handSizeBonus > 0
      ? [
          `hand_size_option_capacity:+${params.handSizeBonus}`,
          "hand_size_damage_buffer_setup:true",
        ]
      : []),
    ...(params.duplicateRole === "redundant_duplicate"
      ? ["why_duplicate_install_deferred:low_marginal_utility"]
      : []),
    ...(params.duplicateRole === "redundant_duplicate" &&
    params.profile.actionGatedUtility
      ? [
          "non_additive_utility_duplicate",
          "action_gated_utility_already_installed",
        ]
      : []),
    ...(params.duplicateRole !== "none" &&
    params.duplicateRole !== "redundant_duplicate"
      ? [`why_duplicate_install_allowed:${params.duplicateRole}`]
      : []),
    ...(params.handBufferPenalty < 0
      ? ["duplicate_install_reduces_damage_buffer"]
      : []),
    ...(params.profile.damagePrevention || params.profile.handSizeSupport
      ? ["why_support_over_duplicate_breaker:damage_or_hand_buffer"]
      : []),
    ...(params.capabilityDelta === "cumulative_capacity"
      ? ["why_cumulative_copy_still_useful:bounded_diminishing_returns"]
      : []),
  ];
}

export function combinedIndependentSuccessProbability(
  successProbabilityPerAttempt: number,
  attempts: number,
): number {
  const boundedProbability = Math.max(
    0,
    Math.min(1, successProbabilityPerAttempt),
  );
  return 1 - (1 - boundedProbability) ** Math.max(0, attempts);
}

export function formatProbability(value: number | undefined): string {
  return value === undefined
    ? "unknown"
    : String(Math.round(value * 1000) / 1000);
}

export function runnerHasRiskyInstalledBreaker(
  input: AiDecisionInput,
): boolean {
  return (input.playerView.own.rig ?? []).some(
    (card) =>
      persistentFunctionalProfileForCard(card, signalsForCard(card, []).text)
        .riskyBreaker,
  );
}

export function runnerVisibleRemoteScoreThreat(
  input: AiDecisionInput,
): boolean {
  return input.playerView.servers.some(
    (server) =>
      isRemoteServerId(server.id) &&
      server.root.some(
        (card) =>
          card.known &&
          (card.type === "agenda" ||
            card.advancementRequirement !== undefined ||
            (card.advancementCounters ?? 0) > 0),
      ),
  );
}

export function runnerUsefulProgramsInHandForPersistent(
  input: AiDecisionInput,
): number {
  return input.playerView.own.gripOrHq.filter(
    (card) =>
      card.known !== false &&
      card.type === "program" &&
      (visibleOrRuntimeNumber(card, "memoryCost") ?? 0) > 0,
  ).length;
}

export function actionMatchesCard(
  action: LegalAction,
  card: VisibleCard,
): boolean {
  if (action.side !== "runner") return false;
  const persistentDevelopment = persistentDevelopmentActionProjection(action);
  if (persistentDevelopment) {
    if (!persistentDevelopment.developsGripCard) return false;
    return persistentDevelopment.targetCardId === card.instanceId;
  }
  if (
    action.type !== "install_card" &&
    action.type !== "play_event" &&
    action.type !== "trigger_ability" &&
    action.type !== "activated_card_ability"
  ) {
    return false;
  }
  const payload = action.payload ?? {};
  const instanceIds = [
    action.source !== "basic_action" && action.source !== "game_rule"
      ? action.source
      : undefined,
    payload.cardId,
    payload.sourceCardId,
  ].filter((value): value is string => typeof value === "string");
  if (instanceIds.length > 0) return instanceIds.includes(card.instanceId);
  if (card.definitionId === undefined) return false;
  return (
    payload.sourceDefinitionId === card.definitionId ||
    payload.cardDefinitionId === card.definitionId ||
    payload.targetCardDefinitionId === card.definitionId
  );
}

export function candidateMatchesCard(
  candidate: ActionSemanticCandidate,
  card: VisibleCard,
): boolean {
  const sourceMatches =
    candidate.sourceCardInstanceId !== undefined
      ? candidate.sourceCardInstanceId === card.instanceId
      : candidate.sourceDefinitionId !== undefined
        ? candidate.sourceDefinitionId === card.definitionId
        : candidate.sourceCardId === card.instanceId ||
          candidate.sourceCardId === card.definitionId;
  return candidate.actorSide === "runner" && sourceMatches;
}

export function actionCreditCost(action: LegalAction): number | undefined {
  const values = action.costs
    .map((cost) => cost.credits)
    .filter((value): value is number => typeof value === "number");
  if (values.length === 0) return undefined;
  return values.reduce((sum, value) => sum + value, 0);
}

export function visibleOrRuntimeNumber(
  card: VisibleCard,
  key: "installCost" | "cost" | "memoryCost",
): number | undefined {
  const visibleValue = card[key];
  if (typeof visibleValue === "number") return visibleValue;
  if (!card.definitionId) return undefined;
  const runtimeValue = runtimeDefinition(card.definitionId)?.numeric?.[key];
  return typeof runtimeValue === "number" ? runtimeValue : undefined;
}

type RuntimeCardInfo = {
  title?: string;
  type?: string;
  subtypes?: readonly string[];
  text?: string;
  numeric?: Partial<
    Record<"installCost" | "cost" | "memoryCost", number | null>
  >;
};

export function runtimeDefinition(
  cardId: CardDefinitionId,
): RuntimeCardInfo | undefined {
  return RUNTIME_CARDS[cardId] as RuntimeCardInfo | undefined;
}

export function memoryAvailableFor(
  params: EvaluateRunnerHandDevelopmentParams,
): number | undefined {
  const deckCapabilityMemory =
    params.deckCapabilities?.runner?.memoryProfile.memoryAvailable;
  if (deckCapabilityMemory !== undefined) return deckCapabilityMemory;
  const used = params.input.playerView.own.memoryUsed;
  const limit = params.input.playerView.own.memoryLimit;
  if (used === undefined || limit === undefined) return undefined;
  return Math.max(0, limit - used);
}

export function memoryBlocked(context: CardContext): boolean {
  return (
    context.memoryCost !== undefined &&
    context.memoryCost > 0 &&
    context.memoryAvailable !== undefined &&
    context.memoryCost > context.memoryAvailable
  );
}

export function looksLikeBreaker(card: VisibleCard, text: string): boolean {
  return (
    card.type === "program" &&
    ((card.subtypes ?? []).some((subtype) =>
      runnerHandTokensIncludeAny(runnerHandTextTokens(subtype), [
        "breaker",
        "icebreaker",
        "fracter",
        "decoder",
        "killer",
      ]),
    ) ||
      runnerHandTokensIncludeInOrder(
        runnerHandTextTokens(text),
        "break",
        "subroutine",
      ))
  );
}

export function looksLikeMemorySupport(
  card: VisibleCard,
  text: string,
): boolean {
  return (
    (typeof card.memoryLimitBonus === "number" &&
      Number.isFinite(card.memoryLimitBonus) &&
      card.memoryLimitBonus > 0) ||
    runnerHandTextHasMemorySupportSignal(card.rulesText ?? text)
  );
}

export function looksLikeBankTool(text: string): boolean {
  return runnerHandTextHasBankToolSignal(text);
}

export function looksLikeEconomyTool(text: string): boolean {
  return runnerHandTextHasEconomyToolSignal(text);
}

export function looksLikeDrawOrSearch(text: string): boolean {
  return runnerHandTextHasDrawOrSearchSignal(text);
}

export function looksLikeDefense(text: string): boolean {
  return runnerHandTextHasDefenseSignal(text);
}

export function looksLikeAccessPayoff(text: string): boolean {
  return runnerHandTextHasAccessPayoffSignal(text);
}

export function looksLikeRunEvent(card: VisibleCard, text: string): boolean {
  return card.type === "event" && runnerHandTextHasRunEventSignal(text);
}

export function looksRepeatUseful(text: string): boolean {
  return runnerHandTextHasRepeatUsefulSignal(text);
}

export function looksPotentiallyPlayable(
  card: VisibleCard,
  text: string,
): boolean {
  return (
    card.type === "program" ||
    card.type === "hardware" ||
    card.type === "resource" ||
    card.type === "event" ||
    runnerHandTextHasPlayableSignal(text)
  );
}

export function runnerNeedsCoverageFromHand(
  deckCapabilities: DeckCapabilityProfile | undefined,
): boolean {
  const matrix = deckCapabilities?.runner?.breakerCoverageMatrix;
  if (!matrix) return false;
  return Object.values(matrix).some(
    (state) => state.inHand && !state.installed,
  );
}

export function roleMatchesStrategicIntent(
  role: RunnerHandDevelopmentRole,
  intent: RunnerStrategicIntentProfile | undefined,
): boolean {
  if (!intent) return false;
  const setupEngine = new Set(intent.setupEngine);
  if (
    role === "delayed_install_engine" &&
    intent.engineLineIds?.includes("runner.engine.delayed_install") &&
    intent.engineProviders?.some(
      (provider) =>
        provider.capabilities.includes("runner.staging.delayed_install") &&
        provider.additivity === "additive_by_trigger_cadence",
    )
  ) {
    return true;
  }
  if (
    (role === "breaker_or_rig_piece" || role === "memory_support") &&
    (setupEngine.has("runner.rig_first") ||
      setupEngine.has("runner.search_breaker_setup"))
  ) {
    return true;
  }
  if (
    (role === "economy_engine" || role === "bank_tool") &&
    setupEngine.has("runner.economy_setup_before_pressure")
  ) {
    return true;
  }
  if (
    role === "draw_or_search_engine" &&
    (setupEngine.has("runner.draw_or_search_setup") ||
      setupEngine.has("runner.search_breaker_setup"))
  ) {
    return true;
  }
  if (
    (role === "access_payoff" || role === "run_event") &&
    (intentHasPressure(intent) ||
      intent.executionStyle === "runner.run_event_tempo")
  ) {
    return true;
  }
  return false;
}

export function intentHasPressure(
  intent: RunnerStrategicIntentProfile | undefined,
): boolean {
  return (intent?.pressureVectors.length ?? 0) > 0;
}

export function persistentInstallRouteBlocked(
  evaluation: RunnerPersistentInstallEvaluation,
): boolean {
  return (
    evaluation.engineAssessment.readiness === "blocked" ||
    evaluation.replacementAssessment.status === "blocked_unvalued_loss" ||
    evaluation.displacementPenalty < 0 ||
    evaluation.muPressurePenalty < 0 ||
    evaluation.reservePenalty <= -900 ||
    evaluation.handBufferPenalty <= -780
  );
}

export function rolePriority(role: RunnerHandDevelopmentRole): number {
  switch (role) {
    case "breaker_or_rig_piece":
      return 700;
    case "delayed_install_engine":
      return 660;
    case "memory_support":
      return 680;
    case "maintenance_support":
      return 600;
    case "bank_tool":
      return 650;
    case "economy_engine":
      return 640;
    case "access_payoff":
      return 620;
    case "run_event":
      return 580;
    case "draw_or_search_engine":
      return 560;
    case "defense_support":
      return 420;
    case "duplicate_or_low_value":
      return 120;
    case "unknown":
      return 80;
  }
}

export function availabilityPriority(
  availability: RunnerHandDevelopmentAvailability,
): number {
  switch (availability) {
    case "legal_now":
      return 90;
    case "missing_credits":
      return -80;
    case "missing_mu":
      return -120;
    case "timing_blocked":
      return -70;
    case "not_relevant_now":
      return -190;
  }
}

export function fitPriority(fit: RunnerHandDevelopmentStrategicFit): number {
  switch (fit) {
    case "strong":
      return 120;
    case "medium":
      return 40;
    case "blocked":
      return -20;
    case "weak":
      return -90;
  }
}

export function needPriority(need: RunnerHandDevelopmentCurrentNeed): number {
  switch (need) {
    case "acute":
      return 180;
    case "useful_now":
      return 110;
    case "setup":
      return 50;
    case "later":
      return -50;
    case "none":
      return -170;
  }
}

export function clampPriority(value: number): number {
  return Math.max(0, Math.min(1000, value));
}

export { sortedUnique };
