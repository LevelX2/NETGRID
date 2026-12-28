import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { expect, it } from "vitest";
import {
  finishSurveillanceRun,
  surveillanceFixture,
  surveillanceRunnerDeck,
} from "../../../../../tests/cards/surveillance/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([0, 3])(
  "executes end turn with the exact native credit receipt after %i runs",
  (count) => {
    const { start } = surveillanceFixture({ copies: 2 });
    let state = start;
    for (let i = 0; i < count; i++)
      state = finishSurveillanceRun(state, i === 2);
    state.runner.clicks = 0;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "surveillance-end-turn",
        side: "runner",
        cards: surveillanceRunnerDeck,
      },
    });
    const result = chooseAiAction(input);
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const end = input.legalActions.find((a) => a.actionId === result.actionId)!;
    expect(end.type).toBe("end_turn");
    expect(end.payload?.runnerRunHistoryEndTurnGainQuote).toBe(
      count === 0 ? undefined : count * 2,
    );
    const next = applyNativeAuditAction(state, end, result.selectedChoices);
    expect(next.runner.credits - state.runner.credits).toBe(count * 2);
    expect(next.stateVersion).toBe(state.stateVersion + 1);
  },
);
