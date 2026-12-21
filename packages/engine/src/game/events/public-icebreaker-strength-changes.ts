import type { GameState, PublicResolvedGameEffect } from "@netgrid/shared";
import {
  icebreakerStrengthContributions,
  type IcebreakerStrengthContribution,
} from "../../ability-engine/icebreaker-strength-modifiers";
import { cardDefinitionForInstance } from "../../ability-engine/card-implementation-modifiers";
import { currentTemporaryBreakerStrengthModifiers } from "../state/temporary-breaker-strength";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

/** Public installed sources/recipients only. Never publish the conditional ICE. */
export function publicIcebreakerStrengthChanges(
  previous: GameState,
  current: GameState,
): Omit<PublicResolvedGameEffect, "effectId">[] {
  const aggregate = (state: GameState) => {
    const result = new Map<string, IcebreakerStrengthContribution>();
    const contributions = icebreakerStrengthContributions(state);
    // Installation triggers accumulate on the individual breaker. Use the
    // actual receipt, never the number of hardware cards still on the board.
    // Paid turn pumps have their own action result.
    for (const receipt of currentTemporaryBreakerStrengthModifiers(state)) {
      const id = receipt.targetBreakerId;
      if (
        receipt.sourceCardInstanceId !== id ||
        !state.runner.rig.programs.includes(id) ||
        !state.cardInstances[id]?.faceup ||
        !cardImplementationForDefinitionId(
          receipt.sourceDefinitionId,
        )?.modifiers?.some(
          (m) =>
            m.kind === "icebreaker_strength" &&
            m.condition.kind === "installed_card_this_turn" &&
            m.condition.triggerPerInstallation,
        )
      )
        continue;
      contributions.push({
        sourceCardInstanceId: id,
        targetCardInstanceId: id,
        amount: receipt.amount,
      });
    }
    // The activation publishes the gain. At expiration publish the removed
    // encounter receipt with its original public source and recipient.
    if (state === previous) {
      for (const [targetId, modifiers] of Object.entries(
        previous.run?.breakerState?.strengthModifiersByBreakerInstanceId ?? {},
      )) {
        for (const modifier of modifiers ?? []) {
          if (!modifier.source.startsWith("strength_support:")) continue;
          const retained =
            current.run?.runId === previous.run?.runId &&
            current.run?.breakerState?.strengthModifiersByBreakerInstanceId[
              targetId
            ]?.some(
              (m) =>
                m.source === modifier.source &&
                m.duration === modifier.duration &&
                m.amount === modifier.amount,
            );
          if (!retained)
            contributions.push({
              sourceCardInstanceId: modifier.source.slice(
                "strength_support:".length,
              ),
              targetCardInstanceId: targetId,
              amount: modifier.amount,
            });
        }
      }
    }
    // Expiration uses the same public result owner as other strength changes.
    // The paid pump event already publishes its gain; report this receipt only at run end.
    if (previous.run && !current.run && state.run) {
      for (const [id, modifiers] of Object.entries(
        state.run.breakerState?.strengthModifiersByBreakerInstanceId ?? {},
      )) {
        if (!current.runner.rig.programs.includes(id)) continue;
        const amount = (modifiers ?? [])
          .filter(
            (m) => m.duration === "current_run" && m.source === "paid_pump",
          )
          .reduce((sum, m) => sum + m.amount, 0);
        if (amount)
          contributions.push({
            sourceCardInstanceId: id,
            targetCardInstanceId: id,
            amount,
          });
      }
    }
    const runContributions: IcebreakerStrengthContribution[] = Object.entries(
      state.run?.breakerState?.strengthModifiersByBreakerInstanceId ?? {},
    ).flatMap(([id, modifiers]) =>
      state.runner.rig.programs.includes(id) && state.cardInstances[id]?.faceup
        ? (modifiers ?? [])
            .filter((modifier) => modifier.source === "successful_break")
            .map((modifier) => ({
              sourceCardInstanceId: id,
              targetCardInstanceId: id,
              amount: modifier.amount,
            }))
        : [],
    );
    contributions.push(...runContributions);
    for (const contribution of contributions) {
      const key = JSON.stringify([
        contribution.sourceCardInstanceId,
        contribution.targetCardInstanceId,
      ]);
      const existing = result.get(key);
      result.set(key, {
        ...contribution,
        amount: contribution.amount + (existing?.amount ?? 0),
      });
    }
    return result;
  };
  const before = aggregate(previous),
    after = aggregate(current);
  return [...new Set([...before.keys(), ...after.keys()])]
    .sort()
    .flatMap((key) => {
      const old = before.get(key),
        next = after.get(key);
      const amount = (next?.amount ?? 0) - (old?.amount ?? 0);
      if (!amount) return [];
      const entry = next ?? old!;
      const state = next ? current : previous;
      const source = cardDefinitionForInstance(
        state,
        entry.sourceCardInstanceId,
      );
      const target = cardDefinitionForInstance(
        state,
        entry.targetCardInstanceId,
      );
      return [
        {
          kind: "icebreaker_strength_change" as const,
          visibility: "public" as const,
          side: "runner" as const,
          amount,
          sourceCardInstanceId: entry.sourceCardInstanceId,
          sourceDefinitionId: source.id,
          sourceTitle: source.title,
          targetCardInstanceId: entry.targetCardInstanceId,
          cardDefinitionId: target.id,
          cardTitle: target.title,
        },
      ];
    });
}
