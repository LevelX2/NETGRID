import assert from "node:assert/strict";
import type { AiDecisionInput } from "../../packages/shared/src/index.ts";
import { priceRdPointWindow } from "../../packages/ai/src/corp/defense/rd-point-window";
import {
  readCorpCentralAgendaExposure,
  readKnownCorpCentralAgendaThreat,
} from "../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter";

// Check the combinatorial measure independently of the selected plan.
export function checkRdWindow(view: AiDecisionInput) {
  const loss = readCorpCentralAgendaExposure(view, "rd");
  const threat = readKnownCorpCentralAgendaThreat({
    input: view,
    serverId: "rd",
  });
  assert(loss && threat);
  const window = priceRdPointWindow(view);
  assert(window);
  assert.equal(window.population, view.playerView.own.stackOrRdCount);
  assert.equal(window.needed, threat.matchpoint);
  assert.equal(
    priceRdPointWindow({
      ...view,
      playerView: { ...view.playerView, corpCentralAccessQuotes: [] },
    }),
    undefined,
  );
  assert.equal(priceRdPointWindow({ ...view, side: "runner" }), undefined);
  return { loss, threat, window };
}
