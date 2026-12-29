import { expect, it } from "vitest";
import { cardSpec as station } from "../../../packages/cards/src/specs/maintenance-window/mw_c24_integrity-anchor.card-spec";
import { cardSpec as multicompile } from "../../../packages/cards/src/specs/chrysalid-matrix/cm_c035_outsourced-multicompile.card-spec";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  applyAction,
} from "../../../packages/engine/src/index";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  assertReplay,
  setupMulticompile,
  playMulticompile,
  selectCopy,
  choose,
  offer,
} from "./fixture";

it("installs and rezzes five identical copies after privately planning the whole chain, charging each new outer ICE", () => {
  const f = setupMulticompile(14, "exact", 6);
  const decoy = addCorpCardToHqForTest(f.state, 435, "unrelated-private");
  let next = playMulticompile(f.state, f.source);
  expect(next.corp.credits).toBe(10);
  expect(next.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(next.corp.archives).toContain(f.source);
  const costs: number[] = [];
  for (const target of f.copies.slice(0, 5)) {
    const row = next.pendingChoice?.options.find(
      (o) => o.value === target && o.metadata?.targetServerId === "hq",
    );
    costs.push(row!.metadata!.creditCost!);
    expect(JSON.stringify(getPlayerView(next, "runner"))).not.toContain(target);
    next = selectCopy(next, target, "hq");
    expect(next.corp.credits).toBe(10);
    expect(next.corp.hq).toContain(target);
    expect(next.cardInstances[target]!.rezzed).toBe(false);
  }
  expect(costs).toEqual([0, 1, 2, 3, 4]);
  expect(next.pendingChoice!.options.map((o) => o.id)).toEqual(["commit"]);
  const result = choose(next, "commit");
  expect(result.corp.credits).toBe(0);
  expect(result.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(
    f.copies.slice(0, 5),
  );
  expect(result.corp.hq).toEqual(expect.arrayContaining([decoy, f.copies[5]]));
  expect(
    f.copies.slice(0, 5).every((id) => result.cardInstances[id]!.rezzed),
  ).toBe(true);
  expect(JSON.stringify(getPlayerView(result, "runner"))).not.toContain(decoy);
  assertReplay(f.state, result);
});

it("rejects a fifth step one credit short in its exact fort, and does not spend the earlier provisional costs", () => {
  const f = setupMulticompile(13, "last-short");
  let state = playMulticompile(f.state, f.source);
  for (const target of f.copies.slice(0, 4))
    state = selectCopy(state, target, "hq");
  const last = f.copies[4]!;
  expect(state.corp.credits).toBe(9);
  expect(
    state.pendingChoice?.options.some(
      (o) => o.value === last && o.metadata?.targetServerId === "hq",
    ),
  ).toBe(false);
  expect(
    state.pendingChoice?.options.some(
      (o) => o.value === last && o.metadata?.targetServerId === "rd",
    ),
  ).toBe(true);
  const done = choose(state, "commit");
  expect(done.corp.credits).toBe(3);
  expect(done.corp.hq).toContain(last);
  expect(done.cardInstances[last]!.rezzed).toBe(false);
  assertReplay(f.state, done);
});

it("does not offer an empty or unaffordable operation, including the actual paid rez price", () => {
  const none = setupMulticompile(30, "empty", 0);
  const short = setupMulticompile(4, "cannot-rez", 1, 444);
  const exact = setupMulticompile(8, "rez-exact", 1, 444);
  for (const f of [none, short])
    expect(
      getLegalActions(f.state, "corp").some((a) => a.source === f.source),
    ).toBe(false);
  const open = playMulticompile(exact.state, exact.source);
  expect(
    open.pendingChoice?.options.find(
      (o) =>
        o.value === exact.copies[0] && o.metadata?.targetServerId === "hq",
    )?.metadata?.creditCost,
  ).toBe(4);
  const after = choose(selectCopy(open, exact.copies[0]!, "hq"), "commit");
  expect(after.corp.credits).toBe(0);
  expect(after.cardInstances[exact.copies[0]!]!.rezzed).toBe(true);
  assertReplay(exact.state, after);
});

it("rejects mixed-title, stale quote and reordered alternatives without state changes", () => {
  const f = setupMulticompile(8, "invalid", 1);
  const decoy = addCorpCardToHqForTest(f.state, 444, "other-title");
  const open = playMulticompile(f.state, f.source);
  const wrong = open.pendingChoice!.options.find((o) => o.value === decoy)!;
  const next = selectCopy(open, f.copies[0]!, "hq");
  expect(next.pendingChoice!.options.some((o) => o.value === decoy)).toBe(
    false,
  );
  const action = offer(next, "corp", (a) => a.type === "resolve_choice");
  const original = hashState(next);
  const rejected = applyAction(next, {
    matchId: next.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: next.stateVersion,
    selectedChoices: {
      choiceId: next.pendingChoice!.choiceId,
      selectedOptionIds: [wrong.id],
    },
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(next)).toBe(original);

  const price = setupMulticompile(8, "stale-price", 1, 444);
  const bound = selectCopy(
    playMulticompile(price.state, price.source),
    price.copies[0]!,
    "hq",
  );
  bound.corp.credits = 3;
  const hash = hashState(bound);
  const stale = applyAction(bound, {
    matchId: bound.matchId,
    side: "corp",
    actionId: offer(bound, "corp", (a) => a.type === "resolve_choice").actionId,
    clientKnownStateVersion: bound.stateVersion,
    selectedChoices: {
      choiceId: bound.pendingChoice!.choiceId,
      selectedOptionIds: ["commit"],
    },
  });
  expect(stale.ok).toBe(false);
  expect(hashState(bound)).toBe(hash);
});

it("uses the current central-only root restriction for each of two differently positioned copies", () => {
  const f = setupMulticompile(8, "root", 2, 1016);
  let state = playMulticompile(f.state, f.source);
  for (const id of f.copies) {
    const targets = state.pendingChoice?.options
      .filter((o) => o.value === id)
      .map((o) => o.metadata?.targetServerId);
    expect(targets).toEqual(["hq"]);
    state = selectCopy(state, id, "hq");
  }
  const done = choose(state, "commit");
  expect(done.corp.credits).toBe(0);
  expect(done.corp.servers.find((s) => s.id === "hq")!.root).toEqual(f.copies);
  expect(f.copies.every((id) => done.cardInstances[id]!.rezzed)).toBe(true);
  assertReplay(f.state, done);
});

it("quotes the last rez after permanent install tax; a payable install alone cannot enter the batch", () => {
  const f = setupMulticompile(12, "second-rez-short", 2, 444);
  const opening = playMulticompile(f.state, f.source);
  const one = selectCopy(opening, f.copies[0]!, "hq");
  expect(one.corp.credits).toBe(8);
  expect(
    one.pendingChoice?.options.some(
      (o) => o.value === f.copies[1] && o.metadata?.targetServerId === "hq",
    ),
  ).toBe(false);
  expect(
    one.pendingChoice?.options.find(
      (o) =>
        o.value === f.copies[1] && o.metadata?.targetServerId === "new_remote",
    )?.metadata?.creditCost,
  ).toBe(4);
  const after = choose(selectCopy(one, f.copies[1]!, "new_remote"), "commit");
  expect(after.corp.credits).toBe(0);
  expect(after.cardInstances[f.copies[1]!]!.zone).toMatchObject({
    zone: "serverIce",
    serverId: "r1",
  });
  expect(after.cardInstances[f.copies[1]!]!.rezzed).toBe(true);
  assertReplay(f.state, after);
});

it("interrupts a paid sequence for each actual Calibration Station subtype, then resumes without repayment", () => {
  const rezCost = station.engine.characteristics.numeric.rezCost;
  const budget =
    multicompile.engine.characteristics.playCost.credits + 2 * rezCost;
  const f = setupMulticompile(budget, "rez-subtypes", 2, 672);
  const a = selectCopy(
    playMulticompile(f.state, f.source),
    f.copies[0]!,
    "new_remote",
  );
  expect(
    a.pendingChoice!.options.some(
      (o) => o.value === f.copies[1] && o.metadata?.targetServerId === "r1",
    ),
  ).toBe(false);
  const plan = selectCopy(a, f.copies[1]!, "hq");
  const first = choose(plan, "commit");
  expect(first.pendingChoice).toMatchObject({
    source: "corp.rez_ice_subtype",
    sourceCardInstanceId: f.copies[0],
  });
  expect(first.corp.credits).toBe(rezCost);
  expect(first.corp.hq).toContain(f.copies[1]);
  const second = choose(first, "sentry");
  expect(second.pendingChoice).toMatchObject({
    source: "corp.rez_ice_subtype",
    sourceCardInstanceId: f.copies[1],
  });
  expect(second.corp.credits).toBe(0);
  const after = choose(second, "wall");
  expect(after.pendingChoice).toBeUndefined();
  expect(after.pendingCorpMulticompile).toBeUndefined();
  expect(after.cardInstances[f.copies[0]!]!.selectedSubtype).toBe("sentry");
  expect(after.cardInstances[f.copies[1]!]!.selectedSubtype).toBe("wall");
  expect(
    getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    multicompileStatus: "complete",
    multicompileRezCredits: 2 * rezCost,
  });
  assertReplay(f.state, after);
});

it("allows a real on-rez self-shuffle without exposing the new R&D positions", () => {
  const f = setupMulticompile(4, "self-shuffle", 2, 112);
  let next = selectCopy(
    playMulticompile(f.state, f.source),
    f.copies[0]!,
    "new_remote",
  );
  // The first self-shuffle removes the now empty fort before step two.
  expect(next.pendingChoice!.options.some((o) =>
    o.value === f.copies[1] && o.metadata?.targetServerId === "r1",
  )).toBe(false);
  next = selectCopy(next, f.copies[1]!, "new_remote");
  const after = choose(next, "commit");
  expect(after.corp.credits).toBe(0);
  expect(after.corp.servers.map((s) => s.id)).toEqual(f.state.corp.servers.map((s) => s.id));
  expect(after.corp.rd).toEqual(expect.arrayContaining(f.copies));
  expect(after.corp.hq).not.toEqual(expect.arrayContaining(f.copies));
  const evt = getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload;
  expect(evt?.multicompileStatus).toBe("complete");
  expect(JSON.stringify(evt)).not.toContain(f.copies[0]);
  assertReplay(f.state, after);
});

it("commits neither a fictitious rez nor future guessed Doom rolls and re-quotes remaining real copies after a replacement", () => {
  const f = setupMulticompile(5, "armageddon", 2);
  f.state.purgeableRunnerVirusCounters = { corp: { doom: 30 } };
  const open = playMulticompile(f.state, f.source);
  const queued = selectCopy(
    selectCopy(open, f.copies[0]!, "hq"),
    f.copies[1]!,
    "hq",
  );
  expect(queued.corp.hq).toEqual(expect.arrayContaining(f.copies));
  const result = choose(queued, "commit");
  expect(result.corp.hq).not.toContain(f.copies[0]);
  expect(result.corp.hq).not.toContain(f.copies[1]);
  expect(result.corp.archives).toEqual(expect.arrayContaining(f.copies));
  expect(result.corp.credits).toBe(1);
  const event = getPlayerView(result, "runner").publicEvents.at(
    -1,
  )?.publicPayload;
  expect(event).toMatchObject({
    multicompileStatus: "interrupted",
    multicompilePublicStepsJson: "[]",
    multicompileRezCredits: 0,
  });
  assertReplay(f.state, result);
});

it("rezzes copies with a variable price for exactly the planned cost", () => {
  const f = setupMulticompile(10, "variable", 2, 1019);
  let state = playMulticompile(f.state, f.source);
  const paid = state.corp.credits;
  const option = state.pendingChoice!.options.find(
    (o) =>
      o.value === f.copies[0] &&
      o.metadata?.targetServerId === "hq" &&
      o.metadata.creditCost === 3,
  );
  state = choose(state, option!.id);
  const done = choose(state, "commit");
  expect(done.corp.credits).toBe(paid - 3);
  expect(done.cardInstances[f.copies[0]!]).toMatchObject({
    rezzed: true,
    counters: { deus: 3 },
  });
  assertReplay(f.state, done);
});
