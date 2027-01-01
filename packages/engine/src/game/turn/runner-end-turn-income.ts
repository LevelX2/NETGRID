import type { GameState, LegalAction } from "@netgrid/shared";
import { countedCreditEffect } from "@netgrid/cards/engine";
import { endOfRunnerTurnAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { countedCreditReceipt } from "../../ability-engine/counted-credit-receipt";
import { creditGainCount } from "../../ability-engine/credit-gain-count";
import { definitionFor } from "../state/card-server-lookup";
import { credits } from "../state/economy-mutation";

/** Rezzed-ice income is settled when the turn starts to end, run income when it
 * closes. Both read the same printed `gain_credits` rate and the same count. */
type EndTurnIncomeUnit = "corp_ice_rezzed_this_turn" | "runner_runs_this_turn";

export function quoteRunnerRunHistoryEndTurnIncome(state: GameState) {
  return state.activeSide === "runner"
    ? runnerEndTurnIncome(state, "runner_runs_this_turn")
    : [];
}

function runnerEndTurnIncome(state: GameState, unit: EndTurnIncomeUnit) {
  const count = creditGainCount(state, "runner", { of: unit });
  if (count === 0 || state.run) return [];
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]
    .sort()
    .flatMap((cardId) => {
      const source = state.cardInstances[cardId];
      if (
        !source ||
        source.controller !== "runner" ||
        !source.faceup ||
        source.maintenance
      )
        return [];
      const definition = definitionFor(state, cardId);
      return endOfRunnerTurnAbilityBindingsForDefinition(definition).flatMap(
        ({ ability, sourceAbilityId }) => {
          if (
            !ability.mandatory ||
            !ability.effects.some((effect) => effect.kind === "gain_credits")
          )
            return [];
          const effect = countedCreditEffect(ability.effects[0]);
          if (
            ability.condition ||
            ability.effects.length !== 1 ||
            (effect?.per.of !== "corp_ice_rezzed_this_turn" &&
              effect?.per.of !== "runner_runs_this_turn")
          )
            throw Error("runner_end_turn_income_lifecycle_contract_invalid");
          if (effect.per.of !== unit) return [];
          const amount = count * effect.amount;
          if (!Number.isSafeInteger(amount))
            throw Error("runner_end_turn_income_amount_invalid");
          if (amount === 0) return [];
          return [
            {
              cardId,
              definitionId: definition.id,
              title: definition.title,
              capabilityId: sourceAbilityId,
              per: effect.per,
              count,
              amount,
            },
          ];
        },
      );
    });
}

/** Copies pay together and report one public receipt. */
export function resolveRunnerRezzedIceEndTurnIncome(
  state: GameState,
  action: LegalAction,
): void {
  const payouts = runnerEndTurnIncome(state, "corp_ice_rezzed_this_turn");
  const first = payouts[0];
  if (!first) return;
  const gain = credits(
    state,
    "runner",
    payouts.reduce((sum, payout) => sum + payout.amount, 0),
    {
      kind: "turn_effect",
      sourceDefinitionIds: payouts.map((payout) => payout.definitionId),
      reason: "field_reporter_end_turn_payout",
    },
  );
  (action.resolvedEffects ??= []).push({
    effectId: `runner.end.rezzed_ice_income.${state.stateVersion}`,
    kind: "gain_credits",
    side: "runner",
    visibility: "public",
    sourceDefinitionId: first.definitionId,
    reason: "field_reporter_end_turn_payout",
    amount: gain.creditedAmount,
    rezzedIcePayout: { iceCount: first.count, sourceCount: payouts.length },
  });
  action.payload = {
    ...action.payload,
    runnerUtilityAbility: "field_reporter_end_turn_rezzed_ice_payout",
    corpRezzedIceThisTurnCount: first.count,
    gainedCredits: gain.creditedAmount,
    runnerCreditsAfter: gain.creditsAfter,
    sourceDefinitionId: first.definitionId,
    sourceCount: payouts.length,
  };
}

export function resolveRunnerRunHistoryEndTurnIncome(
  state: GameState,
  action: LegalAction,
): void {
  // All sources see the same frozen number, before the normal turn cleanup.
  for (const payout of runnerEndTurnIncome(state, "runner_runs_this_turn")) {
    const gain = credits(state, "runner", payout.amount, {
      kind: "turn_effect",
      sourceDefinitionIds: [payout.definitionId],
      reason: "runner_run_history_end_turn_income",
    });
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `${payout.cardId}:${payout.capabilityId}:runner-run-history-end-turn-income`,
        kind: "gain_credits",
        visibility: "public",
        side: "runner",
        amount: gain.creditedAmount,
        reason: "runner_run_history_end_turn_income",
        sourceDefinitionId: payout.definitionId,
        sourceTitle: payout.title,
        ...countedCreditReceipt(payout.per, payout.count).effect,
      },
    ];
  }
}
