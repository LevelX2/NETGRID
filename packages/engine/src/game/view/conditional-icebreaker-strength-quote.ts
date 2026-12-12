import type { GameState } from "@netgrid/shared";
import type { ConditionalIcebreakerStrengthQuote } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  conditionalIcebreakerStrengthSourceIds,
  icebreakerStrengthContributions,
} from "../../ability-engine/icebreaker-strength-modifiers";

/** Target visibility is established by the surrounding ICE quote producer. */
export function conditionalIcebreakerStrengthQuote(
  state: GameState,
  iceInstanceId: string,
): ConditionalIcebreakerStrengthQuote | undefined {
  const sources = conditionalIcebreakerStrengthSourceIds(state);
  if (!sources.length) return;
  const ice = state.cardInstances[iceInstanceId];
  if (!ice || CARD_DEFINITIONS_BY_ID[ice.definitionId]?.type !== "ice")
    throw Error("conditional_breaker_strength_ice_missing");
  const byPair = new Map<
    string,
    ConditionalIcebreakerStrengthQuote["contributions"][number]
  >();
  for (const contribution of icebreakerStrengthContributions(
    state,
    iceInstanceId,
    "encounter",
  )) {
    if (!sources.includes(contribution.sourceCardInstanceId))
      throw Error("conditional_breaker_strength_source_not_public");
    const key = JSON.stringify([
      contribution.sourceCardInstanceId,
      contribution.targetCardInstanceId,
    ]);
    const previous = byPair.get(key);
    byPair.set(key, {
      ...contribution,
      amount: (previous?.amount ?? 0) + contribution.amount,
    });
  }
  return {
    schemaVersion: 1,
    stateVersion: state.stateVersion,
    iceInstanceId,
    iceDefinitionId: ice.definitionId,
    assumption: "current_rig_encountering_this_ice",
    sourceCardInstanceIds: sources,
    contributions: [...byPair.values()],
  };
}
