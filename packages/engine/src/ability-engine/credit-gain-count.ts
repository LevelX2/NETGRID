import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  Side,
} from "@netgrid/shared";
import type { CountedCreditEffect } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { lastCorpTurnScoring } from "../mechanics/recent-corp-agenda-score";
import { cardHasNormalizedSubtype } from "./card-implementation-modifiers";

export type CreditGainCountSource = {
  sourceCardId: CardInstanceId;
  /** Preserves the counters of a source that its own costs already trashed. */
  sourceAdvancementCountersBeforeCosts?: number;
};

/** The one place that turns a printed counted unit into its current number. */
export function creditGainCount(
  state: Pick<
    GameState,
    | "cardInstances"
    | "corp"
    | "eventLog"
    | "runner"
    | "runnerTurnFlags"
    | "turnSerial"
  >,
  controller: Side,
  per: CountedCreditEffect["per"],
  source?: CreditGainCountSource,
): number {
  const count = currentCount(state, controller, per, source);
  if (!Number.isSafeInteger(count) || count < 0)
    throw Error(`credit_gain_count_invalid:${per.of}`);
  return count;
}

function currentCount(
  state: Parameters<typeof creditGainCount>[0],
  controller: Side,
  per: CountedCreditEffect["per"],
  source: CreditGainCountSource | undefined,
): number {
  switch (per.of) {
    case "installed_runner_resources":
      if (controller !== "runner")
        throw Error("installed_runner_resource_credit_gain_requires_runner");
      return state.runner.rig.resources.filter((id) => {
        const { card, definition } = knownCard(state, id);
        return (
          card.controller === controller &&
          definition.type === "resource" &&
          cardHasNormalizedSubtype(definition, per.subtype)
        );
      }).length;
    case "source_advancement_counters":
      if (!source) throw Error("credit_gain_count_source_missing");
      return (
        source.sourceAdvancementCountersBeforeCosts ??
        knownCard(state, source.sourceCardId).card.advancementCounters
      );
    case "runner_runs_this_turn":
      return state.runnerTurnFlags?.runAttemptsThisTurn ?? 0;
    case "corp_ice_rezzed_this_turn":
      return state.runnerTurnFlags?.corpRezzedIceThisTurn ?? 0;
    case "rezzed_corp_root_cards":
      return state.corp.servers
        .flatMap((server) => server.root)
        .filter((id) => {
          const { card, definition } = knownCard(state, id);
          return (
            card.rezzed === true &&
            card.controller === "corp" &&
            card.zone.zone === "serverRoot" &&
            (definition.type === "asset" || definition.type === "upgrade")
          );
        }).length;
    case "corp_agenda_points_scored_last_turn":
      return lastCorpTurnScoring(state).points;
    case "stolen_agenda_advancement_last_runner_turn":
      return (
        state.runnerTurnFlags?.stolenAgendaAdvancementCountersLastTurn ?? 0
      );
  }
}

function knownCard(
  state: Pick<GameState, "cardInstances">,
  id: CardInstanceId,
) {
  const card = state.cardInstances[id];
  const definition =
    card && CARD_DEFINITIONS_BY_ID[card.definitionId as CardDefinitionId];
  if (!card || !definition) throw Error("credit_gain_count_card_missing");
  return { card, definition };
}
