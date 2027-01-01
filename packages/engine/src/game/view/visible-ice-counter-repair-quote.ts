import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import { corpOperationOrigin } from "../../mechanics/corp-operation-origin";
import {
  boundOperationIceRepair,
  maintenanceRepairOperationEffects,
} from "../play/corp-maintenance-repair";
import { projectCurrentCorpRepairOperationForQuote } from "../corp-repair-operation-quote-projection";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import type {
  GameState,
  LegalAction,
  VisibleCorpIceCounterRepairQuote,
} from "@netgrid/shared";
import {
  activatedAbilityBindingForLegalAction,
  activatedAbilityBindingsForDefinition,
} from "../../ability-engine/card-capability-binding";
import {
  iceCounterRemovalEffect,
  validateIceCounterRemoval,
} from "../../ability-engine/installed-ice-counters";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { visibleCorpCard } from "./card-view";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { visibleCurrentIceBreakExchange } from "./visible-runner-break-exchange";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** Use the real activated-ability resolver for payment and counter removal.
 * The break comparison is explicitly conditional on the current visible board. */
export function visibleIceCounterRepairQuote(
  state: GameState,
  action: LegalAction,
  projectAbility: () => GameState,
): VisibleCorpIceCounterRepairQuote[] | undefined {
  const operation =
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind === "repair_ice_counters";
  if (
    action.side !== "corp" ||
    (!operation && action.type !== "activated_card_ability")
  )
    return;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  if (!definition) return;
  const resolveBinding = () => {
    if (operation) {
      const onPlay = onPlayAbilityBindingForDefinition(definition);
      const sequence = maintenanceRepairOperationEffects(definition);
      if (
        !onPlay ||
        !sequence ||
        !corpOperationOrigin(state,action.source) ||
        action.abilityRef?.sourceAbilityId !== onPlay.sourceAbilityId
      )
        throw Error("operation_ice_repair_binding_invalid");
      const effect = boundOperationIceRepair(state, action, sequence.repair);
      return {
        capabilityKey: onPlay.capabilityKey,
        effect,
        targetIds: [effect.id],
        supportedCosts: onPlay.ability.costs === "printed",
        amount: effect.amount,
      };
    }
    if (
      !activatedAbilityBindingsForDefinition(definition).some(({ ability }) =>
        iceCounterRemovalEffect(ability),
      )
    )
      return;
    const { ability, capabilityKey } = activatedAbilityBindingForLegalAction(
      definition,
      action,
    );
    const effect = iceCounterRemovalEffect(ability);
    if (!effect) return;
    return {
      capabilityKey,
      effect,
      targetIds: validateIceCounterRemoval(
        state,
        action.source,
        action,
        effect,
      ),
      supportedCosts: ability.costs.every((c) =>
        ["action", "credit"].includes(c.kind),
      ),
    };
  };
  const bound = resolveBinding();
  if (!bound) return;
  const { capabilityKey, effect, targetIds } = bound;
  let projection: GameState | undefined;
  return targetIds.map((targetId): VisibleCorpIceCounterRepairQuote => {
    const target = state.cardInstances[targetId]!;
    if (target.zone.side !== "corp" || target.zone.zone !== "serverIce")
      throw Error("ice_counter_repair_target_not_installed");
    const creditCost = actionCreditCost(action);
    const clickCost = actionClickCost(action);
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
      countersRemoved: bound.amount ?? target.counters![effect.counterType]!,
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
      !bound.supportedCosts ||
      action.timingPoint !== "corp_action.main" ||
      action.expiresAtStateVersion !== state.stateVersion ||
      action.costs.some(
        (c) =>
          Object.keys(c).some((k) => !["credits", "clicks"].includes(k)) ||
          Object.values(c).some(
            (v) => !Number.isSafeInteger(v) || Number(v) < 0,
          ),
      )
    )
      return incomplete("source_cost_or_lifecycle_projection_required");
    const projected = (projection ??= operation
      ? projectCurrentCorpRepairOperationForQuote(state, action)
      : projectAbility());
    const remainingCounters = { ...target.counters };
    const remaining =
      target.counters![effect.counterType]! - binding.countersRemoved;
    if (remaining) remainingCounters[effect.counterType] = remaining;
    else delete remainingCounters[effect.counterType];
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
      (operation
        ? !projected.corp.archives.includes(action.source)
        : JSON.stringify(projected.cardInstances[action.source]) !==
          JSON.stringify(source))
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
    const beforeEndTheRunCount = before.subroutines.filter(
      (s) => s.type === "end_the_run",
    ).length;
    const remainingEndTheRunCount = after.subroutines.filter(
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
      beforeExchange: beforeEndTheRunCount
        ? visibleCurrentIceBreakExchange(
            state,
            targetId,
            { ...visible, strength: before.encounterStrength },
            before,
            beforeEndTheRunCount,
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
  });
}
