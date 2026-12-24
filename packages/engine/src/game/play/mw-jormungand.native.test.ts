import { expect, it } from "vitest";
import {
  jormungandFixture,
  simultaneousConvoyFixture,
} from "../../test-fixtures/mw-jormungand-fixture";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";

it("binds two public convoy sources to their actual forts and keeps the inner ICE private", () => {
  let { start, state, jorm, inner, other } = simultaneousConvoyFixture();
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
  const sourceChoice = choices.options.find((option) => option.value === jorm)!;
  expect(sourceChoice).toBeDefined();
  state = applyChoice(state, "corp", sourceChoice.id);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(jorm);
  state = applyChoice(state, "corp", "decline");
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(other);
  state = applyChoice(state, "corp", "decline");
  assertCorpDiscardReplay(start, state);
});

it("moves Jormungand and only the nearest inner ICE, preserves rez, and repairs all strain", () => {
  let { state, start, jorm, inner } = jormungandFixture();
  expect(state.pendingChoice?.source).toBe("corp.start_ice_convoy");
  const pair = state.pendingChoice!.options.find((option) => option.id === "convoy_hq_pair")!;
  expect(pair).toBeDefined();
  const before = state.corp.credits;
  state = applyChoice(state, "corp", pair.id);
  expect(state.corp.credits).toBe(before);
  expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toEqual([
    inner,
    jorm,
  ]);
  expect(state.corp.servers.find(({ id }) => id === "rd")!.ice).toEqual([]);
  expect(state.cardInstances[jorm]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "hq" });
  expect(state.cardInstances[inner]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "hq" });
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
