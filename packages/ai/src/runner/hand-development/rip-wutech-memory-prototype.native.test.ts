import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  wutechEncounter,
  wutechInstallFixture,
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

it("installs the memory grant without classifying the bonus as unbound debt", () => {
  const { state, prototype } = wutechInstallFixture();
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "wutech-install-native",
      side: "runner",
      cards: wutechRunnerDeck,
    },
  });
  const install = input.legalActions.find(
    (action) => action.type === "install_card" && action.source === prototype,
  )!;
  expect(install).toBeDefined();
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: install.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
    decisionDebug: {
      planFirstDecision: {
        route: {
          actionId: install.actionId,
          stateVersion: state.stateVersion,
        },
      },
    },
  });
  expect(decision.decisionDebug?.planFirstDecision?.dispositions).not.toEqual(
    expect.arrayContaining([
      expect.objectContaining({ actionId: install.actionId }),
    ]),
  );
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: install.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.runner.credits).toBe(state.runner.credits + 1);
  expect(getPlayerView(applied.state, "runner").own.memoryLimit).toBe(
    input.playerView.own.memoryLimit! + 2,
  );
  expect(
    replayEvents(state, applied.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(applied.state));
});
