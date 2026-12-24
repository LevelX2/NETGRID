import { CORP_ACTION_RISK_VERSION } from "@netgrid/shared";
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
  for (const offers of [dto.legalActions, dto.playerView.legalActions]) {
    expect(offers.map(({ actionId }) => actionId)).toEqual([action.actionId]);
    expect(offers[0]!.side).toBe("corp");
    expect(offers[0]!.executionParameters?.cardId).toBe("known-source");
    expect(offers[0]!.payload).not.toHaveProperty("privateUnknownField");
  }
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

it("keeps projected positions side-safe without importing nested offers or history", () => {
  const action = legalAction("credit", "corp", "gain_credit", "Gain", {
    credits: 0,
    clicks: 1,
  });
  const input = aiInput("corp", [action]);
  const stateVersion = action.expiresAtStateVersion;
  const projectedView = {
    ...input.playerView,
    stateVersion: stateVersion + 1,
    legalActions: [{ privateOffer: true }],
    publicEvents: [{ privateHistory: true }],
    own: { ...input.playerView.own, privateExtra: true },
  };
  const risk = {
    schemaVersion: CORP_ACTION_RISK_VERSION,
    actionId: action.actionId,
    stateVersion,
    complete: true,
    projectedView,
    runnerWindow: {
      complete: true,
      additionalActions: 0,
      projectedView: {
        ...projectedView,
        activeSide: "runner",
        timingPoint: "runner_action.main",
      },
    },
  };
  action.payload = { corpActionRiskProjectionJson: JSON.stringify(risk) };
  const dto = buildAiDecisionInputDto(input);
  const quote = JSON.parse(
    String(dto.legalActions[0]!.payload!.corpActionRiskProjectionJson),
  );
  for (const view of [quote.projectedView, quote.runnerWindow.projectedView]) {
    expect(view.own.credits).toBe(projectedView.own.credits);
    expect(view.own).not.toHaveProperty("privateExtra");
    expect(view).not.toHaveProperty("legalActions");
    expect(view).not.toHaveProperty("publicEvents");
  }
  risk.runnerWindow.projectedView.stateVersion++;
  action.payload = { corpActionRiskProjectionJson: JSON.stringify(risk) };
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    /Runner-window risk binding/,
  );
});
