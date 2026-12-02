import type {
  GameState,
  LegalAction,
  VisibleCorpIceCounterRepairQuote,
} from "@netgrid/shared";
import {
  activatedAbilityBindingForLegalAction,
  activatedAbilityBindingsForDefinition,
} from "../../ability-engine/card-capability-binding";
import { closedEncounterStrengthResponse } from "../../ability-engine/encounter-strength-response-definition";
import {
  sameFortIceCounterRemovalEffect,
  validateSameFortIceCounterRemoval,
} from "../../ability-engine/installed-ice-counters";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { visibleCorpCard } from "./card-view";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { visibleCurrentIceBreakExchange } from "./visible-rez-resource-exchange-quote";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** Use the real activated-ability resolver for payment and counter removal.
 * The break comparison is explicitly conditional on the current visible board. */
export function visibleIceCounterRepairQuote(
  state: GameState,
  action: LegalAction,
  projectAbility: () => GameState,
): VisibleCorpIceCounterRepairQuote | undefined {
  if (action.side !== "corp" || action.type !== "activated_card_ability")
    return;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  if (!definition) return;
  if (
    !activatedAbilityBindingsForDefinition(definition).some(({ ability }) =>
      sameFortIceCounterRemovalEffect(ability),
    )
  )
    return;
  const { ability, capabilityKey } = activatedAbilityBindingForLegalAction(
    definition,
    action,
  );
  const effect = sameFortIceCounterRemovalEffect(ability);
  if (!effect) return;
  const targetId = validateSameFortIceCounterRemoval(
    state,
    action.source,
    action,
    effect.counterType,
  );
  const target = state.cardInstances[targetId]!;
  if (target.zone.side !== "corp" || target.zone.zone !== "serverIce")
    throw Error("ice_counter_repair_target_not_installed");
  const creditCost = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
  const clickCost = action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0);
  const binding = {
    schemaVersion: 1 as const,
    kind: "repair_ice_counters" as const,
    condition: "same_board_and_visible_runner_budget" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    capabilityKey,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: source.definitionId,
    targetIceInstanceId: targetId,
    targetDefinitionId: target.definitionId,
    targetServerId: target.zone.serverId,
    counterType: effect.counterType,
    countersRemoved: target.counters![effect.counterType]!,
    creditCost,
    clickCost,
  };
  const incomplete = (reason: string): VisibleCorpIceCounterRepairQuote => ({
    ...binding,
    complete: false,
    reason,
  });
  if (hasUnprovenInstalledRunnerVisibility(state))
    return incomplete("installed_runner_visibility_unproven");
  if (!target.rezzed || target.maintenance)
    return incomplete("active_rezzed_ice_required");
  if (
    !closedEncounterStrengthResponse(
      cardImplementationForDefinitionId(source.definitionId),
    ) ||
    action.timingPoint !== "corp_action.main" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.some(
      (c) =>
        Object.keys(c).some((k) => !["credits", "clicks"].includes(k)) ||
        Object.values(c).some((v) => !Number.isSafeInteger(v) || Number(v) < 0),
    )
  )
    return incomplete("source_cost_or_lifecycle_projection_required");
  const projected = projectAbility();
  const { [effect.counterType]: _removed, ...remainingCounters } =
    target.counters!;
  if (
    projected.randomCounter !== state.randomCounter ||
    projected.pendingChoice ||
    projected.imminentEvent ||
    projected.eventModificationWindow ||
    projected.replacementWindow ||
    projected.winner ||
    projected.run ||
    projected.stateVersion !== state.stateVersion ||
    projected.timingPoint !== state.timingPoint ||
    projected.corp.credits !== state.corp.credits - creditCost ||
    projected.corp.clicks !== state.corp.clicks - clickCost ||
    JSON.stringify(projected.cardInstances[targetId]?.counters ?? {}) !==
      JSON.stringify(remainingCounters) ||
    JSON.stringify(projected.cardInstances[action.source]) !==
      JSON.stringify(source)
  )
    return incomplete("non_immediate_repair_projection");
  const visible = visibleCorpCard(state, targetId, "corp", "ice");
  const repaired = visibleCorpCard(projected, targetId, "corp", "ice");
  const before = visibleEffectiveIceRunQuote(state, targetId, visible);
  const after = visibleEffectiveIceRunQuote(projected, targetId, repaired);
  if (
    !before ||
    !after ||
    before.encounterStrength === undefined ||
    after.encounterStrength === undefined
  )
    return incomplete("effective_strength_projection_required");
  const remainingEndTheRunCount = before.subroutines.filter(
    (s) => s.type === "end_the_run",
  ).length;
  return {
    ...binding,
    complete: true,
    corpCreditsAfter: projected.corp.credits,
    corpClicksAfter: projected.corp.clicks,
    remainingEndTheRunCount,
    before,
    after,
    beforeExchange: remainingEndTheRunCount
      ? visibleCurrentIceBreakExchange(
          state,
          targetId,
          { ...visible, strength: before.encounterStrength },
          before,
          remainingEndTheRunCount,
        )
      : null,
    afterExchange: remainingEndTheRunCount
      ? visibleCurrentIceBreakExchange(
          projected,
          targetId,
          { ...repaired, strength: after.encounterStrength },
          after,
          remainingEndTheRunCount,
        )
      : null,
  };
}
