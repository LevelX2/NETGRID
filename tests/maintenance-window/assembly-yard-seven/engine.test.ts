import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  fixture,
  activation,
  apply,
  chooseInstall,
  assertReplay,
  hasActivation,
  offered,
} from "./fixture";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it.each([1, 2])(
  "installs %s upgrades at one other fort for one action, then draws exactly once and replays",
  (count) => {
    const f = fixture();
    const before = structuredClone(f.state);
    let state = apply(before, activation(before, f.source));
    expect(state.corp.clicks).toBe(2);
    expect(state.pendingChoice?.minSelections).toBe(1);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    state = chooseInstall(state, f.targets[0]);
    expect(state.pendingChoice?.minSelections).toBe(0);
    expect(state.corp.rd).toEqual(before.corp.rd);
    expect(
      state.pendingChoice?.options.every(
        (o) => o.metadata?.targetServerId === "hq",
      ),
    ).toBe(true);
    state =
      count === 2 ? chooseInstall(state, f.targets[1]) : chooseInstall(state);
    expect(state.corp.servers.find((s) => s.id === "hq")!.root).toEqual(
      f.targets.slice(0, count),
    );
    expect(state.corp.hq).toHaveLength(before.corp.hq.length - count + 1);
    expect(state.corp.clicks).toBe(2);
    expect(state.corp.credits).toBe(20);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.hqUpgradeInstallSequence).toBeUndefined();
    for (const id of f.targets.slice(0, count))
      expect(state.cardInstances[id]!.rezzed).toBe(false);
    const event = state.eventLog.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      upgradeBuildInstalledCount: count,
      upgradeBuildDrawCount: 1,
    });
    for (const id of f.targets)
      expect(JSON.stringify(event.publicPayload)).not.toContain(id);
    assertReplay(before, state);
  },
);

it("binds a newly created fort, allows later activations on another fort and cannot install the drawn card early", () => {
  const f = fixture();
  const before = structuredClone(f.state);
  let state = apply(before, activation(before, f.source));
  state = chooseInstall(state, f.targets[0], "new_remote");
  const server = state.hqUpgradeInstallSequence!.serverId!;
  expect(server).not.toBe("new_remote");
  expect(
    state.pendingChoice!.options.every(
      (o) => o.metadata?.targetServerId === server,
    ),
  ).toBe(true);
  state = chooseInstall(state);
  state = apply(state, activation(state, f.source));
  state = chooseInstall(state, f.targets[1], "rd");
  expect(state.corp.clicks).toBe(1);
  expect(state.corp.servers.find((s) => s.id === "rd")!.root).toContain(
    f.targets[1],
  );
  assertReplay(before, state);
});

it("requires a legal upgrade and rejects empty, duplicate, foreign-fort and stale choices without mutation", () => {
  const f = fixture([]);
  expect(hasActivation(f.state, f.source)).toBe(false);
  const target = moveCorpCardToHq(f.state, 672);
  const state = apply(f.state, activation(f.state, f.source));
  const choice = state.pendingChoice!,
    action = offered(state, "corp", (a) => a.type === "resolve_choice");
  const id = choice.options.find((o) => o.value === target)!.id;
  for (const ids of [[], [id, id], ["install:bogus:hq"]]) {
    const hash = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: ids },
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  const done = chooseInstall(state, target);
  expect(
    applyAction(done, {
      matchId: done.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [id] },
    }).ok,
  ).toBe(false);
  f.state.cardInstances[f.source]!.rezzed = false;
  expect(hasActivation(f.state, f.source)).toBe(false);
});

it("rejects foreign-fort and repeated-instance choices after the first install, and revalidates payment", () => {
  const f = fixture([652, 652]);
  let state = apply(f.state, activation(f.state, f.source));
  const otherFort = state.pendingChoice!.options.find(
    (o) => o.value === f.targets[1] && o.metadata?.targetServerId === "rd",
  )!.id;
  const repeated = state.pendingChoice!.options.find(
    (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
  )!.id;
  state = chooseInstall(state, f.targets[0]);
  const c = state.pendingChoice!,
    a = offered(state, "corp", (a) => a.type === "resolve_choice");
  const valid = c.options[0]!.id;
  for (const id of [otherFort, repeated, valid]) {
    const current = structuredClone(state);
    if (id === valid) current.corp.credits = 0;
    const before = hashState(current);
    const result = applyAction(current, {
      matchId: current.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: current.stateVersion,
      selectedChoices: { choiceId: c.choiceId, selectedOptionIds: [id] },
    });
    expect(result.ok).toBe(false);
    expect(hashState(current)).toBe(before);
  }
});

it("pays mandatory region rez costs and replaces the older region through normal installation", () => {
  const f = fixture([652, 652]);
  const before = structuredClone(f.state);
  let state = apply(before, activation(before, f.source));
  state = chooseInstall(state, f.targets[0]);
  expect(state.cardInstances[f.targets[0]!]!.rezzed).toBe(true);
  const firstPrice = before.corp.credits - state.corp.credits;
  expect(firstPrice).toBeGreaterThan(0);
  state = chooseInstall(state, f.targets[1]);
  expect(state.corp.credits).toBe(20 - 2 * firstPrice);
  expect(state.corp.archives).toContain(f.targets[0]);
  expect(state.corp.servers.find((s) => s.id === "hq")!.root).toEqual([
    f.targets[1],
  ]);
  expect(state.corp.clicks).toBe(2);
  assertReplay(before, state);
  const poor = fixture([652]);
  poor.state.corp.credits = 0;
  expect(hasActivation(poor.state, poor.source)).toBe(false);
});

it("finishes ordinary draw replacement after installation once, and empty R&D loses normally", () => {
  const f = fixture([672], true);
  const before = structuredClone(f.state);
  let state = chooseInstall(
    apply(before, activation(before, f.source)),
    f.targets[0],
  );
  expect(state.pendingCorpDraw?.baseDrawCount).toBe(1);
  expect(state.hqUpgradeInstallSequence?.stage).toBe("drawing");
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [state.pendingChoice!.options[0]!.id],
    },
  );
  expect(state.pendingChoice).toBeUndefined();
  expect(state.hqUpgradeInstallSequence).toBeUndefined();
  expect(state.corp.hq).toHaveLength(1);
  expect(state.corp.clicks).toBe(2);
  assertReplay(before, state);
  const empty = fixture([672]);
  for (const id of empty.state.corp.rd.splice(0)) {
    empty.state.corp.archives.push(id);
    empty.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  const lost = chooseInstall(
    apply(empty.state, activation(empty.state, empty.source)),
    empty.targets[0],
  );
  expect(lost.winner).toBe("runner");
  expect(lost.gameEndReason).toBe("corp_deck_empty");
});
