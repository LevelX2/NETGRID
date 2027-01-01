import { activeCentralReducers } from "./central-reduction";
import { visibleInstalledRoot } from "../visible-installed-root";
import { visibleRunStartRedirects } from "@netgrid/engine";
import {
  planningCardByDefinitionId,
  type PlanningCardView,
} from "@netgrid/cards/planning";
import type {
  RunnerAccessAgendaImpactQuote,
  VisibleCard,
} from "@netgrid/shared";
import type { runnerAccessScorePrevention } from "./runner-access-score-prevention";
import {
  currentCorpDeckRecoveryImpact,
  type AccessImpactDecisionContext,
} from "./corp-deck-recovery-impact";

export type RunnerAccessTrashImpactClass =
  | "stored_economy"
  | "prospective_economy"
  | "recurring_economy"
  | "action_economy"
  | "scoring_support"
  | "defense_or_tax"
  | "damage_or_tags"
  | "program_or_hardware_loss"
  | "icebreaker_rip"
  | "deck_preservation"
  | "other_visible_impact";

export type RunnerAccessTrashImpactAssessment = Readonly<{
  targetDefinitionId: number;
  trashCost: number;
  dedicatedTrashCredits: number;
  generalCreditCost: number;
  creditsAfterTrash: number;
  economyReserve: number;
  parentReservedCredits: number;
  requiredReserve: number;
  visibleImpactValue: number;
  uncertaintyPenalty: number;
  opportunityCost: number;
  liquidityPenalty: number;
  reserveDeficitBefore: number;
  additionalReserveDeficit: number;
  prospectiveHostedCredits: number;
  repeatableActionCreditProfit: number;
  margin: number;
  recommendation: "trash" | "decline";
  impactClasses: readonly RunnerAccessTrashImpactClass[];
  evidenceCodes: readonly string[];
}>;

export function removesVisibleRunStartRedirect(
  view: AccessImpactDecisionContext["playerView"],
  instanceId: string | undefined,
): boolean {
  if (!instanceId) return false;
  const options = visibleRunStartRedirects(view, "");
  const source = options.find(
    (option) => option.sourceCardInstanceId === instanceId,
  );
  return (
    source !== undefined &&
    !options.some(
      (option) =>
        option.targetServerId === source.targetServerId &&
        option.sourceCardInstanceId !== source.sourceCardInstanceId &&
        option.costCredits <= source.costCredits,
    )
  );
}

// Deny a repeat exposure at the current trash window. The marks already
// placed stay on the breaker, and seeking out the trap earns no run value.
function deniesRepeatRipAccess(
  view: AccessImpactDecisionContext["playerView"],
  planning: PlanningCardView,
  instanceId: VisibleCard["instanceId"],
): boolean {
  const accessed = view.run?.accessedCard;
  const serverId = view.run?.breach?.serverId;
  if (
    !planning.engine.accessEffects?.length ||
    planning.cardType === "agenda" ||
    !serverId ||
    !accessed?.known ||
    accessed.instanceId !== instanceId ||
    accessed.definitionId !== planning.cardDefinitionId
  )
    return false;
  const server = view.servers.find((s) => s.id === serverId);
  const source = visibleInstalledRoot(server).find(
    (card) =>
      card.instanceId === instanceId &&
      card.definitionId === accessed.definitionId,
  );
  if (!source || source.maintenance) return false;
  const advances = source.advancementCounters;
  const active = planning.engine.accessEffects.some((rule) => {
    if (
      !rule.sourceZones.includes("installed") ||
      rule.ignoreIfAccessedFrom?.includes("installed") ||
      rule.cost ||
      rule.optional
    )
      return false;
    const activation = rule.installedSourceActivation ?? "requires_rezzed";
    if (
      (activation === "requires_rezzed" && source.rezzed !== true) ||
      (activation === "unrezzed_only" && source.rezzed !== false)
    )
      return false;
    if (
      rule.condition &&
      (rule.condition.kind !== "source_has_advancement_counters" ||
        advances === undefined ||
        advances < rule.condition.minimum)
    )
      return false;
    return rule.effects.some((step) => {
      if (step.kind === "choose_installed_icebreaker_counter")
        return !step.scaleBy || (advances !== undefined && advances > 0);
      return (
        step.kind === "add_counter_to_all_installed_runner_icebreakers" &&
        step.counterType === "rip" &&
        step.amount > 0
      );
    });
  });
  return (
    active &&
    view.own.rig?.some(
      (card) =>
        card.known &&
        card.faceup &&
        card.controller === "runner" &&
        card.type === "program" &&
        card.subtypes?.includes("icebreaker"),
    ) === true
  );
}

