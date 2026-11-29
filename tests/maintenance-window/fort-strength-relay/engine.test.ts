import { describe, it, expect } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../../../packages/engine/src/game/payment";
import { payMaintenanceEntryCost } from "../../../packages/engine/src/mechanics/maintenance-state";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fortFixture,
  programIds,
  offered,
  apply,
  encounter,
  assertReplay,
} from "./fixture";

describe("current public program count and normal event-run rez prices", () => {
  it.each([0, 3, 4, 6])(
    "rezzes Millipede for six and derives strength from %s public programs",
    (n) => {
      const f = fortFixture(programIds.slice(0, n)),
        s = encounter(f);
      expect(s.corp.credits).toBe(24);
      for (const side of ["corp", "runner"] as const)
        expect(
          getPlayerView(s, side).run!.encounteredIce?.effectiveRunQuote
            ?.effectiveStrength,
        ).toBe(1 + Math.max(0, n - 3));
      assertReplay(f.before, s);
    },
  );
  it("counts face-up maintenance programs, excludes concealed programs, and offers the exact face-up trash targets", () => {
    const f = fortFixture([629, 630, 631, 664, 666, 660]);
    f.state.cardInstances[f.ids[0]!]!.faceup = false;
    payMaintenanceEntryCost(f.state, f.ids[5]!);
    const before = structuredClone(f.state);
    let s = encounter(f);
    expect(getPlayerView(s, "runner").run!.encounteredIce!.strength).toBe(3);
    s = apply(
      s,
      offered(s, "runner", (a) => a.type === "continue_run"),
    );
    expect(s.pendingChoice?.side).toBe("corp");
    const values = s.pendingChoice!.options.map((o) => o.value);
    expect(values).not.toContain(f.ids[0]);
    expect(values).toContain(f.ids[5]);
    expect(values.length).toBe(5);
    const option = s.pendingChoice!.options.find((o) => o.value === f.ids[4])!;
    const action = getLegalActions(s, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
      selectedChoices: {
        choiceId: s.pendingChoice!.choiceId,
        selectedOptionIds: [option.id],
      },
    });
    if (!result.ok) throw Error(result.error.message);
    s = result.state;
    expect(getPlayerView(s, "runner").run!.encounteredIce!.strength).toBe(2);
    assertReplay(before, s);
  });
  it("plays a normal one-action two-credit Flanking Run and counts other forts once, including maintenance ICE", () => {
    const f = fortFixture([]);
    putCorpIceOnServer(f.state, "rd", 491);
    putCorpIceOnServer(f.state, "rd", 659);
    putCorpIceOnServer(f.state, "archives", 491);
    for (const srv of f.state.corp.servers.filter((s) => s.id !== "hq"))
      for (const id of srv.ice) f.state.cardInstances[id]!.rezzed = true;
    const iris = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 659,
    )!;
    payMaintenanceEntryCost(f.state, iris.instanceId);
    const before = structuredClone(f.state);
    const a = offered(
      f.state,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === f.event &&
        a.payload?.serverId === "hq",
    );
    const s = apply(f.state, a);
    expect(s.runner.credits).toBe(28);
    expect(s.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(s.runner.heap).toContain(f.event);
    expect(s.run!.corpRezCostSurcharge).toMatchObject({
      kind: "per_other_fort_with_rezzed_ice",
      amountPerFort: 1,
      sourceDefinitionId: 673,
    });
    expect(
      offered(s, "corp", (a) => a.type === "rez_ice").costs[0]?.credits,
    ).toBe(8);
    expect(quoteCorpRezCost(s, f.ice).finalCredits).toBe(8);
    assertReplay(before, s);
  });
});
