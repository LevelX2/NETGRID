import { applyAction, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  zz37,
  zz37Encounter,
  zz37RunnerDeck,
} from "../../../../../tests/cards/zz37-speed-chip-prototype/fixture";
import { cardCounterAmount } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
it("spends the exact Killer credit to pass the terminal sentry rather than take the unbroken outcome", () => {
  const f = zz37Encounter({ contest: true });
  const input = buildAiDecisionInput(f.encounter, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "zz37-native",
      side: "runner",
      cards: zz37RunnerDeck,
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const preferred = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(preferred).toMatchObject({
    source: f.breaker,
    type: "break_subroutine",
    payload: { subroutineIndex: 1 },
  });
  const fallback = input.legalActions.find((a) => a.type === "continue_run")!;
  function take(state: typeof f.encounter, actionId: string) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: `native-zz37-${actionId}`,
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  }
  for (const [route, wins] of [
    [preferred, true],
    [fallback, false],
  ] as const) {
    let state = take(f.encounter, route.actionId);
    expect(cardCounterAmount(state, f.chip, "bit")).toBe(wins ? 0 : 1);
    for (let i = 0; i < 12 && state.run && !state.winner; i++) {
      const current = getLegalActions(state, "runner");
      const next = [
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((t) => current.find((a) => a.type === t))
        .find(Boolean)!;
      state = take(state, next.actionId);
    }
    expect(state.winner).toBe(wins ? "runner" : null);
    expect(state.runner.scoreArea.includes(f.agenda!)).toBe(wins);
  }
  expect(f.encounter.cardInstances[f.chip]!.definitionId).toBe(zz37);
});
