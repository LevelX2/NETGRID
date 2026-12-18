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
} from "../../../../../tests/maintenance-window/an-open-tab/fixture";

describe("Ripcord: hidden self-trash, tag prevention and normal run end", () => {
  it("installs for zero face down, reveals only on self-trash and ends the run without drawing", () => {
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
    expect(state.runner.credits).toBe(credits);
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
    expect(state.runner.grip).toHaveLength(grip);
    expect(state.run).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    assertReplay(pending, state);
  });

  it("does not offer or remove tags outside the Runner's run", () => {
    const f = fixture(2);
    f.state.runner.tags = 2;
    const initiating = {
      ...offer(f.state, "runner", (a) => a.type === "gain_credit"),
    };
    expect(
      addRunnerTagsWithPrevention(
        f.state,
        initiating,
        3,
        "ripcord_outside_packet",
      ),
    ).toBe(false);
    expect(f.state.runner.tags).toBe(5);
    expect(f.state.pendingChoice).toBeUndefined();
    expect(f.state.runner.rig.resources).toEqual(
      expect.arrayContaining(f.sources),
    );
  });

  it("avoids exactly one tag from a larger packet and preserves the other tags", () => {
    const f = fixture();
    f.state.runner.tags = 2;
    const running = start(f.state);
    const initiating = { ...offer(running, "runner", () => true) };
    // Hand-authored test packet at the current run's common tag owner.
    expect(
      addRunnerTagsWithPrevention(running, initiating, 3, "ripcord_run_packet"),
    ).toBe(true);
    running.stateVersion += 1;
    const after = avoid(running, f.sources[0]!);
    expect(after.runner.tags).toBe(4);
    expect(after.runner.grip).toHaveLength(running.runner.grip.length);
    expect(after.run).toBeUndefined();
    assertReplay(running, after);
  });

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

  it("does not grant An Open Tab's reward for an avoided voluntarily taken tag", () => {
    const f = fixture();
    const before = install(f.state, 734);
    const pending = choose(advance(start(before)), "take_tags");
    const after = avoid(pending, f.sources[0]!);
    expect(after.runner.tags).toBe(0);
    expect(after.runner.credits).toBe(before.runner.credits);
    expect(after.runner.grip).toHaveLength(before.runner.grip.length);
    expect(after.pendingAddTagContinuation).toBeUndefined();
    expect(after.run).toBeUndefined();
    assertReplay(before, after);
  });

  it("does not offer a hidden target for We Know Your Friends, but does offer the private inspection", () => {
    const f = fixture();
    let state = apply(
      f.state,
      offer(f.state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    const operation = moveCorpCardToHq(state, 663);
    const before = structuredClone(state);
    const grip = [...state.runner.grip];
    const action = offer(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    );
    expect(action.payload).toMatchObject({ runnerPublicZoneMode: "look_grip" });
    state = apply(state, action);
    if (state.pendingChoice) state = choose(state, "done");
    expect(state.runner.rig.resources).toContain(f.sources[0]);
    expect(state.runner.grip).toEqual(grip);
    expect(state.runner.tags).toBe(0);
    assertReplay(before, state);
  });
});
