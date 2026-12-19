import { describe, expect, it } from "vitest";
import { cardSpec as nightjar } from "../../../packages/cards/src/specs/maintenance-window/mw_r04_nightjar.card-spec";
import {
  getLegalActions,
  getPlayerView,
  visibleBreakerEncounterQuote,
} from "../../../packages/engine/src/index";
import { fixture, apply, offered, isSpike, assertReplay } from "./fixture";

describe("normal Nightjar strength-independent maintenance break", () => {
  it("pays one credit and maintenance, finishes the committed break and disables every source ability", () => {
    const f = fixture();
    const spike = offered(f.state, "runner", isSpike);
    expect(spike.costs).toEqual([
      { credits: 1 },
      { maintenanceSourceCardId: f.breaker },
    ]);
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "break_subroutine" && !isSpike(a),
      ),
    ).toBe(false);
    const credits = f.state.runner.credits,
      memoryUsed = getPlayerView(f.state, "runner").own.memoryUsed,
      state = apply(f.state, spike);
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.cardInstances[f.breaker]!.maintenance).toBe(true);
    expect(state.runner.rig.programs).toContain(f.breaker);
    expect(getPlayerView(state, "runner").own.memoryUsed).toBe(memoryUsed);
    expect(state.run!.brokenSubroutineIndexes).toContain(0);
    expect(
      getLegalActions(state, "runner").filter((a) => a.source === f.breaker),
    ).toEqual([]);
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (c) => c.instanceId === f.breaker,
      )?.maintenance,
    ).toBe(true);
    assertReplay(f.before, state);
  });
  it("offers the regular and emergency ability separately once normal strength is sufficient", () => {
    const f = fixture();
    let state = f.state;
    for (let n = 0; n < 4; n++)
      state = apply(
        state,
        offered(
          state,
          "runner",
          (a) => a.type === "pump_breaker" && a.source === f.breaker,
        ),
      );
    const actions = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    expect(actions).toHaveLength(2);
    const normal = actions.find((a) => !isSpike(a))!,
      emergency = actions.find(isSpike)!;
    expect(normal.abilityRef).not.toEqual(emergency.abilityRef);
    const credits = state.runner.credits;
    state = apply(state, normal);
    expect(state.runner.credits).toBe(
      credits - nightjar.engine.icebreakerAbilities[0]!.cost.amount,
    );
    expect(state.cardInstances[f.breaker]!.maintenance).toBeUndefined();
    assertReplay(f.before, state);
  });
  it("keeps subtype, unbreakable-encounter and actual payment restrictions", () => {
    const wall = fixture(635);
    expect(getLegalActions(wall.state, "runner").some(isSpike)).toBe(false);
    const f = fixture();
    f.state.run!.noBreakSubroutinesActive = true;
    expect(getLegalActions(f.state, "runner").some(isSpike)).toBe(false);
    f.state.run!.noBreakSubroutinesActive = false;
    f.state.runner.credits = 0;
    expect(getLegalActions(f.state, "runner").some(isSpike)).toBe(false);
  });
  it("quotes source deactivation and the exceptional strength rule explicitly", () => {
    const f = fixture();
    const quote = visibleBreakerEncounterQuote({
      breakerDefinitionId: 660,
      breakerInstanceId: f.breaker,
      breakerStrength: 1,
      iceDefinitionId: 98,
      iceInstanceId: f.ice,
    });
    expect(quote?.breakOptions).toContainEqual(
      expect.objectContaining({
        creditCost: 1,
        strengthRequirement: "ignore",
        consequences: [
          { kind: "enter_maintenance", sourceBecomesInactive: true },
        ],
      }),
    );
  });
  it("repairs the installed program only in its owner's main phase for its printed action and credit price", () => {
    const f = fixture();
    const state = structuredClone(f.before);
    state.cardInstances[f.breaker]!.maintenance = true;
    state.runner.credits = 1;
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "repair_card" && a.source === f.breaker,
      ),
    ).toBe(false);
    state.runner.credits = 2;
    const initial = structuredClone(state),
      clicks = state.runner.clicks;
    const repaired = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "repair_card" && a.source === f.breaker,
      ),
    );
    expect(repaired.runner.credits).toBe(0);
    expect(repaired.runner.clicks).toBe(clicks - 1);
    expect(repaired.cardInstances[f.breaker]!.maintenance).toBeUndefined();
    expect(repaired.runner.rig.programs).toContain(f.breaker);
    assertReplay(initial, repaired);
  });
});