/** Pure canonical projection entry point used by generic fixtures and runtime. */
export function assessRunnerAccessTrashImpactFromPlanningCard(params: {
  planningCard: PlanningCardView;
  accessed: Pick<
    VisibleCard,
    "known" | "definitionId" | "counters" | "advancementCounters"
  > &
    Partial<Pick<VisibleCard, "rezzed" | "instanceId">>;
  trashCost: number;
  dedicatedTrashCredits?: number;
  /** Card in the central zone itself, excluding upgrades installed there. */
  centralZone?: "hq" | "rd";
  finiteSoloGrant?: boolean;
  creditedAfterActualTrash?: number;
  runnerCredits: number;
  economyReserve: number;
  minimumCreditFloor?: number;
  parentReservedCredits?: number;
  decisionContext?: AccessImpactDecisionContext;
  scorePrevention?: ReturnType<typeof runnerAccessScorePrevention>;
  agendaStealImpact?: RunnerAccessAgendaImpactQuote["steal"] | undefined;
}): RunnerAccessTrashImpactAssessment | undefined {
  const planning = params.planningCard;
  if (
    planning.side !== "corp" ||
    params.accessed.known !== true ||
    params.accessed.definitionId !== planning.cardDefinitionId
  ) {
    return undefined;
  }

  const trashCost = nonNegativeInteger(params.trashCost);
  const dedicatedTrashCredits = Math.min(
    trashCost,
    nonNegativeInteger(params.dedicatedTrashCredits ?? 0),
  );
  const generalCreditCost = Math.max(0, trashCost - dedicatedTrashCredits);
  const creditsBeforeAward = params.runnerCredits - generalCreditCost;
  const creditedAfterActualTrash = nonNegativeInteger(
    params.creditedAfterActualTrash ?? 0,
  );
  const creditsAfterTrash = creditsBeforeAward + creditedAfterActualTrash;
  const facts = canonicalVisibleImpactFacts(
    params.planningCard,
    params.accessed,
  );
  // Denying renewable income spends the current economic budget. An unbuilt
  // refill target is not a second payment obligation; a bound parent still is.
  const renewableEconomy =
    facts.repeatableActionCreditProfit > 0 ||
    (!facts.finiteStoredEconomy && facts.recurringEconomyPerTurn > 0);
  // A persistent toll taxes each later entry. The current payment is sunk.
  const followups = planning.engine.successfulRunFollowups ?? [];
  const toll = followups.some(
    (rule) =>
      rule.kind === "runner_pay_or_take_tags" &&
      rule.creditCost > 0 &&
      rule.tags > 0,
  );
  const limit = followups.some(
    (rule) => rule.kind === "corp_stored_access_limit",
  );
  const loss = planning.engine.accessEffects?.some(
    (rule) =>
      rule.kind === "on_access" &&
      rule.sourceZones.includes("installed") &&
      rule.effects.some(
        (effect) =>
          effect.kind === "trash_installed_runner_cards" &&
          (typeof effect.amount === "number"
            ? effect.amount > 0
            : (params.accessed.advancementCounters ?? 0) > 0) &&
          params.decisionContext?.playerView.own.rig?.some((card) =>
            effect.target === "daemon"
              ? card.type === "program" && card.subtypes?.includes("daemon")
              : card.type === effect.target,
          ),
      ),
  );
  const activeToll =
    toll &&
    params.accessed.rezzed === true &&
    params.decisionContext?.playerView.servers.some((server) =>
      server.root.some(
        (card) =>
          card.instanceId === params.accessed.instanceId &&
          card.definitionId === planning.cardDefinitionId &&
          card.rezzed &&
          !card.maintenance,
      ),
    );
  const receipt =
    params.decisionContext?.playerView.runnerTagReceiptDamageQuote;
  const tagRisk =
    activeToll &&
    receipt &&
    receipt.stateVersion === params.decisionContext?.playerView.stateVersion &&
    receipt.budgets.some(
      (b) =>
        b.credits === params.runnerCredits &&
        b.complete &&
        b.minimumDamage > 0 &&
        !b.hasTagAvoidanceResponse,
    );
  // A repeatable advancement source survives the present turn. Value its
  // denial even if the Corp cannot currently finance the next installation.
  // Never infer an agenda in HQ or count this as an immediate score.
  const context = params.decisionContext?.playerView;
  const reward = planning.engine.normalAdvanceReward;
  const scoringFort =
    reward &&
    reward.amount > 0 &&
    params.accessed.rezzed &&
    context?.servers.find((s) =>
      s.root.some(
        (c) =>
          c.known &&
          c.instanceId === params.accessed.instanceId &&
          c.definitionId === planning.cardDefinitionId &&
          c.rezzed &&
          !c.maintenance,
      ),
    );
  const activeScoringSupport = !!(
    scoringFort &&
    context?.publicEvents.some(
      (e) =>
        e.type === "advance_card" &&
        e.publicPayload.serverId === scoringFort.id &&
        e.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.kind === "counter_change" &&
            effect.sourceDefinitionId === planning.cardDefinitionId &&
            effect.counterType === "advancement" &&
            typeof effect.addedCounterAmount === "number" &&
            effect.addedCounterAmount > 0,
        ),
    ) &&
    !scoringFort.root.some(
      (c) =>
        c.instanceId !== params.accessed.instanceId &&
        c.known &&
        c.rezzed &&
        c.definitionId &&
        !c.maintenance &&
        planningCardByDefinitionId(c.definitionId)?.engine.normalAdvanceReward,
    )
  );
  // Removing a central card denies future setup, not an installed bonus
  // or a certified score. Only spend into the refill reserve near victory.
  const prospectiveScoringSupport =
    params.centralZone !== undefined &&
    params.accessed.rezzed === false &&
    reward !== undefined &&
    reward.amount > 0;
  const urgentScoringSupport =
    prospectiveScoringSupport &&
    context !== undefined &&
    context.opponent.agendaPoints >= context.agendaPointsToWin - 2;
  if (
    (activeScoringSupport || prospectiveScoringSupport || params.scorePrevention) &&
    !facts.impactClasses.includes("scoring_support")
  )
    facts.impactClasses.push("scoring_support");
  const protectFloor = renewableEconomy || activeToll || urgentScoringSupport;
  const economyReserve = nonNegativeInteger(
    protectFloor && params.minimumCreditFloor !== undefined
      ? params.minimumCreditFloor
      : params.economyReserve,
  );
  const parentReservedCredits = nonNegativeInteger(
    params.parentReservedCredits ?? 0,
  );
  const requiredReserve = Math.max(economyReserve, parentReservedCredits);
  const deckRecovery = params.decisionContext
    ? currentCorpDeckRecoveryImpact(params.decisionContext, params.accessed)
    : undefined;

  const storedEconomyValue = facts.finiteStoredEconomy
    ? facts.visibleStoredCredits * 140
    : 0;
  const recurringEconomyValue = facts.recurringEconomyPerTurn * 450;
  const actionEconomyValue = facts.repeatableActionCreditProfit * 900;
  const prospectiveEconomyValue = Math.max(
    0,
    facts.prospectiveHostedCredits * 140 - facts.prospectiveRezCost * 180,
  );
  const removedRedirect =
    params.decisionContext &&
    removesVisibleRunStartRedirect(
      params.decisionContext.playerView,
      params.accessed.instanceId,
    );
  const view = params.decisionContext?.playerView;
  const ripExposure =
    view &&
    params.accessed.instanceId !== undefined &&
    deniesRepeatRipAccess(view, planning, params.accessed.instanceId);
  const deniesStoredAccess =
    view &&
    params.accessed.instanceId !== undefined &&
    ["hq", "rd"].some((server) =>
      activeCentralReducers(view, server).some(
        ({ card }) =>
          card.instanceId === params.accessed.instanceId &&
          card.definitionId === planning.cardDefinitionId,
      ),
    );
  // Spending the last counter during a run leaves the installed transfer
  // ability intact. Value the option separately from counters already stored.
  const refillableTransfer =
    params.centralZone === undefined &&
    params.accessed.rezzed === true &&
    planning.engine.advanceable !== undefined &&
    planning.engine.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        ability.timing === "corp_main" &&
        ability.costs.every((cost) => cost.kind === "action") &&
        ability.effects.some(
          (effect) =>
            effect.kind === "move_advancement_counters" &&
            effect.source === "source_card" &&
            effect.target === "chosen_installed_advanceable_card" &&
            effect.maxAmount === "all",
        ),
    );
  const strategicImpactValue =
    Math.max(
      facts.strategicImpactRating,
      deckRecovery?.strategicImpactRating ?? 0,
      removedRedirect ? 2 : 0,
      activeScoringSupport || deniesStoredAccess || urgentScoringSupport ? 3 : 0,
      prospectiveScoringSupport || refillableTransfer ? 2 : 0,
      tagRisk ? 3 : activeToll ? 2 : toll || limit || loss ? 1 : 0,
      ripExposure ? 1 : 0,
    ) * 400;
  const hazardImpactValue = facts.damageOrTags ? 900 : 0;
  const storedScoreSupportValue = facts.transferableAdvancementCounters * 400;
  const steal = params.agendaStealImpact;
  const remainingSteal = steal?.currentRun;
  const creditsAfterDenial =
    params.runnerCredits -
    (params.scorePrevention?.cost ?? generalCreditCost) +
    creditedAfterActualTrash;
  const blocksCurrentSteal =
    remainingSteal != null &&
    remainingSteal.before <= params.runnerCredits &&
    remainingSteal.after > creditsAfterDenial;
  const enablesKnownSteal =
    remainingSteal?.target === "known_agenda" &&
    remainingSteal.before > params.runnerCredits &&
    remainingSteal.after <= creditsAfterTrash;
  const stealSavings = (steal?.futureRunCostReduction ?? 0) * 180;
  const departure = planning.engine.lifecycle?.on_corp_root_departure;
  const visibleDepartingRoot =
    departure &&
    params.accessed.rezzed === true &&
    context?.servers.some((server) =>
      server.root.some(
        (card) =>
          card.known &&
          card.rezzed &&
          !card.maintenance &&
          card.instanceId === params.accessed.instanceId &&
          card.definitionId === planning.cardDefinitionId,
      ),
    );
  const forcedCorpDiscard =
    departure && visibleDepartingRoot
      ? Math.min(
          context?.opponent.handCount ?? 0,
          nonNegativeInteger(params.accessed.advancementCounters ?? 0) *
            departure.discardPerAdvancementOnRunnerTrash,
        )
      : 0;
  // Normally an operation can never be trashed on access. A certified Solo
  // grant opens that choice; value denial of a profitable printed operation,
  // but don't spend the finite use on a negligible gain or unknown follow-up.
  const playCost = planning.engine.characteristics.playCost;
  const simpleCorpIncome =
    params.finiteSoloGrant &&
    planning.cardType === "operation" &&
    playCost?.kind === "fixed" &&
    (context?.opponent.credits ?? -1) >= playCost.credits
      ? planning.engine.abilities?.find(
          (ability) =>
            ability.kind === "on_play" &&
            !ability.condition &&
            ability.effects.length === 1 &&
            ability.effects[0]?.kind === "gain_credits",
        )?.effects[0]
      : undefined;
  const deniedOperationProfit =
    simpleCorpIncome?.kind === "gain_credits" &&
    simpleCorpIncome.per === undefined &&
    simpleCorpIncome.recipient === "controller" &&
    playCost?.kind === "fixed"
      ? Math.max(0, simpleCorpIncome.amount - playCost.credits)
      : 0;
  const visibleImpactValue =
    creditedAfterActualTrash * 180 +
    (deniedOperationProfit >= 3 ? deniedOperationProfit * 220 : 0) +
    storedEconomyValue +
    prospectiveEconomyValue +
    recurringEconomyValue +
    actionEconomyValue +
    strategicImpactValue +
    hazardImpactValue +
    storedScoreSupportValue +
    forcedCorpDiscard * 350 +
    stealSavings;
  if (
    (limit || toll || deniesStoredAccess) &&
    !facts.impactClasses.includes("defense_or_tax")
  )
    facts.impactClasses.push("defense_or_tax");
  if (loss) facts.impactClasses.push("program_or_hardware_loss");
  if (ripExposure) facts.impactClasses.push("icebreaker_rip");
  const uncertaintyPenalty = facts.uncertainVisibleImpact ? 80 : 0;
  const opportunityCost = generalCreditCost * 180;
  const reserveDeficit = Math.max(0, requiredReserve - creditsAfterTrash);
  const reserveDeficitBefore = Math.max(
    0,
    requiredReserve - params.runnerCredits,
  );
  const additionalReserveDeficit = Math.max(
    0,
    reserveDeficit - reserveDeficitBefore,
  );
  const liquidityPenalty = additionalReserveDeficit * 180;
  const ordinaryMargin =
    visibleImpactValue -
    uncertaintyPenalty -
    opportunityCost -
    liquidityPenalty;
  const breaksScoringReserve =
    prospectiveScoringSupport &&
    (creditsAfterTrash < parentReservedCredits ||
      (params.minimumCreditFloor !== undefined &&
        creditsAfterTrash < params.minimumCreditFloor));
  const margin = blocksCurrentSteal || breaksScoringReserve
    ? Math.min(-1_000, ordinaryMargin)
    : params.scorePrevention || enablesKnownSteal
      ? Math.max(1_000, ordinaryMargin)
      : ordinaryMargin;
  const protectedEconomyReserve =
    !params.scorePrevention &&
    !enablesKnownSteal &&
    protectFloor &&
    params.minimumCreditFloor !== undefined &&
    creditsAfterTrash < requiredReserve;
  const recommendation =
    creditsBeforeAward >= 0 && margin > 0 && !protectedEconomyReserve
      ? "trash"
      : "decline";

  return {
    targetDefinitionId: planning.cardDefinitionId,
    trashCost,
    dedicatedTrashCredits,
    generalCreditCost,
    creditsAfterTrash,
    economyReserve,
    parentReservedCredits,
    requiredReserve,
    visibleImpactValue,
    uncertaintyPenalty,
    opportunityCost,
    liquidityPenalty,
    reserveDeficitBefore,
    additionalReserveDeficit,
    prospectiveHostedCredits: facts.prospectiveHostedCredits,
    repeatableActionCreditProfit: facts.repeatableActionCreditProfit,
    margin,
    recommendation,
    impactClasses: [
      ...facts.impactClasses,
      ...(deckRecovery ? ["deck_preservation" as const] : []),
      ...(forcedCorpDiscard ? ["other_visible_impact" as const] : []),
    ],
    evidenceCodes: [
      "runner_access_trash_impact:canonical_card_spec",
      ...(deniedOperationProfit >= 3
        ? [
            `runner_access_solo_denied_operation_profit:${deniedOperationProfit}`,
          ]
        : []),
      ...(deckRecovery?.evidenceCodes ?? []),
      `runner_access_trash_target:${planning.cardDefinitionId}`,
      `runner_access_trash_cost:${trashCost}`,
      `runner_access_trash_dedicated_credits:${dedicatedTrashCredits}`,
      `runner_access_trash_general_credit_cost:${generalCreditCost}`,
      `runner_access_trash_credits_after:${creditsAfterTrash}`,
      ...(creditedAfterActualTrash > 0
        ? [`runner_access_trash_post_trash_reward:${creditedAfterActualTrash}`]
        : []),
      `runner_access_trash_economy_reserve:${economyReserve}`,
      `runner_access_trash_parent_reserved_credits:${parentReservedCredits}`,
      `runner_access_trash_required_reserve:${requiredReserve}`,
      `runner_access_trash_visible_stored_credits:${facts.visibleStoredCredits}`,
      `runner_access_trash_prospective_hosted_credits:${facts.prospectiveHostedCredits}`,
      `runner_access_trash_prospective_rez_cost:${facts.prospectiveRezCost}`,
      `runner_access_trash_transferable_advancement_counters:${facts.transferableAdvancementCounters}`,
      `runner_access_trash_recurring_economy_per_turn:${facts.recurringEconomyPerTurn}`,
      `runner_access_trash_repeatable_action_credit_profit:${facts.repeatableActionCreditProfit}`,
      ...(refillableTransfer ? ["runner_access_refillable_advancement_transfer"] : []),
      ...(activeScoringSupport
        ? ["runner_access_recurring_advancement_support"]
        : []),
      ...(prospectiveScoringSupport
        ? ["runner_access_prospective_advancement_support"]
        : []),
      ...(protectedEconomyReserve || breaksScoringReserve
        ? ["runner_access_trash_protected_credit_reserve"]
        : []),
      ...(forcedCorpDiscard
        ? [`runner_access_trash_bound_corp_discard:${forcedCorpDiscard}`]
        : []),
      `runner_access_trash_visible_impact:${visibleImpactValue}`,
      `runner_access_trash_impact_classes:${facts.impactClasses.join(",") || "none"}`,
      `runner_access_trash_uncertainty:${facts.uncertainVisibleImpact ? "conservative" : "none"}`,
      `runner_access_trash_uncertainty_penalty:${uncertaintyPenalty}`,
      `runner_access_trash_opportunity_cost:${opportunityCost}`,
      `runner_access_trash_liquidity_penalty:${liquidityPenalty}`,
      `runner_access_trash_reserve_deficit_before:${reserveDeficitBefore}`,
      `runner_access_trash_additional_reserve_deficit:${additionalReserveDeficit}`,
      `runner_access_trash_margin:${margin}`,
      `runner_access_trash_recommendation:${recommendation}`,
      ...(steal
        ? [
            `runner_access_steal_future_cost_reduction:${steal.futureRunCostReduction}`,
            `runner_access_steal_current_blocked_by_trash:${blocksCurrentSteal}`,
            `runner_access_steal_enabled_by_trash:${enablesKnownSteal}`,
          ]
        : []),
      ...(params.scorePrevention
        ? [
            `runner_access_score_prevention_sources:${params.scorePrevention.removedSourceIds.join(",")}`,
            `runner_access_score_prevention_credit_cost:${params.scorePrevention.cost}`,
            `runner_access_score_prevention_remaining_advancement:${params.scorePrevention.maxAdvancement}`,
          ]
        : []),
    ],
  };
}

