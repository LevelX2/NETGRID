import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  encounterIce,
  finishPatienceRun,
  nextPatienceTurn,
  patienceSetup,
} from "../../test-fixtures/patience-fixture";
import { moveRunnerCardToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import * as registry from "../../card-implementations/registry";
import type { GameState } from "@netgrid/shared";

const bits = (s: GameState, id: string) =>
  s.cardInstances[id]?.counters?.bit ?? 0;
const replay = (before: GameState, after: GameState) => {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
};
afterEach(() => vi.restoreAllMocks());

describe("Patience", () => {
  it("installs for zero with 2 MU and accumulates only at own turn starts", () => {
    const f = patienceSetup();
    expect(f.before.runner.grip).toContain(f.patience);
    expect(f.state.runner.grip).not.toContain(f.patience);
    expect(f.state.runner.rig.programs).toContain(f.patience);
    expect(f.state.runner.credits).toBe(f.before.runner.credits);
    expect(bits(f.state, f.patience)).toBe(0);
    expect(
      getPlayerView(f.state, "runner").own.rig!.find(
        (c) => c.instanceId === f.patience,
      )?.memoryCost,
    ).toBe(2);
    let s = nextPatienceTurn(f.state);
    expect(bits(s, f.patience)).toBe(1);
    s = nextPatienceTurn(s);
    expect(bits(s, f.patience)).toBe(2);
    replay(f.before, s);
  });

  it.each([449, 456, 435])(
    "breaks any ICE class at exact strength, mixes own and external Stealth, and pays only at run end (%s)",
    (iceId) => {
      const f = patienceSetup(iceId, true);
      let s = nextPatienceTurn(f.state);
      // Controlled reserve snapshot leaves exactly one renewable and one accumulated credit.
      s.cardInstances[f.cloak!]!.counters = { bit: 1 };
      const before = structuredClone(s);
      s = encounterIce(s, "hq", iceId);
      s = apply(
        s,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === f.patience &&
          a.payload?.subroutineIndex === 0,
      );
      expect(bits(s, f.patience)).toBe(0);
      expect(bits(s, f.cloak!)).toBe(0);
      expect(s.runner.credits).toBe(before.runner.credits);
      expect(s.run?.pendingBreakerHostedCredits).toEqual([
        { sourceCardId: f.patience, sourceDefinitionId: 1041, amount: 1 },
      ]);
      expect(s.run?.brokenSubroutineIndexes).toContain(0);
      s = finishPatienceRun(s);
      expect(Boolean(s.runnerTurnFlags?.successfulRunThisTurn)).toBe(
        iceId !== 435,
      );
      expect(bits(s, f.patience)).toBe(1);
      expect(
        s.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? []),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "add_hosted_credits",
            amount: 1,
            sourceDefinitionId: 1041,
          }),
        ]),
      );
      replay(before, s);
    },
  );

  it("two successful breaks yield two credits after an unsuccessful run; pumps and stale actions yield none", () => {
    const f = patienceSetup(442, true);
    let s = nextPatienceTurn(f.state);
    s.cardInstances[f.patience]!.counters = { bit: 3 };
    const before = structuredClone(s);
    s = encounterIce(s, "hq", 442);
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.patience,
      ),
    ).toBe(false);
    s = apply(
      s,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.patience,
    );
    expect(s.run?.pendingBreakerHostedCredits).toBeUndefined();
    const old = getLegalActions(s, "runner").find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.patience &&
        a.payload?.subroutineIndex === 0,
    )!;
    const version = s.stateVersion;
    s = apply(s, "runner", (a) => a.actionId === old.actionId);
    const hash = hashState(s);
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: old.actionId,
        clientKnownStateVersion: version,
      }).ok,
    ).toBe(false);
    expect(hashState(s)).toBe(hash);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.patience &&
        a.payload?.subroutineIndex === 1,
    );
    expect(bits(s, f.patience)).toBe(0);
    expect(s.run?.pendingBreakerHostedCredits?.[0]?.amount).toBe(2);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined();
    expect(bits(s, f.patience)).toBe(2);
    expect(s.cardInstances[f.patience]?.strengthModifier ?? 0).toBe(0);
    replay(before, s);
  });

  it("rejects ordinary pool and another copy's private reserve; leaving/reinstalling cancels receipts", () => {
    const f = patienceSetup();
    let s = nextPatienceTurn(nextPatienceTurn(f.state));
    const other = Object.entries(s.cardInstances).find(
      ([id, c]) => c.definitionId === 1041 && id !== f.patience,
    )![0];
    removeFromAllZones(s, other);
    s.runner.grip.push(other);
    s.cardInstances[other]!.zone = { side: "runner", zone: "grip" };
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === other,
    );
    s = encounterIce(s, "hq", 449);
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === other,
      ),
    ).toBe(false);
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.patience,
    );
    expect(s.run?.pendingBreakerHostedCredits?.[0]?.amount).toBe(1);
    // Real zone owner models the leave; an identically numbered object cannot inherit its old installation.
    moveRunnerCardToGrip(s, 1041);
    expect(s.run?.pendingBreakerHostedCredits).toBeUndefined();
    s = finishPatienceRun(s);
    expect(bits(s, f.patience)).toBe(0);
    expect(bits(s, other)).toBe(0);
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === f.patience,
    );
    expect(bits(s, f.patience)).toBe(0);
    expect(validateGameState(s).ok).toBe(true);
  });
});

