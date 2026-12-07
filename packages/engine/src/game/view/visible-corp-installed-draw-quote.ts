import type { CorpInstalledDrawQuote, GameState } from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { corpDrawCountFacts } from "./corp-draw-count-facts";

/** Counts use the same replacement owner as execution; no deck identities are read. */
export function visibleCorpInstalledDrawQuotes(
  state: GameState,
): CorpInstalledDrawQuote[] {
  return state.corp.servers.flatMap((server) =>
    server.root.flatMap((id) => {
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
          ability.limit ||
          ability.effects.length !== 1 ||
          (effect?.kind !== "corp_draw_then_discard" &&
            effect?.kind !== "corp_rd_top_reorder_then_draw")
        )
          return [];
        const assumedSource = { ...source, rezzed: true };
        delete assumedSource.maintenance;
        const assumed = {
          ...state,
          cardInstances: { ...state.cardInstances, [id]: assumedSource },
        };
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
    }),
  );
}
