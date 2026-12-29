import "./strength-protection.test-support";
import { cardSpec as faultline } from "../../../packages/cards/src/specs/maintenance-window/mw_r07_faultline.card-spec";
import { describe, it, expect } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  removeEverywhere,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fortFixture,
  apply,
  offered,
  encounter,
  assertReplay,
} from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

const clown = CARD_DEFINITIONS.find((c) => c.title === "Clown")!,
  corrosion = CARD_DEFINITIONS.find((c) => c.title === "Corrosion")!,
  wall = CARD_DEFINITIONS.find((c) => c.title === "Wall of Static")!;
function anchor(programs = [clown.id, corrosion.id, 666], credits = 30) {
  const f = fortFixture(programs, wall.id);
  const c = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 672,
  )!;
  removeEverywhere(f.state, c.instanceId);
  f.state.corp.servers.find((s) => s.id === "hq")!.root.push(c.instanceId);
  Object.assign(c, {
    zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
    faceup: true,
    rezzed: true,
  });
  f.state.corp.credits = credits;
  return { ...f, source: c.instanceId, before: structuredClone(f.state) };
}
const power = (s: GameState) =>
  getLegalActions(s, "corp").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.payload?.cardImplementationAbilityKey ===
        "protect_encounter_ice_strength",
  );
const strength = (s: GameState) =>
  getPlayerView(s, "runner").run!.encounteredIce!.effectiveRunQuote!;

describe("source-bound beginning protection from Runner strength reductions", () => {
  it("preserves an unclassified signed base modifier while masking a proven Runner contribution", () => {
    const f = anchor();
    f.state.cardInstances[f.ice]!.strengthModifier = -2;
    const before = structuredClone(f.state);
    let s = encounter(f);
    expect(strength(s).effectiveStrength).toBe(-1);
    s = apply(s, power(s)!);
    expect(strength(s).effectiveStrength).toBe(0);
    expect(s.cardInstances[f.ice]!.strengthModifier).toBe(-2);
    assertReplay(before, s);
  });

  it("masks Crosswire's real heap-source run contribution together with existing and newly generated reductions", () => {
    const g = fortFixture([clown.id, corrosion.id, 666], wall.id, [], [680]);
    const source = Object.values(g.state.cardInstances).find(
      (c) => c.definitionId === 672,
    )!;
    removeEverywhere(g.state, source.instanceId);
    g.state.corp.servers
      .find((s) => s.id === "hq")!
      .root.push(source.instanceId);
    Object.assign(source, {
      zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
      rezzed: true,
      faceup: true,
    });
    const crosswire = moveRunnerCardToGrip(g.state, 680),
      before = structuredClone(g.state);
    let s = apply(
      g.state,
      offered(
        g.state,
        "runner",
        (a) =>
          a.type === "play_event" &&
          a.source === crosswire &&
          a.payload?.serverId === "hq",
      ),
    );
    s = apply(
      s,
      offered(s, "corp", (a) => a.type === "rez_ice"),
    );
    expect(s.runner.heap).toContain(crosswire);
    expect(s.run?.successfulRunSourceCardId).toBe(crosswire);
    expect(strength(s).effectiveStrength).toBe(0);
    s = apply(s, power(s)!);
    expect(strength(s).effectiveStrength).toBe(2);
    s = apply(
      s,
      offered(
        s,
        "runner",
        (a) => a.type === "activated_card_ability" && a.source === g.ids[2],
      ),
    );
    expect(strength(s).effectiveStrength).toBe(2);
    assertReplay(before, s);
  });

  it("pays the source's credit and self-trash, ignores existing and newly paid Runner reductions, and replays", () => {
    const f = anchor();
    let s = encounter(f);
    expect(strength(s).effectiveStrength).toBe(1);
    const a = power(s)!;
    expect(a).toBeDefined();
    expect(s.run!.encounterStartSources).toContainEqual({
      sourceCardInstanceId: f.source,
      sourceDefinitionId: 672,
      serverId: "hq",
      targetIceId: f.ice,
    });
    const credits = s.corp.credits;
    s = apply(s, a);
    expect(s.corp.credits).toBe(credits - 1);
    expect(s.corp.archives).toContain(f.source);
    expect(strength(s).effectiveStrength).toBe(2);
    expect(strength(s).runnerStrengthReductionsIgnored).toBe(true);
    const fault = offered(
      s,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.ids[2],
    );
    s = apply(s, fault);
    expect(s.runner.heap).toContain(f.ids[2]);
    expect(
      s.run!.encounterIceStrengthBonuses?.find(
        (bonus) =>
          bonus.sourceCardInstanceId === f.ids[2] &&
          bonus.targetIceId === f.ice,
      )?.amount,
    ).toBe(faultline.engine.abilities[0]!.effects[0]!.amount);
    expect(strength(s).effectiveStrength).toBe(2);
    expect(power(s)).toBeUndefined();
    assertReplay(f.before, s);
  });
  it("closes the beginning after a real Corp pass, while leaving ordinary Runner reductions active", () => {
    const f = anchor();
    let s = encounter(f);
    s = apply(
      s,
      offered(s, "corp", (a) => a.type === "continue_run"),
    );
    expect(power(s)).toBeUndefined();
    expect(s.run!.encounterStartSources).toBeUndefined();
    const priorStrength = strength(s).effectiveStrength;
    s = apply(
      s,
      offered(
        s,
        "runner",
        (a) => a.type === "activated_card_ability" && a.source === f.ids[2],
      ),
    );
    expect(strength(s).effectiveStrength).toBe(
      priorStrength + faultline.engine.abilities[0]!.effects[0]!.amount,
    );
    assertReplay(f.before, s);
  });
  it("does not admit a source rezzed only after entry or a new first-window price after a Runner action", () => {
    const f = anchor([clown.id, corrosion.id], 3);
    f.state.cardInstances[f.source]!.rezzed = false;
    let s = encounter(f);
    s.cardInstances[f.source]!.rezzed = true;
    expect(power(s)).toBeUndefined();
    const g = anchor([clown.id, corrosion.id], 3);
    let t = encounter(g);
    expect(t.corp.credits).toBe(0);
    expect(power(t)).toBeUndefined();
    t = apply(
      t,
      offered(t, "runner", (a) => a.type === "pump_breaker"),
    );
    t.corp.credits = 1;
    expect(power(t)).toBeUndefined();
  });
  it("clears the protection and start bindings at the actual encounter exit", () => {
    const f = anchor();
    let s = encounter(f);
    s = apply(s, power(s)!);
    s = apply(
      s,
      offered(s, "runner", (a) => a.type === "continue_run"),
    );
    expect(s.run?.encounterIceRunnerReductionProtection).toBeUndefined();
    expect(s.run?.encounterStartSources).toBeUndefined();
    const ice = getPlayerView(s, "runner").servers.find((x) => x.id === "hq")!
      .ice[0]!;
    expect(ice.strength).toBe(2);
    assertReplay(f.before, s);
  });
});
