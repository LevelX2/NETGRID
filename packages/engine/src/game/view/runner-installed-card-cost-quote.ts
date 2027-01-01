import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import type { GameState, LegalAction } from "@netgrid/shared";
import { boundOnPlayInstalledCardCost } from "../../mechanics/on-play-installed-card-cost";
import {
  printedCostOnPlayImplementation,
  deterministicOnPlayResourcePayload,
} from "../../ability-engine/card-implementation-runtime-shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { payOnPlayInstalledCardCost } from "../play/on-play-installed-card-cost";
import { payRunnerEventCredits } from "../payment/runner-event-payment";
import { restrictedHostedCredits } from "../run/run-duration-payment";
import { spendClicks } from "../state/economy-mutation";
import { definitionFor } from "../state/card-server-lookup";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

export function payRunnerPrintedAndInstalledCardCosts(
  state: GameState,
  action: LegalAction,
): boolean {
  boundOnPlayInstalledCardCost(state, action);
  const credits = actionCreditCost(action);
  if (
    state.runner.credits + restrictedHostedCredits(state, "play_events") <
    credits
  )
    return false;
  spendClicks(
    state,
    "runner",
    actionClickCost(action),
  );
  payRunnerEventCredits(state, credits);
  payOnPlayInstalledCardCost(state, action);
  return true;
}

/** No effect, random draw or future action is executed. All installed receivers
 * are rederived after the real payment and leave-play mutation. */
export function bindRunnerInstalledCardCostQuote(
  state: GameState,
  action: LegalAction,
): void {
  if (action.type !== "play_event" || action.side !== "runner") return;
  const target = boundOnPlayInstalledCardCost(state, action);
  if (!target) return;
  const definition = definitionFor(state, action.source);
  const ability = printedCostOnPlayImplementation(definition)!;
  const base = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: definition.id,
    targetCardInstanceId: target,
    targetDefinitionId: definitionFor(state, target).id,
    assumption:
      "after_printed_and_installed_card_costs_before_effects" as const,
  };
  if (
    ability.costs !== "printed" &&
    ability.costs.additionalUnpreventableNetDamage
  ) {
    action.runnerInstalledCardCostQuote = {
      ...base,
      complete: false,
      reason: "unresolved_cost",
    };
    return;
  }
  const after = cloneGameStateForAction(state);
  if (!payRunnerPrintedAndInstalledCardCosts(after, structuredClone(action))) {
    action.runnerInstalledCardCostQuote = {
      ...base,
      complete: false,
      reason: "payment_support_required",
    };
    return;
  }
  if (
    after.pendingChoice ||
    after.eventModificationWindow ||
    after.winner ||
    after.runner.stack.length !== state.runner.stack.length ||
    after.runner.grip.length !== state.runner.grip.length ||
    after.randomCounter !== state.randomCounter
  ) {
    action.runnerInstalledCardCostQuote = {
      ...base,
      complete: false,
      reason: "unresolved_cost",
    };
    return;
  }
  action.runnerInstalledCardCostQuote = {
    ...base,
    complete: true,
    normalCreditsSpent: state.runner.credits - after.runner.credits,
    before: visibleRunnerRunContinuationBoard(state),
    after: visibleRunnerRunContinuationBoard(after),
  };
  action.payload = {
    ...action.payload,
    ...deterministicOnPlayResourcePayload(definition, "runner", after),
  };
}