function canonicalVisibleImpactFacts(
  card: PlanningCardView,
  accessed: Pick<
    VisibleCard,
    "known" | "definitionId" | "counters" | "advancementCounters"
  > &
    Partial<Pick<VisibleCard, "rezzed">>,
): {
  finiteStoredEconomy: boolean;
  visibleStoredCredits: number;
  recurringEconomyPerTurn: number;
  repeatableActionCreditProfit: number;
  prospectiveHostedCredits: number;
  prospectiveRezCost: number;
  strategicImpactRating: number;
  transferableAdvancementCounters: number;
  damageOrTags: boolean;
  uncertainVisibleImpact: boolean;
  impactClasses: RunnerAccessTrashImpactClass[];
} {
  const capabilities = card.prospectiveCapabilities.capabilities;
  // A successful run clears this balance, but trashing also denies future refills.
  // Use only the recurring potential here, never a current payable balance.
  const bank = card.engine.lifecycle?.on_runner_start_corp_fort_income_bank;
  const renewableDeposit =
    bank &&
    card.engine.lifecycle?.start_of_corp_turn?.some((trigger) =>
      trigger.effects.some(
        (e) =>
          e.kind === "take_hosted_credits" &&
          e.source === "source" &&
          e.recipient === "controller" &&
          e.mode === "all",
      ),
    )
      ? bank.amount
      : 0;
  const finiteStoredEconomy =
    renewableDeposit === 0 &&
    capabilities.some((capability) =>
      capability.descriptors.some(
        (descriptor) =>
          descriptor.kind === "effect" &&
          jsonContainsKind(descriptor.value, "take_hosted_credits"),
      ),
    );
  const visibleStoredCredits = finiteStoredEconomy
    ? Math.max(
        0,
        accessed.counters?.bit ?? 0,
        accessed.counters?.recurring_credit ?? 0,
      )
    : 0;
  // Existing counters and deterministic future initialization are distinct facts.
  // Only a known unrezzed source can still receive this lifecycle contribution.
  const prospectiveHostedCredits =
    finiteStoredEconomy && accessed.rezzed === false
      ? capabilities
          .filter(
            (capability) =>
              capability.family === "lifecycle" &&
              capability.sourcePath.startsWith("engine.lifecycle.on_rez[") &&
              capability.descriptors.some(
                (descriptor) =>
                  descriptor.kind === "target" && descriptor.value === "source",
              ),
          )
          .reduce(
            (sum, capability) =>
              sum +
              maximumAmountForKinds(capability.descriptors, [
                "add_hosted_credits",
              ]),
            0,
          )
      : 0;
  const prospectiveRezCost =
    prospectiveHostedCredits > 0 ? exactProspectiveRezCost(card) : 0;
  const recurringEconomyPerTurn = Math.max(
    renewableDeposit,
    ...capabilities.map((capability) => {
      const recurringTiming =
        capability.sourcePath.includes("start_of_corp_turn") ||
        capability.descriptors.some(
          (descriptor) =>
            descriptor.kind === "mechanic" &&
            jsonContainsText(descriptor.value, "start_of_corp_turn"),
        );
      if (!recurringTiming) return 0;
      if (finiteStoredEconomy && visibleStoredCredits === 0) return 0;
      return maximumAmountForKinds(capability.descriptors, [
        "gain_credits",
        "take_hosted_credits",
        "recurring_trace_credit_pool",
      ]);
    }),
    0,
  );
  const annotations = card.planningAnnotations?.card ?? [];
  const repeatableActionCreditProfit = Math.max(
    0,
    ...(card.engine.abilities ?? []).map((ability) => {
      if (
        ability.kind !== "activated" ||
        ability.timing !== "corp_main" ||
        ability.condition ||
        ability.limit ||
        ability.costs.length !== 1 ||
        ability.costs[0]!.kind !== "action" ||
        ability.costs[0]!.amount !== 1 ||
        ability.effects.length === 0 ||
        !ability.effects.every(
          (effect) =>
            effect.kind === "gain_credits" && effect.per === undefined && effect.recipient === "controller",
        )
      )
        return 0;
      const credits = ability.effects.reduce(
        (sum, effect) =>
          sum + (effect.kind === "gain_credits" ? effect.amount : 0),
        0,
      );
      return Math.max(0, credits - 1);
    }),
  );
  const remoteRole = annotations.find(
    (annotation) => annotation.kind === "remote_role",
  );
  const strategicImpactRating = remoteRole
    ? remoteRole.role === "asset_economy" && finiteStoredEconomy
      ? 0
      : remoteRole.threatLevel === "high"
        ? 3
        : remoteRole.threatLevel === "medium"
          ? 2
          : 1
    : Math.max(
        0,
        ...annotations.flatMap((annotation) =>
          annotation.kind === "value_interpretation" &&
          annotation.axis === "remote_root_value"
            ? [
                annotation.rating === "low"
                  ? 1
                  : annotation.rating === "medium" ||
                      annotation.rating === "high" ||
                      annotation.rating === "very_high" ||
                      annotation.rating === "critical"
                    ? 2
                    : 0,
              ]
            : [],
        ),
      );
  const role = remoteRole?.role ?? "";
  const transfersAdvancement = capabilities.some((capability) =>
    capability.descriptors.some(
      (descriptor) =>
        descriptor.kind === "effect" &&
        jsonContainsKind(descriptor.value, "move_advancement_counters"),
    ),
  );
  const transferableAdvancementCounters = transfersAdvancement
    ? nonNegativeInteger(accessed.advancementCounters ?? 0)
    : 0;
  const scoringSupport =
    /(score|advance|agenda)/u.test(role) || transfersAdvancement;
  const defenseOrTax =
    /(protect|defen[cs]e|tax|ice|capacity|run_control)/u.test(role);
  const damageOrTags = capabilities.some((capability) =>
    capability.descriptors.some(
      (descriptor) =>
        (descriptor.kind === "capability_kind" &&
          descriptor.value === "runner_draw_tax_tag") ||
        (descriptor.kind === "effect" &&
          (jsonContainsKind(descriptor.value, "deal_damage") ||
            jsonContainsKind(descriptor.value, "damage") ||
            jsonContainsKind(descriptor.value, "give_tags") ||
            jsonContainsKind(descriptor.value, "add_tags") ||
            jsonContainsKind(descriptor.value, "trace"))),
    ),
  );
  const impactClasses: RunnerAccessTrashImpactClass[] = [];
  if (finiteStoredEconomy && visibleStoredCredits > 0)
    impactClasses.push("stored_economy");
  if (prospectiveHostedCredits > 0) impactClasses.push("prospective_economy");
  if (recurringEconomyPerTurn > 0) impactClasses.push("recurring_economy");
  if (repeatableActionCreditProfit > 0) impactClasses.push("action_economy");
  if (scoringSupport) impactClasses.push("scoring_support");
  if (defenseOrTax) impactClasses.push("defense_or_tax");
  if (damageOrTags) impactClasses.push("damage_or_tags");
  if (
    strategicImpactRating > 0 &&
    !scoringSupport &&
    !defenseOrTax &&
    !damageOrTags &&
    !(finiteStoredEconomy && visibleStoredCredits > 0)
  ) {
    impactClasses.push("other_visible_impact");
  }
  const uncertainVisibleImpact = capabilities.some(
    (capability) => capability.uncertaintyClass === "requires_engine_quote",
  );
  return {
    finiteStoredEconomy,
    visibleStoredCredits,
    prospectiveHostedCredits,
    prospectiveRezCost,
    recurringEconomyPerTurn,
    repeatableActionCreditProfit,
    strategicImpactRating,
    transferableAdvancementCounters,
    damageOrTags,
    uncertainVisibleImpact,
    impactClasses,
  };
}

