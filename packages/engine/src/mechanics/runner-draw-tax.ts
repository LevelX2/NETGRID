import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Price to avoid the tag from one active draw tax source. */
export function runnerDrawTaxCost(
  state: GameState,
  sourceCardId: CardInstanceId,
): number {
  const definitionId = state.cardInstances[sourceCardId]?.definitionId;
  const rule =
    definitionId === undefined
      ? undefined
      : cardImplementationForDefinitionId(definitionId)
          ?.remainingReplacementLongtail;
  if (rule?.kind !== "runner_draw_tax_tag")
    throw new Error("runner_draw_tax_rule_missing");
  return rule.avoidTagCost;
}

/** Draws pay one source after another, as far as the credits last. */
export function projectRunnerDrawTaxes(
  drawCount: number,
  sourceCosts: readonly number[],
  availableCredits: number,
): { creditsPaid: number; tagsAdded: number } {
  let creditsPaid = 0;
  let tagsAdded = 0;
  for (let draw = 0; draw < drawCount; draw += 1)
    for (const cost of sourceCosts) {
      if (creditsPaid + cost <= availableCredits) creditsPaid += cost;
      else tagsAdded += 1;
    }
  return { creditsPaid, tagsAdded };
}
