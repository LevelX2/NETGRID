import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { AI_HINTS_BY_CARD, type AiCardHint } from "./ai-hints";
import {
  deckDoctrineRoleIsAgenda,
  deckDoctrineRoleIsBreaker,
  deckDoctrineRoleIsIce,
  rolesForDeckDoctrineCard,
} from "./deck-doctrine-card-roles";
import { rolesMatch } from "./role-match";
import type { AiDecisionInputWithDeckCapabilities } from "./runtime/ai-decision-input-types";
import {
  currentCorpPlaybook,
  hasInstallmentOperation,
  termBudget,
} from "./corp-deck-playbook";
import { corpScoredActionIncomeProfile } from "./corp/economy/repeatable-income-profile";
import { readCorpCounterBankPreparationQuote } from "./plans/corp-counter-bank-preparation-quote";

export type OpeningHandEvaluation = {
  decision: "keep" | "mulligan";
  score: number;
  reasons: string[];
  evidence: string[];
};

export type CorpOpeningHandEvaluation = OpeningHandEvaluation;
export type RunnerOpeningHandEvaluation = OpeningHandEvaluation;

export function evaluateCorpOpeningHand(
  input: AiDecisionInput,
): CorpOpeningHandEvaluation {
  const handCards = input.playerView.own.gripOrHq.map((card) =>
    corpOpeningCard(card),
  );
  const handRoleGroups = handCards.map((card) => card.roles);
  const agendaCount = handCards.filter((card) => card.type === "agenda").length;
  const opening = protectedOpeningHand(input);
  const heldIce = handCards.filter((card) => card.type === "ice").length;
  // A transfer can make the opening viable, but cannot activate the ICE.
  const iceCount =
    opening === "counter_transfer" || opening === "missing_financing"
      ? 0
      : heldIce;
  const economyCount = handCards.filter((entry) =>
    corpOpeningCardProvidesLiquidity(input, entry),
  ).length;
  const remoteRootCount = countOpeningCardsWithRole(
    handRoleGroups,
    corpOpeningRoleIsRemoteRoot,
  );
  const semanticContext = openingSemanticContext(input);
  const strategySet = new Set(semanticContext.strategies);
  const hasScorelineStrategy =
    strategySet.has("corp.remote_scoring") ||
    strategySet.has("corp.rush_score") ||
    strategySet.has("corp.fast_advance");
  const hasRemoteProtectionSupport =
    semanticContext.corpRemoteProtectionTools > 0 ||
    strategySet.has("corp.ice_tax_glacier");
  const strategyAssessment = assessCorpOpeningStrategies(
    handCards,
    semanticContext,
    iceCount,
    economyCount,
    input.playerView.own.credits,
  );
  let score = 0;
  const reasons: string[] = [];
  const evidence = [
    `opening_agendas:${agendaCount}`,
    `opening_ice:${heldIce}`,
    ...(opening ? [`opening_usable_ice:${iceCount}`] : []),
    `opening_economy:${economyCount}`,
    `opening_conditional_cards:${strategyAssessment.conditionalCardCount}`,
    `opening_executable_strategy_lines:${strategyAssessment.executableLines.join(",") || "none"}`,
    `opening_supported_strategy_lines:${strategyAssessment.supportedLines.join(",") || "none"}`,
    ...semanticOpeningEvidence(semanticContext),
  ];

  score += iceCount >= 2 ? 25 : iceCount === 1 ? 16 : 0;
  if (iceCount === 0) reasons.push("no_opening_ice");
  score += economyCount >= 1 ? 20 : input.playerView.own.credits >= 5 ? 10 : 0;
  if (economyCount === 0) reasons.push("no_opening_economy");
  score +=
    agendaCount === 0
      ? 20
      : agendaCount === 1
        ? 17
        : agendaCount === 2 && iceCount >= 2
          ? 9
          : 0;
  if (agendaCount >= 3) reasons.push("agenda_flood");
  score +=
    iceCount > 0 && agendaCount <= 2
      ? 15
      : remoteRootCount > 0 && hasRemoteProtectionSupport
        ? 10
        : 0;
  score +=
    economyCount > 0 || input.playerView.own.gripOrHq.length >= 4 ? 10 : 0;
  score +=
    hasScorelineStrategy && iceCount > 0 && agendaCount <= 2
      ? 10
      : hasRemoteProtectionSupport && iceCount >= 2
        ? 10
        : 5;
  score += strategyAssessment.score;

  if (opening) evidence.push(`opening_protected_score:${opening}`);
  const lacksExecutableOpening =
    opening === "missing_financing" ||
    (iceCount === 0 && strategyAssessment.executableLines.length === 0);
  if (lacksExecutableOpening) {
    score = Math.min(score, 42);
    reasons.push("no_executable_opening_line");
    evidence.push("opening_viability_cap:42");
  }

  if (agendaCount >= 3 && iceCount === 0) score = Math.min(score, 28);
  if (agendaCount >= 3 && economyCount === 0) score = Math.min(score, 38);
  if (!lacksExecutableOpening && iceCount >= 1 && economyCount >= 1) {
    reasons.push("opening_plan_supported");
  }
  const threshold =
    input.difficulty === "hard" ? 50 : input.difficulty === "easy" ? 58 : 54;
  return {
    decision: score >= threshold ? "keep" : "mulligan",
    score,
    reasons: reasons.length > 0 ? reasons : ["opening_hand_acceptable"],
    evidence,
  };
}

