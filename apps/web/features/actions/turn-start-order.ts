import type { Side } from "@netgrid/shared";
import type {
  PlayerView,
  VisibleChoiceOption,
} from "../../lib/presented-player-view";

export type TurnStartOrderPreference = "ask" | "first" | "last";
export type TurnStartOrderPreferences = Readonly<
  Record<string, "first" | "last">
>;

export function turnStartOrderStorageKey(matchId: string, side: Side): string {
  return `netgrid.turnStartOrder:${encodeURIComponent(matchId)}:${side}`;
}

export function parseTurnStartOrderPreferences(
  value: string | null,
): TurnStartOrderPreferences {
  if (value === null) return {};
  const parsed: unknown = JSON.parse(value);
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    Object.entries(parsed).some(
      ([id, preference]) =>
        !id || (preference !== "first" && preference !== "last"),
    )
  )
    throw new Error("turn_start_order_preferences_invalid");
  return parsed as TurnStartOrderPreferences;
}

export function isTurnStartOrderChoice(
  choice: PlayerView["pendingChoice"],
): boolean {
  return choice?.presentationKey === "turn_start_order";
}

export function turnStartOrderSourceId(option: VisibleChoiceOption): string {
  if (
    typeof option.value !== "string" ||
    !option.value ||
    (option.card && option.card.instanceId !== option.value)
  )
    throw new Error("turn_start_order_source_binding_invalid");
  return option.value;
}

/** A preference chooses only the next source of an already offered ordering. */
export function automaticTurnStartOrderSelection(
  view: PlayerView,
  side: Side,
  preferences: TurnStartOrderPreferences,
) {
  const choice = view.pendingChoice;
  if (
    !choice ||
    !isTurnStartOrderChoice(choice) ||
    view.side !== side ||
    choice.side !== side ||
    choice.stateVersion !== view.stateVersion ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    return undefined;
  const action = view.legalActions.find(
    (a) =>
      a.type === "resolve_choice" &&
      a.payload?.choiceId === choice.choiceId &&
      a.expiresAtStateVersion === view.stateVersion,
  );
  if (!action) return undefined;
  const options = choice.options.filter(
    (option) => option.selectable !== false,
  );
  const ranked = options.map((option) => {
    const preference = preferences[turnStartOrderSourceId(option)];
    return {
      option,
      preference,
      rank: preference === "first" ? 0 : preference === "last" ? 2 : 1,
    };
  });
  if (!ranked.some((entry) => entry.preference !== undefined)) return undefined;
  const minimum = Math.min(...ranked.map((entry) => entry.rank));
  const next = ranked.filter((entry) => entry.rank === minimum);
  if (next.length !== 1) return undefined;
  return { action, choiceId: choice.choiceId, optionId: next[0]!.option.id };
}
