import { expect, it } from "vitest";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import { jormungandFixture } from "../../test-fixtures/mw-jormungand-fixture";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";

it("binds two public convoy sources to their actual forts and keeps the inner ICE private", () => {
  const { start, jorm, inner } = jormungandFixture();
  start.cardInstances[jorm]!.rezzed = true;
  start.cardInstances[jorm]!.faceup = true;
  const other = addRezzedCorpIceForTest(start, 1316, "hq", "second-convoy");
  let state = apply(start, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase")
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  const choices = state.pendingChoice!;
  expect(choices.source).toMatch(/^corp_start.order:/);
  expect(choices.options.map((o) => o.value).sort()).toEqual(
    [jorm, other].sort(),
  );
  const payload = state.eventLog.at(-1)!.publicPayload;
  expect(payload).toMatchObject({
    corpStartOrderSourceDefinitionIds: "1316,1316",
    corpStartOrderSourceLocations: choices.options
      .map((o) => (o.value === jorm ? "rd" : "hq"))
      .join(","),
  });
  expect(JSON.stringify(payload)).not.toContain(inner);
  state = applyChoice(state, "corp", "source_" + jorm);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(jorm);
  state = applyChoice(state, "corp", "decline");
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(other);
  state = applyChoice(state, "corp", "decline");
  assertCorpDiscardReplay(start, state);
});

it("moves Jormungand and only the nearest inner ICE, preserves rez, and repairs all strain", () => {
  let { state, start, jorm, inner } = jormungandFixture();
  expect(state.pendingChoice?.source).toBe("corp.start_ice_convoy");
  state = applyChoice(state, "corp", "convoy_hq_pair");
  expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toEqual([
    inner,
    jorm,
  ]);
  expect(state.cardInstances[jorm]?.rezzed).toBe(true);
  expect(state.cardInstances[inner]?.rezzed).toBe(false);
  expect(state.cardInstances[jorm]?.counters?.strain).toBe(4);
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const credits = state.corp.credits,
    clicks = state.corp.clicks;
  state = apply(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === jorm,
  );
  expect(state.corp.credits).toBe(credits - 3);
  expect(state.corp.clicks).toBe(clicks - 1);
  expect(state.cardInstances[jorm]?.counters?.strain ?? 0).toBe(0);
  assertCorpDiscardReplay(start, state);
});
