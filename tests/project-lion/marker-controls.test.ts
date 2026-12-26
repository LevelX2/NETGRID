import { it, expect } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index";
import { apply } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { finishRun } from "../chrysalid-matrix/lobe-yank/fixture";
import {
  answer,
  kinds,
  markerFixture,
  markers,
  offers,
  start,
} from "./marker-fixture";

it.each(kinds)(
  "offers independent prevention and draw for one %s marker",
  (kind) => {
    const [, damage, type] = markers[kind];
    const initial = markerFixture({ kind, hand: damage, count: 1, hold: true });
    const window = start(initial);
    expect(window.pendingChoice?.source).toContain("prevent");
    expect(window.randomCounter).toBe(initial.randomCounter);
    const hit = answer(window, "pass");
    expect(hit.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(hit.runner.grip).toHaveLength(0);
    expect(hit.randomCounter - initial.randomCounter).toBe(damage);
    expect(hit.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageType: type,
      damageAmount: damage,
      cardsTrashed: damage,
    });
    expect(offers(hit)).toEqual(["resolve_choice"]);
    expect(getLegalActions(hit, "corp")).toEqual([]);
    const after = answer(hit, "draw");
    expect(after.runner.grip).toHaveLength(1);
    expect(after.winner).toBeNull();
    expect(
      replayEvents(initial, after.eventLog.slice(initial.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
  },
);
export function acquireYank() {
  const initial = markerFixture({
    kind: "yank",
    acquire: true,
    install: [351],
  });
  let s = start(initial);
  const count = () => s.cardInstances[s.runner.identity]!.counters?.yank ?? 0;
  expect(count()).toBe(0);
  for (const n of [1, 2]) {
    while (count() < n && s.stateVersion - initial.stateVersion < 20) {
      s = apply(s, s.activeSide, (a) =>
        ["access_card", "decline_rez", "continue_run"].includes(a.type),
      );
    }
    expect(count()).toBe(n);
    expect(s.cardInstances[s.run!.accessedCardId!]!.definitionId).toBe(1004);
    s = apply(s, "runner", (a) => a.type === "decline_trash");
  }
  s = finishRun(s);
  expect(count()).toBe(2);
  expect(s.runner.clicks).toBe(1);
  expect(s.runner.grip).toHaveLength(1);
  expect(
    replayEvents(initial, s.eventLog.slice(initial.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
  return s;
}
it("earns two Yank counters from two ordinary accesses before the last click", () => {
  const acquired = acquireYank();
  const first = start(acquired, "hq");
  expect(first.runner.coreDamage).toBe(1);
  expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
  const second = answer(first, "draw");
  expect(second.runner.coreDamage).toBe(2);
  expect(second.runner.grip).toHaveLength(0);
  const end = apply(finishRun(second), "runner", (a) => a.type === "end_turn");
  expect(end.cardInstances[end.runner.identity]!.counters?.yank ?? 0).toBe(0);
  expect(
    replayEvents(acquired, end.eventLog.slice(acquired.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(end));
});