// Setup can assess visible material, not the mandatory draw or a future run.
function protectedOpeningHand(input: AiDecisionInput) {
  const book = currentCorpPlaybook(input);
  if (book?.opening !== "protected_score") return;
  const { credits, gripOrHq } = input.playerView.own;
  const ice = gripOrHq.filter((c) => c.known && c.type === "ice");
  if (ice.some((c) => c.rezCost !== undefined && c.rezCost <= credits))
    return "affordable_ice";
  if (
    hasInstallmentOperation(input) &&
    ice.some((c) => {
      if (!c.rezCost) return false;
      const budget = termBudget(input, credits, c.rezCost);
      return budget.covered && budget.creditsAfter >= 3;
    })
  )
    return "financed_ice";
  const limit = book.exposedBankLimit;
  if (
    limit &&
    credits >= limit + 1 &&
    gripOrHq.some(
      (c) =>
        c.known &&
        c.type === "agenda" &&
        c.advancementRequirement === limit + 1,
    ) &&
    gripOrHq.some(
      (c) =>
        c.rezCost === 0 &&
        readCorpCounterBankPreparationQuote(input, c, "corp_hq"),
    )
  )
    return "counter_transfer";
  return "missing_financing";
}

type CorpOpeningCard = {
  card: VisibleCard;
  type?: string;
  roles: string[];
  hint?: AiCardHint;
};

type CorpOpeningStrategyAssessment = {
  score: number;
  conditionalCardCount: number;
  executableLines: string[];
  supportedLines: string[];
};

function corpOpeningCard(card: VisibleCard): CorpOpeningCard {
  const hint =
    card.definitionId === undefined
      ? undefined
      : AI_HINTS_BY_CARD.get(card.definitionId);
  const roles = rolesForDeckDoctrineCard(card.definitionId);
  const type = card.type ?? hint?.cardType ?? openingTypeFromExactRoles(roles);
  return {
    card,
    ...(type ? { type } : {}),
    roles,
    ...(hint ? { hint } : {}),
  };
}

function openingTypeFromExactRoles(
  roles: readonly string[],
): string | undefined {
  if (roles.some((role) => role === "agenda" || role === "corp_score_agenda")) {
    return "agenda";
  }
  if (roles.some((role) => role === "ice" || role === "corp_install_ice")) {
    return "ice";
  }
  return undefined;
}

function corpOpeningCardProvidesLiquidity(
  input: AiDecisionInput,
  card: CorpOpeningCard,
): boolean {
  // A scored ability is not available in HQ. A bank with no counters
  // cannot fund the very advances that its transfer plan requires.
  if (
    card.type === "agenda" &&
    corpScoredActionIncomeProfile(card.card.definitionId)
  )
    return false;
  const bank = readCorpCounterBankPreparationQuote(input, card.card, "corp_hq");
  if (bank && bank.advancementCounters < bank.cashout.advancementCounterCost)
    return false;
  if (!card.hint) {
    return card.roles.some(openingRoleIsEconomy);
  }
  return (card.hint?.effects ?? []).some(
    (effect) =>
      (effect.kind === "economy" ||
        effect.kind === "action_economy" ||
        effect.kind === "start_of_turn_economy" ||
        effect.kind === "recurring_economy") &&
      effect.scope === "corp" &&
      effect.resource === "credits" &&
      (effect.amount ?? 0) > 0,
  );
}

