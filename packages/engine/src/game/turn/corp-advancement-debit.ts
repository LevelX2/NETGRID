import type { GameState, ResolvedGameEffect } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
export function resolveCorpAdvancementDebitsAtRunnerStart(
  state: GameState,
  effects?: ResolvedGameEffect[],
) {
  const active = state.corp.servers.flatMap((s) => s.root).sort();
  for (const id of active) {
    const source = state.cardInstances[id];
    if (
      !source?.rezzed ||
      source.controller !== "corp" ||
      source.zone.zone !== "serverRoot" ||
      source.advancementCounters <= 0
    )
      continue;
    const rule = cardImplementationForDefinitionId(
      source.definitionId,
    )?.runnerStartAdvancementDebit;
    if (!rule) continue;
    if (
      rule.kind !== "lose_runner_credits_per_advancement" ||
      !Number.isSafeInteger(rule.creditsPerAdvancement) ||
      rule.creditsPerAdvancement <= 0
    )
      throw Error("corp_runner_start_debit_rule_invalid");
    const due = source.advancementCounters * rule.creditsPerAdvancement;
    const amount = Math.min(state.runner.credits, due);
    state.runner.credits -= amount;
    effects?.push({
      effectId: `runner.start.corp_advancement_debit.${id}`,
      kind: "lose_credits",
      visibility: "public",
      side: "runner",
      reason: "start_of_turn",
      amount,
      sourceDefinitionId: source.definitionId,
      sourceTitle: definitionFor(state, id).title,
      sourceCardInstanceId: id,
    });
  }
}
