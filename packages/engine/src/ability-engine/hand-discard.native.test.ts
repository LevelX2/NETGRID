import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  activateHandDiscard,
  handDiscardFixture,
  setHandAndStackSize,
} from "../test-fixtures/hand-discard-fixture";
import { removeFromAllZones } from "../game/state/zone-mutation";

describe("ordered draw, hand discard and income", () => {
  it("discards a previously held non-hardware, pays once, repeats and replays", () => {
    let { state, sourceId } = handDiscardFixture();
    const old = moveRunnerCardToGrip(state, 307);
    const initial = structuredClone(state),
      start = state.eventLog.length;
    const hand = state.runner.grip.length,
      credits = state.runner.credits,
      clicks = state.runner.clicks;
    const offer = getLegalActions(state, "runner").find(
      (a) => a.source === sourceId && a.type === "activated_card_ability",
    )!;
    expect(offer.payload).toMatchObject({
      projectedGrossDrawCount: 2,
      projectedPostDrawDispositionCount: 1,
      projectedNetHandDelta: 1,
    });
    state = activateHandDiscard(state, sourceId);
    expect(state.runner.credits).toBe(credits);
    expect(state.runner.grip.length).toBe(hand + 2);
    expect(state.pendingChoice?.options.some((o) => o.value === old)).toBe(
      true,
    );
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const choiceAction = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const target = state.pendingChoice!.options.find((option) => option.value === old)!;
    const beforeWrong = hashState(state);
    const wrong = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: choiceAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [target.id] },
    });
    expect(wrong.ok).toBe(false);
    expect(hashState(state)).toBe(beforeWrong);
    state = applyChoice(state, "runner", target.id);
    expect(state.runner.heap).toContain(old);
    expect(state.runner.grip).not.toContain(old);
    expect(state.cardInstances[old]?.zone).toEqual({ side: "runner", zone: "heap" });
    expect(state.runner.grip.length).toBe(hand + 1);
    expect(state.runner.credits).toBe(credits + 1);
    expect(state.runner.clicks).toBe(clicks - 1);
    expect(state.pendingChoice).toBeUndefined();
    state = activateHandDiscard(state, sourceId);
    state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
    expect(state.runner.credits).toBe(credits + 2);
    expect(state.runner.clicks).toBe(clicks - 2);
    const replay = replayEvents(initial, state.eventLog.slice(start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it.each(["trash", "top"])(
    "finishes Crash %s before the separate full-hand discard",
    (mode) => {
      let { state, sourceId } = handDiscardFixture(true);
      const old = moveRunnerCardToGrip(state, 307);
      const initial = structuredClone(state),
        start = state.eventLog.length;
      const credits = state.runner.credits,
        clicks = state.runner.clicks;
      state = activateHandDiscard(state, sourceId);
      expect(state.pendingChoice?.continuation?.family).toBe(
        "runner_hidden_draw_keep_or_top_replacement",
      );
      expect(
        state.pendingChoice?.options.some((o) => String(o.value).includes(old)),
      ).toBe(false);
      const option = state.pendingChoice!.options.find((o) =>
        o.id.includes(mode),
      )!;
      expect(option).toBeDefined();
      state = applyChoice(state, "runner", option.id);
      expect(state.runner.credits).toBe(credits);
      expect(state.pendingChoice?.source).toBe("card_effect.discard_from_grip");
      expect(state.pendingChoice?.options.some((o) => o.value === old)).toBe(
        true,
      );
      state = applyChoice(state, "runner", `card_${old}`);
      expect(state.runner.credits).toBe(credits + 1);
      expect(state.runner.clicks).toBe(clicks - 1);
      expect(state.pendingChoice).toBeUndefined();
      const replay = replayEvents(initial, state.eventLog.slice(start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it("finishes each draw tax and replacement before the discard and later income", () => {
    let { state, sourceId } = handDiscardFixture(true, true);
    const city = putCorpRootInRemote(state, 525);
    Object.assign(state.cardInstances[city]!, { rezzed: true, faceup: true });
    state.runner.credits = 0;
    state = activateHandDiscard(state, sourceId);
    for (let count = 0; count < 3; count++) {
      expect(state.pendingChoice?.presentationKey).toBe("runner_draw_tax");
      expect(state.runner.credits).toBe(0);
      expect(
        state
          .pendingChoice!.options.filter((o) => o.selectable !== false)
          .map((o) => o.id),
      ).not.toContain("pay_credit");
      state = applyChoice(state, "runner", "take_tag");
    }
    expect(state.pendingChoice?.continuation?.family).toBe(
      "runner_hidden_draw_keep_or_top_replacement",
    );
    state = applyChoice(
      state,
      "runner",
      state.pendingChoice!.options.find((o) => o.id.startsWith("trash_"))!.id,
    );
    expect(state.pendingChoice?.source).toBe("card_effect.discard_from_grip");
    expect(state.runner.credits).toBe(0);
    state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
    expect(state.runner.tags).toBe(3);
    expect(state.runner.credits).toBe(1);
    expect(state.pendingChoice).toBeUndefined();
  });

  it("installs two nonunique copies and limits activations only by normal actions", () => {
    let { state, sourceId } = handDiscardFixture();
    const second = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 1244 && c.instanceId !== sourceId,
    )!.instanceId;
    removeFromAllZones(state, second);
    state.runner.grip.push(second);
    state.cardInstances[second]!.zone = { side: "runner", zone: "grip" };
    expect(second).not.toBe(sourceId);
    const before = state.runner.credits;
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === second,
    );
    expect(state.runner.credits).toBe(before - 3);
    for (const id of [sourceId, second]) {
      state = activateHandDiscard(state, id);
      state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
    }
    expect(state.runner.rig.resources).toEqual(
      expect.arrayContaining([sourceId, second]),
    );
    expect(state.runner.clicks).toBe(0);
    expect(
      getLegalActions(state, "runner").some(
        (a) =>
          a.type === "activated_card_ability" &&
          [sourceId, second].includes(a.source!),
      ),
    ).toBe(false);
  });

  it.each([0, 1, 2])("allows an empty hand with %i stack cards", (stack) => {
    let { state, sourceId } = handDiscardFixture();
    setHandAndStackSize(state, 0, stack);
    const credits = state.runner.credits;
    state = activateHandDiscard(state, sourceId);
    if (stack)
      state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.grip).toHaveLength(Math.max(0, stack - 1));
    expect(state.runner.credits).toBe(credits + 1);
    expect(state.winner).toBeNull();
  });
});
