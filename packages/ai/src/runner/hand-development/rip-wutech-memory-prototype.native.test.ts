import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  wutechEncounter,
  wutechRunnerDeck,
} from "../../../../../tests/cards/wutech-memory-prototype/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
it("spends less on the terminal run despite the real loss of WuTech, while the strongest alternative keeps it", () => {
  const f = wutechEncounter({ contest: true });
  const input = buildAiDecisionInput(f.encounter, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "wutech-native",
      side: "runner",
      cards: wutechRunnerDeck,
    },
  });
  const selected = chooseAiAction(input);
  expect(selected).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const picked = input.legalActions.find(
    (a) => a.actionId === selected.actionId,
  )!;
  expect(picked).toMatchObject({
    source: f.breaker,
    type: "break_subroutine",
    payload: { subroutineIndex: 1 },
  });
  const alternative = input.legalActions.find(
    (a) =>
      a.source === f.secondBreaker &&
      a.type === "break_subroutine" &&
      a.payload?.subroutineIndex === 1,
  )!;
  function take(state: typeof f.encounter, actionId: string) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: `native-wutech-${actionId}`,
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  }
  for (const [route, losesPrototype] of [
    [picked, true],
    [alternative, false],
  ] as const) {
    let state = take(f.encounter, route.actionId);
    expect(state.runner.heap.includes(f.prototypes[0]!)).toBe(losesPrototype);
    expect(state.runner.credits).toBe(losesPrototype ? 1 : 0);
    for (let i = 0; i < 10 && state.run && !state.winner; i++) {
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
    expect(state.winner).toBe("runner");
    expect(
      replayEvents(
        f.encounter,
        state.eventLog.slice(f.encounter.eventLog.length),
      ).actualFinalStateHash,
    ).toBe(hashState(state));
  }
});
