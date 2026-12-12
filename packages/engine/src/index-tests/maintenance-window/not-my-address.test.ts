import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  addRunnerTagsWithPrevention,
  openEventModificationWindow,
} from "../../game/damage/damage-core";
import { createAddTagImminentEvent } from "../../game/damage/damage-event-resolution";
import {
  moveRunnerCardCopyToGrip,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  hunter,
  avoid,
  apply,
  offer,
  choose,
  assertReplay,
  definitionId,
} from "../../../../../tests/maintenance-window/not-my-address/fixture";
import {
  install,
  start,
  advance,
  finish,
} from "../../../../../tests/maintenance-window/an-open-tab/fixture";

describe("Not My Address: existing hidden avoidance and draw owners", () => {
  it("pays one credit to install face down, reveals only on self-trash and draws once after Hunter's successful trace", () => {
    let { state } = fixture(0);
    const source = moveRunnerCardCopyToGrip(state, definitionId);
    const initial = structuredClone(state),
      credits = state.runner.credits;
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.cardInstances[source]!.faceup).toBe(false);
    expect(
      getPlayerView(state, "corp").opponent.rig?.find(
        (c) => c.instanceId === source,
      )?.definitionId,
    ).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(state, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({ hiddenRunnerResourceInstall: true });
    }
    assertReplay(initial, state);
    const pending = hunter(state),
      grip = pending.runner.grip.length;
    expect(getPlayerView(pending, "corp").pendingChoice).toBeUndefined();
    expect(
      pending.eventLog.some(
        (e) =>
          e.publicPayload.traceSuccessful === true ||
          e.publicPayload.traceSuccess === true,
      ),
    ).toBe(true);
    const unchanged = hashState(pending);
    const action = offer(pending, "runner", (a) => a.type === "resolve_choice");
    expect(
      applyAction(pending, {
        matchId: pending.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: pending.stateVersion - 1,
        selectedChoices: {
          choiceId: pending.pendingChoice!.choiceId,
          selectedOptionIds: ["pass"],
        },
      }).ok,
    ).toBe(false);
    expect(hashState(pending)).toBe(unchanged);
    state = avoid(pending, source);
    expect(state.runner.tags).toBe(0);
    expect(state.runner.heap).toContain(source);
    expect(state.cardInstances[source]!.faceup).toBe(true);
    expect(state.runner.grip).toHaveLength(grip + 1);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    assertReplay(pending, state);
  });

  it.each([1, 2])(
    "consumes %i copies against three tags outside a run without removing existing tags",
    (copies) => {
      const f = fixture(copies);
      f.state.runner.tags = 2;
      const initiating = {
        ...offer(f.state, "runner", (a) => a.type === "gain_credit"),
      };
      // Controlled common-owner packet; each subsequent decision uses native LegalActions.
      expect(
        addRunnerTagsWithPrevention(f.state, initiating, 3, "address_packet"),
      ).toBe(true);
      f.state.stateVersion += 1; // Commit boundary for the controlled common-owner packet.
      const before = structuredClone(f.state),
        grip = before.runner.grip.length;
      let state = before;
      for (const source of f.sources) state = avoid(state, source);
      expect(state.runner.tags).toBe(5 - copies);
      expect(state.runner.grip).toHaveLength(grip + copies);
      expect(state.pendingChoice).toBeUndefined();
      assertReplay(before, state);
    },
  );

  it("allows pass and offers no consumption without a remaining tag", () => {
    const f = fixture(2),
      pending = hunter(f.state);
    const passed = choose(pending, "pass");
    expect(passed.runner.tags).toBe(1);
    expect(passed.runner.rig.resources).toEqual(
      expect.arrayContaining(f.sources),
    );
    expect(passed.runner.grip).toHaveLength(pending.runner.grip.length);
    assertReplay(pending, passed);
    const avoided = avoid(pending, f.sources[0]!);
    expect(avoided.pendingChoice).toBeUndefined();
    expect(avoided.runner.rig.resources).toContain(f.sources[1]!);
    expect(
      getLegalActions(avoided, "runner").some((a) => a.source === f.sources[1]),
    ).toBe(false);
    const g = fixture();
    const event = createAddTagImminentEvent(g.state, 0, "empty_packet");
    const action = {
      ...offer(g.state, "runner", (a) => a.type === "gain_credit"),
    };
    expect(openEventModificationWindow(g.state, event, action)).toBe(false);
    expect(g.state.runner.rig.resources).toContain(g.sources[0]);
  });

  it("finishes an interrupted one-card draw exactly once and handles an empty stack", () => {
    const f = fixture(1, true),
      pending = hunter(f.state);
    const grip = pending.runner.grip.length,
      credits = pending.runner.credits;
    const drawing = avoid(pending, f.sources[0]!);
    expect(drawing.pendingChoice?.source).toContain("runner_draw.draw_tax:");
    const saved = structuredClone(drawing);
    const after = choose(saved, "pay_credit");
    expect(after.runner.credits).toBe(credits - 1);
    expect(after.runner.grip).toHaveLength(grip + 1);
    expect(after.runner.tags).toBe(0);
    expect(after.tagAvoidanceDrawFrames).toBeUndefined();
    assertReplay(pending, after);
    assertReplay(saved, after);
    const g = fixture();
    for (const id of g.state.runner.stack.splice(0)) {
      g.state.runner.heap.push(id);
      Object.assign(g.state.cardInstances[id]!, {
        zone: { side: "runner", zone: "heap" },
        faceup: true,
      });
    }
    const empty = hunter(g.state),
      emptyAfter = avoid(empty, g.sources[0]!);
    expect(emptyAfter.runner.tags).toBe(0);
    expect(emptyAfter.runner.grip).toHaveLength(empty.runner.grip.length);
    assertReplay(empty, emptyAfter);
  });

  it("does not grant An Open Tab's reward for an avoided voluntarily taken tag", () => {
    const f = fixture();
    const before = install(f.state, 734);
    const pending = choose(advance(start(before)), "take_tags");
    const after = avoid(pending, f.sources[0]!);
    expect(after.runner.tags).toBe(0);
    expect(after.runner.credits).toBe(before.runner.credits);
    expect(after.runner.grip).toHaveLength(before.runner.grip.length + 1);
    expect(after.pendingAddTagContinuation).toBeUndefined();
    expect(after.run?.breach).toBeDefined();
    assertReplay(before, after);
  });

  it("remains a legal hidden target for We Know Your Friends and draws nothing on enemy trash", () => {
    const f = fixture(),
      source = f.sources[0]!;
    let state = f.state;
    // Three native runs establish the printed last-turn condition.
    for (let n = 0; n < 3; n++) state = finish(advance(start(state)));
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    expect(state.activeSide).toBe("corp");
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    const operation = moveCorpCardToHq(state, 663),
      before = structuredClone(state);
    const grip = state.runner.grip.length;
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) => a.type === "play_operation" && a.source === operation,
      ),
    );
    expect(state.pendingChoice!.options).toHaveLength(1);
    state = choose(state, state.pendingChoice!.options[0]!.id);
    expect(state.runner.heap).toContain(source);
    expect(state.runner.grip).toHaveLength(grip);
    expect(state.runner.tags).toBe(0);
    assertReplay(before, state);
  });
});
