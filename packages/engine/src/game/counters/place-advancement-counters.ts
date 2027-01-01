import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  ResolvedGameEffect,
} from "@netgrid/shared";
import type { DistributeAdvancementCountersEffectImplementation } from "../../ability-engine/definition-types";
import {
  validateAdvancementPlacements,
  type AdvancementPlacement,
} from "../../mechanics/advancement-distribution";
import { cardDefinitionForInstance } from "../../ability-engine/card-implementation-modifiers";
import { visibleCorpCard } from "../view/card-view";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";

/** Applies a whole validated allocation and emits the same public effects for every caller. */
export function placeAdvancementCounters(
  state: GameState,
  action: LegalAction,
  source: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceServerId?: import("@netgrid/shared").ServerId;
  },
  effect: DistributeAdvancementCountersEffectImplementation,
  placements: readonly AdvancementPlacement[],
): void {
  validateAdvancementPlacements(state, effect, placements, {
    ...(source.sourceServerId && source.sourceServerId !== "new_remote"
      ? { sourceServerId: source.sourceServerId }
      : {}),
  });
  if (
    state.cardInstances[source.sourceCardId]?.definitionId !==
    source.sourceDefinitionId
  )
    throw Error("advancement_placement_source_binding_invalid");
  const offset = action.resolvedEffects?.length ?? 0;
  const results = placements.map(([id, amount], index): ResolvedGameEffect => {
    const scope = installedCorpPosition(state, id);
    if (!scope) throw Error("advancement_placement_public_position_missing");
    const before = state.cardInstances[id]!.advancementCounters;
    const visible = visibleCorpCard(state, id, "runner", "root");
    return {
      effectId: `${source.sourceDefinitionId}.effect.${offset + index}.counter_change`,
      kind: "counter_change",
      visibility: "public",
      side: "corp",
      counterType: "advancement",
      amount,
      addedCounterAmount: amount,
      remainingCounters: before + amount,
      counterMutation: publicCounterMutation({
        operation: "add",
        counterType: "advancement",
        scope,
        before,
        after: before + amount,
      }),
      sourceDefinitionId: source.sourceDefinitionId,
      sourceTitle: cardDefinitionForInstance(state, source.sourceCardId).title,
      ...(visible.known
        ? { targetCardDefinitionId: visible.definitionId }
        : {}),
      reason: "card_resolver",
    };
  });
  for (const [id, amount] of placements)
    state.cardInstances[id]!.advancementCounters += amount;
  action.resolvedEffects = [...(action.resolvedEffects ?? []), ...results];
}