function assessCorpOpeningStrategies(
  cards: readonly CorpOpeningCard[],
  context: OpeningSemanticContext,
  iceCount: number,
  economyCount: number,
  credits: number,
): CorpOpeningStrategyAssessment {
  const strategySet = new Set(context.strategies);
  const supportedLines: string[] = [];
  const executableLines: string[] = [];
  const supports = (card: CorpOpeningCard, strategyId: string) =>
    card.hint?.lineSupport?.some((line) => line === strategyId) === true ||
    card.hint?.strategySupportPairs?.some(
      (pair) => pair.strategyId === strategyId,
    ) === true;
  const fastAdvanceTools = cards.filter((card) =>
    supports(card, "corp.fast_advance"),
  );
  const agendas = cards.filter((card) => card.type === "agenda");
  if (strategySet.has("corp.fast_advance") && fastAdvanceTools.length > 0) {
    supportedLines.push("corp.fast_advance");
    if (agendas.length > 0 && (economyCount > 0 || credits >= 5)) {
      executableLines.push("corp.fast_advance");
    }
  }

  const tagEnablers = cards.filter((card) =>
    card.hint?.strategySupportPairs?.some(
      (pair) =>
        pair.strategyId === "corp.tag_trace_punish" && pair.role === "enabler",
    ),
  );
  const openingReadyTagEnablers = tagEnablers.filter(
    (card) =>
      !corpOpeningCardNeedsPriorRunnerActivity(card) &&
      !(iceCount === 0 && corpOpeningCardRequiresRemoteProtection(card)),
  );
  const punishPayoffs = cards.filter((card) =>
    card.hint?.strategySupportPairs?.some(
      (pair) =>
        pair.strategyId === "corp.tag_trace_punish" &&
        (pair.role === "punish_payoff" || pair.role === "win_condition"),
    ),
  );
  if (
    strategySet.has("corp.tag_trace_punish") &&
    (tagEnablers.length > 0 || punishPayoffs.length > 0)
  ) {
    supportedLines.push("corp.tag_trace_punish");
    if (
      openingReadyTagEnablers.length > 0 &&
      punishPayoffs.length > 0 &&
      (economyCount > 0 || credits >= 5)
    ) {
      executableLines.push("corp.tag_trace_punish");
    }
  }

  const damagePayoffs = cards.filter((card) =>
    card.hint?.strategySupportPairs?.some(
      (pair) =>
        pair.strategyId === "corp.damage_kill" &&
        (pair.role === "punish_payoff" || pair.role === "win_condition"),
    ),
  );
  if (strategySet.has("corp.damage_kill") && damagePayoffs.length > 0) {
    supportedLines.push("corp.damage_kill");
    if (
      openingReadyTagEnablers.length > 0 &&
      damagePayoffs.length > 0 &&
      (economyCount > 0 || credits >= 5)
    ) {
      executableLines.push("corp.damage_kill");
    }
  }

  const conditionalCardCount = cards.filter(
    corpOpeningCardIsConditional,
  ).length;
  return {
    score:
      Math.min(18, executableLines.length * 12) +
      Math.min(4, supportedLines.length * 2) -
      Math.max(0, conditionalCardCount - 2) * 3,
    conditionalCardCount,
    executableLines: sortedUnique(executableLines),
    supportedLines: sortedUnique(supportedLines),
  };
}

function corpOpeningCardNeedsPriorRunnerActivity(
  card: CorpOpeningCard,
): boolean {
  return (card.hint?.conditions ?? []).some((condition) =>
    [
      "requires_runner_tagged",
      "requires_runner_attempted_run_last_turn",
      "requires_runner_attempted_multiple_runs_last_turn",
      "requires_runner_trashed_node_last_turn",
      "requires_trace_success",
    ].includes(condition.kind),
  );
}

function corpOpeningCardRequiresRemoteProtection(
  card: CorpOpeningCard,
): boolean {
  return (
    card.type === "asset" ||
    card.type === "node" ||
    card.type === "upgrade" ||
    card.roles.some(corpOpeningRoleIsRemoteRoot)
  );
}

