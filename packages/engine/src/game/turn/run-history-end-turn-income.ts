import type { GameState, LegalAction } from "@netgrid/shared";
import { endOfRunnerTurnAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { definitionFor } from "../state/card-server-lookup";
import { credits } from "../state/economy-mutation";

export function quoteRunnerRunHistoryEndTurnIncome(state: GameState) {
  return state.activeSide === "runner"
    ? runnerRunHistoryEndTurnIncome(state)
    : [];
}

function runnerRunHistoryEndTurnIncome(state: GameState) {
  const count = state.runnerTurnFlags?.runAttemptsThisTurn ?? 0;
  if (!Number.isSafeInteger(count) || count < 0)
    throw Error("runner_run_history_income_count_invalid");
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
            !ability.effects.some((effect) =>
              effect.kind === "gain_credits_per_runner_run_this_turn",
            )
          ) return [];
          const effect = ability.effects[0];
          if (
            ability.condition ||
            ability.effects.length !== 1 ||
            effect?.kind !== "gain_credits_per_runner_run_this_turn" ||
            effect.visibility !== "public" ||
            !Number.isSafeInteger(effect.amountPerRun) ||
            effect.amountPerRun < 1 ||
            !Number.isSafeInteger(effect.amountPerRun * count)
          )
            throw Error("runner_run_history_income_lifecycle_contract_invalid");
          return [
            {
              cardId,
              definitionId: definition.id,
              title: definition.title,
              capabilityId: sourceAbilityId,
              count,
              amount: count * effect.amountPerRun,
            },
          ];
        },
      );
    });
}

export function resolveRunnerRunHistoryEndTurnIncome(
  state: GameState,
  action: LegalAction,
): void {
  // All sources see the same frozen number, before the normal turn cleanup.
  for (const payout of runnerRunHistoryEndTurnIncome(state)) {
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
        runCount: payout.count,
      },
    ];
  }
}
