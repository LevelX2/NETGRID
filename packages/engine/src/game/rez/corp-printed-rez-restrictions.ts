import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { CardDefinitionId, GameState } from "@netgrid/shared";
export function corpMayRezWithPrintedRestriction(
  state: GameState,
  definitionId: CardDefinitionId,
): boolean {
  const rule = cardImplementationForDefinitionId(definitionId)?.rezRestriction;
  return (
    rule === undefined ||
    (rule.kind === "runner_tagged" && state.runner.tags > 0)
  );
}
