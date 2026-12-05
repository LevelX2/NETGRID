import type { GameState, LegalAction } from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { maxHandSize } from "./effective-values";
import { payActivatedCardImplementationCosts } from "./card-implementation-runtime-activated-costs";
import { runnerDirectDrawProjectionPayload } from "./runner-draw-projection";

/** Use the actual cost owner, then derive passive capacity and count-only draw facts afresh. */
export function bindActivatedDrawQuote(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  ability: ActivatedCardAbilityImplementation,
): void {
  if (
    action.side !== "runner" ||
    state.run ||
    state.timingPoint !== "runner_action.main" ||
    ability.effects.length === 0 ||
    !ability.effects.every(
      (e) =>
        e.kind === "draw_cards" &&
        (e.recipient === "runner" || e.recipient === "controller"),
    ) ||
    !ability.costs.every((c) =>
      ["action", "credit", "enter_maintenance"].includes(c.kind),
    )
  )
    return;
  if (
    !action.abilityRef ||
    action.abilityRef.sourceCardInstanceId !== action.source
  )
    throw Error("activated_draw_quote_capability_unbound");
  if (!deps.cloneStateForQuote)
    throw Error("activated_draw_quote_state_copy_owner_missing");
  const paid = deps.cloneStateForQuote(state);
  payActivatedCardImplementationCosts(
    deps,
    paid,
    structuredClone(action),
    "runner",
    action.source,
    ability,
  );
  const maintenance = ability.costs.some((c) => c.kind === "enter_maintenance");
  action.runnerActivatedDrawQuote = {
    schemaVersion: 1,
    context: "after_activation_costs_before_draw",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: state.cardInstances[action.source]!.definitionId,
    sourceAbilityId: action.abilityRef.sourceAbilityId,
    cost: {
      clicks: state.runner.clicks - paid.runner.clicks,
      credits: state.runner.credits - paid.runner.credits,
      ...(maintenance ? { maintenanceSourceCardId: action.source } : {}),
    },
    handLimitBefore: maxHandSize(state, "runner"),
    handLimitAfterCosts: maxHandSize(paid, "runner"),
  };
  action.payload = {
    ...action.payload,
    ...runnerDirectDrawProjectionPayload(
      paid,
      ability.effects.flatMap((e) =>
        e.kind === "draw_cards" ? [e.amount] : [],
      ),
    ),
  };
}