it.each([0, 3])(
  "generic break groups preserve price %s and a distinct per-break reward",
  (price) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1041 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) =>
                a.kind === "break_subroutine"
                  ? {
                      ...a,
                      cost: { kind: "credit" as const, amount: price },
                      count: 2,
                      onSuccessfulBreak: [
                        {
                          kind: "add_source_credits_at_run_end" as const,
                          amount: 3,
                        },
                      ],
                    }
                  : a,
              ),
            };
      },
    );
    const f = patienceSetup(435);
    f.state.cardInstances[f.patience]!.counters = { bit: price };
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 435);
    const action = getLegalActions(s, "runner").find(
      (a) =>
        a.source === f.patience &&
        a.type === "break_subroutine" &&
        a.subroutineIndexes?.length === 2,
    )!;
    expect(action).toBeDefined();
    expect(action.costs[0]?.credits).toBe(price);
    s = apply(s, "runner", (a) => a.actionId === action.actionId);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(s.run?.pendingBreakerHostedCredits?.[0]?.amount).toBe(6);
    expect(bits(s, f.patience)).toBe(0);
    s = finishPatienceRun(s);
    expect(bits(s, f.patience)).toBe(6);
    replay(before, s);
  },
);

it("independent self binding and trash-on-empty remove the installation and its pending reward", () => {
  const f = patienceSetup();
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
              availability: "runner_installed",
              onEmpty: "trash_source",
              usableFor: ["using_icebreaker_during_run"],
              requireSelfBreakerForIcebreakerUse: true,
            },
          };
    },
  );
  f.state.cardInstances[f.patience]!.counters = { bit: 2 };
  const before = structuredClone(f.state);
  let s = encounterIce(f.state, "hq", 449);
  s = apply(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.patience,
  );
  expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
  expect(s.runner.heap).toContain(f.patience);
  expect(s.run?.pendingBreakerHostedCredits).toBeUndefined();
  s = finishPatienceRun(s);
  expect(bits(s, f.patience)).toBe(0);
  replay(before, s);
});

it("revalidates an offered payment against its current source without accepting old funding", () => {
  const f = patienceSetup();
  f.state.cardInstances[f.patience]!.counters = { bit: 2 };
  const s = encounterIce(f.state, "hq", 449);
  const action = getLegalActions(s, "runner").find(
    (a) => a.type === "break_subroutine" && a.source === f.patience,
  )!;
  s.cardInstances[f.patience]!.counters = { bit: 1 };
  const before = hashState(s);
  expect(
    applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(s)).toBe(before);
  expect(s.run?.pendingBreakerHostedCredits).toBeUndefined();
});
