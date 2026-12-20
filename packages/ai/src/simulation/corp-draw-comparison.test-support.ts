import { createCorpTurnForecast } from "@netgrid/engine";
import type { GameState, ServerId } from "@netgrid/shared";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { compareDrawWindows } from "./corp-draw-comparison";
import { ordinaryDrawSamples } from "./corp-draw-samples";

// Match one hypothetical branch to an independently played native control.
// Select by the visible result of the synthetic draw, never the live top card.
export function compareNativeDraw(
  before: GameState,
  agenda: string,
  target: ServerId,
  definitionId: number,
) {
  const input = nativeInput(before, "corp");
  const population = knownCorpRdDefinitionCounts(input);
  if (!population) throw Error("Missing test population");
  const draw = offered(before, "corp", (a) => a.type === "draw_card");
  const samples = ordinaryDrawSamples(before, input, draw.actionId, population);
  const index = samples.findIndex(({ branch, id }) =>
    branch?.input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === id && c.definitionId === definitionId,
    ),
  );
  if (index < 0) throw Error("Missing synthetic ICE");
  const result = compareDrawWindows(
    { input, agenda, target, maximum: { numerator: 0, denominator: 1 } },
    createCorpTurnForecast(before),
    samples,
  );
  return { credit: result.credit, ...result.cases[index]! };
}
