import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  assertReplay,
  choose,
  offer,
  play,
  rezzing,
  swapped,
  topDown,
} from "./fixture";
it("swaps different Fort slots without revealing their hidden ICE, and can decline both rezzes", () => {
  const f = swapped();
  expect(f.opened.corp.clicks).toBe(f.s.corp.clicks - 1);
  expect(f.after.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([f.b]);
  expect(f.after.corp.servers.find((s) => s.id === "rd")?.ice).toEqual([f.a]);
  expect(f.after.cardInstances[f.a]?.zone).toMatchObject({ serverId: "rd" });
  expect(f.after.cardInstances[f.b!]?.zone).toMatchObject({ serverId: "hq" });
  const view = getPlayerView(f.after, "runner");
  expect(
    view.servers.find((s) => s.id === "hq")?.ice[0]?.definitionId,
  ).toBeUndefined();
  expect(
    view.servers.find((s) => s.id === "rd")?.ice[0]?.definitionId,
  ).toBeUndefined();
  expect(view.pendingChoice?.options ?? []).toHaveLength(0);
  const done = choose(f.after, ["done"]);
  expect(done.corp.credits).toBe(f.s.corp.credits);
  expect(done.pendingChoice).toBeUndefined();
  assertReplay(f.s, done);
});
it("can rez one or both using quotes in the selected order, which read the remaining credits", () => {
  const f = swapped();
  const one = rezzing(f.after, f.b!);
  expect(one.corp.credits).toBe(f.s.corp.credits - 4);
  expect(one.cardInstances[f.b!]?.rezzed).toBe(true);
  expect(one.cardInstances[f.a]?.rezzed).toBe(false);
  const onlyOne = choose(one, ["done"]);
  expect(onlyOne.pendingChoice).toBeUndefined();
  const two = rezzing(one, f.a);
  expect(two.corp.credits).toBe(f.s.corp.credits - 5);
  expect(two.cardInstances[f.a]?.rezzed).toBe(true);
  expect(two.pendingChoice).toBeUndefined();
  assertReplay(f.s, onlyOne);
  assertReplay(f.s, two);
  const budget = topDown({ credits: 4 });
  const started = choose(play(budget.s, budget.operation), [
    budget.a,
    budget.b!,
  ]);
  const first = rezzing(started, budget.a);
  expect(first.corp.credits).toBe(3);
  expect(first.pendingChoice).toBeUndefined();
  expect(first.cardInstances[budget.b!]?.rezzed).toBe(false);
});
it("permits same-Fort slot exchange but never duplicates or a one-ICE play", () => {
  const f = topDown({ sameFort: true });
  const opened = play(f.s, f.operation);
  const action = offer(opened, "corp", (a) => a.type === "resolve_choice");
  const invalid = applyAction(opened, {
    matchId: opened.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: opened.stateVersion,
    selectedChoices: {
      choiceId: opened.pendingChoice!.choiceId,
      selectedOptionIds: [f.a, f.a],
    },
  });
  expect(invalid.ok).toBe(false);
  const finished = choose(opened, [f.a, f.b!]);
  expect(finished.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([
    f.b,
    f.a,
  ]);
  const one = topDown({ one: true });
  expect(
    getLegalActions(one.s, "corp").some(
      (a) => a.type === "play_operation" && a.source === one.operation,
    ),
  ).toBe(false);
  assertReplay(f.s, finished);
});
it("rezzes a swapped ICE with a variable price for exactly its offered cost", () => {
  const f = topDown({ credits: 3 });
  const variable = addRezzedCorpIceForTest(f.s, 1019, "archives", "deus");
  Object.assign(f.s.cardInstances[variable]!, { rezzed: false, faceup: false });
  const offered = choose(play(f.s, f.operation), [f.a, variable]);
  const options = offered.pendingChoice!.options.filter(
    (o) => o.metadata?.targetCardInstanceId === variable,
  );
  expect(options.map((o) => o.metadata?.creditCost)).toEqual([2, 3]);
  for (const [index, cost] of [2, 3].entries()) {
    const done = choose(offered, [options[index]!.id]);
    expect(done.corp.credits).toBe(3 - cost);
    expect(done.cardInstances[variable]).toMatchObject({
      rezzed: true,
      counters: { deus: cost },
    });
    assertReplay(f.s, done);
  }
});
