import { afterEach, expect, it, vi } from "vitest";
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
  lookingGlassSetup,
  nextTurn,
  finishRun,
} from "../../test-fixtures/looking-glass-fixture";
import {
  putCorpIceOnServer,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { spendHostedPaymentCredits } from "../../game/run/run-duration-payment";
import * as registry from "../../card-implementations/registry";
import type { GameState } from "@netgrid/shared";

afterEach(() => vi.restoreAllMocks());
const bits = (s: GameState, id: string) =>
  s.cardInstances[id]?.counters?.bit ?? 0;
const strength = (s: GameState, id: string) =>
  getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === id)!
    .strength;
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
}

it.each([3, 4, 5])(
  "requires exact current strength %s and performs signed run-long pumps with mixed Stealth",
  (target) => {
    const f = lookingGlassSetup(target, target === 5);
    expect(f.state.runner.credits).toBe(
      f.before.runner.credits - 8 - (target === 5 ? 7 : 0),
    );
    expect(bits(f.state, f.glass)).toBe(2);
    if (f.cloak) f.state.cardInstances[f.cloak]!.counters = { bit: 1 };
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 449);
    const actions = getLegalActions(s, "runner").filter(
      (a) => a.source === f.glass,
    );
    expect(
      actions
        .filter((a) => a.type === "pump_breaker")
        .map((a) => a.payload?.pumpStrengthAmount)
        .sort(),
    ).toEqual([-1, 1]);
    expect(actions.some((a) => a.type === "break_subroutine")).toBe(
      target === 4,
    );
    if (target !== 4) {
      s = apply(
        s,
        "runner",
        (a) =>
          a.type === "pump_breaker" &&
          a.source === f.glass &&
          a.payload?.pumpStrengthAmount === (target === 3 ? -1 : 1),
      );
    }
    expect(strength(s, f.glass)).toBe(target);
    const old = getLegalActions(s, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === f.glass,
    )!;
    const oldVersion = s.stateVersion;
    s = apply(s, "runner", (a) => a.actionId === old.actionId);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(bits(s, f.glass)).toBe(target === 4 ? 1 : 0);
    expect(s.runner.credits).toBe(before.runner.credits);
    const hash = hashState(s);
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: old.actionId,
        clientKnownStateVersion: oldVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(s)).toBe(hash);
    s = finishRun(s);
    expect(strength(s, f.glass)).toBe(4);
    s = nextTurn(s);
    expect(bits(s, f.glass)).toBe(2);
    expect(
      s.cardInstances[f.glass]?.hostedCreditsSpentSinceRefresh,
    ).toBeUndefined();
    s = nextTurn(s);
    expect(bits(s, f.glass)).toBe(2);
    replay(before, s);
  },
);

it.each([false, true])(
  "run-long changes retain permanent penalties across encounters and expiry (complete=%s)",
  (complete) => {
    const f = lookingGlassSetup(3, true);
    const outer = putCorpIceOnServer(f.state, "hq", 456);
    f.state.cardInstances[outer]!.strengthModifier = 4;
    f.state.cardInstances[f.glass]!.counters!.breaker_strength_penalty = 1;
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 456);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "pump_breaker" &&
        a.source === f.glass &&
        a.payload?.pumpStrengthAmount === 1,
    );
    expect(strength(s, f.glass)).toBe(4);
    if (complete) {
      s = apply(
        s,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === f.glass,
      );
      for (let i = 0; s.run?.encounteredIceId !== f.ice && i < 6; i++) {
        s = apply(
          s,
          s.activeSide,
          (a) =>
            a.type === "continue_run" ||
            (a.type === "rez_ice" && a.source === f.ice),
        );
      }
      expect(s.run?.encounteredIceId).toBe(f.ice);
      expect(strength(s, f.glass)).toBe(4);
      s = apply(
        s,
        "runner",
        (a) =>
          a.type === "pump_breaker" &&
          a.source === f.glass &&
          a.payload?.pumpStrengthAmount === -1,
      );
      expect(strength(s, f.glass)).toBe(3);
      s = apply(
        s,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === f.glass,
      );
      s = finishRun(s);
    } else s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined();
    expect(strength(s, f.glass)).toBe(3);
    replay(before, s);
  },
);

