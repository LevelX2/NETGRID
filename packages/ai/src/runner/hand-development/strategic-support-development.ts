import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  breakerCardBlocksAccessReachability,
  getStructuredBreakerProfileForCard,
} from "../../breaker-ontology-consumer";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import type { RunnerRigRoleDemandInput } from "../rig-demand/runner-rig-demand-projection";
import {
  runnerRestrictedRunCreditProfile,
  runnerRestrictedRunCreditRegenerationAmount,
} from "../../runtime/runner-canonical-card-facts";
import {
  runnerSourceSupportsBreaker,
  runnerUnfundedStealthConsumers,
} from "../../runtime/runner-breaker-supply";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { conditionalBreakerStrengthModifier } from "../../actions/conditional-breaker-strength-facts";
import { postPassCounterProfile } from "../../run-analysis/post-pass-counter-profile";
import { postPassCounterOpportunity } from "./post-pass-counter-opportunity";
import { costProfileForAction } from "../../actions/action-cost-timing";

export function successfulRunStrengthCounter(definitionId: number | undefined) {
  const mechanic = definitionId
    ? planningCardByDefinitionId(definitionId)?.engine.virusCounter
    : undefined;
  return mechanic?.addOnSuccessfulRun?.server === "any" &&
    mechanic.addOnSuccessfulRun.counterScope.kind ===
      "chosen_fully_broken_ice" &&
    mechanic.continuousEffect?.kind === "ice_strength_reduce_per_counter"
    ? mechanic
    : undefined;
}

function supportKind(card: VisibleCard) {
  if (postPassCounterProfile(card.definitionId))
    return "post_pass_strength_counter";
  if (conditionalBreakerStrengthModifier(card.definitionId))
    return "conditional_breaker_strength";
  if (successfulRunStrengthCounter(card.definitionId))
    return "successful_run_strength_counter";
  if (
    card.definitionId &&
    AI_HINTS_BY_CARD.get(card.definitionId)?.effects?.some(
      (e) =>
        e.kind === "global_modifier" &&
        e.timing === "persistent" &&
        e.target === "ice.strength_modifier",
    )
  )
    return "passive_strength";
  if (runnerRestrictedRunCreditProfile(card.definitionId))
    return "recurring_breaker_credits";
  return undefined;
}

export function strategicSupportWindow(input: AiDecisionInput) {
  const own = input.playerView.own;
  return (
    input.side === "runner" &&
    input.playerView.timingPoint === "runner_action.main" &&
    own.tags === 0 &&
    own.stackOrRdCount >= 3 &&
    input.playerView.opponent.deckCount >= 3 &&
    own.agendaPoints < input.playerView.agendaPointsToWin - 2 &&
    input.playerView.opponent.agendaPoints <
      input.playerView.agendaPointsToWin - 2 &&
    !input.playerView.servers.some(
      (s) =>
        !["hq", "rd", "archives"].includes(s.id) &&
        s.root.some(
          (c) => c.type === "agenda" || (c.advancementCounters ?? 0) > 0,
        ),
    )
  );
}

export function boundSupportInstall(action: LegalAction, card: VisibleCard) {
  if (
    action.payload?.cardId !== card.instanceId ||
    action.source !== card.instanceId ||
    action.payload?.runnerProgramTrashBeforeInstall ||
    action.choiceRequirements?.length
  )
    return false;
  if (card.type !== "resource") return action.targetRequirements.length === 0;
  // This is the grip card already bound by the offer, not a second choice.
  const [target] = action.targetRequirements;
  return (
    action.targetRequirements.length === 1 &&
    target?.id === "resourceCard" &&
    target.kind === "card" &&
    target.side === "runner" &&
    target.zoneScope?.length === 1 &&
    target.zoneScope[0] === "runner.grip" &&
    !action.payload?.selectedServerId &&
    !action.payload?.spentAgendaCardId
  );
}

/** Development-owner inventory value, not a quote of guaranteed future savings.
 * Only visible, affordable cards with a real installed consumer qualify.
 * No missing breaker or hypothetical draw is invented to justify more MU.
 */