function exactProspectiveRezCost(card: PlanningCardView): number {
  const cost = card.engine.characteristics.numeric.rezCost;
  if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0) {
    throw Object.assign(
      new Error("runner_access_trash_missing_prospective_rez_cost"),
      {
        code: "runner_access_trash_missing_prospective_rez_cost",
        ownerPath: "access/runner-access-trash-impact.ts",
        cardDefinitionId: card.cardDefinitionId,
      },
    );
  }
  return cost;
}

function maximumAmountForKinds(
  descriptors: PlanningCardView["prospectiveCapabilities"]["capabilities"][number]["descriptors"],
  kinds: readonly string[],
): number {
  const kindSet = new Set(kinds);
  const flattenedCapabilityAmount = descriptors.some(
    (descriptor) =>
      descriptor.kind === "capability_kind" &&
      typeof descriptor.value === "string" &&
      kindSet.has(descriptor.value),
  )
    ? Math.max(
        0,
        ...descriptors.flatMap((descriptor) =>
          descriptor.kind === "mechanic" &&
          descriptor.path.endsWith(".amount") &&
          typeof descriptor.value === "number" &&
          Number.isFinite(descriptor.value)
            ? [Math.max(0, Math.floor(descriptor.value))]
            : [],
        ),
      )
    : 0;
  return Math.max(
    flattenedCapabilityAmount,
    ...descriptors.flatMap((descriptor) =>
      descriptor.kind === "effect" || descriptor.kind === "mechanic"
        ? maximumAmountForKind(descriptor.value, kindSet)
        : [],
    ),
  );
}

