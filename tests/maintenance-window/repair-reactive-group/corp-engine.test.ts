import { expect, it } from "vitest";
import { exactHq } from "./ai-fixture";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  choose,
  chooseCards,
  corpFixture,
  offer,
  runRemote,
  toRunner,
} from "./fixture";

it("Records Vault pays a real action, draws 2 then privately discards exactly 1", () => {
  const f = corpFixture([674]),
    source = f.installed[674]![0]!,
    before = structuredClone(f.state),
    hand = before.corp.hq.length;
  let state = apply(
    before,
    offer(
      before,
      "corp",
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  );
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.corp.hq).toHaveLength(hand + 2);
  expect(state.pendingChoice?.minSelections).toBe(1);
  expect(state.pendingChoice?.maxSelections).toBe(1);
  const target = state.corp.hq[0]!;
  state = chooseCards(state, [target]);
  expect(state.corp.hq).toHaveLength(hand + 1);
  expect(state.corp.archives).toContain(target);
  expect(state.cardInstances[source]!.maintenance).toBeUndefined();
  assertReplay(before, state);
});
it.each([0, 1, 2])(
  "Records Vault binds %s ordered HQ cards before any first access, pays only when used",
  (count) => {
    const f = corpFixture([674]),
      source = f.installed[674]![0]!;
    let state = toRunner(f.state);
    const before = structuredClone(state),
      oldHq = state.corp.hq.slice(),
      targets = oldHq.slice(0, count).reverse();
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    expect(state.pendingChoice?.source).toContain(
      "corp_hand_archive.hq_before_access",
    );
    expect(state.run?.breach).toBeUndefined();
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    expect(state.pendingChoice?.selectionOrdering).toBe("ordered");
    state = chooseCards(state, targets);
    expect(state.corp.hq).toHaveLength(oldHq.length);
    expect(state.cardInstances[source]!.maintenance === true).toBe(count > 0);
    if (count) {
      expect(state.corp.rd.slice(-count)).toEqual(targets);
      for (const target of targets) expect(state.corp.hq).not.toContain(target);
    }
    expect(state.run?.breach).toBeDefined();
    expect(state.corpHandArchiveSequence).toBeUndefined();
    assertReplay(before, state);
  },
);
it("Records Vault can redraw returned HQ cards from an empty R&D, with no guaranteed replacement", () => {
  const f = corpFixture([674]),
    source = f.installed[674]![0]!;
  let state = toRunner(f.state);
  // Controlled public board/deck boundary precondition, before the replay fragment.
  for (const id of state.corp.rd) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.cardInstances[id]!.faceup = true;
  }
  state.corp.rd = [];
  const before = structuredClone(state),
    targets = state.corp.hq.slice(0, 2);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  state = chooseCards(state, targets);
  for (const id of targets) expect(state.corp.hq).toContain(id);
  expect(state.winner).toBeNull();
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  assertReplay(before, state);
});
it("Records Vault's base draw finishes Strategic Planning Group before its exact discard", () => {
  const f = corpFixture([674], true),
    source = f.installed[674]![0]!,
    before = structuredClone(f.state),
    hand = before.corp.hq.length;
  let state = apply(
    before,
    offer(
      before,
      "corp",
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  );
  expect(state.pendingChoice?.source).toContain(
    "strategic_planning_group_draw",
  );
  state = choose(state, state.pendingChoice!.options[0]!.id);
  expect(state.pendingChoice?.source).toContain(
    "corp_hand_archive.draw_discard",
  );
  expect(state.corp.hq).toHaveLength(hand + 2);
  state = chooseCards(state, [state.corp.hq[0]!]);
  expect(state.corp.hq).toHaveLength(hand + 1);
  expect(state.pendingCorpDraw).toBeUndefined();
  assertReplay(before, state);
});
it("Records Vault's paid HQ reaction waits for Strategic Planning Group before creating even root accesses", () => {
  const f = corpFixture([674], true),
    source = f.installed[674]![0]!;
  let state = toRunner(f.state),
    before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const targets = state.corp.hq.slice(0, 2);
  state = chooseCards(state, targets);
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  expect(state.pendingChoice?.source).toContain(
    "strategic_planning_group_draw",
  );
  expect(state.run?.breach).toBeUndefined();
  const runnerView = getPlayerView(state, "runner");
  expect(runnerView.pendingChoice).toBeUndefined();
  const currentEvents = runnerView.publicEvents.slice(
    getPlayerView(before, "runner").publicEvents.length,
  );
  expect(currentEvents.length).toBeGreaterThan(0);
  for (const id of targets)
    expect(JSON.stringify(currentEvents)).not.toContain(id);
  state = choose(state, state.pendingChoice!.options[0]!.id);
  expect(state.run?.breach).toBeDefined();
  expect(state.corpHandArchiveSequence).toBeUndefined();
  assertReplay(before, state);
});
it("Cold Storage's base action bottoms only a current face-up non-agenda, with no draw or shuffle", () => {
  const f = corpFixture([675]),
    source = f.installed[675]![0]!;
  const target = moveCorpCardToHq(f.state, 635),
    agenda = moveCorpCardToHq(f.state, 599);
  for (const id of [target, agenda]) {
    f.state.corp.hq = f.state.corp.hq.filter((x) => x !== id);
    f.state.corp.archives.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
    });
  }
  const before = structuredClone(f.state),
    hand = before.corp.hq.slice(),
    random = before.randomCounter;
  let state = apply(
    before,
    offer(
      before,
      "corp",
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  );
  expect(state.pendingChoice?.options.some((o) => o.value === agenda)).toBe(
    false,
  );
  expect(state.pendingChoice?.options.some((o) => o.value === target)).toBe(
    true,
  );
  state = chooseCards(state, [target]);
  expect(state.corp.rd.at(-1)).toBe(target);
  expect(state.corp.hq).toEqual(hand);
  expect(state.randomCounter).toBe(random);
  expect(state.cardInstances[target]!.faceup).toBe(false);
  assertReplay(before, state);
});
it("Cold Storage rescues exactly a Runner-trashed installed node after payment, then the real access ends", () => {
  const f = corpFixture([675, 674]),
    source = f.installed[675]![0]!,
    target = f.installed[674]![0]!;
  let state = runRemote(toRunner(f.state), target),
    before = structuredClone(state),
    credits = state.corp.credits;
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  expect(state.corp.archives).toContain(target);
  expect(state.pendingChoice?.source).toContain(
    "corp_hand_archive.access_recovery",
  );
  state = choose(state, "recover");
  expect(state.corp.hq).toContain(target);
  expect(state.corp.archives).not.toContain(target);
  expect(state.corp.credits).toBe(credits - 1);
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  expect(state.run).toBeUndefined();
  assertReplay(before, state);
});
it("Cold Storage's later copies revalidate the same victim and cannot duplicate recovery", () => {
  const f = corpFixture([675, 675, 674]),
    target = f.installed[674]![0]!;
  let state = runRemote(toRunner(f.state), target),
    before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  const first = state.corpHandArchiveSequence!.sourceId;
  state = choose(state, "pass");
  expect(state.corpHandArchiveSequence!.sourceId).not.toBe(first);
  const second = state.corpHandArchiveSequence!.sourceId;
  state = choose(state, "recover");
  expect(state.corp.hq.filter((id) => id === target)).toHaveLength(1);
  expect(state.cardInstances[first]!.maintenance).toBeUndefined();
  expect(state.cardInstances[second]!.maintenance).toBe(true);
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(before, state);
});
it.each(["maintenance", "no_credit"])(
  "Cold Storage does not react with unavailable %s source",
  (mode) => {
    const f = corpFixture([675, 674]),
      source = f.installed[675]![0]!,
      target = f.installed[674]![0]!;
    if (mode === "maintenance")
      f.state.cardInstances[source]!.maintenance = true;
    else f.state.corp.credits = 0;
    let state = runRemote(toRunner(f.state), target);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "trash_accessed_card"),
    );
    expect(state.corp.archives).toContain(target);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corpHandArchiveSequence).toBeUndefined();
  },
);

it("Cold Storage does not rescue an uninstalled node trashed from HQ during an actual access", () => {
  const f = corpFixture([675]),
    target = moveCorpCardToHq(f.state, 674);
  exactHq(f.state, [target]);
  let state = toRunner(f.state),
    before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  state = apply(state, offer(state, "runner", (a) => a.type === "access_card"));
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  expect(state.corp.archives).toContain(target);
  expect(state.pendingChoice).toBeUndefined();
  expect(
    state.cardInstances[f.installed[675]![0]!]!.maintenance,
  ).toBeUndefined();
  assertReplay(before, state);
});
