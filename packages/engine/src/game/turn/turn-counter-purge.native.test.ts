import { expect, it } from "vitest";
import { getLegalActions, hashState, replayEvents } from "../../index";
import { apply, onrV1Game } from "../../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";

it("purges actual public card virus counters from a legal Corp turn and preserves unrelated counters and replay", () => {
  const state = apply(
    onrV1Game("u06-native-turn-purge"),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  const mixed = addRezzedCorpIceForTest(state, 435, "hq", "u06-mixed");
  const last = addRezzedCorpIceForTest(state, 435, "rd", "u06-last");
  // Controlled, already-established public counters, not a reconstruction of
  // the effects that placed them.
  state.cardInstances[mixed]!.counters = { pattel: 2, power: 1 };
  state.cardInstances[last]!.counters = { pattel: 1 };
  expect(
    getLegalActions(state, "corp").some(
      (action) => action.type === "purge_virus_counters",
    ),
  ).toBe(true);
  const eventOffset = state.eventLog.length;
  const before = state.corp.clicks;
  const result = apply(
    state,
    "corp",
    (action) => action.type === "purge_virus_counters",
  );
  expect(result.corp.clicks).toBe(before - 3);
  expect(result.cardInstances[mixed]?.counters).toEqual({ power: 1 });
  expect(result.cardInstances[last]?.counters).toBeUndefined();
  const events = result.eventLog.slice(eventOffset);
  expect(
    events.some((event) => event.publicPayload.purgedVirusCounters === 3),
  ).toBe(true);
  const replay = replayEvents(state, events);
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(result));
});
