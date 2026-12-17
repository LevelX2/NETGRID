import { describe, expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import { apply, approach, assertReplay, offer, taxFixture } from "./fixture";

describe("CM-C009 Interleaved Data Integrity", () => {
  it("adds one for every rezzed source, includes itself and nodes outside its fort, never upgrades", () => {
    const f = taxFixture(2, true);
    expect(f.ids).toHaveLength(2);
    expect(f.quote(f.ids[0]!).totalCost).toBe(2);
    expect(f.quote(f.asset).totalCost).toBe(2);
    expect(f.quote(f.upgrade).totalCost).toBe(2);
    expect(f.quote(f.upgrade).modifiers).toHaveLength(0);
    const hidden = taxFixture(2, false);
    expect(hidden.quote(hidden.asset).modifiers).toHaveLength(0);
  });

  it("stacks with Mother Hen only on Mother Hen's eligible fort and hides all unrezzed sources", () => {
    const f = taxFixture(2, true, true);
    expect(f.quote(f.asset).modifiers.map((m) => m.sourceDefinitionId)).toEqual(
      [1009, 1009],
    );
    expect(f.quote(f.hen!).modifiers.map((m) => m.sourceDefinitionId)).toEqual([
      1015,
    ]);
    const d = f.s.cardInstances[f.asset]!;
    f.s.corp.rd.splice(f.s.corp.rd.indexOf(f.asset), 1);
    f.s.corp.hq.push(f.asset);
    d.zone = { side: "corp", zone: "hq" };
    expect(f.quote(f.asset).totalCost).toBe(4);
    expect(
      f
        .quote(f.asset)
        .modifiers.map((m) => m.sourceDefinitionId)
        .sort(),
    ).toEqual([1009, 1009, 1015]);
  });

  it("requires exactly two credits to trash a rezzed copy and immediately loses its own modifier", () => {
    const low = approach(taxFixture(2, true), "own", 1);
    expect(
      getLegalActions(low.s, "runner").some(
        (a) => a.type === "trash_accessed_card",
      ),
    ).toBe(false);
    const f = approach(taxFixture(2, true), "own", 2);
    const trash = offer(f.s, "runner", (a) => a.type === "trash_accessed_card");
    const result = apply(f.s, trash);
    expect(result.runner.credits).toBe(0);
    expect(result.corp.archives).toContain(f.source);
    expect(result.run?.trashCostModifierSnapshots ?? []).toHaveLength(0);
    assertReplay(f.s, result);
  });

  it("adds to a real R&D access and leaves the decline alternative free", () => {
    const f = approach(taxFixture(2, true), "deck", 2);
    const paid = apply(
      f.s,
      offer(f.s, "runner", (a) => a.type === "trash_accessed_card"),
    );
    const declined = apply(
      f.s,
      offer(f.s, "runner", (a) => a.type === "decline_trash"),
    );
    expect(paid.runner.credits).toBe(0);
    expect(paid.corp.archives).toContain(f.source);
    expect(declined.runner.credits).toBe(2);
    expect(declined.corp.rd).toContain(f.source);
    assertReplay(f.s, paid);
    assertReplay(f.s, declined);
  });
});