function corpOpeningCardIsConditional(card: CorpOpeningCard): boolean {
  return (card.hint?.conditions ?? []).some((condition) =>
    [
      "requires_runner_tagged",
      "requires_runner_attempted_run_last_turn",
      "requires_runner_attempted_multiple_runs_last_turn",
      "requires_installed_advanceable_card",
      "requires_score_window",
      "requires_trace_success",
    ].includes(condition.kind),
  );
}

export function evaluateRunnerOpeningHand(
  input: AiDecisionInput,
): RunnerOpeningHandEvaluation {
  const handCards = input.playerView.own.gripOrHq;
  const handRoleGroups = handCards.map((card) =>
    rolesForDeckDoctrineCard(card.definitionId),
  );
  const capabilityBreakerDefinitionIds =
    runnerOpeningCapabilityBreakerDefinitionIds(input);
  const breakerCount = handCards.filter((card, index) => {
    const roles = handRoleGroups[index] ?? [];
    return (
      roles.some(deckDoctrineRoleIsBreaker) ||
      (card.definitionId !== undefined &&
        capabilityBreakerDefinitionIds.has(card.definitionId))
    );
  }).length;
  const capabilityBreakerCount = handCards.filter(
    (card) =>
      card.definitionId !== undefined &&
      capabilityBreakerDefinitionIds.has(card.definitionId),
  ).length;
  const economyCount = handCards.filter((card, index) =>
    runnerOpeningHasIndependentEconomy(card, handRoleGroups[index] ?? []),
  ).length;
  const setupCount = countOpeningCardsWithRole(
    handRoleGroups,
    (role) =>
      role === "runner_program" ||
      role === "setup_runner" ||
      role === "setup_hardware" ||
      role === "runner_resource" ||
      role === "build_rig" ||
      role === "memory_support" ||
      role === "memory",
  );
  const pressureCount = countOpeningCardsWithRole(
    handRoleGroups,
    (role) =>
      role === "run_pressure" ||
      role === "pressure_rnd" ||
      role === "pressure_hq" ||
      role === "remote_contest" ||
      role === "multiaccess",
  );
  const executableDrawEconomyCount =
    runnerExecutableDrawEconomyOpeningCount(input);
  const handSize = input.playerView.own.gripOrHq.length;
  const semanticContext = openingSemanticContext(input);
  const strategySet = new Set(semanticContext.strategies);
  const breakerAccessCount =
    breakerCount + Math.min(1, semanticContext.runnerOpeningBreakerSearchTools);
  let score = 0;
  const reasons: string[] = [];
  const evidence = [
    `opening_breakers:${breakerCount}`,
    `opening_capability_breakers:${capabilityBreakerCount}`,
    `opening_breaker_search_tools:${semanticContext.runnerOpeningBreakerSearchTools}`,
    `opening_breaker_access:${breakerAccessCount}`,
    `opening_economy:${economyCount}`,
    `opening_setup:${setupCount}`,
    `opening_pressure:${pressureCount}`,
    `opening_executable_draw_economy:${executableDrawEconomyCount}`,
    ...semanticOpeningEvidence(semanticContext),
  ];

  score += breakerAccessCount >= 2 ? 24 : breakerAccessCount === 1 ? 18 : 0;
  if (breakerAccessCount === 0) reasons.push("no_opening_breaker_access");
  score +=
    economyCount >= 2
      ? 22
      : economyCount === 1
        ? 18
        : input.playerView.own.credits >= 5
          ? 8
          : 0;
  if (economyCount === 0) reasons.push("no_opening_economy");
  score += setupCount >= 3 ? 16 : setupCount >= 1 ? 10 : 0;
  score +=
    pressureCount > 0 && (breakerAccessCount > 0 || economyCount > 0)
      ? 12
      : pressureCount > 0
        ? 4
        : 0;
  score += handSize >= 4 && handSize <= 6 ? 14 : handSize >= 3 ? 8 : 0;
  if (breakerAccessCount === 0 && executableDrawEconomyCount > 0) {
    score += 20;
    reasons.push("opening_draw_economy_bridge_to_breaker_access");
  }

  if (
    strategySet.has("runner.rig_first") ||
    strategySet.has("runner.search.breaker")
  ) {
    score +=
      breakerAccessCount > 0 && setupCount > 0 ? 12 : setupCount > 0 ? 6 : 0;
  } else if (
    semanticContext.runnerEconomyTools > 0 &&
    strategySet.has("runner.economy_first")
  ) {
    score += economyCount > 0 ? 12 : 4;
  } else if (
    strategySet.has("runner.rnd_pressure") ||
    strategySet.has("runner.hq_pressure") ||
    strategySet.has("runner.remote_contest")
  ) {
    score +=
      pressureCount > 0 && (breakerAccessCount > 0 || economyCount > 0)
        ? 12
        : 4;
  } else {
    score += 6;
  }

  if (breakerAccessCount === 0 && economyCount === 0)
    score = Math.min(score, 30);
  if (pressureCount >= 3 && breakerAccessCount === 0) {
    score = Math.min(score, economyCount > 0 ? 44 : 32);
  }
  if (breakerAccessCount >= 1 && economyCount >= 1) {
    reasons.push("opening_runner_plan_supported");
  }
  const threshold =
    input.difficulty === "hard" ? 50 : input.difficulty === "easy" ? 58 : 54;
  return {
    decision: score >= threshold ? "keep" : "mulligan",
    score,
    reasons: reasons.length > 0 ? reasons : ["opening_hand_acceptable"],
    evidence,
  };
}

