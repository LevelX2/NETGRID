import type { CorpInstalledDrawQuote, GameState } from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { strategicPlanningGroupDrawReplacementProjection } from "../choices/strategic-planning-group-draw-choice";
import { corpMandatoryBaseDrawQuote } from "../corp/score-mandatory-draw-horizon";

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
        const replacement =
          strategicPlanningGroupDrawReplacementProjection(assumed);
        const base = corpMandatoryBaseDrawQuote(assumed).baseCount;
        const gross = effect.drawCount + replacement.extraDrawCount;
        const returned = replacement.postDrawDispositionCount;
        const net = gross - returned;
        const mandatoryGross = base + replacement.extraDrawCount;
        const required = Math.max(gross, net + mandatoryGross);
        if (
          ![effect.drawCount, gross, base, mandatoryGross, required].every(
            (n) => Number.isSafeInteger(n) && n > 0,
          ) ||
          !Number.isSafeInteger(net) ||
          net < 0 ||
          !Number.isSafeInteger(returned) ||
          returned < 0 ||
          returned > gross
        )
          throw Error("corp_installed_draw_horizon_invalid");
        return [
          {
            sourceCardInstanceId: id,
            sourceDefinitionId: source.definitionId,
            capabilityKey: ability.capabilityKey,
            stateVersion: state.stateVersion,
            assumption: "source_operational" as const,
            baseDrawCount: effect.drawCount,
            grossDrawCount: gross,
            rdCardsReturnedAfterDrawCount: returned,
            netRdConsumption: net,
            nextMandatoryBaseDrawCount: base,
            nextMandatoryGrossDrawCount: mandatoryGross,
            requiredRdCount: required,
          },
        ];
      });
    }),
  );
}
