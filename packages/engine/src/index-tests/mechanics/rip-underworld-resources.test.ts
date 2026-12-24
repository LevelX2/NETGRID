import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { technologySellOff } from "../../../../../tests/cards/technology-sell-off/fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  underworldFixture,
  underworldResources,
} from "../../../../../tests/cards/underworld-resources/fixture";

it("offers an exact open Unique target and separate same-title Heap options, never the hidden or ordinary rig resource", () => {
  const f = underworldFixture();
  const legal = getLegalActions(f.state, "corp").filter(
    (a) => a.source === f.op && a.type === "play_operation",
  );
  expect(
    legal.map((a) => [
      a.payload?.runnerPublicZoneMode,
      a.payload?.targetCardId,
    ]),
  ).toEqual([
    ["trash_resource", f.unique],
    ["remove_heap", f.heap],
    ["remove_heap", f.otherHeap],
  ]);
  expect(new Set(legal.map((a) => a.actionId)).size).toBe(3);
  expect(
    getLegalActions(underworldFixture({ credits: 3 }).state, "corp").every(
      (a) => a.payload?.runnerPublicZoneMode === undefined,
    ),
  ).toBe(true);
  expect(
    getLegalActions(underworldFixture({ targets: false }).state, "corp").every(
      (a) => a.payload?.runnerPublicZoneMode === undefined,
    ),
  ).toBe(true);
  const next = apply(f.state, "corp", (a) => a.type === "gain_credit");
  expect(
    applyAction(next, {
      matchId: next.matchId,
      side: "corp",
      actionId: legal[0]!.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      idempotencyKey: "underworld-old",
    }).ok,
  ).toBe(false);
});
it.each(["trash_resource", "remove_heap"] as const)(
  "resolves only %s, spending exactly the printed operation cost and gaining two bad publicity",
  (mode) => {
    const f = underworldFixture();
    const s = apply(
      f.state,
      "corp",
      (a) =>
        a.source === f.op &&
        a.payload?.runnerPublicZoneMode === mode &&
        a.payload?.targetCardId ===
          (mode === "trash_resource" ? f.unique : f.heap),
    );
    expect(s.corp.credits).toBe(2);
    expect(s.corp.badPublicity).toBe(2);
    expect(s.runner.rig.resources.includes(f.unique!)).toBe(
      mode === "remove_heap",
    );
    expect(s.runner.heap.includes(f.heap!)).toBe(mode === "trash_resource");
    expect(s.runner.heap).toContain(f.otherHeap);
    expect(s.runner.rig.resources).toContain(f.hidden);
    expect(s.specialZones?.removedFromGame.includes(f.heap!)).toBe(
      mode === "remove_heap",
    );
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(s, side).publicEvents.at(-1);
      expect(event?.publicPayload).toMatchObject({
        sourceDefinitionId: underworldResources,
        runnerPublicZoneResult: mode === "remove_heap" ? "removed" : "trashed",
        runnerPublicZoneBadPublicity: 2,
      });
      expect(JSON.stringify(event)).not.toContain(f.hidden);
    }
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);
it("waits for the real protection window before applying bad publicity, even if the resource is protected", () => {
  const f = underworldFixture({ prevention: true });
  const pending = apply(
    f.state,
    "corp",
    (a) =>
      a.source === f.op && a.payload?.runnerPublicZoneMode === "trash_resource",
  );
  expect(pending.eventModificationWindow).toBeDefined();
  expect(pending.corp.badPublicity).toBe(0);
  const first = pending.eventModificationWindow!.candidates[0]!.candidateId;
  const protect = applyChoice(pending, "runner", first);
  const target = protect.pendingChoice!.options.find((o) => o.id === f.unique)!;
  const s = applyChoice(protect, "runner", target.id);
  expect(s.corp.badPublicity).toBe(2);
  expect(s.runner.rig.resources).toContain(f.unique);
});
it("uses Technology Sell-Off to fund Underworld Resources while leaving the sacrificed R&D cards facedown", () => {
  const f = underworldFixture({ credits: 1 });
  const sale = addCorpCardToHqForTest(
    f.state,
    technologySellOff,
    "underworld-funding",
  );
  const funded = apply(
    f.state,
    "corp",
    (a) => a.source === sale && a.payload?.operationRdTrashAmount === 3,
  );
  expect(funded.corp.credits).toBe(6);
  const resolution = apply(
    funded,
    "corp",
    (a) =>
      a.source === f.op && a.payload?.runnerPublicZoneMode === "trash_resource",
  );
  expect(resolution.corp.credits).toBe(2);
  expect(resolution.corp.badPublicity).toBe(2);
  expect(resolution.runner.heap).toContain(f.unique);
  for (const id of f.state.corp.rd.slice(0, 3))
    expect(resolution.cardInstances[id]?.faceup).toBe(false);
});
