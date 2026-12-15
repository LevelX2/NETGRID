import type { GameState, LegalAction } from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { maxHandSize } from "./effective-values";
import { payActivatedCardImplementationCosts } from "./card-implementation-runtime-activated-costs";
import { runnerDirectDrawProjectionPayload } from "./runner-draw-projection";
import { runnerDrawTaxQuote } from "./runner-draw-tax-quote";

/** Use the actual cost owner, then derive passive capacity and count-only draw facts afresh. */
export function bindActivatedDrawQuote(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  ability: ActivatedCardAbilityImplementation,
): void {
  bindCorpActivatedDrawQuote(deps, state, action, ability);
  const orderedTax = runnerDrawTaxQuote(
    state,
    action,
    {
      cloneStateForQuote: (projected) => {
        if (!deps.cloneStateForQuote)
          throw Error("ordered_draw_quote_state_copy_owner_missing");
        return deps.cloneStateForQuote(projected);
      },
      gainCredits: deps.gainCredits,
      spendCredits: deps.spendCredits,
      payCosts: (projected, quotedAction) => {
        payActivatedCardImplementationCosts(
          deps,
          projected,
          quotedAction,
          "runner",
          action.source,
          ability,
        );
        return true;
      },
    },
    { ability },
  );
  if (orderedTax) {
    action.runnerDrawTaxQuote = orderedTax;
    if (orderedTax.complete && orderedTax.projectedCreditsGained !== undefined)
      action.payload = {
        ...action.payload,
        gainCreditsAmount: orderedTax.projectedCreditsGained,
      };
  }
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

/** A separate access trigger on the same card does not alter this draw call.
 * Source consumption is paid through the execution owner before rederiving
 * replacement counts, mandatory draw and passive hand capacity. */
function bindCorpActivatedDrawQuote(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  ability: ActivatedCardAbilityImplementation,
): void {
  const effect = ability.effects.length === 1 ? ability.effects[0] : undefined;
  if (
    action.side !== "corp" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "corp_action.main" ||
    effect?.kind !== "draw_cards" ||
    !["corp", "controller"].includes(effect.recipient) ||
    !ability.costs.every((c) =>
      [
        "action",
        "credit",
        "trash_source",
        "remove_source",
        "enter_maintenance",
      ].includes(c.kind),
    )
  )
    return;
  if (
    !action.abilityRef ||
    action.abilityRef.sourceCardInstanceId !== action.source ||
    !deps.cloneStateForQuote ||
    !deps.bindCorpDrawZoneQuote
  )
    throw Error("corp_activated_draw_quote_owner_unbound");
  const paid = deps.cloneStateForQuote(state);
  payActivatedCardImplementationCosts(
    deps,
    paid,
    structuredClone(action),
    "corp",
    action.source,
    ability,
  );
  const interrupted = !!(
    paid.pendingChoice ||
    paid.eventModificationWindow ||
    paid.winner
  );
  action.corpActivatedDrawQuote = {
    schemaVersion: 1,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: state.cardInstances[action.source]!.definitionId,
    sourceAbilityId: action.abilityRef.sourceAbilityId,
    cost: {
      clicks: state.corp.clicks - paid.corp.clicks,
      credits: state.corp.credits - paid.corp.credits,
      consumesSource: ability.costs.some(
        (c) => c.kind === "trash_source" || c.kind === "remove_source",
      ),
    },
    handLimitAfterCosts: maxHandSize(paid, "corp"),
    ...(interrupted
      ? ({
          complete: false,
          reason: "activation_cost_response_required",
        } as const)
      : ({ complete: true } as const)),
  };
  if (!interrupted)
    deps.bindCorpDrawZoneQuote(state, paid, action, effect.amount);
}
