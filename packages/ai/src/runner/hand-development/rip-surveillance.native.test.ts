import { applyAction, hashState, replayEvents } from "@netgrid/engine";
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
    expect(chooseAiAction(input).actionId).toBe(result.actionId);
    const end = input.legalActions.find((a) => a.actionId === result.actionId)!;
    expect(end.type).toBe("end_turn");
    expect(end.payload?.runnerRunHistoryEndTurnGainQuote ?? 0).toBe(count * 2);
    const next = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: end.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "surveillance-native-end",
    });
    if (!next.ok) throw Error(next.error.message);
    expect(next.state.runner.credits).toBe(count * 2);
    expect(
      replayEvents(state, next.state.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next.state));
  },
);
