import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAvoidanceDrawFixture } from "./avoidance-draw-fixture";
import { captureRunTagReceiptRemoval } from "../../../packages/engine/src/game/damage/run-tag-receipt-removal";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { maintenanceRepairSelectionForAction } from "../../../packages/engine/src/ability-engine/activated-maintenance-repair";
import { cardSpec as crew } from "../../../packages/cards/src/specs/maintenance-window/mw_r20_pit-crew.card-spec";
import { collectRuntimeDamagePreventionCandidates } from "../../../packages/engine/src/game/damage/prevention-sources";
import {
  apply,
  assertReplay,
  choose,
  chooseValue,
  encounter,
  fire,
  fixture,
  offer,
  prevent,
} from "./fixture";

describe("normal Pit Crew repair", () => {
  it("discounts only other normal repair; pays a fixed 2 for a bundle and disables its own discount", () => {
    const f = fixture([677, 651, 660]);
    const source = f.installed[677]![0]!,
      first = f.installed[651]![0]!,
      second = f.installed[660]![0]!;
    f.state.cardInstances[first]!.maintenance = true;
    f.state.cardInstances[second]!.maintenance = true;
    const before = structuredClone(f.state),
      credits = before.runner.credits,
      clicks = before.runner.clicks;
    expect(
      offer(
        before,
        "runner",
        (a) => a.type === "repair_card" && a.source === first,
      ).costs,
    ).toEqual([{ clicks: 1, credits: 2 }]);
    const options = getLegalActions(before, "runner").filter(
      (a) => a.type === "activated_card_ability" && a.source === source,
    );
    expect(options).toHaveLength(1);
    const pair = options.find(
      (a) => a.payload?.maintenanceRepairSecondTargetId,
    )!;
    expect(pair.costs).toEqual([
      { clicks: 1, credits: 2 },
      { maintenanceSourceCardId: source },
    ]);
    const after = apply(before, pair);
    expect(after.runner.credits).toBe(credits - 2);
    expect(after.runner.clicks).toBe(clicks - 1);
    expect(after.cardInstances[first]!.maintenance).toBeUndefined();
    expect(after.cardInstances[second]!.maintenance).toBeUndefined();
    expect(after.cardInstances[source]!.maintenance).toBe(true);
    expect(
      offer(
        after,
        "runner",
        (a) => a.type === "repair_card" && a.source === source,
      ).costs,
    ).toEqual([{ clicks: 1, credits: 2 }]);
    assertReplay(before, after);
  });
  it("offers only normal maintenance when just one other card is overloaded", () => {
    const f = fixture([677, 651]),
      source = f.installed[677]![0]!,
      target = f.installed[651]![0]!;
    f.state.cardInstances[target]!.maintenance = true;
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "activated_card_ability" && a.source === source,
      ),
    ).toBe(false);
    expect(
      offer(
        f.state,
        "runner",
        (a) => a.type === "repair_card" && a.source === target,
      ).costs,
    ).toEqual([{ clicks: 1, credits: 2 }]);
  });
  it("does not offer an unfunded pair; rejects changed target and quote price", () => {
    const f = fixture([677, 651, 660]),
      source = f.installed[677]![0]!,
      first = f.installed[651]![0]!,
      second = f.installed[660]![0]!;
    f.state.cardInstances[first]!.maintenance = true;
    f.state.cardInstances[second]!.maintenance = true;
    f.state.runner.credits = 1;
    expect(
      getLegalActions(f.state, "runner").filter(
        (a) =>
          a.source === source && a.payload?.maintenanceRepairSecondTargetId,
      ),
    ).toHaveLength(0);
    f.state.runner.credits = 2;
    const a = offer(
      f.state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === source,
    );
    const ability = crew.engine.abilities![0]!;
    expect(() =>
      maintenanceRepairSelectionForAction(f.state, ability, {
        ...a,
        payload: { ...a.payload, maintenanceRepairCredits: 0 },
      }),
    ).toThrow();
    const target = String(a.payload!.maintenanceRepairTargetId);
    delete f.state.cardInstances[target]!.maintenance;
    expect(() =>
      maintenanceRepairSelectionForAction(f.state, ability, a),
    ).toThrow();
  });
});

describe("normal Crash Cart prevention", () => {
  it.each([1, 2, 3])(
    "pays 1 credit + maintenance before preventing chosen %s of actual 3 net damage",
    (amount) => {
      const f = fixture([676]),
        source = f.installed[676]![0]!,
        before = structuredClone(f.state);
      let state = fire(encounter(f));
      const grip = state.runner.grip.length,
        credits = state.runner.credits;
      state = prevent(state, source, 1, amount);
      expect(state.runner.credits).toBe(credits - 1);
      expect(state.cardInstances[source]!.maintenance).toBe(true);
      expect(state.runner.grip).toHaveLength(grip - (3 - amount));
      expect(state.pendingChoice).toBeUndefined();
      assertReplay(before, state);
    },
  );
  it("keeps ordinary repeatable 2-credit prevention operational until it chooses maintenance", () => {
    const f = fixture([676]),
      source = f.installed[676]![0]!,
      before = structuredClone(f.state);
    let state = fire(encounter(f)),
      credits = state.runner.credits;
    state = prevent(state, source, 0);
    expect(state.runner.credits).toBe(credits - 2);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    state = prevent(state, source, 1, 2);
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    assertReplay(before, state);
  });
  it("offers no source in maintenance or with insufficient currency and never offers meat/core to its base mode", () => {
    const f = fixture([676]),
      source = f.installed[676]![0]!;
    let state = fire(encounter(f)),
      event = state.imminentEvent!;
    state.runner.credits = 0;
    expect(collectRuntimeDamagePreventionCandidates(state, event)).toEqual([]);
    state.runner.credits = 50;
    state.cardInstances[source]!.maintenance = true;
    expect(collectRuntimeDamagePreventionCandidates(state, event)).toEqual([]);
    delete state.cardInstances[source]!.maintenance;
    expect(
      collectRuntimeDamagePreventionCandidates(state, {
        ...event,
        payload: { ...event.payload, damageType: "core" },
      }),
    ).toEqual([]);
    const meat = collectRuntimeDamagePreventionCandidates(state, {
      ...event,
      payload: { ...event.payload, damageType: "meat" },
    });
    expect(meat.map((c) => c.preventionSourceIndex)).toEqual([1]);
    delete state.run;
    expect(
      collectRuntimeDamagePreventionCandidates(state, {
        ...event,
        payload: { ...event.payload, damageType: "meat" },
      }),
    ).toEqual([]);
    expect(
      collectRuntimeDamagePreventionCandidates(state, event).map(
        (c) => c.preventionSourceIndex,
      ),
    ).toEqual([0]);
  });
});

