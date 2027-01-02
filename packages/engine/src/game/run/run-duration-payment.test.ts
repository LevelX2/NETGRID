import { instance } from "./encounter-instance.test-support";
import type {
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as registry from "../../card-implementations/registry";
afterEach(() => vi.restoreAllMocks());
import {
  availableRunnerRunCreditPool,
  availableRunnerRunCredits,
  availableRunnerRunStartCredits,
  payEncounterSubroutineRunCost,
  payEncounterTaxForFutureIce,
  payJackOutAdditionalCost,
  payRunStartTaxCredits,
  recordRunActionSpendingCapSpend,
  restrictedHostedCreditSourceIds,
  restrictedHostedCredits,
  spendRestrictedHostedCredits,
  runDurationPaymentHost,
  runJackOutAdditionalCost,
  spendRunnerRunCredits,
} from "./run-duration-payment";


function makeState(): GameState {
  const state = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 5,
    activeSide: "runner",
    phase: "run",
    timingPoint: "run.encounter_ice",
    runner: {
      credits: 10,
      tags: 0,
      identity: "runner_identity",
      rig: {
        programs: ["breaker", "vewy"],
        hardware: [],
        resources: [],
      },
      scoreArea: [],
    },
    corp: {
      credits: 5,
      hq: [],
      rd: [],
      archives: [],
      servers: [
        { id: "rd", kind: "rd", ice: [], root: [] },
        { id: "hq", kind: "hq", ice: [], root: [] },
        { id: "archives", kind: "archives", ice: [], root: [] },
        { id: "r1", kind: "remote", ice: [], root: [] },
      ],
    },
    cardInstances: {
      breaker: instance("breaker", 591, {
        side: "runner",
        zone: "rig",
      }),
      vewy: instance(
        "vewy",
        283,
        {
          side: "runner",
          zone: "rig",
        },
        { counters: { bit: 2 } },
      ),
    },
    run: {
      runId: 1,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      badPublicityCredits: 1,
      runnerRunTemporaryCredits: {
        amount: 2,
        remaining: 2,
        returnUnusedAtRunEnd: true,
        sourceDefinitionId: 932235382,
      },
    },
  } as unknown as GameState;
  return state;
}

