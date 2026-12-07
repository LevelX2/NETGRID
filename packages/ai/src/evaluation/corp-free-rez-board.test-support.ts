import type { CardInstanceId } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./decision-checkpoints/corp-visible-board-companion.test-support";

/** Explicit public-rig control of the captured Corp-main board. All current
 * prices, risk projections and horizons share one native model. */
export function currentCorpBoardPosition(input: AiDecisionInputWithDeckCapabilities) {
  return corpVisibleBoardCompanion(input, {
    missingVisibility: "standard_installation",
    omitOpaqueRunnerInstallations: true,
  });
}

/** Named operation contract on the same fully quoted current board. */
export function corpFreeRezBoardCompanion(
  input: AiDecisionInputWithDeckCapabilities,
  operationDefinitionId: number,
) {
  const sources = new Set(
    input.playerView.own.gripOrHq
      .filter((card) => card.definitionId === operationDefinitionId)
      .map((card) => card.instanceId),
  );
  const operations = input.legalActions.filter(
    (action) =>
      action.type === "play_operation" &&
      sources.has(action.source as CardInstanceId),
  );
  if (operations.length === 0)
    throw Error("Free-rez fixture requires an offered operation.");
  const model = currentCorpBoardPosition(input);
  for (const action of operations) {
    const matching = model.input.legalActions.filter(
      (candidate) =>
        candidate.type === action.type &&
        candidate.source === action.source &&
        candidate.payload?.targetCardId === action.payload?.targetCardId &&
        candidate.payload?.xValue === action.payload?.xValue &&
        JSON.stringify(candidate.costs) === JSON.stringify(action.costs),
    );
    if (
      matching.length !== 1 ||
      !matching[0]!.payload?.operationFreeRezRunQuoteJson
    )
      throw Error("No exact Engine free-rez action for " + action.actionId);
  }
  return model;
}
