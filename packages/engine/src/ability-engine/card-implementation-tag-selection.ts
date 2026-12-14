import type { CardDefinition, GameState, LegalAction } from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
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
    effect.amount <= 0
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
  return tagRemovalSelections(state, effect.amount);
}

export function activatedTagRemovalMaximum(
  ability: ActivatedCardAbilityImplementation,
): number | undefined {
  const effect = ability.effects.find(
    (entry) => entry.kind === "remove_tags" && entry.mode === "up_to_amount",
  );
  if (!effect) return undefined;
  if (
    ability.effects.length !== 1 ||
    effect.kind !== "remove_tags" ||
    effect.recipient !== "runner" ||
    typeof effect.amount !== "number" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0
  )
    throw Object.assign(new Error("Ungültige aktivierte Tag-Auswahl."), {
      code: "ACTIVATED_TAG_SELECTION_UNSUPPORTED",
      owner: "activatedTagRemovalMaximum",
    });
  return effect.amount;
}

export function tagRemovalSelections(state: GameState, limit: number) {
  if (!Number.isSafeInteger(state.runner.tags) || state.runner.tags < 0)
    throw Object.assign(new Error("Ungültiger Tagbestand."), {
      code: "TAG_COUNT_INVALID",
      owner: "tagRemovalSelections",
    });
  const maximum = Math.min(state.runner.tags, limit);
  return Array.from({ length: maximum + 1 }, (_, index) => ({
    selected: true as const,
    amount: maximum - index,
  }));
}

export function selectedTagRemovalAmount(
  state: GameState,
  payload: LegalAction["payload"],
  maximum: number | undefined,
): number {
  const selected = payload?.removeTagAmount;
  if (
    typeof maximum !== "number" ||
    !Number.isSafeInteger(maximum) ||
    maximum <= 0 ||
    typeof selected !== "number" ||
    !Number.isSafeInteger(selected) ||
    selected < 0 ||
    !Number.isSafeInteger(state.runner.tags) ||
    selected > Math.min(maximum, state.runner.tags) ||
    payload?.cardImplementationTagMode !== "up_to_amount" ||
    payload.cardImplementationTagAmount !== selected
  )
    throw Object.assign(
      new Error(
        "Die gewählte Tag-Entfernung stimmt nicht mit dem aktuellen Angebot überein.",
      ),
      {
        code: "TAG_SELECTION_INVALID",
        owner: "selectedTagRemovalAmount",
      },
    );
  return selected;
}