describe("run duration payment", () => {
  it.each([
    [0, true],
    [3, true],
    [6, true],
    [6, false],
  ] as const)(
    "records actual payment shares at price %s with public source %s",
    (amount, faceup) => {
      const state = makeState();
      state.cardInstances.vewy!.faceup = faceup;
      const before = {
        bad: state.run!.badPublicityCredits!,
        temporary: state.run!.runnerRunTemporaryCredits!.remaining,
        hosted: state.cardInstances.vewy!.counters!.bit!,
        pool: state.runner.credits,
      };
      const fromBad = Math.min(before.bad, amount);
      const fromTemporary = Math.min(before.temporary, amount - fromBad);
      const fromHosted = faceup
        ? Math.min(before.hosted, amount - fromBad - fromTemporary)
        : 0;
      const fromPool = amount - fromBad - fromTemporary - fromHosted;
      const action = { type: "break_subroutine", payload: {} } as LegalAction;
      const paid = spendRunnerRunCredits(
        runDurationPaymentHost(state),
        amount,
        "breaker",
        action,
      );
      expect(paid).toMatchObject({
        amount, badPublicityCreditsSpent: fromBad,
        temporaryRunCreditsSpent: fromTemporary, hostedCreditsSpent: fromHosted,
        normalCreditsSpent: fromPool,
      });
      expect(state.run?.badPublicityCredits ?? 0).toBe(before.bad - fromBad);
      expect(state.run?.runnerRunTemporaryCredits?.remaining ?? 0).toBe(before.temporary - fromTemporary);
      expect(state.cardInstances.vewy?.counters?.bit ?? 0).toBe(before.hosted - fromHosted);
      expect(state.runner.credits).toBe(before.pool - fromPool);
      expect(action.payload).toMatchObject({
        breakerCreditsPaid: amount,
        breakerBadPublicityCreditsPaid: Math.min(1, amount),
        breakerTemporaryCreditsPaid: Math.min(2, Math.max(0, amount - 1)),
        breakerHiddenHostedCreditsPaid: 0,
        breakerPoolCreditsPaid: amount === 6 ? (faceup ? 1 : 3) : 0,
        breakerCreditSourceDefinitionIds: amount === 6 && faceup ? "283" : "",
        breakerCreditSourceAmounts: amount === 6 && faceup ? "2" : "",
      });
      if (!faceup) {
        expect(JSON.stringify(action.payload)).not.toContain("283");
        expect(action.resolvedEffects ?? []).toEqual([]);
      }
      if (faceup && amount === 6)
        expect(action.resolvedEffects).toEqual([
          expect.objectContaining({
            reason: "icebreaker_payment",
            sourceDefinitionId: 283,
            cardDefinitionId: state.cardInstances.breaker!.definitionId,
            removedCounterAmount: 2,
            remainingCounters: 0,
          }),
        ]);
      expect(JSON.stringify(action.payload)).not.toContain("vewy");
    },
  );
  it("keeps flexible reserves for a later Decoder regardless of card IDs", () => {
    const state = makeState();
    state.run!.badPublicityCredits = 0;
    state.run!.runnerRunTemporaryCredits!.remaining = 0;
    state.runner.credits = 0;
    const rig = { side: "runner", zone: "rig" } as const;
    state.cardInstances.killer = instance("killer", 252, rig);
    state.runner.rig.programs.push("killer");
    // The lexical order is deliberately the opposite of the desired priority.
    for (const [id, definition] of [["a-link", 52], ["b-breaker", 192], ["z-chip", 336]] as const) {
      state.cardInstances[id] = instance(id, definition, rig, { counters: { bit: 1 } });
      state.runner.rig.hardware.push(id);
    }
    const host = runDurationPaymentHost(state);
    const pay = (breaker: string, amount: number) => {
      const action = { type: "break_subroutine", payload: {} } as LegalAction;
      spendRunnerRunCredits(host, amount, breaker, action);
      return action.payload;
    };
    expect(pay("killer", 1)?.breakerCreditSourceDefinitionIds).toBe("336");
    expect(availableRunnerRunCredits(host, "breaker")).toBe(4);
    expect(pay("breaker", 4)).toMatchObject({
      breakerCreditSourceDefinitionIds: "283,192,52",
      breakerCreditSourceAmounts: "2,1,1",
    });
  });

  it("spends run credits in the existing order: bad publicity, run-only, hosted, then pool", () => {
    const state = makeState();
    const host = runDurationPaymentHost(state);

    expect(availableRunnerRunCredits(host, "breaker")).toBe(15);
    const result = spendRunnerRunCredits(host, 6, "breaker");

    expect(result).toMatchObject({
      handled: true,
      paid: true,
      amount: 6,
      badPublicityCreditsSpent: 1,
      temporaryRunCreditsSpent: 2,
      hostedCreditsSpent: 2,
      recurringCreditsSpent: 0,
      normalCreditsSpent: 1,
    });
    expect(state.run?.badPublicityCredits).toBe(0);
    expect(state.run?.runnerRunTemporaryCredits?.remaining).toBe(0);
    expect(state.cardInstances.vewy?.counters?.bit).toBeUndefined();
    expect(state.runner.credits).toBe(9);
  });

  it("keeps purpose-specific installed sources ordered and revalidates the actual debit after rig changes", () => {
    const s = makeState();
    const use = "using_icebreaker_during_run_non_noisy" as const;
    const options = { breakerId: "breaker" as CardInstanceId };
    const installed = (
      id: string,
      definition: number,
      extra: Partial<CardInstance> = {},
    ) => {
      s.runner.rig.programs.push(id as CardInstanceId);
      s.cardInstances[id] = instance(
        id,
        definition,
        { side: "runner", zone: "rig" },
        { counters: { bit: 2 }, ...extra },
      );
    };
    installed("host", 245);
    installed("active-a", 283, { hostedOn: "host" as CardInstanceId });
    installed("reserved", 283, { hostedCreditsReserved: true });
    installed("maintenance", 283, { maintenance: true });
    installed("other-controller", 283, { controller: "corp" });
    installed("self-only", 1041);
    s.cardInstances.parked = instance(
      "parked",
      283,
      { side: "special", zone: "set_aside", visibility: "public" },
      { counters: { bit: 2 } },
    );
    s.cardInstances.departed = instance(
      "departed",
      283,
      { side: "runner", zone: "heap" },
      { counters: { bit: 2 } },
    );

    expect(restrictedHostedCreditSourceIds(s, use, options)).toEqual([
      "active-a",
      "vewy",
    ]);
    expect(restrictedHostedCredits(s, use, options)).toBe(4);
    expect(spendRestrictedHostedCredits(s, use, 3, options)).toMatchObject({
      spent: 3,
      sourceDefinitionIds: [283],
    });
    expect(s.cardInstances["active-a"]?.counters?.bit).toBeUndefined();
    expect(s.cardInstances.vewy?.counters?.bit).toBe(1);
    expect(s.cardInstances.parked?.counters?.bit).toBe(2);
    expect(s.cardInstances.departed?.counters?.bit).toBe(2);
    expect(s.cardInstances.reserved?.counters?.bit).toBe(2);
    expect(s.cardInstances.maintenance?.counters?.bit).toBe(2);
    expect(s.cardInstances["other-controller"]?.counters?.bit).toBe(2);
    expect(s.runner.credits).toBe(10);

    // Refill and change the current physical rig; a later query must be fresh.
    s.cardInstances["active-a"]!.counters = { bit: 2 };
    s.runner.rig.programs = s.runner.rig.programs.filter(
      (id) => id !== "active-a",
    );
    s.cardInstances["active-a"]!.zone = { side: "runner", zone: "heap" };
    expect(restrictedHostedCreditSourceIds(s, use, options)).toEqual(["vewy"]);
    s.cardInstances.breaker!.definitionId = 248;
    expect(restrictedHostedCredits(s, use, options)).toBe(0);
    s.cardInstances.breaker!.definitionId = 591;

    // Already public, active fort rule blocks ordinary Stealth sources.
    s.corp.servers
      .find((server) => server.id === "rd")!
      .root.push("surveillance" as CardInstanceId);
    s.cardInstances.surveillance = instance("surveillance", 585, {
      side: "corp",
      zone: "serverRoot",
      serverId: "rd",
    });
    expect(restrictedHostedCredits(s, use, options)).toBe(0);

    // A purpose-bound maintenance bank remains independent of run payment.
    s.runner.rig.resources.push("maintenance-bank" as CardInstanceId);
    s.cardInstances["maintenance-bank"] = instance(
      "maintenance-bank",
      715,
      { side: "runner", zone: "rig" },
      { counters: { bit: 2 } },
    );
    expect(restrictedHostedCreditSourceIds(s, "normal_maintenance")).toEqual(
      [],
    );
    delete s.run;
    s.timingPoint = "runner_action.main";
    expect(restrictedHostedCreditSourceIds(s, "normal_maintenance")).toEqual([
      "maintenance-bank",
    ]);
    expect(
      spendRestrictedHostedCredits(s, "normal_maintenance", 1),
    ).toMatchObject({
      spent: 1,
      sourceDefinitionIds: [715],
    });
    expect(s.cardInstances["maintenance-bank"]?.counters?.bit).toBe(1);
  });

  it("counts Wilson run spend and blocks overspend", () => {
    const state = makeState();
    state.run!.runActionSpendingCap = {
      sourceCardInstanceId: "wilson" as CardInstanceId,
      limit: 3,
      spent: 2,
    };
    const host = runDurationPaymentHost(state);

    expect(availableRunnerRunCredits(host)).toBe(13);
    expect(availableRunnerRunCreditPool(host, "breaker")).toBe(15);
    expect(availableRunnerRunCredits(host, "breaker")).toBe(1);
    recordRunActionSpendingCapSpend(host, 1);
    expect(state.run?.runActionSpendingCap?.spent).toBe(3);
    expect(availableRunnerRunCredits(host, "breaker")).toBe(0);
    expect(() => recordRunActionSpendingCapSpend(host, 1)).toThrow(
      "Diese Run-Aktion erlaubt maximal 3 Credits fuer Icebreaker oder Link.",
    );
  });

  it("pays jack-out and pay-or-end-run costs through the run payment path", () => {
    const state = makeState();
    const host = runDurationPaymentHost(state);
    const jackOut = {
      costs: [{ credits: 2 }],
      payload: { serverLabel: "R&D" },
    } as unknown as LegalAction;

    const jackOutResult = payJackOutAdditionalCost(host, jackOut, {
      serverLabel: "R&D",
    });
    expect(jackOutResult).toMatchObject({
      handled: true,
      paid: true,
      amount: 2,
    });
    expect(jackOut.payload).toMatchObject({
      serverLabel: "R&D",
      jackOutAdditionalCost: 2,
      runnerCreditsAfter: 10,
    });

    const payOrEnd = {
      costs: [{ credits: 1 }],
      payload: { payOrEndRunSubroutinePayment: 1 },
    } as unknown as LegalAction;
    const payOrEndResult = payEncounterSubroutineRunCost(host, payOrEnd, 1);
    expect(payOrEndResult).toMatchObject({
      handled: true,
      paid: true,
      amount: 1,
    });
    expect(state.run?.runnerRunTemporaryCredits?.remaining).toBe(0);
    expect(state.runner.credits).toBe(10);
  });

  it("pays or ends Ball-and-Chain-style encounter tax without changing payload fields", () => {
    const state = makeState();
    state.run!.encounterTaxForFutureIce = 3;
    state.run!.encounterTaxSourceDefinitionId = 434;
    const legalAction = { payload: {} } as LegalAction;

    const paid = payEncounterTaxForFutureIce(
      runDurationPaymentHost(state),
      legalAction,
    );

    expect(paid).toMatchObject({ handled: true, paid: true, amount: 3 });
    expect(legalAction.payload).toMatchObject({
      encounterTaxForFutureIce: 3,
      encounterTaxPaid: 3,
      encounterTaxSource: 434,
    });

    const cannotPay = makeState();
    cannotPay.runner.credits = 0;
    cannotPay.cardInstances.vewy = {
      ...cannotPay.cardInstances.vewy!,
      counters: {},
    };
    cannotPay.run!.badPublicityCredits = 0;
    cannotPay.run!.runnerRunTemporaryCredits = {
      remaining: 0,
      returnUnusedAtRunEnd: true,
      sourceDefinitionId: 932235382,
    };
    cannotPay.run!.encounterTaxForFutureIce = 3;
    cannotPay.run!.encounterTaxSourceDefinitionId = 434;
    const unpaidAction = { payload: {} } as LegalAction;

    const unpaid = payEncounterTaxForFutureIce(
      runDurationPaymentHost(cannotPay),
      unpaidAction,
    );

    expect(unpaid).toMatchObject({
      handled: true,
      paid: false,
      amount: 3,
      runShouldEnd: true,
    });
    expect(unpaidAction.payload).toMatchObject({
      encounterTaxForFutureIce: 3,
      encounterTaxPaid: 0,
      encounterTaxSource: 434,
    });
  });

  it("handles run-start tax and Viral-15 jack-out cost quotes with stable amounts", () => {
    const state = makeState();
    const host = runDurationPaymentHost(state);
    const runStartAction = {
      costs: [{ credits: 2 }],
      payload: { runStartTaxCredits: 2 },
    } as unknown as LegalAction;

    const startTax = payRunStartTaxCredits(host, runStartAction);

    expect(startTax).toMatchObject({ handled: true, paid: true, amount: 2 });
    expect(runStartAction.payload).toMatchObject({
      runStartTaxCredits: 2,
      runStartTaxPaid: 2,
      runnerCreditsAfter: 8,
    });

    state.run!.jackOutAdditionalCostForRun = 2;
    state.run!.activeIceProgramTrashSourceIceId = "ice_1" as CardInstanceId;
    expect(runJackOutAdditionalCost(state.run!)).toBe(3);
  });

  it.each([209, 1053])(
    "binds source %s to a concrete non-noisy icebreaker instead of generic run payments",
    (definitionId) => {
      const state = makeState();
      state.runner.credits = 0;
      state.run!.badPublicityCredits = 0;
      state.run!.runnerRunTemporaryCredits!.remaining = 0;
      state.cardInstances.vewy!.counters = {};
      state.runner.rig.hardware.push("sunburst" as CardInstanceId);
      state.cardInstances.sunburst = instance(
        "sunburst",
        definitionId,
        { side: "runner", zone: "rig" },
        { counters: { bit: 1 } },
      );
      const host = runDurationPaymentHost(state);

      expect(availableRunnerRunStartCredits(host)).toBe(0);
      expect(availableRunnerRunCredits(host)).toBe(0);
      expect(availableRunnerRunCredits(host, "breaker")).toBe(1);

      const payment = spendRunnerRunCredits(host, 1, "breaker");
      expect(payment).toMatchObject({ paid: true, hostedCreditsSpent: 1 });
      expect(state.cardInstances.sunburst?.counters?.bit).toBeUndefined();

      state.cardInstances.sunburst!.counters = { bit: 1 };
      state.cardInstances.breaker!.definitionId = 248;
      expect(availableRunnerRunCredits(host, "breaker")).toBe(0);
      expect(state.cardInstances.sunburst?.counters?.bit).toBe(1);
    },
  );
});

