import { describe, it, expect } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
} from "../../../packages/engine/src/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  fixture,
  encounter,
  threaten,
  protect,
  apply,
  choose,
  offer,
  assertReplay,
} from "./fixture";

describe("Bodyguard", () => {
  it("binds the approved identity, printing, values and full Studio source", () => {
    const spec = authoredCardSpecByDefinitionId(712)!;
    expect(spec.identity.title).toBe("Bodyguard");
    expect(spec.text.localizations?.de?.title).toBe("Leibwächter");
    expect(spec.engine.characteristics.numeric).toMatchObject({
      installCost: 5,
      memoryCost: 1,
    });
    expect(spec.engine.characteristics.strength).toEqual({
      kind: "fixed",
      value: 2,
    });
    expect(spec.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-r42",
      collectorNumber: "MW-R42",
      rarity: "uncommon",
    });
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-3ef5466e-c86b-4682-92c8-bc5ee3085648:f745aecbfe7ec86fe5ed1dbeea055c6d08ccf4996196bc8c31ce51659fb99811",
    });
  });
  it("pumps and breaks normally, pays exact costs, and removes only encounter strength", () => {
    const f = fixture([712, 686]),
      source = f.installed[712]![0]!,
      before = structuredClone(f.state);
    let s = encounter(f);
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === source,
      ),
    ).toBe(false);
    const credits = s.runner.credits;
    s = apply(
      s,
      offer(s, "runner", "pump_breaker", (a) => a.source === source),
    );
    expect(s.runner.credits).toBe(credits - 2);
    for (let i = 0; i < 3; i++)
      s = apply(
        s,
        offer(s, "runner", "break_subroutine", (a) => a.source === source),
      );
    expect(s.runner.credits).toBe(credits - 5);
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(
      getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === source)!
        .strength,
    ).toBe(2);
    assertReplay(before, s);
  });
  it("protects the chosen program below ICE strength, overloads, preserves later effects and repairs", () => {
    const f = fixture([712, 686]),
      source = f.installed[712]![0]!,
      target = f.installed[686]![0]!,
      before = structuredClone(f.state);
    let s = threaten(encounter(f), target);
    const credits = s.runner.credits,
      targetState = structuredClone(s.cardInstances[target]);
    s = protect(s, source, target);
    expect(s.cardInstances[target]).toEqual(targetState);
    expect(s.cardInstances[source]!.maintenance).toBe(true);
    expect(s.runner.credits).toBe(credits - 1);
    expect(s.run?.runnerMaintenanceEntryThisRun).toBe(true);
    expect(
      getLegalActions(s, "runner").some(
        (a) =>
          ["break_subroutine", "pump_breaker", "repair_card"].includes(
            a.type,
          ) && a.source === source,
      ),
    ).toBe(false);
    while (s.run) s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.runner.credits).toBe(credits - 3);
    expect(s.cardInstances[source]!.maintenance).toBe(true);
    expect(s.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(s.runner.rig.programs).toContain(source);
    const clicks = s.runner.clicks;
    s = apply(
      s,
      offer(s, "runner", "repair_card", (a) => a.source === source),
    );
    expect(s.runner.clicks).toBe(clicks - 1);
    expect(s.runner.credits).toBe(credits - 5);
    expect(s.cardInstances[source]!.maintenance).toBeUndefined();
    assertReplay(before, s);
  });
  it("uses the normal hosted breaker credit pool with no liquid credits", () => {
    const f = fixture([668, 712, 224]),
      source = f.installed[712]![0]!,
      target = f.installed[224]![0]!,
      core = f.installed[668]![0]!;
    f.state.runner.credits = 0;
    const before = structuredClone(f.state);
    const s = protect(threaten(encounter(f), target), source, target);
    expect(s.runner.credits).toBe(0);
    expect(s.cardInstances[core]!.counters?.bit).toBe(
      before.cardInstances[core]!.counters!.bit! - 1,
    );
    expect(s.cardInstances[source]!.maintenance).toBe(true);
    expect(s.runner.rig.programs).toContain(target);
    assertReplay(before, s);
  });
  it("can protect itself, pay exactly one credit and become overloaded", () => {
    const f = fixture();
    const source = f.installed[712]![0]!;
    const before = structuredClone(f.state);
    const threatened = threaten(encounter(f), source);
    const after = protect(threatened, source, source);
    expect(after.runner.rig.programs).toContain(source);
    expect(after.cardInstances[source]!.maintenance).toBe(true);
    expect(after.runner.credits).toBe(threatened.runner.credits - 1);
    assertReplay(before, after);
  });
  it.each(["unaffordable", "overloaded", "decline"] as const)(
    "resolves the %s boundary without protection or partial payment",
    (mode) => {
      const f = fixture(),
        source = f.installed[712]![0]!,
        target = f.installed[224]![0]!;
      if (mode === "unaffordable") f.state.runner.credits = 0;
      if (mode === "overloaded")
        f.state.cardInstances[source]!.maintenance = true;
      const before = structuredClone(f.state);
      let s = threaten(encounter(f), target);
      if (mode === "decline") s = choose(s, "pass");
      expect(s.runner.heap).toContain(target);
      if (mode !== "overloaded")
        expect(s.cardInstances[source]!.maintenance).toBeUndefined();
      assertReplay(before, s);
    },
  );
  it("rejects stale and unoffered targets atomically and round-trips the open target window", () => {
    const f = fixture(),
      source = f.installed[712]![0]!,
      target = f.installed[224]![0]!;
    let s = threaten(encounter(f), target);
    s = choose(
      s,
      s.pendingChoice!.options.find(
        (o) => o.metadata?.sourceCardInstanceId === source,
      )!.id,
    );
    const before = structuredClone(s),
      action = offer(s, "runner", "resolve_choice");
    for (const [version, id] of [
      [s.stateVersion - 1, target],
      [s.stateVersion, source],
    ] as const) {
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: version,
          selectedChoices: {
            choiceId: s.pendingChoice!.choiceId,
            selectedOptionIds: [id],
          },
        }).ok,
      ).toBe(false);
      expect(hashState(s)).toBe(hashState(before));
    }
    const after = choose(JSON.parse(JSON.stringify(s)), target);
    expect(after.runner.rig.programs).toContain(target);
    assertReplay(before, after);
  });
});
