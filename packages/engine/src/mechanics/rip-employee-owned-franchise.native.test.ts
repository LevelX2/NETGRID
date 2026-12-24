import { removeFromAllZones } from "../game/state/zone-mutation";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  finishTurn,
  franchisePosition,
} from "../../../../tests/cards/employee-owned-franchise/fixture";

describe("RIP-C004 Employee-Owned Franchise", () => {
  it("funds six at score and may spend exactly one only before the mandatory draw", () => {
    const f = franchisePosition();
    expect(f.scored.corp.scoreArea).toContain(f.id);
    expect(f.scored.cardInstances[f.id]?.zone).toEqual({ side: "corp", zone: "scoreArea" });
    expect(f.scored.cardInstances[f.id]?.counters?.franchise).toBe(6);
    expect(
      getLegalActions(f.scored, "corp").some(
        (a) => a.type === "resolve_choice",
      ),
    ).toBe(false);
    expect(f.offered.pendingChoice).toMatchObject({
      side: "corp",
      presentationKey: "franchise_mandatory_draw",
      corpStartDrawQuote: {
        franchiseCounters: 6,
        committedDrawCount: 0,
        additionalDrawCount: 1,
      },
    });
    const legal = getLegalActions(f.offered, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(legal.costs).toEqual([]);
    expect(
      getPlayerView(f.offered, "corp").pendingChoice?.options.map((o) => o.id),
    ).toEqual(["draw", "skip"]);
    expect(getPlayerView(f.offered, "runner").pendingChoice).toBeUndefined();
    expect(getLegalActions(f.offered, "runner")).toEqual([]);
    const skip = applyChoice(f.offered, "corp", "skip");
    expect(skip.phase).toBe("corp_action_phase");
    expect(skip.corp.rd).toEqual(f.offered.corp.rd);
    expect(skip.corp.hq).toEqual(f.offered.corp.hq);
    expect(skip.cardInstances[f.id]?.counters?.franchise).toBe(5);
    expect(skip.corp.clicks).toBe(f.offered.corp.clicks);
    expect(
      replayEvents(
        f.beforeStart,
        skip.eventLog.slice(f.beforeStart.eventLog.length),
      ).actualFinalStateHash,
    ).toBe(hashState(skip));
    expect(validateGameState(skip)).toEqual({ ok: true, errors: [] });
    const stale = applyAction(skip, {
      matchId: skip.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: f.offered.stateVersion,
      idempotencyKey: "franchise-stale",
    });
    expect(stale.ok).toBe(false);
    const normal = apply(
      applyChoice(f.offered, "corp", "draw"),
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    expect(normal.corp.rd.length).toBe(f.offered.corp.rd.length - 1);
    const drawn = f.offered.corp.rd.filter((id) => !normal.corp.rd.includes(id));
    expect(drawn).toHaveLength(1);
    expect(normal.corp.hq.filter((id) => !f.offered.corp.hq.includes(id))).toEqual(drawn);
    expect(normal.cardInstances[drawn[0]!]?.zone).toEqual({ side: "corp", zone: "hq" });
    expect(normal.cardInstances[f.id]?.counters?.franchise).toBe(6);
  });
  it("preserves the independent optional extra draw from Employee Empowerment", () => {
    const f = franchisePosition({ optionalExtra: true });
    const order = applyChoice(f.offered, "corp", `source_${f.id}`);
    const afterSkip = applyChoice(order, "corp", "skip");
    expect(afterSkip.pendingChoice?.corpStartDrawQuote).toMatchObject({
      additionalDrawCount: 1,
      committedDrawCount: 0,
      mandatoryDrawCount: 0,
    });
    const afterExtra = applyChoice(afterSkip, "corp", "draw");
    const after = apply(afterExtra, "corp", (a) => a.type === "mandatory_draw");
    expect(after.corp.rd).toHaveLength(f.offered.corp.rd.length - 1);
    expect(after.cardInstances[f.id]?.counters?.franchise).toBe(5);
    expect(after.phase).toBe("corp_action_phase");
  });
  it("exhausts the six counters without offering an extra start use on the seventh turn", () => {
    const f = franchisePosition();
    let state = f.offered;
    for (let i = 6; i > 0; i--) {
      expect(state.pendingChoice?.corpStartDrawQuote?.franchiseCounters).toBe(
        i,
      );
      state = applyChoice(state, "corp", "skip");
      expect(state.corp.rd).toEqual(f.offered.corp.rd);
      expect(state.cardInstances[f.id]?.counters?.franchise ?? 0).toBe(i - 1);
      state = finishTurn(finishTurn(state));
    }
    expect(state.cardInstances[f.id]?.counters?.franchise ?? 0).toBe(0);
    expect(state.pendingChoice).toBeUndefined();
    expect(getLegalActions(state, "corp").map((a) => a.type)).toEqual([
      "mandatory_draw",
    ]);
  });

  it("binds the choice to one scored copy and never pays twice for one base draw", () => {
    const f = franchisePosition();
    const state = f.beforeStart;
    const second = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 1104 && c.instanceId !== f.id,
    )!;
    removeFromAllZones(state, second.instanceId);
    state.corp.scoreArea.push(second.instanceId);
    state.cardInstances[second.instanceId] = {
      ...second,
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "scoreArea" },
      counters: { franchise: 6 },
    };
    const start = finishTurn(state);
    expect(start.pendingChoice?.options.map((o) => o.value)).toEqual(
      expect.arrayContaining([f.id, second.instanceId]),
    );
    const choice = applyChoice(start, "corp", `source_${second.instanceId}`);
    const finish = applyChoice(choice, "corp", "skip");
    expect(finish.pendingChoice).toBeUndefined();
    expect(finish.cardInstances[f.id]!.counters?.franchise).toBe(6);
    expect(finish.cardInstances[second.instanceId]!.counters?.franchise).toBe(
      5,
    );
    expect(finish.phase).toBe("corp_action_phase");
  });
});