// Restricted credits support a consumer; they are not a stand-alone opening
// economy line. Count the consumer's income/draw separately instead of granting
// a second economy card for an otherwise unusable discount pool.
function runnerOpeningHasIndependentEconomy(
  card: VisibleCard,
  roles: readonly string[],
): boolean {
  if (!roles.some(openingRoleIsEconomy)) return false;
  const effects =
    card.definitionId === undefined
      ? []
      : (AI_HINTS_BY_CARD.get(card.definitionId)?.effects ?? []);
  const restrictedIncome = effects.some(
    (effect) =>
      effect.scope === "runner" &&
      effect.resource === "credits" &&
      effect.economyMode === "restricted_credit",
  );
  const independentIncomeOrDraw = effects.some(
    (effect) =>
      effect.scope === "runner" &&
      ((effect.kind === "draw" && (effect.amount ?? 0) > 0) ||
        ((effect.kind === "economy" || effect.kind === "recurring_economy") &&
          effect.resource === "credits" &&
          effect.economyMode !== "restricted_credit" &&
          (effect.amount ?? 0) > 0)),
  );
  return !restrictedIncome || independentIncomeOrDraw;
}

function runnerExecutableDrawEconomyOpeningCount(
  input: AiDecisionInput,
): number {
  return input.playerView.own.gripOrHq.filter((card) => {
    const hint =
      card.definitionId === undefined
        ? undefined
        : AI_HINTS_BY_CARD.get(card.definitionId);
    if (!hint) return false;
    const immediateCost =
      card.type === "event" ? card.cost : (card.installCost ?? card.cost);
    if (
      immediateCost === undefined ||
      immediateCost > input.playerView.own.credits
    ) {
      return false;
    }
    const effects = hint.effects ?? [];
    const drawsCards = effects.some(
      (effect) =>
        effect.kind === "draw" &&
        effect.scope === "runner" &&
        effect.timing === "action" &&
        (effect.amount ?? 0) > 0,
    );
    const gainsCredits = effects.some(
      (effect) =>
        effect.kind === "economy" &&
        effect.scope === "runner" &&
        effect.timing === "action" &&
        effect.resource === "credits" &&
        (effect.amount ?? 0) > 0,
    );
    return drawsCards && gainsCredits;
  }).length;
}

type OpeningSemanticContext = {
  strategies: string[];
  strategyProfileStatus: "present" | "neutral" | "missing";
  runnerEconomyTools: number;
  runnerOpeningBreakerSearchTools: number;
  corpRemoteProtectionTools: number;
  capabilityConfidence?: string;
};

function runnerOpeningCapabilityBreakerDefinitionIds(
  input: AiDecisionInput,
): Set<number> {
  const semanticInput = input as AiDecisionInputWithDeckCapabilities;
  return new Set(
    (semanticInput.ownDeckCapabilities?.runner?.breakerInventory ?? [])
      .filter(
        (breaker) =>
          breaker.cardId !== undefined &&
          breaker.confidence !== "low" &&
          breaker.locations?.includes("in_hand") === true &&
          (breaker.coverage?.length ?? 0) > 0,
      )
      .map((breaker) => breaker.cardId!),
  );
}

