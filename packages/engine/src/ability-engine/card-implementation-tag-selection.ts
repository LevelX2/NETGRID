import type { CardDefinition, GameState, LegalAction } from "@netgrid/shared";
import { printedCostOnPlayImplementation } from "./card-implementation-runtime-shared";

export type OnPlayTagSelection =
  | { selected: false }
  | { selected: true; amount: number };

/** A printed "up to" amount is a player's decision, not an automatic maximum. */
export function onPlayTagRemovalSelections(
  definition: CardDefinition,
  state: GameState,
): OnPlayTagSelection[] {
  const effects = printedCostOnPlayImplementation(definition)?.effects;
  const optional = effects?.filter(
    (effect) => effect.kind === "remove_tags" && effect.mode === "up_to_amount",
  );
  if (!optional?.length) return [{ selected: false }];
  const effect = optional[0]!;
  if (
    optional.length !== 1 ||
    effects!.filter((entry) => entry.kind === "remove_tags").length !== 1 ||
    effect.kind !== "remove_tags" ||
    effect.recipient !== "runner" ||
    typeof effect.amount !== "number" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0 ||
    !Number.isSafeInteger(state.runner.tags) ||
    state.runner.tags < 0
  )
    throw Object.assign(
      new Error(
        "Die optionale Tag-Entfernung besitzt keine eindeutige aktuelle Mengenauswahl.",
      ),
      {
        code: "ON_PLAY_TAG_SELECTION_UNSUPPORTED",
        owner: "onPlayTagRemovalSelections",
      },
    );
  // A later optional effect is decided only after all preceding effects finish.
  if (effects![0] !== effect) return [{ selected: false }];
  const maximum = Math.min(state.runner.tags, effect.amount);
  return Array.from({ length: maximum + 1 }, (_, index) => ({
    selected: true,
    amount: maximum - index,
  }));
}

export function selectedOnPlayTagRemovalAmount(
  state: GameState,
  action: LegalAction,
  maximum: number | undefined,
): number {
  const selected = action.payload?.removeTagAmount;
  if (
    typeof maximum !== "number" ||
    !Number.isSafeInteger(maximum) ||
    maximum <= 0 ||
    typeof selected !== "number" ||
    !Number.isSafeInteger(selected) ||
    selected < 0 ||
    selected > Math.min(maximum, state.runner.tags) ||
    action.payload?.cardImplementationTagMode !== "up_to_amount" ||
    action.payload.cardImplementationTagAmount !== selected
  )
    throw Object.assign(
      new Error(
        "Die gewählte Tag-Entfernung stimmt nicht mit dem aktuellen Angebot überein.",
      ),
      {
        code: "ON_PLAY_TAG_SELECTION_INVALID",
        owner: "selectedOnPlayTagRemovalAmount",
      },
    );
  return selected;
}
