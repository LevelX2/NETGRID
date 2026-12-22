import { describe, expect, it } from "vitest";
import { semanticRuntimeDecisionDebugTopLevelWhyNot } from "./semantic-runtime-decision-debug";

describe("SemanticRuntimeDecisionDebug", () => {
  it("keeps distinct reasons with their action types without exposing selected or private facts", () => {
    expect(
      semanticRuntimeDecisionDebugTopLevelWhyNot([
        {
          rank: 1,
          actionId: "gain",
          actionType: "gain_credit",
          selected: true,
          priority: 90,
          whyChosen: ["semantic_runtime_actual"],
          whyNot: ["selected_action"],
        },
        {
          rank: 2,
          actionId: "draw",
          actionType: "draw_card",
          selected: false,
          priority: 45,
          whyNot: [
            "semantic_score_below_selected",
            "rawSemanticScore:45",
            "privatePayload should redact",
            "deckOrder should redact",
          ],
        },
        {
          rank: 3,
          actionId: "draw-again",
          actionType: "draw_card",
          selected: false,
          priority: 44,
          whyNot: ["semantic_score_below_selected", "draw_horizon_exhausted"],
        },
        {
          rank: 4,
          actionId: "run",
          actionType: "start_run",
          selected: false,
          whyNot: ["run_cost_exceeds_budget"],
        },
      ]).sort(),
    ).toEqual([
      "alternative:draw_card:draw_horizon_exhausted",
      "alternative:draw_card:rawSemanticScore:45",
      "alternative:draw_card:semantic_score_below_selected",
      "alternative:start_run:run_cost_exceeds_budget",
    ]);
  });
});
