import { expect, it } from "vitest";
import { buildAiDecisionInputDto } from "./input-dto";
import {
  aiInput,
  legalAction,
} from "./semantic-ai-runtime-cutover.test-support";

it("shares sanitization of one native offer set while preserving independent output copies", () => {
  const action = legalAction(
    "reuse",
    "corp",
    "gain_credit",
    "Gain",
    { credits: 0, clicks: 1 },
    {
      payload: {
        cardId: "known-source",
        privateUnknownField: "must-be-removed",
      },
    },
  );
  action.executionParameters = { cardId: "known-source" };
  const input = aiInput("corp", [action]);
  expect(input.playerView.legalActions).toBe(input.legalActions);
  const dto = buildAiDecisionInputDto(input);
  expect(dto.legalActions).toEqual(dto.playerView.legalActions);
  expect(dto.legalActions).not.toBe(dto.playerView.legalActions);
  expect(dto.legalActions[0]).not.toBe(dto.playerView.legalActions[0]);
  expect(dto.legalActions[0]!.payload).not.toHaveProperty(
    "privateUnknownField",
  );
  expect(dto.legalActions[0]!.executionParameters).toEqual({
    cardId: "known-source",
  });
  dto.legalActions[0]!.executionParameters!.cardId = "changed-source";
  expect(dto.playerView.legalActions[0]!.executionParameters).toEqual({
    cardId: "known-source",
  });
  expect(action.executionParameters).toEqual({ cardId: "known-source" });
  dto.legalActions[0]!.costs[0]!.credits = 99;
  expect(dto.playerView.legalActions[0]!.costs[0]!.credits).toBe(0);
  expect(action.costs[0]!.credits).toBe(0);
});

it("sanitizes distinct source offer sets independently and checks both actors", () => {
  const input = aiInput("corp", [
    legalAction("view-offer", "corp", "gain_credit", "Gain", { credits: 0 }),
  ]);
  input.legalActions = [
    legalAction("top-level-offer", "corp", "gain_credit", "Gain", {
      credits: 0,
    }),
  ];
  const dto = buildAiDecisionInputDto(input);
  expect(dto.playerView.legalActions[0]!.actionId).toBe("view-offer");
  expect(dto.legalActions[0]!.actionId).toBe("top-level-offer");
  input.legalActions[0]!.side = "runner";
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "AI input LegalAction side mismatch",
  );
});

it.each(["privateUnknownField", "quoteJson", "stateVersion"])(
  "does not transport %s through declared execution parameters",
  (key) => {
    const action = legalAction(
      "invalid-selector",
      "corp",
      "gain_credit",
      "Gain",
      { credits: 0 },
      {
        payload: { [key]: "must-not-become-a-selector" },
      },
    );
    action.executionParameters = { [key]: "must-not-become-a-selector" };
    expect(() => buildAiDecisionInputDto(aiInput("corp", [action]))).toThrow(
      "engine_quote_contract_failed",
    );
  },
);
