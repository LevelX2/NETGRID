import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../test-fixtures/normal-maintenance-reward-fixture";

describe("Back Online: first normal maintenance", () => {
  it.each([
    ["decline", "decline", 0],
    ["draw", "decline", 2],
    ["draw", "draw", 4],
  ] as const)(
    "resolves independent copies %s / %s, after discounted payment, with replay",
    (first, second, count) => {
      const f = normalMaintenanceRewardFixture(2, true);
      const initial = structuredClone(f.state);
      const grip = f.state.runner.grip.length;
      let state = apply(
        f.state,
        "runner",
        (a) => a.type === "repair_card" && a.source === f.targets[0],
      );
      expect(state.runner.credits).toBe(initial.runner.credits - 1);
      expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
      expect(state.cardInstances[f.targets[0]!]!.maintenance).not.toBe(true);
      expect(state.pendingChoice?.source).toBe(
        "maintenance.normal_completion_draw",
      );
      const source = state.pendingChoice!.sourceCardInstanceId;
      state = applyChoice(state, "runner", first);
      expect(state.pendingChoice!.sourceCardInstanceId).not.toBe(source);
      state = applyChoice(state, "runner", second);
      expect(state.runner.grip).toHaveLength(grip + count);
      expect(state.pendingNormalMaintenanceRewards).toBeUndefined();
      for (const id of f.sources)
        expect(state.runner.rig.resources).toContain(id);
      state = apply(
        state,
        "runner",
        (a) => a.type === "repair_card" && a.source === f.targets[1],
      );
      expect(state.pendingChoice).toBeUndefined();
      const drawn = state.runner.grip.filter(
        (id) => !initial.runner.grip.includes(id),
      );
      for (const side of ["corp", "runner"] as const) {
        const events = JSON.stringify(getPlayerView(state, side).publicEvents);
        for (const id of drawn) expect(events).not.toContain(id);
      }
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    },
  );

  it("counts maintenance without a reward source, ignores later installs/reactivation, and resets next turn", () => {
    const f = normalMaintenanceRewardFixture(0);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    expect(state.normalMaintenanceThisTurn?.controllers).toContain("runner");
    const id = moveRunnerCardCopyToGrip(state, 694);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    expect(state.pendingChoice).toBeUndefined();
    state = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[1],
    );
    expect(state.pendingChoice).toBeUndefined();
    // Complete ordinary turns through their native end/discard windows.
    state.runner.clicks = 0;
    state = apply(state, "runner", (a) => a.type === "end_turn");
    while (state.pendingChoice?.source === "discard_phase") {
      const action = getLegalActions(state, "runner")[0]!;
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice.choiceId,
          selectedOptionIds: state.pendingChoice.options
            .slice(0, state.pendingChoice.minSelections)
            .map((o) => o.id),
        },
      });
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    }
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = toRunnerTurnFromCorpMain(state);
    state.cardInstances[f.targets[0]!]!.maintenance = true;
    state = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(id);
  });

  it("excludes inactive copies and rejects stale/unaffordable actions and choices without partial effects", () => {
    const f = normalMaintenanceRewardFixture();
    f.state.cardInstances[f.sources[1]!]!.rezzed = false;
    f.state.cardInstances[f.sources[1]!]!.faceup = false;
    const offered = getLegalActions(f.state, "runner").find(
      (a) => a.type === "repair_card",
    )!;
    const rejected = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: f.state.stateVersion - 1,
    });
    expect(rejected.ok).toBe(false);
    expect(hashState(rejected.state)).toBe(hashState(f.state));
    f.state.runner.credits = 1;
    expect(
      getLegalActions(f.state, "runner").some((a) => a.type === "repair_card"),
    ).toBe(false);
    expect(f.state.normalMaintenanceThisTurn).toBeUndefined();
    f.state.runner.credits = 20;
    f.state.runner.clicks = 0;
    expect(
      getLegalActions(f.state, "runner").some((a) => a.type === "repair_card"),
    ).toBe(false);
    f.state.runner.clicks = 4;
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    const action = getLegalActions(state, "runner")[0]!;
    const invalid = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ["missing"],
      },
    });
    expect(invalid.ok).toBe(false);
    expect(hashState(invalid.state)).toBe(hashState(state));
    state = applyChoice(state, "runner", "decline");
    expect(state.pendingChoice).toBeUndefined();
    state.cardInstances[f.sources[1]!]!.rezzed = true;
    state.cardInstances[f.sources[1]!]!.faceup = true;
    state = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[1],
    );
    expect(state.pendingChoice).toBeUndefined();
  });

  it("excludes Pit Crew's bundle, but its own normal maintenance triggers", () => {
    const f = normalMaintenanceRewardFixture(1, true);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.pit,
    );
    expect(state.pendingNormalMaintenanceRewards).toBeUndefined();
    expect(state.normalMaintenanceThisTurn).toBeUndefined();
    expect(state.cardInstances[f.pit!]!.maintenance).toBe(true);
    state = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.pit,
    );
    expect(state.pendingChoice?.source).toBe(
      "maintenance.normal_completion_draw",
    );
  });

  it("resumes remaining copies after real draw-tax/replacement choices and serialized reconnect", () => {
    const f = normalMaintenanceRewardFixture(2, false, true);
    const city = putCorpRootInRemote(f.state, 525);
    f.state.cardInstances[city]!.rezzed = true;
    f.state.cardInstances[city]!.faceup = true;
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    state = applyChoice(state, "runner", "draw");
    expect(
      state.pendingChoice?.source.startsWith("runner_draw.draw_tax:"),
    ).toBe(true);
    let taxes = 0;
    while (state.pendingChoice?.source.startsWith("runner_draw.draw_tax:")) {
      state = applyChoice(state, "runner", "pay_credit");
      taxes++;
      expect(taxes).toBeLessThan(4);
    }
    expect(taxes).toBe(3);
    expect(state.pendingChoice?.source.startsWith("p3_61.crash_draw:")).toBe(
      true,
    );
    state = applyChoice(
      state,
      "runner",
      state.pendingChoice!.options.find((o) => o.id.startsWith("trash_"))!.id,
    );
    expect(state.pendingChoice?.source).toBe(
      "maintenance.normal_completion_draw",
    );
    expect(
      getPlayerView(state, "corp").publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      normalMaintenanceDrawStatus: "completed",
      normalMaintenanceDrawnCount: 3,
      normalMaintenanceDrawOfferedAmount: 2,
      crashEverettDisposition: "trash",
    });
    state = JSON.parse(JSON.stringify(state));
    state = applyChoice(state, "runner", "decline");
    expect(state.pendingNormalMaintenanceRewards).toBeUndefined();
    expect(state.runner.grip.length).toBe(initial.runner.grip.length + 2);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("uses the ordinary draw limit for a one-card stack", () => {
    const f = normalMaintenanceRewardFixture(1);
    const moved = f.state.runner.stack.splice(1);
    for (const id of moved) {
      f.state.runner.heap.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    const before = f.state.runner.grip.length;
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    expect(
      state.pendingChoice!.options[0]!.runnerDrawProjection
        ?.projectedNetHandDelta,
    ).toBe(1);
    state = applyChoice(state, "runner", "draw");
    expect(state.runner.grip).toHaveLength(before + 1);
    expect(state.runner.stack).toHaveLength(0);
    expect(
      getPlayerView(state, "corp").publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      normalMaintenanceDrawStatus: "completed",
      normalMaintenanceDrawnCount: 1,
    });
  });
});
