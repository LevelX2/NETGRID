import { expect, it } from "vitest";
import { addAllAtOnceGripCard } from "../../test-fixtures/all-at-once-fixture";
import { getLegalActions, getPlayerView, applyAction } from "../../index";
import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import {
  encounterIce,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  temporaryFixture,
  apply,
  offer,
  passed,
  target,
  response,
  assertReplay,
} from "../../../../../tests/chrysalid-matrix/chinese-finger-puzzle/fixture";
it("removes the last counter on an automatic pass without inventing a used breaker or payment", () => {
  const f = fixture();
  let s = apply(f.state, offer(f.state, "runner", "continue_run"));
  s.cardInstances[f.ice]!.counters = { puzzle: 1 };
  const event = addAllAtOnceGripCard(s, 306, "puzzle-bypass");
  const before = structuredClone(s);
  s = apply(
    s,
    offer(
      s,
      "runner",
      "play_event",
      (a) => a.source === event && a.payload?.serverId === "rd",
    ),
  );
  if (s.activeSide === "corp") s = apply(s, offer(s, "corp", "decline_rez"));
  expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
  expect(s.strengthCounterTransfer).toBeUndefined();
  expect(
    s.runner.rig.programs.every((id) => !s.cardInstances[id]!.counters?.puzzle),
  ).toBe(true);
  expect(s.eventLog.at(-1)!.publicPayload).toMatchObject({
    strengthCounterTransferStage: "no_target",
    strengthCounterSelfTrashed: true,
  });
  assertReplay(before, s);
});
it("does not simulate a rez for a temporary HQ encounter and trashes the empty source immediately", () => {
  const f = temporaryFixture();
  expect(f.state.cardInstances[f.ice]!.zone.zone).toBe("archives");
  expect(f.state.cardInstances[f.ice]!.counters?.puzzle ?? 0).toBe(0);
  expect(f.state.strengthCounterTransfer).toBeUndefined();
  expect(f.state.run?.encounteredIceId).not.toBe(f.ice);
  assertReplay(f.before, f.state);
});
it.each(["accept", "pay", "forgo"])(
  "resolves %s after the last source counter, retaining the selected used breaker and replay",
  (decision) => {
    const f = fixture();
    f.state.cardInstances[f.ice]!.counters = { puzzle: 1 };
    const before = structuredClone(f.state);
    let s = passed(f.state);
    expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
    const actions = getLegalActions(s, "corp");
    expect(actions).toHaveLength(1);
    const id = actions[0]!.payload!.targetCardId as string;
    expect(s.cardInstances[id]!.definitionId).toBe(228);
    s = target(s);
    const choices = getLegalActions(s, "runner");
    expect(new Set(choices.map((a) => a.actionId)).size).toBe(3);
    const credits = s.runner.credits,
      clicks = s.runner.clicks;
    const stale = choices.find((a) => a.payload?.decision === decision)!;
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: stale.actionId,
        clientKnownStateVersion: s.stateVersion - 1,
      }).ok,
    ).toBe(false);
    s = response(s, decision);
    expect(s.strengthCounterTransfer).toBeUndefined();
    expect(s.cardInstances[id]!.counters?.puzzle ?? 0).toBe(
      decision === "accept" ? 1 : 0,
    );
    expect(s.runner.credits).toBe(credits - (decision === "pay" ? 3 : 0));
    expect(s.runner.clicks).toBe(clicks);
    if (decision === "forgo") {
      expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
      s = apply(s, offer(s, "runner", "jack_out"));
      expect(s.runner.clicks).toBe(clicks - 1);
      expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
    }
    expect(
      getPlayerView(s, "runner").own.rig?.find((c) => c.instanceId === id)
        ?.strength,
    ).toBe(decision === "accept" ? 4 : 5);
    assertReplay(before, s);
  },
);
it("adds two counters on every real rez, persists through derez and permits signed strength", () => {
  const f = fixture([]);
  expect(f.state.cardInstances[f.ice]!.counters?.puzzle).toBe(2);
  expect(getPlayerView(f.state, "runner").run?.encounteredIce?.strength).toBe(
    1,
  );
  let s = apply(f.state, offer(f.state, "runner", "continue_run")); // unbroken end-the-run never passes
  expect(s.strengthCounterTransfer).toBeUndefined();
  expect(s.cardInstances[f.ice]!.counters?.puzzle).toBe(2);
  derezInstalledCorpIce(s, f.ice);
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  s = apply(
    s,
    offer(s, "corp", "rez_ice", (a) => a.source === f.ice),
  );
  expect(s.cardInstances[f.ice]!.counters?.puzzle).toBe(4);
  expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(-1);
  assertReplay(before, s);
});
it("targets an actually pumped breaker without a break and forgets that use at the next encounter", () => {
  const f = fixture();
  const raptor = f.state.runner.rig.programs.find(
    (id) => f.state.cardInstances[id]!.definitionId === 266,
  )!;
  const before = structuredClone(f.state);
  let s = apply(
    f.state,
    offer(
      f.state,
      "runner",
      "pump_breaker",
      (a) => a.payload?.breakerId === raptor,
    ),
  );
  s = passed(s);
  expect(
    getLegalActions(s, "corp")
      .map((a) => a.payload?.targetDefinitionId)
      .sort(),
  ).toEqual([228, 266]);
  expect(s.cardInstances[f.ice]!.counters?.puzzle).toBe(1);
  expect(
    getPlayerView(s, "runner")
      .servers.find((server) => server.id === "rd")!
      .ice.find((c) => c.instanceId === f.ice)?.strength,
  ).toBe(2);
  s = apply(
    s,
    offer(s, "corp", "continue_run", (a) => a.payload?.targetCardId === raptor),
  );
  const strengthBefore = getPlayerView(s, "runner").own.rig!.find(
    (c) => c.instanceId === raptor,
  )!.strength!;
  s = response(s, "accept");
  expect(
    getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === raptor)!
      .strength,
  ).toBe(strengthBefore - 1);
  s = apply(s, offer(s, "runner", "jack_out"));
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  s = passed(s);
  expect(
    getLegalActions(s, "corp").map((a) => a.payload?.targetDefinitionId),
  ).toEqual([228]);
  expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
  s = response(target(s), "pay");
  expect(s.cardInstances[raptor]!.counters?.puzzle).toBe(1);
  assertReplay(before, s);
});
it("carries the next-action debt across a native turn boundary when the run used the last action", () => {
  let s = fixture([228]).before;
  s.runner.clicks = 1;
  const before = structuredClone(s);
  s = target(passed(encounterIce(s, "rd", 1021)));
  expect(s.runner.clicks).toBe(0);
  s = response(s, "forgo");
  expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  s = apply(s, offer(s, "runner", "jack_out"));
  expect(s.runner.clicks).toBe(0);
  expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  s = apply(s, offer(s, "runner", "end_turn"));
  s = apply(s, offer(s, "corp", "mandatory_draw"));
  s = toRunnerTurnFromCorpMain(s);
  expect(s.activeSide).toBe("runner");
  expect(s.timingPoint).toBe("runner_action.main");
  expect(s.runner.clicks).toBe(3);
  expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
  assertReplay(before, s);
});