describe("You Were Never Here", () => {
  it("removes one tag after Hunter's successful trace without preventing or drawing", () => {
    const f = fixture([678], 461),
      source = f.installed[678]![0]!,
      before = structuredClone(f.state);
    let state = fire(encounter(f));
    state = chooseValue(state, 0);
    state = chooseValue(state, 0);
    expect(state.runner.tags).toBe(before.runner.tags + 1);
    expect(state.pendingChoice).toMatchObject({
      source: "runner.post_tag_receipt_remove_one",
      sourceCardInstanceId: source,
    });
    state = choose(state, "remove_1");
    expect(state.runner.tags).toBe(before.runner.tags);
    expect(state.runnerTurnFlags?.runnerReceivedTagThisTurn).toBe(true);
    expect(state.runner.grip).toEqual(before.runner.grip);
    expect(state.runner.heap).toContain(source);
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(
      getPlayerView(state, "corp").opponent.rig?.some(
        (c) => c.instanceId === source,
      ),
    ).not.toBe(true);
    assertReplay(before, state);
  });
  it("passes voluntarily, offers no outside-run protection, and leaves no double-use candidate", () => {
    const f = fixture([678], 461),
      source = f.installed[678]![0]!;
    const outside = structuredClone(f.state);
    outside.runner.tags = 1;
    captureRunTagReceiptRemoval(outside);
    expect(outside.pendingRunTagReceiptRemoval).toBeUndefined();
    let state = fire(encounter(f));
    state = chooseValue(state, 0);
    state = chooseValue(state, 0);
    state = choose(state, "remove_0");
    expect(state.pendingRunTagReceiptRemoval).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.tags).toBe(f.state.runner.tags + 1);
    expect(state.runner.rig.resources).toContain(source);
  });
});

describe("generic tag avoidance followed by a draw", () => {
  beforeEach(useAvoidanceDrawFixture);
  afterEach(() => vi.restoreAllMocks());

  it("uses normal draw taxes and restores the original tag continuation afterwards", () => {
    const f = fixture([373], 461, true),
      source = f.installed[373]![0]!,
      before = structuredClone(f.state);
    let state = fire(encounter(f));
    state = chooseValue(state, 0);
    state = chooseValue(state, 0);
    state = prevent(state, source, 0);
    expect(state.pendingChoice?.source).toContain("runner_draw.draw_tax:");
    state = choose(state, "pay_credit");
    state = choose(state, "pay_credit");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    expect(state.runner.tags).toBe(before.runner.tags);
    assertReplay(before, state);
  });
  it("nests a second paid avoidance inside a draw-tax tag and resumes both exact parent draws", () => {
    const f = fixture([373, 373], 461, true),
      sources = f.installed[373]!,
      before = structuredClone(f.state);
    let state = fire(encounter(f));
    state = chooseValue(state, 0);
    state = chooseValue(state, 0);
    const grip = state.runner.grip.length;
    state = prevent(state, sources[0]!, 0);
    state = choose(state, "take_tag");
    state = prevent(state, sources[1]!, 0);
    state = choose(state, "pay_credit");
    state = choose(state, "pay_credit");
    state = choose(state, "pay_credit");
    expect(state.runner.grip).toHaveLength(grip + 4);
    expect(state.runner.tags).toBe(before.runner.tags);
    expect(state.runner.heap).toEqual(expect.arrayContaining(sources));
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    expect(state.pendingAddTagContinuation).toBeUndefined();
    expect(state.runnerDrawSequence).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(before, state);
  });
  it("retains the normal Crash Everett extra draw / private bottom choice", () => {
    const f = fixture([373, 369], 461),
      source = f.installed[373]![0]!,
      before = structuredClone(f.state);
    let state = fire(encounter(f));
    state = chooseValue(state, 0);
    state = chooseValue(state, 0);
    const grip = state.runner.grip.length;
    state = prevent(state, source, 0);
    expect(state.runner.grip).toHaveLength(grip + 3);
    expect(state.pendingChoice?.source).toContain("crash_draw");
    state = choose(state, state.pendingChoice!.options[0]!.id);
    expect(state.runner.grip).toHaveLength(grip + 2);
    expect(state.tagAvoidanceDrawFrames).toBeUndefined();
    assertReplay(before, state);
  });
});