it("fully Stealth-funded payments exclude cash, bad publicity and temporary run credits and revalidate depletion", () => {
  const s = makeState();
  s.cardInstances.breaker!.definitionId = 1041;
  s.cardInstances.breaker!.counters = { bit: 1 };
  s.cardInstances.vewy!.counters = { bit: 1 };
  const host = runDurationPaymentHost(s);
  expect(availableRunnerRunCredits(host, "breaker")).toBe(2);
  expect(spendRunnerRunCredits(host, 2, "breaker")).toMatchObject({
    paid: true,
    hostedCreditsSpent: 2,
    normalCreditsSpent: 0,
    badPublicityCreditsSpent: 0,
    temporaryRunCreditsSpent: 0,
  });
  expect(s.runner.credits).toBe(10);
  expect(s.run?.badPublicityCredits).toBe(1);
  expect(s.run?.runnerRunTemporaryCredits?.remaining).toBe(2);
  const before = structuredClone(s);
  expect(availableRunnerRunCredits(host, "breaker")).toBe(0);
  expect(() => spendRunnerRunCredits(host, 1, "breaker")).toThrow();
  expect(s).toEqual(before);
  expect(spendRunnerRunCredits(host, 0, "breaker")).toMatchObject({
    paid: true,
    amount: 0,
  });
});

