import type { GameState } from "@netgrid/shared";
import { stateDependentCreditEffect } from "@netgrid/cards/engine";
import {
  creditGainCount,
  type CreditGainCountSource,
} from "./credit-gain-count";

import type { CardEffectImplementation } from "./definition-types";

export function projectedCreditGain(
  state: GameState | undefined,
  controller: "runner" | "corp",
  effect: Extract<CardEffectImplementation, { kind: "gain_credits" }>,
  source?: CreditGainCountSource,
) {
  const formula = stateDependentCreditEffect(effect);
  if (formula && !state)
    throw Error("state_dependent_credit_gain_requires_current_state");
  if (formula?.per)
    return (
      formula.amount * creditGainCount(state!, controller, formula.per, source)
    );
  const { condition, amount } = effect;
  if (!condition) return amount;
  if (!state)
    throw new Error(
      "Conditional credit projection requires the current state.",
    );
  switch (condition.kind) {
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
