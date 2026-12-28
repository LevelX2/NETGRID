import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { expectControlledRemoteRun } from "./controlled-remote-run.test-support";
import { expect, it } from "vitest";
import {
  softResetFixture,
  softResetRunnerDeck,
} from "../../../../../tests/cards/soft-reset/fixture";
import { cardCounterAmount } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { runnerStealthRefreshDevelopments } from "./stealth-refresh-development";

it("restores three Cloak credits and makes the winning remote affordable", () => {
  const f = softResetFixture({ contest: true });
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "soft-reset-native",
      side: "runner",
      cards: softResetRunnerDeck,
    },
  });
  const choice = chooseAiAction(input);
  expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === choice.actionId,
  )!;
  expect(action.source).toBe(f.resetSource);
  expect(
    runnerStealthRefreshDevelopments(input).map((signal) => signal.actionIds),
  ).toEqual([[choice.actionId]]);
  const charged = applyNativeAuditAction(
    f.state,
    action,
    choice.selectedChoices,
  );
  expect(charged.runner.credits).toBe(0);
  expect(cardCounterAmount(f.state, f.empty, "bit")).toBe(0);
  expect(cardCounterAmount(charged, f.empty, "bit")).toBe(3);
  expectControlledRemoteRun(charged, f.agenda!, true);
  expectControlledRemoteRun(f.state, f.agenda!, false);
});
