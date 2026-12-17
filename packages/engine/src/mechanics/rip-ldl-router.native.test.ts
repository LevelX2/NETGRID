import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  ldlFixture,
  ldlRouter,
} from "../../../../tests/cards/ldl-router/fixture";
import { finishQuotaTurn } from "../../../../tests/cards/net-psychosis/fixture";

type State = ReturnType<typeof ldlFixture>["state"];
const ldl = (s: State, id: string) => s.cardInstances[id]!.counters?.ldl ?? 0;
const start = (s: State) =>
  apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
const cash = (s: State, id: string) =>
  apply(
    s,
    "corp",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === id &&
      a.payload?.cardImplementationSourceCounterType === "ldl",
  );
const receipt = (s: State) =>
  s.eventLog
    .at(-1)
    ?.publicPayload.resolvedEffects?.filter(
      (e) => e.kind === "counter_change" && e.counterType === "ldl",
    ) ?? [];
function replay(s: State, end: State) {
  expect(
    replayEvents(s, end.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(end));
}

it("counts each actually started run once for each rezzed copy on other forts, even when Net Matrix ends it", () => {
  const f = ldlFixture({ copies: 2, rezzed: true, corpCredits: 0 });
  let s = f.state;
  for (let i = 1; i <= 2; i++) {
    s = start(s);
    expect(s.pendingChoice?.source).toBe("runner_run_start.scored_tag_toll");
    expect(receipt(s)).toHaveLength(2);
    for (const id of f.ids) expect(ldl(s, id)).toBe(i);
    s = applyChoice(s, "runner", "end");
    expect(s.run).toBeUndefined();
    for (const id of f.ids) expect(ldl(s, id)).toBe(i);
  }
  const ready = apply(
    finishQuotaTurn(s, "runner"),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const paid = cash(cash(ready, f.ids[0]!), f.ids[0]!);
  expect(ldl(paid, f.ids[0]!)).toBe(0);
  expect(ldl(paid, f.ids[1]!)).toBe(2);
  expect(paid.corp.credits).toBe(2);
  expect(paid.corp.clicks).toBe(ready.corp.clicks);
  replay(f.state, paid);
});

it("offers a private legal rez before tolls and accrues from that same run after real payment", () => {
  const f = ldlFixture();
  const [id] = f.ids;
  const offered = start(f.state);
  const viaCorp = getPlayerView(offered, "corp").pendingChoice!;
  expect(viaCorp).toMatchObject({
    source: "corp.run_start_counter_rez",
    sourceCardDefinitionId: ldlRouter,
    visibility: "private_to_side",
  });
  expect(
    viaCorp.options.find((o) => o.value === "rez")?.metadata,
  ).toMatchObject({ creditCost: 1 });
  const viaRunner = getPlayerView(offered, "runner");
  expect(viaRunner.pendingChoice).toBeUndefined();
  expect(JSON.stringify(viaRunner.publicEvents)).not.toContain(id);
  expect(JSON.stringify(viaRunner.publicEvents)).not.toContain("LDL Router");
  const paying = applyChoice(offered, "corp", "rez");
  expect(paying.cardInstances[id!]!.rezzed).toBe(true);
  expect(paying.corp.credits).toBe(0);
  expect(ldl(paying, id!)).toBe(1);
  expect(receipt(paying)).toHaveLength(1);
  expect(paying.pendingChoice?.source).toBe("runner_run_start.scored_tag_toll");
  const paidEnd = applyChoice(paying, "runner", "end");
  expect(ldl(paidEnd, id!)).toBe(1);
  const refused = applyChoice(offered, "corp", "pass");
  expect(ldl(refused, id!)).toBe(0);
  expect(refused.corp.credits).toBe(1);
  expect(refused.cardInstances[id!]!.rezzed).toBe(false);
  expect(
    JSON.stringify(getPlayerView(refused, "runner").publicEvents),
  ).not.toContain(id);
  const stale = applyAction(paying, {
    matchId: paying.matchId,
    side: "corp",
    actionId: getLegalActions(offered, "corp")[0]!.actionId,
    clientKnownStateVersion: offered.stateVersion,
    idempotencyKey: "ldl-stale-start-rez",
    selectedChoices: { choiceId: viaCorp.choiceId, selectedOptionIds: ["rez"] },
  });
  expect(stale.ok).toBe(false);
  replay(f.state, paidEnd);
  replay(f.state, refused);
});

it("re-reads actual credits between copies and never self-funds the next rez from an uncashed marker", () => {
  const f = ldlFixture({ copies: 2 });
  const opened = start(f.state);
  const disjoint = applyChoice(opened, "corp", "pass");
  expect(disjoint.pendingChoice?.sourceCardInstanceId).toBe(f.ids[1]);
  const rezSecond = applyChoice(disjoint, "corp", "rez");
  expect(ldl(rezSecond, f.ids[0]!)).toBe(0);
  expect(ldl(rezSecond, f.ids[1]!)).toBe(1);
  const rezFirst = applyChoice(opened, "corp", "rez");
  expect(rezFirst.pendingChoice?.source).toBe(
    "runner_run_start.scored_tag_toll",
  );
  expect(ldl(rezFirst, f.ids[0]!)).toBe(1);
  expect(ldl(rezFirst, f.ids[1]!)).toBe(0);
  const noCredits = ldlFixture({ corpCredits: 0 });
  const unaffordable = start(noCredits.state);
  expect(unaffordable.pendingChoice?.source).toBe(
    "runner_run_start.scored_tag_toll",
  );
  expect(ldl(unaffordable, noCredits.ids[0]!)).toBe(0);
  replay(f.state, rezSecond);
  replay(f.state, rezFirst);
});

it("normal Corp rez pays one and adds nothing until an actual run starts", () => {
  const f = ldlFixture({ scored: false });
  const [id] = f.ids;
  const corp = apply(
    finishQuotaTurn(f.state, "runner"),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const normal = apply(
    corp,
    "corp",
    (a) => a.type === "rez_card" && a.source === id,
  );
  expect(normal.corp.credits).toBe(0);
  expect(ldl(normal, id!)).toBe(0);
  const runner = finishQuotaTurn(normal, "corp");
  const begun = start(runner);
  expect(ldl(begun, id!)).toBe(1);
  expect(begun.pendingChoice?.source).not.toBe("corp.run_start_counter_rez");
  expect(receipt(begun)).toHaveLength(1);
  replay(corp, begun);
});
