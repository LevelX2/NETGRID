import { describe, expect, it } from "vitest";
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
  endTurnAndDiscard,
  finishRun,
  nextRunnerTurn,
  oneHandClappingSetup,
} from "../../test-fixtures/one-hand-clapping-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import type { GameState, LegalAction } from "@netgrid/shared";

const bits = (s: GameState, id: string) =>
  s.cardInstances[id]?.counters?.bit ?? 0;
const breakAction =
  (id: string, index = 0) =>
  (a: LegalAction) =>
    a.type === "break_subroutine" &&
    a.source === id &&
    a.payload?.subroutineIndex === index;
function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
}

describe("One Hand Clapping", () => {
  it.each([449, 456, 435])(
    "installs for 9/1 MU, breaks any ICE class at strength 5 and refreshes only on its next turn (%s)",
    (iceId) => {
      const f = oneHandClappingSetup(iceId);
      expect(f.state.runner.credits).toBe(f.before.runner.credits - 9);
      expect(bits(f.state, f.breaker)).toBe(3);
      const card = getPlayerView(f.state, "runner").own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )!;
      expect(card).toMatchObject({
        memoryCost: 1,
        strength: 5,
        subtypes: ["icebreaker", "stealth"],
      });
      expect(
        card.counterDisplays?.find((d) => d.creditPool)?.creditPool,
      ).toMatchObject({
        requireSelfBreakerForIcebreakerUse: true,
      });
      // Equal-strength boundary for each real ICE class; the modifier is part of the authored initial board.
      f.state.cardInstances[f.ice]!.strengthModifier = 5;
      const before = structuredClone(f.state);
      let s = encounterIce(f.state, "hq", iceId);
      expect(
        getLegalActions(s, "runner").some(
          (a) => a.type === "pump_breaker" && a.source === f.breaker,
        ),
      ).toBe(false);
      s = apply(s, "runner", breakAction(f.breaker));
      expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
      expect(bits(s, f.breaker)).toBe(1);
      expect(s.runner.credits).toBe(before.runner.credits);
      s = finishRun(s);
      expect(bits(s, f.breaker)).toBe(1);
      s = endTurnAndDiscard(s);
      expect(bits(s, f.breaker)).toBe(1);
      s = apply(s, "corp", (a) => a.type === "mandatory_draw");
      expect(bits(s, f.breaker)).toBe(1);
      s = endTurnAndDiscard(s);
      expect(bits(s, f.breaker)).toBe(3);
      s = nextRunnerTurn(s);
      expect(bits(s, f.breaker)).toBe(3);
      assertReplay(before, s);
    },
  );

  it("mixes its own reserve with external Stealth over repeated breaks, retains an empty source and replaces only the consumed reserve", () => {
    const f = oneHandClappingSetup(442, true);
    // One external credit plus the three installed credits finance exactly two breaks.
    f.state.cardInstances[f.cloak!]!.counters = { bit: 1 };
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 442);
    s = apply(s, "runner", breakAction(f.breaker, 0));
    s = apply(s, "runner", breakAction(f.breaker, 1));
    expect(s.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    const payments = s.eventLog
      .filter((e) => e.type === "break_subroutine")
      .map((e) => e.publicPayload);
    expect(
      payments.every(
        (p) => p.breakerCreditsPaid === 2 && p.breakerPoolCreditsPaid === 0,
      ),
    ).toBe(true);
    const mixed = payments.find(
      (p) => String(p.breakerCreditSourceDefinitionIds).split(",").length === 2,
    )!;
    expect(
      String(mixed.breakerCreditSourceDefinitionIds)
        .split(",")
        .map(Number)
        .sort((a, b) => a - b),
    ).toEqual([223, 1046]);
    expect(mixed.breakerCreditSourceAmounts).toBe("1,1");
    expect(s.run?.breakerState?.brokenSubroutineBreakerByIndex).toEqual({
      0: f.breaker,
      1: f.breaker,
    });
    expect(bits(s, f.breaker)).toBe(0);
    expect(bits(s, f.cloak!)).toBe(0);
    expect(s.runner.rig.programs).toContain(f.breaker);
    expect(s.runner.credits).toBe(before.runner.credits);
    expect(getLegalActions(s, "runner").some(breakAction(f.breaker, 2))).toBe(
      false,
    );
    s = finishRun(s);
    expect(s.runnerTurnFlags?.successfulRunThisTurn ?? false).toBe(false);
    expect(bits(s, f.breaker)).toBe(0);
    s = nextRunnerTurn(s);
    expect(bits(s, f.breaker)).toBe(3);
    expect(bits(s, f.cloak!)).toBe(3);
    assertReplay(before, s);
  });

  it("keeps copies separate, rejects pool funding, and reinitializes a new installation without an extra refund", () => {
    const f = oneHandClappingSetup(442);
    const other = Object.entries(f.state.cardInstances).find(
      ([id, c]) => c.definitionId === 1046 && id !== f.breaker,
    )![0];
    removeFromAllZones(f.state, other);
    f.state.runner.grip.push(other);
    f.state.cardInstances[other]!.zone = { side: "runner", zone: "grip" };
    const before = structuredClone(f.state);
    let s = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === other,
    );
    expect(bits(s, other)).toBe(3);
    s = encounterIce(s, "hq", 442);
    s = apply(s, "runner", breakAction(f.breaker));
    expect(bits(s, f.breaker)).toBe(1);
    expect(bits(s, other)).toBe(3);
    expect(s.runner.credits).toBeGreaterThan(2);
    expect(getLegalActions(s, "runner").some(breakAction(f.breaker, 1))).toBe(
      false,
    );
    expect(getLegalActions(s, "runner").some(breakAction(other, 1))).toBe(true);
    s = finishRun(s);
    assertReplay(before, s);
    // The production leave owner clears the old installation, then normal installation pays again.
    removeFromAllZones(s, f.breaker);
    s.runner.grip.push(f.breaker);
    s.cardInstances[f.breaker]!.zone = { side: "runner", zone: "grip" };
    expect(bits(s, f.breaker)).toBe(0);
    const reinstalledBefore = structuredClone(s);
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === f.breaker,
    );
    expect(bits(s, f.breaker)).toBe(3);
    s = nextRunnerTurn(s);
    expect(bits(s, f.breaker)).toBe(3);
    expect(bits(s, other)).toBe(3);
    assertReplay(reinstalledBefore, s);
  });

  it("revalidates strength, funding, target and version without partial payment", () => {
    const f = oneHandClappingSetup(449);
    f.state.cardInstances[f.ice]!.strengthModifier = 5;
    const s = encounterIce(f.state, "hq", 449);
    const action = getLegalActions(s, "runner").find(breakAction(f.breaker))!;
    expect(action).toBeDefined();
    for (const change of [
      (state: GameState) => {
        state.cardInstances[f.ice]!.strengthModifier = 6;
      },
      (state: GameState) => {
        state.cardInstances[f.breaker]!.counters = { bit: 1 };
      },
      (state: GameState) => {
        state.run!.brokenSubroutineIndexes = [0];
      },
    ]) {
      const altered = structuredClone(s);
      change(altered);
      const before = hashState(altered);
      expect(
        applyAction(altered, {
          matchId: altered.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: altered.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(altered)).toBe(before);
    }
    const strong = structuredClone(s);
    strong.cardInstances[f.ice]!.strengthModifier = 6;
    strong.cardInstances[f.breaker]!.strengthModifier = 1;
    const broken = apply(strong, "runner", breakAction(f.breaker));
    expect(broken.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(bits(broken, f.breaker)).toBe(1);
    const before = hashState(broken);
    expect(
      applyAction(broken, {
        matchId: broken.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: s.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(broken)).toBe(before);
    assertReplay(strong, broken);
  });
});
