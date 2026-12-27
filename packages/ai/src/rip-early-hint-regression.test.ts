import { describe, expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "./ai-hints";

describe("RIP early card hint fidelity", () => {
  it("charges Wasteland's hand-size penalty without dropping its meat protection", () => {
    const hint = AI_HINTS_BY_CARD.get(1273);
    expect(hint?.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "hand_size_modifier", amount: -1 }),
        expect.objectContaining({
          kind: "damage_prevention",
          target: "prevent.meat_damage",
          amount: 2,
        }),
      ]),
    );
    expect(hint?.functionSignals).not.toContain("setup.hand_size");
  });

  it("describes Exposure Run as remote-only and never promises fixed crew credits", () => {
    const hint = AI_HINTS_BY_CARD.get(1202);
    expect(hint?.conditions).toContainEqual({ kind: "requires_remote_server" });
    expect(hint?.functionSignals).toContain("run.make_run");
    expect(hint?.functionSignals).not.toContain("run.any_server");
    expect(hint?.effects).toContainEqual(
      expect.objectContaining({ kind: "future_run_effect", scope: "remote" }),
    );
    const gains = hint?.effects?.filter((effect) => effect.kind === "economy");
    expect(gains).toHaveLength(2);
    expect(gains).toEqual(expect.arrayContaining([
      expect.objectContaining({
        timing: "encounter",
        target: "economy.credit_on_ap_ice_encounter_per_eligible_crew",
        amountKind: "dynamic",
      }),
      expect.objectContaining({
        timing: "on_access",
        target: "economy.credit_on_ambush_access_per_eligible_crew",
        amountKind: "dynamic",
      }),
    ]));
    expect(gains?.every((effect) => effect.amount === undefined)).toBe(true);
  });

  it("does not conflate a private look at the Runner's own stack with Corp R&D pressure", () => {
    const hint = AI_HINTS_BY_CARD.get(1280);
    expect(hint?.conditions).toContainEqual({ kind: "requires_runner_action" });
    expect(hint?.conditions).not.toContainEqual({
      kind: "requires_rnd_pressure",
    });
    expect(hint?.effects).toContainEqual(
      expect.objectContaining({
        kind: "topdeck_info",
        scope: "stack",
        amount: 1,
      }),
    );
    expect(hint?.effects).toContainEqual(
      expect.objectContaining({ kind: "zone_shuffle", scope: "heap" }),
    );
  });
  it("preserves Sparticus's end-the-run rider without replacing its damage", () => {
    const hint = AI_HINTS_BY_CARD.get(1141);
    expect(hint?.roles).toContain("etr_ice");
    expect(hint?.functionSignals).toContain("corp_ice.end_run");
    expect(
      hint?.effects?.filter((effect) => effect.kind === "damage"),
    ).toEqual(Array(3).fill(expect.objectContaining({
      kind: "damage",
      scope: "runner",
      timing: "encounter_resolution",
      resource: "brain_damage",
      amount: 1,
      target: "corp_ice.brain_damage",
    })));
    expect(
      hint?.effects?.filter((effect) => effect.kind === "etr"),
    ).toEqual([expect.objectContaining({
      kind: "etr",
      scope: "run_path",
      timing: "encounter_resolution",
      target: "corp_ice.end_run",
    })]);
  });

  it("uses a dynamic end-of-turn hint for Surveillance, not an unconditional credit", () => {
    const hint = AI_HINTS_BY_CARD.get(1194);
    expect(hint?.effects).toContainEqual({
      kind: "recurring_economy",
      scope: "runner",
      timing: "end_of_turn",
      resource: "credits",
      target: "economy.credit_per_runner_run_this_turn",
      amountKind: "dynamic",
      repeatable: true,
    });
  });
});
