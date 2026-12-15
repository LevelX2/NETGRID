import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  bypassCode,
  bypassCodeFixture,
} from "../../../../../tests/cards/bypass-code/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("pays six for access by preventing rez, while the same basic run is defended", () => {
  const f = bypassCodeFixture();
  function decide(s: GameState, side: Side, branch: string) {
    const deck =
      side === "corp"
        ? [
            ...ONR_V1_CORP_DECK.cards,
            { id: 491, quantity: 2 },
            { id: 599, quantity: 2 },
          ]
        : [...ONR_V1_RUNNER_DECK.cards, { id: bypassCode, quantity: 1 }];
    const input = buildAiDecisionInput(s, side, {
      difficulty: "hard",
      profileId: `bypass-code-${branch}-${side}`,
      ownDeckSnapshot: {
        deckSnapshotId: `bypass-code-${side}`,
        side,
        cards: [
          ...new Map(
            deck.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
          ).values(),
        ],
      },
    });
    const d = chooseAiAction(input);
    expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(action).toBeDefined();
    return { input, action, choices: d.selectedChoices };
  }
  const first = decide(f.state, "runner", "selection");
  const event = first.input.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.source,
  )!;
  const basic = first.input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  )!;
  expect(first.action.actionId).toBe(event.actionId);
  expect(first.action.executionParameters?.targetIceIndex).toBe(0);
  function play(
    s: GameState,
    id: string,
    choices?: ReturnType<typeof decide>["choices"],
  ) {
    const r = applyAction(s, {
      matchId: s.matchId,
      side: s.activeSide,
      actionId: id,
      clientKnownStateVersion: s.stateVersion,
      idempotencyKey: `bypass-code:${s.stateVersion}:${id}`,
      ...(choices ? { selectedChoices: choices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  }
  function finish(
    id: string,
    branch: string,
    choices?: ReturnType<typeof decide>["choices"],
  ) {
    let s = play(f.state, id, choices);
    const nextActions = [];
    for (let i = 0; i < 15 && s.run && !s.winner; i++) {
      const a = decide(s, s.activeSide, branch);
      nextActions.push(a.action);
      s = play(s, a.action.actionId, a.choices);
    }
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
    return { s, nextActions };
  }
  const winner = finish(first.action.actionId, "winning-route", first.choices);
  const alternate = finish(basic.actionId, "basic-route");
  expect(winner.s.winner).toBe("runner");
  expect(winner.s.runner.credits).toBe(0);
  expect(winner.nextActions.some((a) => a.type === "rez_ice")).toBe(false);
  expect(alternate.s.winner).toBeNull();
  expect(alternate.s.runner.credits).toBe(6);
  expect(alternate.nextActions.some((a) => a.type === "rez_ice")).toBe(true);
});
