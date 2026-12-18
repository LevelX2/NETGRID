import { expect, it } from "vitest";
import { getPlayerView } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { rebuildNetFixture } from "../../test-fixtures/mw-rebuild-net-fixture";

it("moves ICE to any legal position without reinstalling, preserves rez, removes all wear, and uses canonical six-credit rez discount", () => {
  const f = rebuildNetFixture();
  const start = f.state;
  let state = apply(
    start,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  expect(start.corp.credits - state.corp.credits).toBe(8);
  expect(start.corp.clicks - state.corp.clicks).toBe(1);
  expect(
    getPlayerView(state, "runner").pendingChoice?.options ?? [],
  ).toHaveLength(0);
  state = applyChoices(state, "corp", [
    `card_${f.tribunal}`,
    `card_${f.mobius}`,
  ]);
  state = applyChoice(state, "corp", "place_rd_0");
  expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toEqual([
    f.tribunal,
  ]);
  state = applyChoice(state, "corp", "place_rd_0");
  expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toEqual([]);
  expect(state.corp.servers.find(({ id }) => id === "rd")!.ice).toEqual([
    f.mobius,
    f.tribunal,
  ]);
  expect(state.cardInstances[f.mobius]!.rezzed).toBe(false);
  expect(state.cardInstances[f.tribunal]!.rezzed).toBe(true);
  expect(state.cardInstances[f.mobius]!.counters?.strain ?? 0).toBe(0);
  expect(state.cardInstances[f.tribunal]!.counters?.strain ?? 0).toBe(0);
  expect(state.pendingChoice?.options.map((o) => o.id)).toEqual([
    "decline",
    `rez_${f.mobius}_0`,
  ]);
  state = applyChoice(state, "corp", `rez_${f.mobius}_0`);
  expect(state.cardInstances[f.mobius]!.rezzed).toBe(true);
  expect(state.pendingCorpIceRedistribution).toBeUndefined();
  expect(start.corp.credits - state.corp.credits).toBe(8 + 3);
  assertCorpDiscardReplay(start, state);
});

it("allows a zero-target operation without modifying any matching installed card", () => {
  const f = rebuildNetFixture();
  let state = apply(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  state = applyChoices(state, "corp", []);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingCorpIceRedistribution).toBeUndefined();
  expect(state.cardInstances[f.mobius]!.counters?.strain).toBe(2);
  expect(state.cardInstances[f.tribunal]!.counters?.strain).toBe(2);
});
