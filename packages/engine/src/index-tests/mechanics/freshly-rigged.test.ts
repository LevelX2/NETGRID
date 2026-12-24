import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  freshlyRiggedFixture,
  freshlyRiggedAccess,
} from "../../test-fixtures/freshly-rigged-fixture";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../game/state/zone-mutation";

const offer = (state: GameState, id: string) =>
  getLegalActions(state, "runner").find(
    (a) => a.type === "play_event" && a.source === id,
  );
const play = (state: GameState, id: string) =>
  apply(state, "runner", (a) => a.actionId === offer(state, id)?.actionId);
function install(state: GameState, target: string) {
  const option = state.pendingChoice!.options.find(
    (o) => o.runnerInstallAction?.payload?.cardId === target,
  )!;
  return applyChoice(state, "runner", option.id);
}
function replay(before: GameState, state: GameState) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
}

it.each(["hq", "rd"] as const)(
  "pays one credit and both Double clicks, installs natively from Grip, then runs on %s",
  (fort) => {
    const f = freshlyRiggedFixture(false);
    const target = moveRunnerCardCopyToGrip(f.state, 351);
    const root = addRezzedCorpRootForTest(f.state, 578, fort, "fresh-root");
    f.state.cardInstances[root]!.faceup = false;
    f.state.cardInstances[root]!.rezzed = false;
    f.state.runner.clicks = 2;
    const before = structuredClone(f.state);
    expect(offer(f.state, f.id)?.costs).toEqual([{ clicks: 2, credits: 1 }]);
    let state = play(f.state, f.id);
    expect(state.runner.clicks).toBe(0);
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    expect(state.runner.heap).toContain(f.id);
    expect(state.runner.grip).toEqual(before.runner.grip.filter((id) => id !== f.id));
    expect(state.runner.grip).toContain(target);
    expect(state.pendingChoice).toMatchObject({
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
    });
    expect(state.run).toBeUndefined();
    expect(
      getPlayerView(state, "corp").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const beforeInstall = state;
    state = install(state, target);
    expect(state.runner.credits).toBe(beforeInstall.runner.credits - 4);
    expect(state.runner.grip).toEqual(beforeInstall.runner.grip.filter((id) => id !== target));
    expect(state.runner.rig.hardware).toEqual([...beforeInstall.runner.rig.hardware, target]);
    expect(state.cardInstances[target]?.zone).toEqual({ side: "runner", zone: "rig" });
    expect(state.runner.clicks).toBe(0);
    expect(state.runner.credits).toBe(before.runner.credits - 5);
    expect(state.runner.rig.hardware).toContain(target);
    expect(state.pendingChoice?.options.map((o) => o.id)).toEqual(["hq", "rd"]);
    state = freshlyRiggedAccess(applyChoice(state, "runner", fort));
    expect(state.run).toMatchObject({
      successful: true,
      attackedServerId: fort,
      accessCount: fort === "rd" ? 4 : 3,
    });
    expect(
      state.run!.breach!.queue.filter((entry) => entry.zone === fort),
    ).toHaveLength(fort === "rd" ? 4 : 3);
    expect(
      state.run!.breach!.queue.filter((entry) => entry.cardInstanceId === root),
    ).toHaveLength(1);
    replay(before, state);
  },
);

it.each(["rd", "r1"] as const)(
  "retains two bonus accesses on redirected %s",
  (redirect) => {
    const f = freshlyRiggedFixture(false);
    const target = moveRunnerCardCopyToGrip(f.state, 351);
    f.state.corp.credits = 2;
    addRezzedCorpIceForTest(f.state, 19, "hq", "fresh-deflector");
    addRezzedCorpRootForTest(f.state, 7, "r1", "fresh-agenda");
    const before = structuredClone(f.state);
    let state = applyChoice(
      install(play(f.state, f.id), target),
      "runner",
      "hq",
    );
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.pendingChoice?.source).toContain("classic_deflector");
    state = applyChoice(state, "corp", "server_" + redirect);
    state = freshlyRiggedAccess(state);
    expect(state.run).toMatchObject({
      successful: true,
      attackedServerId: redirect,
    });
    expect(state.run!.accessCount).toBe(redirect === "rd" ? 4 : 3);
    if (redirect === "rd")
      expect(
        state.run!.breach!.queue.filter((entry) => entry.zone === "rd"),
      ).toHaveLength(4);
    replay(before, state);
  },
);

it("does not offer an unaffordable installation or one-click play; refuses a stale quote", () => {
  const f = freshlyRiggedFixture(false);
  const target = moveRunnerCardCopyToGrip(f.state, 351);
  const action = offer(f.state, f.id)!;
  expect(action).toBeDefined();
  const stateHash = hashState(f.state);
  const stale = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion - 1,
  });
  expect(stale.ok).toBe(false);
  expect(hashState(f.state)).toBe(stateHash);
  const poor = structuredClone(f.state);
  poor.runner.credits = 1;
  expect(offer(poor, f.id)).toBeUndefined();
  f.state.runner.clicks = 1;
  expect(offer(f.state, f.id)).toBeUndefined();
  f.state.runner.clicks = 2;
  for (const id of f.state.runner.grip.slice()) {
    if (id === f.id) continue;
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  expect(f.state.runner.grip).not.toContain(target);
  expect(offer(f.state, f.id)).toBeUndefined();
});

it("cannot receive accesses on an ended run", () => {
  const f = freshlyRiggedFixture(false);
  addRezzedCorpIceForTest(f.state, 465, "hq", "fresh-stopper");
  const target = moveRunnerCardCopyToGrip(f.state, 351);
  const before = structuredClone(f.state);
  let state = applyChoice(install(play(f.state, f.id), target), "runner", "hq");
  state = freshlyRiggedAccess(
    apply(state, "runner", (a) => a.type === "continue_run"),
  );
  expect(state.run).toBeUndefined();
  replay(before, state);
});