function openingSemanticContext(
  input: AiDecisionInput,
): OpeningSemanticContext {
  const semanticInput = input as AiDecisionInputWithDeckCapabilities;
  const strategyProfile = semanticInput.ownDeckStrategyProfile;
  const strategies = sortedUnique([
    ...(strategyProfile?.primaryStrategies ?? []),
    ...(strategyProfile?.secondaryStrategies ?? []),
  ]);
  const warningSet = new Set(strategyProfile?.warnings ?? []);
  const neutral =
    warningSet.has("strategy_profile:neutral_missing_snapshot") ||
    strategies.length === 0;
  return {
    strategies,
    strategyProfileStatus: strategyProfile
      ? neutral
        ? "neutral"
        : "present"
      : "missing",
    runnerEconomyTools:
      semanticInput.ownDeckCapabilities?.runner?.economyBankTools?.length ?? 0,
    runnerOpeningBreakerSearchTools: openingExecutableBreakerSearchToolCount(
      input,
      semanticInput,
    ),
    corpRemoteProtectionTools:
      semanticInput.ownDeckCapabilities?.corp?.remotePlanProfile
        ?.remoteProtectionToolsKnown ?? 0,
    ...(semanticInput.ownDeckCapabilities?.confidence
      ? { capabilityConfidence: semanticInput.ownDeckCapabilities.confidence }
      : {}),
  };
}

function openingExecutableBreakerSearchToolCount(
  input: AiDecisionInput,
  semanticInput: AiDecisionInputWithDeckCapabilities,
): number {
  const runnerCapabilities = semanticInput.ownDeckCapabilities?.runner;
  const hasKnownStandardCoverage =
    runnerCapabilities?.breakerInventory?.some(
      (breaker) =>
        breaker.locations?.includes("in_deck") === true &&
        breaker.confidence !== "low" &&
        breaker.coverage?.some((coverage) =>
          ["wall", "code_gate", "sentry", "universal"].includes(coverage),
        ) === true,
    ) === true;
  if (!hasKnownStandardCoverage) return 0;

  const handByDefinitionId = new Map(
    input.playerView.own.gripOrHq
      .filter((card) => card.definitionId)
      .map((card) => [card.definitionId!, card]),
  );
  return (
    runnerCapabilities?.searchAccess?.tools?.filter((tool) => {
      if (
        tool.status !== "in_hand" ||
        tool.canSearchBreakers !== true ||
        tool.confidence === "low"
      ) {
        return false;
      }
      const card = handByDefinitionId.get(tool.cardId);
      if (!card) return false;
      const immediateCreditCost =
        card.type === "event" ? card.cost : (card.installCost ?? card.cost);
      return (
        immediateCreditCost !== undefined &&
        immediateCreditCost <= input.playerView.own.credits
      );
    }).length ?? 0
  );
}

function semanticOpeningEvidence(context: OpeningSemanticContext): string[] {
  return [
    `strategy_profile:${context.strategyProfileStatus}`,
    `strategy_lines:${context.strategies.slice(0, 3).join(",") || "none"}`,
    `runner_economy_tools:${context.runnerEconomyTools}`,
    `runner_opening_breaker_search_tools:${context.runnerOpeningBreakerSearchTools}`,
    `corp_remote_protection_tools:${context.corpRemoteProtectionTools}`,
    ...(context.capabilityConfidence
      ? [`deck_capability_confidence:${context.capabilityConfidence}`]
      : []),
  ];
}

function openingRoleIsEconomy(role: string): boolean {
  return rolesMatch([role], ["economy", "draw"]);
}

function corpOpeningRoleIsRemoteRoot(role: string): boolean {
  return rolesMatch([role], ["asset", "upgrade", "remote_support"]);
}

function countOpeningCardsWithRole(
  roleGroups: readonly (readonly string[])[],
  predicate: (role: string) => boolean,
): number {
  return roleGroups.filter((roles) => roles.some(predicate)).length;
}

function sortedUnique(values: string[]): string[] {
  return [...new Set(values)].sort();
}
