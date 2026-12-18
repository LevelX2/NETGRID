import type { GameState, Side } from "@netgrid/shared";
import type { CardEffectImplementation } from "./definition-types";

export function projectedDrawAmount(
  state: GameState | undefined,
  controller: Side,
  effect: Extract<CardEffectImplementation, { kind: "draw_cards" }>,
): number {
  if (!effect.condition) return effect.amount;
  if (!state || controller !== "corp" || effect.recipient === "runner")
    throw Error("overloaded_card_draw_requires_current_corp_state");
  switch (effect.condition.kind) {
    case "corp_has_installed_overloaded_card":
      return state.corp.servers.some(({ ice, root }) =>
        [...ice, ...root].some((id) => {
          const card = state.cardInstances[id];
          if (!card) throw Error("installed_corp_card_missing");
          return card.controller === controller && card.maintenance === true;
        }),
      )
        ? effect.amount
        : 0;
    default:
      throw Error("unsupported_draw_condition");
  }
}
