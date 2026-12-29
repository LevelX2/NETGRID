import { afterEach, describe, expect, it, vi } from "vitest";
import { bindPostPassPrice } from "./price-fixture";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  encounterIce,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  encounterResolutionHost,
  resolvePostEncounterNetDamage,
} from "../../../packages/engine/src/game/run/encounter-resolution";
import { encounterSpecialWindowHost } from "../../../packages/engine/src/game/run/encounter-special-windows";
import {
  resolveFullyBrokenPassedIceCounters,
  applyPostPassCounterTransition,
} from "../../../packages/engine/src/game/run/fully-broken-pass-counters";
import { cardImplementationForDefinitionId } from "../../../packages/engine/src/card-implementations/registry";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r44_cavitation.card-spec";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  fixture,
  counters,
  pass,
  fullyBroken,
  nextEncounter,
  startEncounter,
  breakAndPass,
  apply,
  offer,
  assertReplay,
} from "./fixture";

afterEach(() => vi.restoreAllMocks());
describe("Paid post-pass variant", () => {
  it.each([1, 2])(
    "respects a declared remaining run spend of %i without inventing a continuation quote",
    (remaining) => {
      bindPostPassPrice(2);
      const f = fixture(),
        state = fullyBroken(f);
      state.run!.runCreditSpendCap = {
        sourceCardInstanceId: f.ice,
        sourceDefinitionId: 446,
        announcedSpendCap: remaining,
        spentDuringRun: 0,
      };
      const before = structuredClone(state),
        actions = counters(state);
      if (remaining < 2) {
        expect(actions).toEqual([]);
        return;
      }
      expect(actions[0]!.runnerRunActionQuote).toMatchObject({
        complete: false,
        reason: "run_spend_limit",
      });
      const after = apply(state, actions[0]!);
      expect(after.run!.runCreditSpendCap!.spentDuringRun).toBe(2);
      expect(after.cardInstances[f.ice]!.counters?.strain).toBe(2);
      assertReplay(before, after);
    },
  );
  it("suspends at real payment support without applying or consuming the counter effect", () => {
    bindPostPassPrice(2);
    const f = fixture(1, false, false, [191]),
      state = fullyBroken(f);
    const bank = [...state.runner.grip, ...state.runner.stack].find(
      (id) => state.cardInstances[id]!.definitionId === 191,
    )!;
    removeFromAllZones(state, bank);
    state.runner.rig.resources.push(bank);
    Object.assign(state.cardInstances[bank]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: false,
      rezzed: true,
    });
    state.runner.credits = 1;
    const before = structuredClone(state),
      action = counters(state)[0]!;
    expect(action.runnerRunActionQuote).toMatchObject({
      complete: false,
      reason: "payment_support_choice",
    });
    expect(action.runnerRunActionQuote).not.toHaveProperty("after");
    let after = apply(state, action);
    expect(after.runnerCostPenaltySupportWindow).toBeDefined();
    expect(after.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
    expect(
      after.run!.fullyBrokenPassCounterUsedSourceIdsThisRun ?? [],
    ).not.toContain(f.source);
    after = apply(
      after,
      offer(
        after,
        "runner",
        (a) => a.type === "activated_card_ability" && a.source === bank,
      ),
    );
    expect(after.runner.credits).toBe(4);
    after = apply(after, counters(after)[0]!);
    expect(after.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(after.runner.credits).toBe(2);
    expect(after.cardInstances[f.ice]!.counters?.strain).toBe(2);
    expect(counters(after)).toEqual([]);
    assertReplay(before, after);
  });
  it.each([
    { cash: 0, bad: 2, temporary: 0, normalSpent: 0 },
    { cash: 0, bad: 1, temporary: 1, normalSpent: 0 },
    { cash: 2, bad: 2, temporary: 0, normalSpent: 0 },
    { cash: 1, bad: 0, temporary: 1, normalSpent: 1 },
  ])(
    "uses the native run-payment split $cash/$bad/$temporary",
    ({ cash, bad, temporary, normalSpent }) => {
      bindPostPassPrice(2);
      const f = fixture(),
        state = fullyBroken(f);
      state.runner.credits = cash;
      state.run!.badPublicityCredits = bad;
      if (temporary)
        state.run!.runnerRunTemporaryCredits = {
          sourceDefinitionId: 714,
          remaining: temporary,
          returnUnusedAtRunEnd: true,
        };
      const before = structuredClone(state),
        hash = hashState(state);
      const [action] = counters(state);
      expect(action).toBeDefined();
      const q = action!.runnerRunActionQuote!;
      expect(q.complete).toBe(true);
      if (!q.complete) throw Error("fixture needs a complete payment");
      expect(q.payment.normalCreditsSpent).toBe(normalSpent);
      expect(hashState(state)).toBe(hash);
      const after = apply(state, action!);
      expect(after.runner.credits).toBe(cash - normalSpent);
      expect(after.run!.badPublicityCredits ?? 0).toBe(
        q.runAfter.badPublicityCredits,
      );
      expect(after.run!.runnerRunTemporaryCredits?.remaining ?? 0).toBe(
        q.runAfter.runnerRunTemporaryCredits?.remaining ?? 0,
      );
      expect(after.cardInstances[f.ice]!.counters?.strain).toBe(2);
      expect(after.eventLog.at(-1)!.publicPayload).toMatchObject({
        paidCredits: 2,
      });
      for (const side of ["corp", "runner"] as const)
        expect(
          JSON.stringify(getPlayerView(after, side).publicEvents),
        ).not.toContain("runnerRunActionQuote");
      assertReplay(before, after);
    },
  );

  it("rejects a paid post-pass action when its funding is lost", () => {
    bindPostPassPrice(2);
    const f = fixture(),
      state = fullyBroken(f),
      action = counters(state)[0]!;
    expect(action.payload?.paymentAmount).toBe(2);
    state.runner.credits = 1;
    const before = hashState(state);
    expect(counters(state)).toEqual([]);
    expect(() =>
      resolveFullyBrokenPassedIceCounters(
        encounterSpecialWindowHost(state),
        action,
      ),
    ).toThrow();
    expect(hashState(state)).toBe(before);
  });
});

describe("Cavitation native pass counter window", () => {
  it.each([
    [0, 3],
    [3, 1],
  ])(
    "shares price %i and counter amount %i at the payment/mutation primitive",
    (price, amount) => {
      const f = fixture(),
        state = fullyBroken(f),
        action = counters(state)[0]!;
      state.runner.credits = 5;
      const strainBefore = state.cardInstances[f.ice]!.counters?.strain ?? 0;
      const rule =
        cardImplementationForDefinitionId(714)!.runnerUtilityLongtail!;
      if (rule.kind !== "add_counters_to_fully_broken_passed_ice")
        throw Error("wrong fixture");
      action.costs = [{ credits: price }];
      const { payment, mutation } = applyPostPassCounterTransition(
        state,
        f.source,
        f.ice,
        { ...rule, cost: { kind: "credit", amount: price }, amount },
        action,
      );
      expect(payment).toMatchObject({ paid: true, normalCreditsSpent: price });
      expect(mutation).toMatchObject({
        operation: "add",
        amount,
        after: strainBefore + amount,
      });
      expect(state.runner.credits).toBe(5 - price);
    },
  );

  it("offers the printed free effect once per copy even at zero credits and replays", () => {
    const f = fixture();
    expect(cardSpec.identity.cardDefinitionId).toBe(714);
    expect(cardSpec.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-r44",
      collectorNumber: "MW-R44",
      rarity: "rare",
    });
    expect(cardSpec.rules.references[0]!.reference).toBe(
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-0a6833f7-cd44-455b-80e6-9b820d6e7ceb:c20bca613293073db504d2deaaaa3b0728d2f4d18a437f768b16c7fbb7e91e4a",
    );
    const rule = cardSpec.engine.runnerUtilityLongtail;
    expect(rule.cost.amount).toBe(0);
    let state = fullyBroken(f);
    state.runner.credits = 0;
    const before = structuredClone(state);
    const strainBefore = before.cardInstances[f.ice]!.counters?.strain ?? 0;
    const action = counters(state)[0]!;
    expect(action).toBeDefined();
    expect(action.payload).toMatchObject({
      targetIceId: f.ice,
      addedCounterAmount: 2,
      paymentAmount: rule.cost.amount,
    });
    const credits = state.runner.credits,
      clicks = state.runner.clicks;
    state = apply(state, action);
    expect(state.runner.credits).toBe(credits - rule.cost.amount);
    expect(state.runner.clicks).toBe(clicks);
    expect(state.cardInstances[f.ice]!.counters?.strain).toBe(strainBefore + 2);
    expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
    expect(counters(state)).toEqual([]);
    expect(state.run?.phase).toBe("movement");
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(event.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "counter_change",
          sourceDefinitionId: 714,
          cardDefinitionId: 446,
          reason: "card_resolver",
          paidCredits: rule.cost.amount,
          side: "runner",
          counterMutation: expect.objectContaining({
            counterType: "strain",
            operation: "add",
            before: strainBefore,
            amount: 2,
            after: strainBefore + 2,
          }),
        }),
      );
      expect(JSON.stringify(event.publicPayload)).not.toMatch(
        /"grip"|"stack"|"privatePayload"/,
      );
    }
    assertReplay(before, state);
  });

  it.each([false, true])(
    "keeps copies independent and the Narkose window in either order (derez first: %s)",
    (derezFirst) => {
      const f = fixture(2, true),
        before = structuredClone(f.state);
      let state = fullyBroken(f);
      const derez = () => {
        state = apply(
          state,
          offer(
            state,
            "runner",
            (a) => a.source === f.derezSource && a.type === "trigger_ability",
          ),
        );
      };
      if (derezFirst) derez();
      state = apply(state, counters(state, f.sources[0])[0]!);
      expect(counters(state, f.sources[0])).toEqual([]);
      expect(counters(state, f.sources[1])).toHaveLength(1);
      state = apply(state, counters(state, f.sources[1])[0]!);
      if (!derezFirst) derez();
      expect(state.cardInstances[f.ice]!.counters?.strain).toBe(4);
      expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "jack_out"),
      );
      expect(state.cardInstances[f.ice]!.counters?.strain).toBe(4);
      state = fullyBroken({ ...f, state });
      expect(counters(state)).toHaveLength(2); // New run, same installed sources.
      expect(counters(state)[0]!.payload).toMatchObject({
        iceStrengthBefore: 0,
        iceStrengthAfter: 0,
      });
      state = apply(state, counters(state)[0]!);
      expect(state.cardInstances[f.ice]!.counters?.strain).toBe(6);
      assertReplay(before, state);
    },
  );

  it.each([false, true])(
    "declining preserves the later chance, accepting consumes it (use outer: %s)",
    (useOuter) => {
      const f = fixture(1, false, true),
        before = structuredClone(f.state);
      let state = fullyBroken(f);
      expect(counters(state)[0]!.payload?.targetIceId).toBe(f.ice);
      if (useOuter) state = apply(state, counters(state)[0]!);
      state = breakAndPass(nextEncounter(state));
      expect(state.run?.fullyBrokenPassedIcePendingId).toBe(f.inner);
      expect(counters(state)).toHaveLength(useOuter ? 0 : 1);
      if (!useOuter) state = apply(state, counters(state)[0]!);
      expect(
        state.cardInstances[useOuter ? f.ice : f.inner]!.counters?.strain,
      ).toBe(2);
      assertReplay(before, state);
    },
  );

  it("rejects stale/foreign actions, inactive sources and changed targets atomically", () => {
    const f = fixture(),
      state = fullyBroken(f),
      action = counters(state)[0]!;
    const hash = hashState(state);
    for (const side of ["runner", "corp"] as const)
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side,
          actionId: action.actionId,
          clientKnownStateVersion:
            side === "runner" ? state.stateVersion - 1 : state.stateVersion,
        }).ok,
      ).toBe(false);
    expect(hashState(state)).toBe(hash);
    for (const change of [
      "source",
      "hiddenSource",
      "inactiveSource",
      "target",
    ] as const) {
      const changed = structuredClone(state);
      if (change === "source")
        changed.cardInstances[f.source]!.maintenance = true;
      if (change === "hiddenSource")
        changed.cardInstances[f.source]!.faceup = false;
      if (change === "inactiveSource")
        changed.cardInstances[f.source]!.rezzed = false;
      if (change === "target")
        changed.corp.servers.find((s) => s.id === "hq")!.ice = [];
      const before = hashState(changed);
      expect(counters(changed)).toEqual([]);
      expect(() =>
        resolveFullyBrokenPassedIceCounters(
          encounterSpecialWindowHost(changed),
          action,
        ),
      ).toThrow();
      expect(hashState(changed)).toBe(before);
    }
    const closed = pass(state);
    expect(counters(closed)).toEqual([]);
  });

  it("counts additional subroutines, and never creates them retroactively on the passed encounter", () => {
    const f = fixture();
    scoreCorpAgendaForTest(f.state, 702);
    const before = structuredClone(f.state);
    let state = fullyBroken(f);
    state = apply(state, counters(state)[0]!);
    expect(state.run?.encounterAdditionalSubroutines?.length ?? 0).toBe(0);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "jack_out"),
    );
    state = startEncounter(state);
    expect(
      getPlayerView(state, "runner").run?.encounteredIce?.effectiveRunQuote
        ?.subroutines,
    ).toHaveLength(3);
    const actions = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine",
    );
    state = apply(state, actions[0]!);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "break_subroutine"),
    );
    expect(counters(state)).toEqual([]);
    // Breaking all remaining printed/added subroutines qualifies this encounter.
    state = breakAndPass(state);
    expect(counters(state)).toHaveLength(1);
    assertReplay(before, state);
  });

  it.each(["empty", "partial", "bypass"] as const)(
    "does not inherit old fully-broken evidence for %s",
    (mode) => {
      const f = fixture(),
        state = encounterIce(f.state, "hq", 446),
        run = state.run!;
      run.fullyBrokenIceIds = [f.ice];
      run.fullyBrokenPassedIcePendingId = f.ice;
      run.brokenSubroutineIndexes = mode === "partial" ? [0] : [];
      if (mode === "bypass") delete run.encounteredIceId;
      resolvePostEncounterNetDamage(encounterResolutionHost(state), {
        subroutines:
          mode === "empty"
            ? []
            : [
                { id: "a", type: "end_the_run" },
                { id: "b", type: "end_the_run" },
              ],
        damageSummaries: [],
        createDamageImminentEvent: () => {
          throw Error("Unexpected damage");
        },
        openDamageResolutionWindow: () => false,
        resolveDamageImminentEvent: () => {
          throw Error("Unexpected damage");
        },
        setDamagePayload: () => {
          throw Error("Unexpected damage");
        },
      });
      expect(run.fullyBrokenPassedIcePendingId).toBeUndefined();
      expect(counters(state)).toEqual([]);
    },
  );
});