it.each(["retained", "recurring", "run", "corp"] as const)(
  "self binding is independent of reserve availability (%s)",
  (mode) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1041 || !impl
          ? impl
          : {
              ...impl,
              restrictedHostedCreditSource: {
                counterType: "bit",
                requireSelfBreakerForIcebreakerUse: true,
                usableFor: ["using_icebreaker_during_run"],
                ...(mode === "run"
                  ? ({
                      capacity: 3,
                      refresh: {
                        timing: "run_start",
                        mode: "reset_to_capacity",
                      },
                      expires: "run_end",
                    } as const)
                  : mode === "recurring"
                    ? ({
                        capacity: 3,
                        refresh: {
                          timing: "start_of_runner_turn",
                          mode: "refill_to_capacity_if_used",
                        },
                      } as const)
                    : ({
                        availability:
                          mode === "corp" ? "corp_scored" : "runner_installed",
                        onEmpty: "retain",
                      } as const)),
              },
            };
      },
    );
    const s = makeState();
    s.cardInstances.breaker!.definitionId = 1041;
    s.cardInstances.breaker!.counters = { bit: 2 };
    s.cardInstances.vewy!.counters = { bit: 0 };
    s.cardInstances.other = instance("other", 1041, {
      side: "runner",
      zone: "rig",
    });
    s.runner.rig.programs.push("other");
    const host = runDurationPaymentHost(s);
    expect(availableRunnerRunCredits(host, "other")).toBe(0);
    expect(availableRunnerRunCredits(host, "breaker")).toBe(
      mode === "corp" ? 0 : 2,
    );
    if (mode !== "corp") {
      expect(spendRunnerRunCredits(host, 2, "breaker")).toMatchObject({
        paid: true,
        normalCreditsSpent: 0,
      });
    }
  },
);
