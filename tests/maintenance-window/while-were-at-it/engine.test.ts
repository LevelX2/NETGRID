import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c37_while-were-at-it.card-spec";
import { quoteMaintenanceRepairTargets } from "../../../packages/engine/src/mechanics/maintenance-repair";
import { fixture, operations, apply } from "./fixture";

describe("While We're at It", () => {
  it.each([1, 2])(
    "pays one action, restores %s installations and draws exactly once, with deterministic replay",
    (count) => {
      const f = fixture();
      f.state.cardInstances[f.second]!.rezzed = false;
      f.state.cardInstances[f.second]!.faceup = false;
      f.state.cardInstances[f.first]!.counters = { strain: 2 };
      const actions = operations(f);
      expect(actions).toHaveLength(3);
      expect(new Set(actions.map((a) => a.actionId)).size).toBe(3);
      const action = actions.find(
        (a) =>
          a.payload?.targetCardId === f.first &&
          Boolean(a.payload?.maintenanceRepairSecondTargetId) === (count === 2),
      )!;
      expect(action).toBeDefined();
      const price = count * 2;
      expect(action.costs).toEqual([{ clicks: 1, credits: price }]);
      const drawn = f.state.corp.rd[0]!;
      const after = apply(f.state, action);
      expect(after.corp.credits).toBe(10 - price);
      expect(after.corp.clicks).toBe(2);
      expect(after.corp.hq).toEqual([drawn]);
      expect(after.corp.rd).toHaveLength(f.state.corp.rd.length - 1);
      expect(after.corp.archives).toContain(f.source);
      expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
      expect(after.cardInstances[f.first]!.counters).toEqual({ strain: 2 });
      expect(after.cardInstances[f.second]!.maintenance).toBe(
        count === 2 ? undefined : true,
      );
      expect(after.cardInstances[f.second]!.rezzed).toBe(false);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(after, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          repairedCardCount: count,
          paidRepairCredits: price,
          maintenanceRepairDrawnCards: 1,
          maintenanceRepairDrawPending: false,
        });
        const targets = JSON.parse(
          String(event.publicPayload.maintenanceRepairTargets),
        );
        expect(targets).toHaveLength(count);
        if (count === 2) expect(targets[1].definitionId).toBeUndefined();
        expect(JSON.stringify(event.publicPayload)).not.toContain(drawn);
      }
      const replay = replayEvents(
        f.state,
        after.eventLog.slice(f.state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
    },
  );
  it("only offers fully affordable distinct sets, and rejects stale targets atomically", () => {
    const f = fixture();
    f.state.corp.credits = 2;
    expect(operations(f)).toHaveLength(2);
    expect(
      operations(f).every((a) => !a.payload?.maintenanceRepairSecondTargetId),
    ).toBe(true);
    const action = operations(f)[0]!;
    delete f.state.cardInstances[String(action.payload!.targetCardId)]!
      .maintenance;
    const before = hashState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
    const repair = cardSpec.engine.abilities[0]!.effects[0]!;
    if (repair.kind !== "repair_maintained_cards")
      throw Error("missing effect");
    for (const ids of [
      [],
      [f.second, f.second],
      [f.first, f.second, f.source],
      [f.source],
      [f.state.runner.grip[0]!],
    ]) {
      expect(
        quoteMaintenanceRepairTargets(f.state, "corp", f.source, repair, ids),
      ).toBeUndefined();
    }
    delete f.state.cardInstances[f.second]!.maintenance;
    expect(operations(f)).toHaveLength(0);
  });
  it("uses normal empty-R&D loss after restoring targets, without adding a play condition", () => {
    const f = fixture();
    for (const id of f.state.corp.rd) {
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      f.state.corp.archives.push(id);
    }
    f.state.corp.rd = [];
    const after = apply(
      f.state,
      operations(f).find((a) => a.payload?.maintenanceRepairSecondTargetId)!,
    );
    expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
    expect(after.cardInstances[f.second]!.maintenance).toBeUndefined();
    expect(after.winner).toBe("runner");
  });
});

it("does not expose the private next draw through current repair quotes", () => {
  const f = fixture(true);
  const offers = operations(f);
  const [first, second] = f.state.corp.rd;
  if (!first || !second) throw Error("missing private draw pair");
  f.state.corp.rd[0] = second;
  f.state.corp.rd[1] = first;
  expect(operations(f)).toEqual(offers);
});
