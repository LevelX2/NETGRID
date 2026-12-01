import type {
  CardInstanceId,
  CorpMaintenanceReceiverFunction,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { fortIceSwapPrerequisites } from "../run/fort-ice-swap-prerequisites";
import { definitionFor } from "../state/card-server-lookup";
import { maintenanceIceSupportFunction } from "./maintenance-ice-support-function";
import {
  closedEncounterStrengthResponse,
  sameEncounterStrengthResponse,
} from "../../ability-engine/encounter-strength-response-definition";
import { activatedAbilityBindingForLegalAction } from "../../ability-engine/card-capability-binding";
import {
  creditLifecycle,
  unchangedMaintenancePreparationRunWindow,
} from "./maintenance-matching-access-proof";

export function maintenanceReceiverFunctions(
  state: GameState,
  serverId: string,
  ids: readonly CardInstanceId[],
  currentActions: readonly LegalAction[],
): CorpMaintenanceReceiverFunction[] {
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server && ids.length) throw Error("maintenance_receiver_fort_unbound");
  return ids.map((id) => {
    const card = state.cardInstances[id]!;
    const impl = cardImplementationForDefinitionId(card.definitionId);
    const base = {
      cardInstanceId: id,
      definitionId: card.definitionId,
      active: card.rezzed === true && card.maintenance !== true,
    };
    const iceSupport = maintenanceIceSupportFunction(
      state,
      server!,
      id,
      currentActions,
    );
    if (iceSupport) return { ...base, ...iceSupport };
    const response = closedEncounterStrengthResponse(impl);
    if (response) {
      const actions = currentActions.filter(
        (action) =>
          action.source === id &&
          action.type === "activated_card_ability" &&
          action.payload?.cardImplementationAbilityTiming === "corp_encounter",
      );
      for (const action of actions) {
        const binding = activatedAbilityBindingForLegalAction(
          definitionFor(state, id),
          action,
        );
        if (
          !base.active ||
          action.side !== "corp" ||
          action.expiresAtStateVersion !== state.stateVersion ||
          action.timingPoint !== state.timingPoint ||
          action.payload?.cardImplementationAbilityId !==
            binding.sourceAbilityId ||
          action.payload.cardImplementationAbilityKey !==
            binding.capabilityKey ||
          action.abilityRef?.sourceCardInstanceId !== id ||
          action.abilityRef.sourceAbilityId !== binding.sourceAbilityId ||
          !sameEncounterStrengthResponse(response, binding.ability)
        )
          throw Error(
            "maintenance_receiver_encounter_response_binding_invalid",
          );
      }
      return {
        ...base,
        kind: "encounter_ice_strength_response" as const,
        actionIds: actions.map((action) => action.actionId),
      };
    }
    if (
      impl?.lifecycle &&
      creditLifecycle(impl.lifecycle) &&
      impl.lifecycle.start_of_corp_turn?.some((hook) =>
        hook.effects.some(
          (effect) =>
            effect.kind === "take_hosted_credits" &&
            effect.amount !== undefined &&
            effect.amount > 0,
        ),
      )
    ) {
      return {
        ...base,
        kind: "hosted_credit_income" as const,
        hostedCredits: Math.max(0, card.counters?.bit ?? 0),
      };
    }
    // Only this closed single-function family proves missing prerequisites.
    // Additional or unknown mechanics may still supply another useful purpose.
    if (
      impl &&
      Object.keys(impl).every((key) =>
        ["cardDefinitionId", "fortRunWindows"].includes(key),
      ) &&
      impl.fortRunWindows?.length === 1 &&
      impl.fortRunWindows.every(unchangedMaintenancePreparationRunWindow)
    ) {
      const current = fortIceSwapPrerequisites(
        state,
        server!,
        (cardId) => definitionFor(state, cardId).type,
      );
      return {
        ...base,
        kind: "fort_ice_swap" as const,
        unrezzedFortIceIds: current.unrezzedIceTargets.map(
          (target) => target.cardId,
        ),
        hqIceIds: current.hqIceIds,
      };
    }
    return { ...base, kind: "unknown" as const };
  });
}
