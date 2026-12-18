import type {
  CardInstanceId,
  CorpInstalledDrawQuote,
  GameState,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { corpDrawCountFacts } from "./corp-draw-count-facts";

/** Counts use the same replacement owner as execution; no deck identities are read. */
export function visibleCorpInstalledDrawQuotes(
  state: GameState,
  sourceId?: CardInstanceId,
): CorpInstalledDrawQuote[] {
  const sourceIds =
    sourceId === undefined
      ? state.corp.servers.flatMap((server) => server.root)
      : state.corp.servers.some((server) => server.root.includes(sourceId))
        ? [sourceId]
        : [];
  return sourceIds.flatMap((id) => {
    const source = state.cardInstances[id]!;
    if (source.owner !== "corp" || source.controller !== "corp") return [];
    const abilities =
      engineCardByDefinitionId(source.definitionId)?.engine.abilities ?? [];
    return abilities.flatMap((ability) => {
      const effect = ability.effects[0];
      if (
        ability.kind !== "activated" ||
        ability.timing !== "corp_main" ||
        ability.condition ||
        (ability.limit && effect?.kind !== "corp_discard_then_gain_draw") ||
        ability.effects.length !== 1 ||
        (effect?.kind !== "corp_draw_then_discard" &&
          effect?.kind !== "corp_rd_top_reorder_then_draw" &&
          !(
            effect?.kind === "corp_discard_then_gain_draw" &&
            effect.drawCount > 0
          ))
      )
        return [];
      let assumed = state;
      if (!source.rezzed || source.maintenance) {
        const assumedSource = { ...source, rezzed: true };
        delete assumedSource.maintenance;
        assumed = {
          ...state,
          cardInstances: { ...state.cardInstances, [id]: assumedSource },
        };
      }
      return [
        {
          sourceCardInstanceId: id,
          sourceDefinitionId: source.definitionId,
          capabilityKey: ability.capabilityKey,
          stateVersion: state.stateVersion,
          assumption: "source_operational" as const,
          ...corpDrawCountFacts(assumed, effect.drawCount),
        },
      ];
    });
  });
}
