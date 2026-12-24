import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveRunnerCardToGrip,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

function fixture() {
  let state = createGameAfterSetup({
    seed: "mailbox-zero",
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 689, quantity: 2 }],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  state.runner.clicks = 12;
  const first = moveRunnerCardToGrip(state, 689);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === first,
  );
  const second = moveRunnerCardCopyToGrip(state, 689);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === second,
  );
  return { state, first, second };
}

describe("Mailbox Zero", () => {
  it("draws after disabling only its own hand bonus and restores it through paid maintenance", () => {
    const f = fixture();
    const before = structuredClone(f.state);
    const handSize = getPlayerView(f.state, "runner").own.maxHandSize;
    const grip = f.state.runner.grip.length;
    const stack = f.state.runner.stack.length;
    expect(stack).toBeGreaterThanOrEqual(3);
    const offered = getLegalActions(f.state, "runner").find(
      (a) => a.type === "activated_card_ability" && a.source === f.first,
    )!;
    expect(offered).toBeDefined();
    let state = apply(
      f.state,
      "runner",
      (a) => a.actionId === offered.actionId,
    );
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.cardInstances[f.first]!.maintenance).toBe(true);
    expect(state.cardInstances[f.second]!.maintenance).not.toBe(true);
    expect(state.runner.grip).toHaveLength(grip + 3);
    expect(state.runner.stack).toHaveLength(stack - 3);
    const firstDraw = before.runner.stack.filter((id) => !state.runner.stack.includes(id));
    expect(firstDraw).toHaveLength(3);
    expect(state.runner.grip).toEqual([...before.runner.grip, ...firstDraw]);
    expect(getPlayerView(state, "runner").own.maxHandSize).toBe(handSize - 1);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "activated_card_ability" && a.source === f.first,
      ),
    ).toBe(false);
    const credits = state.runner.credits;
    const clicks = state.runner.clicks;
    state = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.first,
    );
    expect(state.runner.credits).toBe(credits - 2);
    expect(state.runner.clicks).toBe(clicks - 1);
    expect(state.cardInstances[f.first]!.maintenance).not.toBe(true);
    expect(getPlayerView(state, "runner").own.maxHandSize).toBe(handSize);
    const drawn = state.runner.grip.filter(
      (id) => !before.runner.grip.includes(id),
    );
    const publicEvents = JSON.stringify(
      getPlayerView(state, "corp").publicEvents,
    );
    for (const id of drawn) expect(publicEvents).not.toContain(id);
    const beforeSecond = state;
    state = apply(
      state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.first,
    );
    const secondDraw = beforeSecond.runner.stack.filter((id) => !state.runner.stack.includes(id));
    expect(secondDraw).toHaveLength(3);
    expect(state.runner.grip).toEqual([...beforeSecond.runner.grip, ...secondDraw]);
    expect(state.cardInstances[f.first]!.maintenance).toBe(true);
    expect(state.runner.grip).toHaveLength(grip + 6);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("uses normal draw rules with a short stack and never spends an unavailable action", () => {
    const f = fixture();
    f.state.runner.clicks = 0;
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "activated_card_ability" && a.source === f.first,
      ),
    ).toBe(false);
    expect(f.state.cardInstances[f.first]!.maintenance).not.toBe(true);
    f.state.runner.clicks = 1;
    const moved = f.state.runner.stack.splice(2);
    for (const id of moved) {
      f.state.runner.heap.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      f.state.cardInstances[id]!.faceup = true;
    }
    const beforeGrip = f.state.runner.grip.length;
    const state = apply(
      f.state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.first,
    );
    expect(state.runner.stack).toHaveLength(0);
    expect(state.runner.grip).toHaveLength(beforeGrip + 2);
    expect(state.cardInstances[f.first]!.maintenance).toBe(true);
  });

  it("does not offer unaffordable maintenance and rejects a stale activation", () => {
    const f = fixture();
    const offered = getLegalActions(f.state, "runner").find(
      (a) => a.type === "activated_card_ability" && a.source === f.first,
    )!;
    const rejected = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: f.state.stateVersion - 1,
    });
    expect(rejected.ok).toBe(false);
    expect(hashState(rejected.state)).toBe(hashState(f.state));
    const state = apply(
      f.state,
      "runner",
      (a) => a.actionId === offered.actionId,
    );
    state.runner.credits = 1;
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "repair_card" && a.source === f.first,
      ),
    ).toBe(false);
  });
});