it("replacement counts payment only, preserves remaining credits and clears the old installation's receipt", () => {
  const f = lookingGlassSetup();
  const s = f.state;
  spendHostedPaymentCredits(s, f.glass, 1);
  // A non-payment loss must not be refunded.
  s.cardInstances[f.glass]!.counters!.bit = 0;
  let next = nextTurn(s);
  expect(bits(next, f.glass)).toBe(1);
  next = nextTurn(next);
  expect(bits(next, f.glass)).toBe(1);
  spendHostedPaymentCredits(next, f.glass, 1);
  moveRunnerCardToGrip(next, 1045);
  expect(
    next.cardInstances[f.glass]?.hostedCreditsSpentSinceRefresh,
  ).toBeUndefined();
  next = apply(
    next,
    "runner",
    (a) => a.type === "install_card" && a.source === f.glass,
  );
  expect(bits(next, f.glass)).toBe(2);
  expect(bits(nextTurn(next), f.glass)).toBe(2);
});

it("ordinary credits and another copy's private supply cannot fund any ability; source depletion revalidates", () => {
  const f = lookingGlassSetup(4);
  const second = Object.entries(f.state.cardInstances).find(
    ([id, c]) => id !== f.glass && c.definitionId === 1045,
  )![0];
  removeFromAllZones(f.state, second);
  f.state.runner.grip.push(second);
  f.state.cardInstances[second]!.zone = { side: "runner", zone: "grip" };
  let s = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === second,
  );
  s = encounterIce(s, "hq", 449);
  const action = getLegalActions(s, "runner").find(
    (a) => a.type === "break_subroutine" && a.source === f.glass,
  )!;
  s.cardInstances[f.glass]!.counters = {};
  const before = hashState(s);
  expect(
    getLegalActions(s, "runner").filter(
      (a) =>
        a.source === f.glass &&
        ["pump_breaker", "break_subroutine"].includes(a.type),
    ),
  ).toEqual([]);
  expect(
    applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(s)).toBe(before);
});

it("forced Stealth loss after a paid break is not a second payment receipt", () => {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const impl = original(id);
      return id !== 1045 || !impl
        ? impl
        : {
            ...impl,
            icebreakerAbilities: impl.icebreakerAbilities!.map((a) =>
              a.kind === "break_subroutine"
                ? {
                    ...a,
                    onSuccessfulBreak: [
                      {
                        kind: "lose_bits_from_stealth_sources" as const,
                        amount: 1,
                        sourceMode: "single_stealth_card" as const,
                        optionalIfUnavailable: true,
                        trigger: "per_ability_use" as const,
                      },
                    ],
                  }
                : a,
            ),
          };
    },
  );
  const f = lookingGlassSetup();
  const before = structuredClone(f.state);
  let s = encounterIce(f.state, "hq", 449);
  s = apply(
    s,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.glass,
  );
  expect(bits(s, f.glass)).toBe(0);
  expect(s.cardInstances[f.glass]?.hostedCreditsSpentSinceRefresh).toBe(1);
  s = nextTurn(finishRun(s));
  expect(bits(s, f.glass)).toBe(1);
  replay(before, s);
});

it.each(
  (["current_encounter", "current_run", "current_turn"] as const).flatMap(
    (duration) => [-2, 2].map((amount) => ({ duration, amount })),
  ),
)(
  "shared signed amount $amount survives $duration execution and its exact boundary",
  ({ duration, amount }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1045 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) =>
                a.kind === "increase_strength" && a.amount === -1
                  ? {
                      ...a,
                      amount,
                      duration,
                      cost: { kind: "credit" as const, amount: 0 },
                    }
                  : a,
              ),
            };
      },
    );
    const f = lookingGlassSetup(4 + amount);
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 449);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "pump_breaker" && a.payload?.pumpStrengthAmount === amount,
    );
    expect(strength(s, f.glass)).toBe(4 + amount);
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.glass,
    );
    s = finishRun(s);
    expect(strength(s, f.glass)).toBe(
      duration === "current_turn" ? 4 + amount : 4,
    );
    s = nextTurn(s);
    expect(strength(s, f.glass)).toBe(4);
    replay(before, s);
  },
);

it.each([0, 3])(
  "generic exact comparison also guards grouped breaks with price %s",
  (price) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1045 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) =>
                a.kind === "break_subroutine"
                  ? {
                      ...a,
                      count: 2,
                      cost: { kind: "credit" as const, amount: price },
                    }
                  : a,
              ),
            };
      },
    );
    const f = lookingGlassSetup(4, true);
    let s = encounterIce(f.state, "hq", 449);
    const action = getLegalActions(s, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === f.glass,
    )!;
    expect(action.costs[0]?.credits).toBe(price);
    const changed = structuredClone(s);
    changed.cardInstances[f.glass]!.strengthModifier += 1;
    expect(
      getLegalActions(changed, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.glass,
      ),
    ).toBe(false);
    expect(
      applyAction(changed, {
        matchId: s.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: s.stateVersion,
      }).ok,
    ).toBe(false);
    s = apply(s, "runner", (a) => a.actionId === action.actionId);
    expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
  },
);