export function strategicSupportPrograms(
  input: AiDecisionInput,
  minimumCreditFloor: number,
  strategicIntent?: RunnerStrategicIntentProfile,
) {
  if (!strategicSupportWindow(input)) return [];
  const own = input.playerView.own;
  const rig = own.rig ?? [];
  const consumers = rig.filter((c) => {
    const p = getStructuredBreakerProfileForCard(c.definitionId);
    return (
      c.known &&
      !c.maintenance &&
      c.type === "program" &&
      !breakerCardBlocksAccessReachability(c.definitionId) &&
      (p?.coverage?.length ?? 0) > 0 &&
      (p?.pumpCost ?? 0) > 0
    );
  });
  const unfunded = runnerUnfundedStealthConsumers(input);
  if (!consumers.length && !unfunded.length) return [];
  const ice = input.playerView.servers.flatMap((s) => s.ice);
  // Fully known zero-strength boards provide no prospective pumping benefit.
  // Unrevealed ICE gives bounded option value, not a fabricated strength quote.
  if (!ice.length) return [];
  const pumpingUseful = ice.some(
    (c) =>
      !c.known ||
      !c.rezzed ||
      (c.effectiveRunQuote?.encounterStrength ?? c.strength ?? 0) > 0,
  );
  const strategyBonus = strategicIntent?.setupEngine.some(
    (s) =>
      s === "runner.rig_first" || s === "runner.economy_setup_before_pressure",
  )
    ? 15
    : 0;
  return own.gripOrHq
    .flatMap((card) => {
      const kind = supportKind(card);
      const install =
        kind === "post_pass_strength_counter"
          ? input.legalActions.find(
              (a) =>
                a.type === "install_card" &&
                a.source === card.instanceId &&
                a.side === "runner" &&
                a.expiresAtStateVersion === input.playerView.stateVersion &&
                boundSupportInstall(a, card),
            )
          : undefined;
      const installCost =
        kind === "post_pass_strength_counter"
          ? install
            ? costProfileForAction(install).creditCost
            : undefined
          : card.installCost;
      const resource =
        kind === "post_pass_strength_counter" && card.type === "resource";
      const memory = resource ? 0 : card.memoryCost;
      if (
        !kind ||
        !card.known ||
        (!resource && card.type !== "program") ||
        !Number.isSafeInteger(memory) ||
        memory! < 0 ||
        !Number.isSafeInteger(installCost) ||
        installCost! < 0 ||
        own.credits - installCost! < minimumCreditFloor
      )
        return [];
      const copies = rig.filter(
        (c) => c.definitionId === card.definitionId,
      ).length;
      // One conditional virus investment at a time; passive copies have a bounded
      // diminishing value. Restricted credits require a compatible recipient.
      if (
        (kind === "successful_run_strength_counter" && copies > 0) ||
        (kind === "conditional_breaker_strength" && copies > 0) ||
        (kind === "passive_strength" && copies >= 3)
      )
        return [];
      const opensPayment =
        kind === "recurring_breaker_credits"
          ? unfunded.find((c) =>
              runnerSourceSupportsBreaker(card.definitionId, c),
            )
          : undefined;
      const consumer =
        kind === "recurring_breaker_credits"
          ? (opensPayment ??
            consumers.find((c) =>
              runnerSourceSupportsBreaker(card.definitionId, c),
            ))
          : consumers[0];
      if (!consumer || (!opensPayment && !pumpingUseful)) return [];
      const postPass =
        kind === "post_pass_strength_counter"
          ? postPassCounterOpportunity(
              input,
              card,
              consumers,
              installCost!,
              minimumCreditFloor,
            )
          : undefined;
      if (kind === "post_pass_strength_counter" && !postPass) return [];
      if (kind === "conditional_breaker_strength") {
        const modifier = conditionalBreakerStrengthModifier(card.definitionId);
        if (
          modifier?.kind !== "icebreaker_strength" ||
          modifier.condition?.kind !== "encountered_ice_counter_at_least"
        )
          return [];
        const condition = modifier.condition;
        // A real, active pumping consumer and a public qualifying ICE are
        // required. Unknown ICE and merely having a counter producer in the
        // deck do not create an immediate need or spendable future savings.
        const need = ice.some(
          (target) =>
            target.known &&
            target.rezzed &&
            (target.counters?.[condition.counterType] ?? 0) >=
              condition.minimum &&
            consumers.some(
              (breaker) =>
                !breaker.maintenance &&
                (target.effectiveRunQuote?.encounterStrength ??
                  target.strength ??
                  0) > (breaker.strength ?? Infinity) &&
                getStructuredBreakerProfileForCard(
                  breaker.definitionId,
                )?.coverage?.some(
                  (coverage) =>
                    coverage === "universal" ||
                    target.subtypes?.includes(coverage),
                ),
            ),
        );
        if (!need) return [];
      }
      if (kind === "recurring_breaker_credits" && !opensPayment) {
        const renewal = rig.reduce((sum, installed) => {
          if (
            installed.maintenance ||
            !runnerSourceSupportsBreaker(installed.definitionId, consumer)
          )
            return sum;
          return (
            sum +
            runnerRestrictedRunCreditRegenerationAmount(
              runnerRestrictedRunCreditProfile(installed.definitionId)!,
            )
          );
        }, 0);
        if (renewal >= 6) return [];
      }
      const value = Math.round(
        (90 +
          strategyBonus -
          installCost! * 10 -
          (postPass?.activationCost ?? 0) * 10) /
          (copies + 1) -
          10,
      );
      if (value <= 0) return [];
      return [
        {
          card,
          kind,
          value,
          strategyBonus,
          installCost: installCost!,
          activationCreditReserve: postPass?.activationCost ?? 0,
          memoryUnits: memory!,
          postPass,
          consumerId: postPass?.consumerId ?? consumer.instanceId,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.value - a.value || a.card.instanceId.localeCompare(b.card.instanceId),
    );
}

/** The existing development owner supplies the shared projection with its
 * next affordable milestone. At most one copy per kind is prepared at once.
 * Reserve the actual memory-install cost as well as the program costs.
 */
export function strategicSupportDemands(
  input: AiDecisionInput,
  minimumCreditFloor: number,
  strategicIntent: RunnerStrategicIntentProfile,
  binding: RunnerRigRoleDemandInput["binding"],
): RunnerRigRoleDemandInput[] {
  const own = input.playerView.own;
  const memoryActions = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.side === "runner" &&
      a.expiresAtStateVersion === input.playerView.stateVersion &&
      !a.targetRequirements.length &&
      !a.choiceRequirements?.length &&
      own.gripOrHq.some(
        (c) => c.instanceId === a.source && (c.memoryLimitBonus ?? 0) > 0,
      ),
  );
  const memoryInstallCost = memoryActions.length
    ? Math.min(
        ...memoryActions.map((a) =>
          a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
        ),
      )
    : 0;
  let budget = own.credits - minimumCreditFloor - memoryInstallCost;
  const kinds = new Set<string>();
  const demands: RunnerRigRoleDemandInput[] = [];
  for (const support of strategicSupportPrograms(
    input,
    minimumCreditFloor,
    strategicIntent,
  )) {
    if (
      kinds.has(support.kind) ||
      support.installCost + support.activationCreditReserve > budget ||
      demands.length >= 2
    )
      continue;
    if (support.card.type !== "program") continue;
    kinds.add(support.kind);
    budget -= support.installCost + support.activationCreditReserve;
    const card = support.card;
    const demandId = `strategic-support:${card.instanceId}`;
    demands.push({
      demandId,
      ownerModuleId: "runner.develop_board_and_hand",
      sourceKind: "admission_checked_development",
      sourcePlanInstanceId: planInstanceIdForProposal({
        moduleId: "runner.develop_board_and_hand",
        dedupeKey: `card:${card.instanceId}`,
      }),
      sourceNeedId: demandId,
      capabilityId: `strategic_support:${support.kind}`,
      horizon: "next_rig_milestone",
      guarantee: "forecast",
      requirement: "preferred_simultaneously",
      simultaneousSetId: "development:visible-support-milestone",
      binding,
      providers: [
        {
          providerId: `card:${card.instanceId}`,
          cardInstanceId: card.instanceId,
          definitionId: card.definitionId!,
          memoryMode: "general",
          memoryUnits: support.memoryUnits,
          evidenceCodes: [],
        },
      ],
      evidenceCodes: [
        `runner_support_consumer:${support.consumerId}`,
        `runner_support_strategy_bonus:${support.strategyBonus}`,
        "runner_support_future_value_not_spendable",
        "runner_support_milestone_visible_and_funded",
      ],
    });
  }
  return demands;
}
