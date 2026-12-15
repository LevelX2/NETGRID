import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  softResetFixture,
  softResetRunnerDeck,
} from "../../../../../tests/cards/soft-reset/fixture";
import { cardCounterAmount } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { runnerStealthRefreshDevelopments } from "./stealth-refresh-development";

it("replenishes known exhausted Cloaks to open the winning path instead of facechecking without legal breaker payment", () => {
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
  expect(chooseAiAction(input).actionId).toBe(choice.actionId);
  expect(
    input.legalActions.find((a) => a.actionId === choice.actionId)?.source,
  ).toBe(f.resetSource);
  expect(
    runnerStealthRefreshDevelopments(input).map((signal) => signal.actionIds),
  ).toEqual([[choice.actionId]]);
  const execute = (state: typeof f.state, actionId: string) => {
    const next = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "soft-reset-native-" + actionId,
    });
    if (!next.ok) throw Error(next.error.message);
    return next.state;
  };
  const charged = execute(f.state, choice.actionId!);
  expect(charged.runner.credits).toBe(0);
  expect(cardCounterAmount(charged, f.empty, "bit")).toBe(3);
  for (const [prepared, wins] of [
    [charged, true],
    [f.state, false],
  ] as const) {
    let next = execute(
      prepared,
      getLegalActions(prepared, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      )!.actionId,
    );
    for (let i = 0; i < 10 && next.run && !next.winner; i++) {
      const current = getLegalActions(next, "runner");
      const action = [
        "break_subroutine",
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((type) => current.find((a) => a.type === type))
        .find(Boolean)!;
      next = execute(next, action.actionId);
    }
    expect(next.winner).toBe(wins ? "runner" : null);
    expect(next.runner.scoreArea.includes(f.agenda!)).toBe(wins);
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  }
});