function maximumAmountForKind(
  value: unknown,
  kinds: ReadonlySet<string>,
): number[] {
  if (Array.isArray(value))
    return value.flatMap((entry) => maximumAmountForKind(entry, kinds));
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const own =
    typeof record.kind === "string" &&
    kinds.has(record.kind) &&
    typeof record.amount === "number" &&
    Number.isFinite(record.amount)
      ? [Math.max(0, Math.floor(record.amount))]
      : [];
  return [
    ...own,
    ...Object.values(record).flatMap((entry) =>
      maximumAmountForKind(entry, kinds),
    ),
  ];
}

function jsonContainsKind(value: unknown, expected: string): boolean {
  if (Array.isArray(value))
    return value.some((entry) => jsonContainsKind(entry, expected));
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    record.kind === expected ||
    Object.values(record).some((entry) => jsonContainsKind(entry, expected))
  );
}

function jsonContainsText(value: unknown, expected: string): boolean {
  if (typeof value === "string")
    return value === expected || value.startsWith(`${expected}_`);
  if (Array.isArray(value))
    return value.some((entry) => jsonContainsText(entry, expected));
  if (!value || typeof value !== "object") return false;
  return Object.values(value).some((entry) =>
    jsonContainsText(entry, expected),
  );
}

function nonNegativeInteger(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
