import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import { toRunnerTurnFromCorpMain } from "../../test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../card-implementations/registry";
import {
  fixture,
  begin,
  nextEncounter,
  endRun,
  apply,
  offer,
  breakOne,
  pump,
  strength,
  replay,
} from "../../test-fixtures/snowball-beta-fixture";
import { trashRunnerInstalledProgram } from "../../game/state/runner-program-trash";
import {
  availableRunnerRunCredits,
  spendRunnerRunCredits,
} from "../../game/run/run-duration-payment";

afterEach(() => vi.restoreAllMocks());

describe("Snowball in Beta", () => {
  it("uses normal installation money, accumulates actual breaks across encounters and earns one credit at unsuccessful run end", () => {
    const f = fixture({ twoIce: true, cloaks: 2 });
    expect(f.state.runner.credits).toBe(36);
    expect(f.state.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
    let s = begin(f.state);
    s = pump(s, f.breaker);
    expect(strength(s, f.breaker)).toBe(1);
    s = breakOne(s, f.breaker, 0);
    s = breakOne(s, f.breaker, 1);
    expect(strength(s, f.breaker)).toBe(3);
    expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
    s = apply(s, offer(s, "continue_run"));
    expect(strength(s, f.breaker)).toBe(2);
    s = nextEncounter(s);
    s = breakOne(s, f.breaker, 0);
    expect(strength(s, f.breaker)).toBe(3);
    s = endRun(s);
    expect(s.run).toBeUndefined();
    expect(strength(s, f.breaker)).toBe(0);
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    expect(s.cardInstances[f.breaker]!.selectedServerId).toBeUndefined();
    expect(s.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "add_hosted_credits",
          sourceDefinitionId: 1044,
          amount: 1,
          remainingCounters: 1,
        }),
      ]),
    );
    replay(f.before, s);
  });

  it("pays subsequent uses from a natively earned personal reserve, preserves copies and refuses ordinary/foreign money", () => {
    const f = fixture({ copies: 2 });
    let s = begin(f.state);
    s = pump(s, f.breaker);
    s = breakOne(s, f.breaker, 0);
    s = apply(s, offer(s, "continue_run"));
    expect(s.run).toBeUndefined();
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    expect(s.cardInstances[f.copies[1]!]!.counters?.bit ?? 0).toBe(0);
    // Controlled second-run position: the prior native run earned this reserve.
    s.runner.clicks = 1;
    const before = structuredClone(s);
    s = begin(s);
    s = pump(s, f.breaker); // final recurring Cloak credit
    expect(s.cardInstances[f.cloaks[0]!]!.counters?.bit ?? 0).toBe(0);
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    expect(availableRunnerRunCredits({ state: s }, f.copies[1])).toBe(0);
    s = breakOne(s, f.breaker, 0); // own credit only
    expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
    expect(s.runner.credits).toBe(before.runner.credits);
    expect(
      getLegalActions(s, "runner").filter((a) => a.type === "pump_breaker"),
    ).toEqual([]);
    const unchanged = hashState(s);
    expect(() => spendRunnerRunCredits({ state: s }, 1, f.breaker)).toThrow();
    expect(hashState(s)).toBe(unchanged);
    s = apply(s, offer(s, "continue_run"));
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    replay(before, s);
  });

  it("never earns for pump-only use and revalidates strength, side, source funds and already broken targets without mutation", () => {
    const f = fixture({ strength: 1 });
    let s = begin(f.state);
    expect(
      getLegalActions(s, "runner").some((a) => a.type === "break_subroutine"),
    ).toBe(false);
    s = pump(s, f.breaker);
    const a = offer(
      s,
      "break_subroutine",
      (a) => a.payload?.subroutineIndex === 0,
    );
    for (const mode of [
      "side",
      "version",
      "strength",
      "funds",
      "target",
    ] as const) {
      const changed = structuredClone(s);
      if (mode === "strength")
        changed.cardInstances[f.ice]!.strengthModifier = 20;
      if (mode === "funds")
        changed.cardInstances[f.cloaks[0]!]!.counters!.bit = 0;
      if (mode === "target") changed.run!.brokenSubroutineIndexes.push(0);
      const before = hashState(changed);
      const r = applyAction(changed, {
        matchId: changed.matchId,
        side: mode === "side" ? "corp" : "runner",
        actionId: a.actionId,
        clientKnownStateVersion:
          changed.stateVersion - (mode === "version" ? 1 : 0),
      });
      expect(r.ok, mode).toBe(false);
      expect(hashState(changed), mode).toBe(before);
    }
    const ended = endRun(s);
    expect(ended.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
    replay(f.before, ended);
  });

  it("earns exactly once on a successful run and retains the reserve across the next turn", () => {
    const f = fixture();
    let s = breakOne(begin(f.state), f.breaker, 0);
    s = breakOne(s, f.breaker, 1);
    s = endRun(s, true);
    expect(s.runnerTurnFlags?.successfulRunThisTurn).toBe(true);
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    expect(strength(s, f.breaker)).toBe(0);
    s = apply(s, offer(s, "end_turn"));
    s = apply(s, offer(s, "mandatory_draw"));
    s = toRunnerTurnFromCorpMain(s);
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    expect(s.cardInstances[f.cloaks[0]!]!.counters?.bit).toBe(3);
    replay(f.before, s);
  });
  it("combines a personal finite reserve with external Stealth in one native payment", () => {
    const f = fixture();
    let s = breakOne(begin(f.state), f.breaker, 0);
    s = apply(s, offer(s, "continue_run"));
    expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
    s.runner.clicks = 1;
    s = begin(s);
    s = pump(s, f.breaker); // leave exactly one renewable credit
    const original = registry.cardImplementationForDefinitionId;
    const implementation = structuredClone(original(1044)!);
    for (const ability of implementation.icebreakerAbilities!)
      ability.cost.amount = 2;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => (id === 1044 ? implementation : original(id)),
    );
    const before = structuredClone(s);
    s = breakOne(s, f.breaker, 0);
    expect(s.cardInstances[f.cloaks[0]!]!.counters?.bit ?? 0).toBe(0);
    expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
    expect(s.runner.credits).toBe(before.runner.credits);
    replay(before, s);
  });

  it("clears the entire installation receipt when a used breaker leaves play", () => {
    const f = fixture();
    let s = breakOne(begin(f.state), f.breaker, 0);
    trashRunnerInstalledProgram(s, f.breaker);
    expect(s.run!.runEndCounterAwardBreakerIds).not.toContain(f.breaker);
    expect(
      s.run!.breakerState!.brokenSubroutineCountByBreakerInstanceId[f.breaker],
    ).toBeUndefined();
    expect(
      s.run!.breakerState!.strengthModifiersByBreakerInstanceId[f.breaker],
    ).toBeUndefined();
    s = apply(s, offer(s, "continue_run"));
    expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
  });

  it.each(["retain", "trash_source", "refresh"] as const)(
    "keeps self binding independent of %s source lifecycle and rejects ordinary run funds",
    (lifecycle) => {
      const f = fixture({ copies: 2, cloaks: 0 });
      let s = begin(f.state);
      s.cardInstances[f.breaker]!.counters = { bit: 1 };
      s.run!.badPublicityCredits = 10;
      s.run!.runnerRunTemporaryCredits = {
        remaining: 10,
        returnUnusedAtRunEnd: true,
        sourceDefinitionId: 1044,
      };
      const original = registry.cardImplementationForDefinitionId;
      const implementation = structuredClone(original(1044)!);
      implementation.restrictedHostedCreditSource = {
        counterType: "bit",
        usableFor: ["using_icebreaker_during_run"],
        requireSelfBreakerForIcebreakerUse: true,
        ...(lifecycle === "refresh"
          ? ({
              capacity: 3,
              refresh: {
                timing: "start_of_runner_turn",
                mode: "refill_to_capacity_if_used",
              },
            } as const)
          : ({
              availability: "runner_installed",
              onEmpty: lifecycle,
            } as const)),
      };
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) =>
        id === 1044 ? implementation : original(id),
      );
      expect(availableRunnerRunCredits({ state: s }, f.breaker)).toBe(1);
      expect(availableRunnerRunCredits({ state: s }, f.copies[1])).toBe(0);
      const before = structuredClone(s);
      s = pump(s, f.breaker);
      expect(s.runner.credits).toBe(before.runner.credits);
      expect(s.run!.badPublicityCredits).toBe(10);
      expect(s.run!.runnerRunTemporaryCredits!.remaining).toBe(10);
      expect(s.runner.rig.programs.includes(f.breaker)).toBe(
        lifecycle !== "trash_source",
      );
      expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
      replay(before, s);
    },
  );

  it.each(
    (["bit", "power"] as const).flatMap((counterType) =>
      [0, 2].flatMap((price) =>
        [1, 3].map((amount) => ({ counterType, price, amount })),
      ),
    ),
  )(
    "carries price $price and one $amount-$counterType run-end award through native grouped breaks",
    ({ counterType, price, amount }) => {
      const original = registry.cardImplementationForDefinitionId;
      const impl = structuredClone(original(1044)!);
      for (const a of impl.icebreakerAbilities!) {
        a.cost.amount = price;
        if (a.kind === "break_subroutine") {
          a.count = 2;
          a.onSuccessfulBreak = [
            {
              kind: "mark_run_end_source_counter_award",
              counterType,
              amount,
            },
          ];
        }
      }
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => (id === 1044 ? impl : original(id)));
      const f = fixture({ cloaks: 2 });
      let s = begin(f.state);
      const a = offer(
        s,
        "break_subroutine",
        (a) => a.subroutineIndexes?.length === 2,
      );
      s = apply(s, a);
      expect(s.run!.brokenSubroutineIndexes).toHaveLength(2);
      expect(strength(s, f.breaker)).toBe(2);
      s = endRun(s);
      expect(s.cardInstances[f.breaker]!.counters?.[counterType]).toBe(amount);
      expect(
        f.cloaks.reduce(
          (n, id) => n + (s.cardInstances[id]!.counters?.bit ?? 0),
          0,
        ),
      ).toBe(6 - price);
      replay(f.before, s);
    },
  );
});
