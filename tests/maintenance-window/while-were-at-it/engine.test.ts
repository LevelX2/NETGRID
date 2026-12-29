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
import { putCorpIceCopyOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, operations, apply } from "./fixture";

describe("While We're at It", () => {
  it.each([1, 2])(
    "pays one action, restores %s installations without drawing, with deterministic replay",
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
      const privateTop = f.state.corp.rd[0]!;
      const after = apply(f.state, action);
      expect(after.corp.credits).toBe(f.state.corp.credits - price);
      expect(after.corp.clicks).toBe(f.state.corp.clicks - 1);
      expect([...after.corp.hq].sort()).toEqual(
        f.state.corp.hq.filter((id) => id !== f.source).sort(),
      );
      expect(after.corp.rd).toEqual(f.state.corp.rd);
      expect(after.pendingCorpDraw).toBeUndefined();
      expect(Boolean(after.pendingChoice)).toBe(count === 2);
      expect(after.corp.archives).toContain(f.source);
      expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
      expect(after.cardInstances[f.first]!.counters).toEqual(
        f.state.cardInstances[f.first]!.counters,
      );
      expect(after.cardInstances[f.second]!.maintenance).toBe(
        count === 2 ? undefined : true,
      );
      expect(after.cardInstances[f.second]!.rezzed).toBe(false);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(after, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          repairedCardCount: count,
          paidRepairCredits: price,
        });
        const targets = JSON.parse(
          String(event.publicPayload.maintenanceRepairTargets),
        );
        expect(targets).toHaveLength(count);
        if (count === 2) expect(targets[1].definitionId).toBeUndefined();
        expect(JSON.stringify(event.publicPayload)).not.toContain(privateTop);
        expect(event.publicPayload.maintenanceRepairDrawnCards).toBeUndefined();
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
  it("does not lose on empty R&D or offer a follow-up when there are no strain targets", () => {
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
    expect(after.winner).toBeNull();
    expect(after.pendingChoice).toBeUndefined();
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

it.each([false, true])("binds a Corp-only cross-fort ICE offer, including decline=%s", (decline) => {
  const f = fixture(true);
  const target = putCorpIceCopyOnServer(f.state, "hq", 589);
  const instance = f.state.cardInstances[target]!;
  instance.rezzed = false;
  instance.faceup = false;
  instance.counters = { strain: 2 };
  const after = apply(f.state, operations(f).find((a) => a.payload?.maintenanceRepairSecondTargetId)!);
  const choice = getPlayerView(after, "corp").pendingChoice!;
  expect(choice.presentationKey).toBe("corp_maintenance_pair_strain_repair");
  expect(getPlayerView(after, "runner").pendingChoice).toBeUndefined();
  expect(after.pendingCorpDraw).toBeUndefined();
  expect(choice.options.map((o) => o.id)).toEqual(["decline", `repair:${target}`]);
  const action = getLegalActions(after, "corp").find((a) => a.type === "resolve_choice")!;
  const selected = { choiceId: choice.choiceId, selectedOptionIds: [decline ? "decline" : `repair:${target}`] };
  const before = hashState(after);
  const stale = applyAction(after, {
    matchId: after.matchId, side: "corp", actionId: action.actionId,
    clientKnownStateVersion: after.stateVersion - 1, selectedChoices: selected,
  });
  expect(stale.ok).toBe(false);
  expect(hashState(after)).toBe(before);
  const result = apply(after, action, selected);
  expect(result.pendingChoice).toBeUndefined();
  expect(result.cardInstances[target]!.counters?.strain).toBe(decline ? 2 : 1);
  expect(result.cardInstances[target]!.rezzed).toBe(false);
  expect(result.corp.credits).toBe(6);
  expect(result.corp.clicks).toBe(2);
  const publicEvent = getPlayerView(result, "runner").publicEvents.at(-1)!;
  expect(JSON.stringify(publicEvent)).not.toContain(String(target));
  expect(JSON.stringify(publicEvent)).not.toContain(instance.definitionId.toString());
  if (!decline) expect(publicEvent.publicPayload.resolvedEffects?.[0]?.counterMutation).toMatchObject({
    counterType: "strain", before: 2, after: 1,
  });
  const replay = replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result));
});
