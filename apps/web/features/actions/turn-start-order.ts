import type { Side } from "@netgrid/shared";
import type {
  PlayerView,
  VisibleChoiceOption,
} from "../../lib/presented-player-view";

export type TurnStartOrderPreference = "ask" | "first" | "any" | "last";
export type TurnStartOrderPreferences = Readonly<
  Record<string, Exclude<TurnStartOrderPreference, "ask">>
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
        !id ||
        typeof preference !== "string" ||
        !["first", "any", "last"].includes(preference),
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
    const sourceId = turnStartOrderSourceId(option);
    const preference = preferences[sourceId] ?? "ask";
    return {
      option,
      preference,
      sourceId,
      rank: { first: 0, any: 1, ask: 2, last: 3 }[preference],
    };
  });
  const minimum = Math.min(...ranked.map((entry) => entry.rank));
  const next = ranked
    .filter((entry) => entry.rank === minimum)
    .sort((left, right) =>
      left.sourceId < right.sourceId
        ? -1
        : left.sourceId > right.sourceId
          ? 1
          : 0,
    )[0];
  if (!next || next.preference === "ask") return undefined;
  return { action, choiceId: choice.choiceId, optionId: next.option.id };
}
