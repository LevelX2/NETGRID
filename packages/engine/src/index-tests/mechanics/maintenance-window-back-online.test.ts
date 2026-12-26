import { describe, expect, it } from "vitest";
import { getLegalActions, hashState, replayEvents } from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../test-fixtures/normal-maintenance-reward-fixture";

const repair = (
  state: ReturnType<typeof normalMaintenanceRewardFixture>["state"],
  id: string,
) => apply(state, "runner", (a) => a.type === "repair_card" && a.source === id);

describe("Wartungsfenster: immediate normal-maintenance followups", () => {
  it.each([true, false])(
    "offers a single immediate click-free run across copies (take=%s)",
    (take) => {
      const { state: initial, targets } = normalMaintenanceRewardFixture(
        2,
        true,
      );
      let state = repair(initial, targets[0]!);
      expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
      expect(state.runner.credits).toBe(initial.runner.credits - 1);
      expect(state.runner.grip).toEqual(initial.runner.grip);
      const actions = getLegalActions(state, "runner");
      expect(
        actions.filter(
          (a) => a.payload?.runnerAbility === "decline_optional_bonus_run",
        ),
      ).toHaveLength(1);
      expect(
        actions.every(
          (a) =>
            a.payload?.optionalBonusRun === true ||
            a.payload?.optionalBonusRunDecision === "decline",
        ),
      ).toBe(true);
      if (take) {
        state = apply(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.optionalBonusRun === true,
        );
        expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
        expect(state.run).toBeDefined();
      } else {
        state = apply(
          state,
          "runner",
          (a) => a.payload?.runnerAbility === "decline_optional_bonus_run",
        );
        state = repair(state, targets[1]!);
        expect(state.runnerTurnFlags?.bonusRunPending).not.toBe(true);
      }
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    },
  );

  it("offers one bound wear choice per source, excludes unrezzed ICE and does not trash on decline", () => {
    const {
      state: initial,
      targets,
      wear,
    } = normalMaintenanceRewardFixture(1, false, false, 2);
    const ice = putCorpIceOnServer(initial, "hq", 461);
    const unrezzed = putCorpIceOnServer(initial, "rd", 663);
    initial.cardInstances[ice]!.rezzed = true;
    initial.cardInstances[ice]!.faceup = true;
    initial.cardInstances[unrezzed]!.rezzed = false;
    let state = repair(initial, targets[0]!);
    expect(state.pendingChoice?.source).toBe(
      "maintenance.normal_completion_optional_ice_wear",
    );
    expect(state.pendingChoice?.options.map((o) => o.id)).toEqual([
      ice,
      "decline",
    ]);
    const ordered = [...wear].sort();
    expect(state.pendingNormalMaintenanceFollowup?.wearSources).toEqual(ordered);
    expect(state.runnerTurnFlags?.bonusRunPending).not.toBe(true);
    const first = state.pendingChoice!.sourceCardInstanceId!;
    expect(first).toBe(ordered[0]);
    state = applyChoice(state, "runner", ice);
    expect(state.cardInstances[ice]!.counters?.strain).toBe(2);
    expect(state.runner.heap).toContain(first);
    const second = state.pendingChoice!.sourceCardInstanceId!;
    expect(second).toBe(ordered[1]);
    expect(state.pendingNormalMaintenanceFollowup?.wearSources).toEqual([second]);
    expect(state.runnerTurnFlags?.bonusRunPending).not.toBe(true);
    state = JSON.parse(JSON.stringify(state));
    state = applyChoice(state, "runner", "decline");
    expect(state.runner.rig.resources).toContain(second);
    expect(state.runner.heap.filter((id) => wear.includes(id))).toHaveLength(1);
    expect(state.cardInstances[ice]!.counters?.strain).toBe(2);
    expect(state.runnerTurnFlags?.maintenanceBonusRunSource).toBe(694);
    expect(state.runnerTurnFlags?.bonusRunPending).toBe(true);
    expect(getLegalActions(state, "runner").some(
      a => a.type === "start_run" && a.payload?.optionalBonusRun === true,
    )).toBe(true);
    expect(state.pendingNormalMaintenanceFollowup).toBeUndefined();
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });
  it("does not trigger either resource when Just a Small Favor restores a card", () => {
    const {
      state: initial,
      targets,
      wear,
    } = normalMaintenanceRewardFixture(1, false, false, 1);
    const ice = putCorpIceOnServer(initial, "hq", 461);
    initial.cardInstances[ice]!.rezzed = true;
    initial.cardInstances[ice]!.faceup = true;
    const prep = moveRunnerCardCopyToGrip(initial, 718);
    const offer = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === prep,
    );
    const choice = offer.pendingChoice!.options.find(
      (o) => o.value === targets[0] || o.id === targets[0],
    );
    expect(choice).toBeDefined();
    const restored = applyChoice(offer, "runner", choice!.id);
    expect(restored.normalMaintenanceThisTurn).toBeUndefined();
    expect(restored.pendingChoice).toBeUndefined();
    expect(restored.runnerTurnFlags?.bonusRunPending).not.toBe(true);
    expect(restored.cardInstances[targets[0]!]!.maintenance).toBeUndefined();
    expect(restored.cardInstances[ice]!.counters?.strain).toBeUndefined();
    expect(restored.runner.rig.resources).toContain(wear[0]);
  });
});
