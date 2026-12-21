import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { cardHasNormalizedSubtype } from "./card-implementation-modifiers";
import type { GameState } from "@netgrid/shared";
import { stateDependentCreditEffect } from "@netgrid/cards/engine";

import type { CardEffectImplementation } from "./definition-types";

export function projectedCreditGain(
  state: GameState | undefined,
  controller: "runner" | "corp",
  effect: Extract<CardEffectImplementation, { kind: "gain_credits" }>,
) {
  const formula = stateDependentCreditEffect(effect);
  if (formula && !state)
    throw Error("state_dependent_credit_gain_requires_current_state");
  const { condition, amount } = effect;
  if (!condition) return amount;
  if (!state)
    throw new Error(
      "Conditional credit projection requires the current state.",
    );
  switch (condition.kind) {
    case "per_installed_runner_resource_subtype": {
      if (controller !== "runner")
        throw Error("installed_runner_resource_credit_gain_requires_runner");
      return (
        amount *
        state.runner.rig.resources.filter((id) => {
          const card = state.cardInstances[id];
          const definition = card && CARD_DEFINITIONS_BY_ID[card.definitionId];
          if (!card || !definition)
            throw Error("installed_resource_credit_gain_source_missing");
          return (
            card.controller === controller &&
            definition.type === "resource" &&
            cardHasNormalizedSubtype(definition, condition.subtype)
          );
        }).length
      );
    }
    case "controller_credits_at_most":
      return state[controller].credits <= condition.maximumCredits
        ? condition.amountIfMet
        : amount;
    case "controller_completed_normal_maintenance": {
      const record = state.normalMaintenanceThisTurn;
      return record &&
        record.turnSerial === state.turnSerial &&
        record.controllers.includes(controller)
        ? condition.amountIfMet
        : amount;
    }
    case "controller_has_installed_unrezzed_ice":
      return condition.amountIfMet !== undefined
        ? controllerHasInstalledUnrezzedIce(state, controller)
          ? condition.amountIfMet
          : amount
        : controllerHasInstalledUnrezzedIce(state, controller)
          ? amount
          : 0;
    default:
      throw Error("unsupported_credit_gain_condition");
  }
}
export function controllerHasInstalledUnrezzedIce(
  state: GameState,
  controller: "corp" | "runner",
): boolean {
  if (controller !== "corp")
    throw new Error(
      "Installed ICE credit condition requires a Corp controller.",
    );
  return state.corp.servers.some((server) =>
    server.ice.some((id) => {
      const card = state.cardInstances[id];
      if (!card) throw new Error("Installed ICE instance is missing.");
      return card.controller === "corp" && !card.rezzed;
    }),
  );
}
