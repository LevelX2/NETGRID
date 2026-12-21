import { afterEach, expect, it, vi } from "vitest";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { mockOnPlayEffects } from "../../test-fixtures/mock-on-play-effects";
import {
  sparePartReturnFixture,
  playSparePartRun,
  reachSparePartReturn,
} from "../../test-fixtures/spare-part-return-fixture";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import * as playCost from "../../game/payment/play-cost";
import { getLegalActions, hashState, replayEvents } from "../../index";
afterEach(() => vi.restoreAllMocks());

it.each([undefined, 0, 5])(
  "keeps reward %s independent of optional reserve movement",
  (amount) => {
    for (const returns of [false, true]) {
      vi.restoreAllMocks();
      mockOnPlayEffects(1248, (effects) =>
        effects.map((e) => {
          if (e.kind !== "make_run") return e;
          const {
            successfulRunBeforeAccessCreditGain: _gain,
            lockSparePartOnRun: _lock,
            successfulRunReturnSparePart: _part,
            ...run
          } = e;
          return {
            ...run,
            ...(amount === undefined
              ? {}
              : { successfulRunBeforeAccessCreditGain: amount }),
            ...(returns
              ? {
                  successfulRunReturnSparePart: {
                    kind: "salvage_public_spare_part" as const,
                    credits: 3,
                  },
                }
              : {}),
          };
        }),
      );
      const f = sparePartReturnFixture(),
        before = structuredClone(f.state);
      let state = reachSparePartReturn(playSparePartRun(f.state, f.event));
      expect(state.runner.credits).toBe(10 + (amount ?? 0));
      expect(state.pendingChoice?.source).toBe(
        returns ? "successful_run.return_spare_part" : undefined,
      );
      if (returns) state = applyChoice(state, "runner", f.target);
      expect(state.corp.archives.includes(f.target)).toBe(returns);
      expect(state.runner.credits).toBe(10 + (amount ?? 0) + (returns ? 3 : 0));
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
    }
  },
);

it.each(["jack_out", "end_the_run"] as const)(
  "grants neither benefit on %s and does not carry it to the next run",
  (mode) => {
    const f = sparePartReturnFixture();
    const ice = addRezzedCorpIceForTest(f.state, 491, "hq", "blocking_wall");
    if (mode === "jack_out") {
      f.state.cardInstances[ice]!.rezzed = false;
      f.state.cardInstances[ice]!.faceup = false;
    }
    let state = playSparePartRun(f.state, f.event);
    expect(state.run?.lockedSparePart).toBeUndefined();
    expect(state.pendingChoice?.presentationKey).not.toBe("spare_part_lock");
    if (mode === "jack_out") {
      if (state.activeSide === "corp")
        state = apply(state, "corp", (a) => a.type === "decline_rez");
      state = apply(state, "runner", (a) => a.type === "jack_out");
    } else state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(10);
    expect(state.cardInstances[f.target]!.iceReserve).toBeDefined();
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    state = reachSparePartReturn(state);
    expect(state.runner.credits).toBe(10);
    expect(state.pendingChoice?.source).not.toBe(
      "successful_run.return_spare_part",
    );
  },
);

it.each([false, true])(
  "retains reward and movement=%s across native event payment suspension",
  (returns) => {
    // Paid continuation belongs to a synthetic nonzero price; the actual
    // Shipment is free and therefore must not open payment support.
    const printed = playCost.fixedPlayCostCredits;
    vi.spyOn(playCost, "fixedPlayCostCredits").mockImplementation(
      (definition) => (definition.id === 1248 ? 1 : printed(definition)),
    );
    mockOnPlayEffects(1248, (effects) =>
      effects.map((e) => {
        if (e.kind !== "make_run") return e;
        const {
          lockSparePartOnRun: _lock,
          successfulRunReturnSparePart: _part,
          ...run
        } = e;
        return {
          ...run,
          successfulRunBeforeAccessCreditGain: 5,
          ...(returns
            ? {
                successfulRunReturnSparePart: {
                  kind: "salvage_public_spare_part" as const,
                  credits: 3,
                },
              }
            : {}),
        };
      }),
    );
    const f = sparePartReturnFixture(),
      support = "shipment_bank";
    f.state.runner.credits = 0;
    f.state.runner.rig.resources.push(support);
    f.state.cardInstances[support] = {
      instanceId: support,
      definitionId: 210,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    const before = structuredClone(f.state);
    let state = playSparePartRun(f.state, f.event);
    expect(state.runnerCostPenaltySupportWindow).toBeDefined();
    expect(state.run).toBeUndefined();
    expect(state.runner.grip).toContain(f.event);
    expect(state.runner.clicks).toBe(before.runner.clicks);
    state = apply(
      state,
      "runner",
      (a) =>
        a.payload?.cardId === support &&
        a.payload?.cardImplementationAbilityTiming ===
          "runner_cost_penalty_support",
    );
    expect(state.runner.credits).toBe(2);
    state = playSparePartRun(state, f.event);
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(1);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    state = reachSparePartReturn(state);
    expect(state.runner.credits).toBe(6);
    expect(state.pendingChoice?.source).toBe(
      returns ? "successful_run.return_spare_part" : undefined,
    );
    if (returns) state = applyChoice(state, "runner", f.target);
    expect(state.corp.archives.includes(f.target)).toBe(returns);
    expect(state.runner.credits).toBe(6 + (returns ? 3 : 0));
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);
