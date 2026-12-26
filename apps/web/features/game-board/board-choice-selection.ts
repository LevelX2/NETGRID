import type { PlayerView, SelectionId } from "../../lib/presented-player-view";

/** A displayed question can belong to a controller with no human input. */
export function offeredBoardChoice(view: PlayerView | undefined) {
  const choice = view?.pendingChoice;
  if (!view || !choice || choice.side !== view.side) return;
  const action = view.legalActions.find(
    (a) =>
      a.side === view.side &&
      a.type === "resolve_choice" &&
      a.choiceRequirements?.some((r) => r.choiceId === choice.choiceId),
  );
  if (action) return { action, choice };
}

export type BoardSelection = {
  offerKey: string;
  selectedOptionIds: SelectionId[];
};
export function reconcileBoardSelection(
  current: BoardSelection | null,
  offerKey: string | undefined,
  available: ReadonlySet<SelectionId>,
): BoardSelection | null {
  if (offerKey === undefined) return null;
  if (!current || current.offerKey !== offerKey)
    return { offerKey, selectedOptionIds: [] };
  const selectedOptionIds = current.selectedOptionIds.filter((id) =>
    available.has(id),
  );
  return selectedOptionIds.length === current.selectedOptionIds.length
    ? current
    : { offerKey, selectedOptionIds };
}
