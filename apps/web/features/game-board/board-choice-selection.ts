import type { SelectionId } from "../../lib/presented-player-view";
export type BoardSelection = {
  choiceId: SelectionId;
  selectedOptionIds: SelectionId[];
};
export function reconcileBoardSelection(
  current: BoardSelection | null,
  choiceId: SelectionId | undefined,
  available: ReadonlySet<SelectionId>,
): BoardSelection | null {
  if (choiceId === undefined) return null;
  if (!current || current.choiceId !== choiceId)
    return { choiceId, selectedOptionIds: [] };
  const selectedOptionIds = current.selectedOptionIds.filter((id) =>
    available.has(id),
  );
  return selectedOptionIds.length === current.selectedOptionIds.length
    ? current
    : { choiceId, selectedOptionIds };
}
