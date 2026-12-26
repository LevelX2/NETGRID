import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  fixture,
  nextSwapTurn,
  install,
  swap,
  swaps,
  apply,
  moveRunnerCardCopyToGrip,
} from "./fixture";
import { buildMatchPlayerOffer } from "../../../packages/engine/src/game/player-offer";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it("normally plays the event, returns the exact program, installs its prebound hand program and pays one action plus the normal target price", () => {
  const f = fixture();
  f.state.runner.clicks = 1;
  f.state.runner.credits = 1;
  expect(validateGameState(f.state).ok).toBe(true);
  const initial = structuredClone(f.state);
  const result = swap(f.state, f.event, f.returned, f.target);
  expect(result.runner.clicks).toBe(0);
  expect(result.runner.credits).toBe(0);
  expect(result.runner.grip).toContain(f.returned);
  expect(result.runner.rig.programs).not.toContain(f.returned);
  expect(result.runner.rig.programs).toContain(f.target);
  expect(result.runner.heap).toContain(f.event);
  expect(result.pendingRunnerProgramSwap).toBeUndefined();
  const replay = replayEvents(
    initial,
    result.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
});

it("never offers the newly returned instance as its own install target, but allows another already-held same-name copy", () => {
  const f = fixture(266, 266);
  const offered = swaps(f.state, f.event);
  expect(
    offered.some(
      (a) =>
        a.payload?.targetCardId === f.returned &&
        a.payload?.secondTargetCardId === f.returned,
    ),
  ).toBe(false);
  expect(
    offered.some(
      (a) =>
        a.payload?.targetCardId === f.returned &&
        a.payload?.secondTargetCardId === f.target,
    ),
  ).toBe(true);
  const after = swap(f.state, f.event, f.returned, f.target);
  expect(after.runner.grip).toContain(f.returned);
  expect(after.runner.rig.programs).toContain(f.target);
});

it("does not partially pay when target credits, action or a required target is missing", () => {
  const f = fixture();
  const action = swaps(f.state, f.event).find(
    (a) =>
      a.payload?.targetCardId === f.returned &&
      a.payload?.secondTargetCardId === f.target,
  )!;
  for (const mode of [
    "credits",
    "clicks",
    "target",
    "source",
    "stale",
    "side",
  ] as const) {
    const s = structuredClone(f.state);
    if (mode === "credits") s.runner.credits = 0;
    if (mode === "clicks") s.runner.clicks = 0;
    if (mode === "source") s.cardInstances[f.returned]!.faceup = false;
    if (mode === "target") {
      s.runner.grip = s.runner.grip.filter((id) => id !== f.target);
      s.runner.heap.push(f.target);
      s.cardInstances[f.target]!.zone = { side: "runner", zone: "heap" };
    }
    const before = hashState(s);
    const result = applyAction(s, {
      matchId: s.matchId,
      side: mode === "side" ? "corp" : "runner",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion - (mode === "stale" ? 1 : 0),
    });
    expect(result.ok, mode).toBe(false);
    expect(hashState(result.state), mode).toBe(before);
  }
});

it("uses the normal hand price reader and preserves the real Rig Doctor discount", () => {
  const f = fixture();
  const doctor = moveRunnerCardCopyToGrip(f.state, 647);
  f.state = install(f.state, doctor);
  f.state.runner.credits = 0;
  expect(
    swaps(f.state, f.event).some(
      (a) =>
        a.payload?.targetCardId === f.returned &&
        a.payload?.secondTargetCardId === f.target,
    ),
  ).toBe(false);
  f.state = nextSwapTurn(f.state, [f.target, f.event]);
  const result = swap(f.state, f.event, f.returned, f.target);
  expect(result.runner.credits).toBe(0);
  expect(result.runner.rig.programs).toContain(f.target);
});

it("clears source counters on leaving installation; returning is not repair", () => {
  const f = fixture();
  f.state.cardInstances[f.returned]!.counters = { power: 3 };
  const after = swap(f.state, f.event, f.returned, f.target);
  expect(after.cardInstances[f.returned]!.maintenance).toBeUndefined();
  expect(after.cardInstances[f.returned]!.counters?.power ?? 0).toBe(0);
  expect(after.eventLog.at(-1)?.publicPayload.actionType).toBe("play_event");
  expect(
    getLegalActions(after, "runner").some(
      (a) => a.type === "repair_card" && a.source === f.returned,
    ),
  ).toBe(false);
});

it("keeps unchosen hand information and its Engine receipt out of the opponent view and normal player offers", () => {
  const f = fixture();
  const before = getPlayerView(f.state, "corp");
  const secret = f.state.cardInstances[f.target]!.definitionId;
  expect(before.own.gripOrHq.some((c) => c.instanceId === f.target)).toBe(
    false,
  );
  const offer = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
  expect(offer.legalActions.some((a) => "runnerProgramSwapQuote" in a)).toBe(
    false,
  );
  const action = swaps(f.state, f.event).find(
    (a) =>
      a.payload?.targetCardId === f.returned &&
      a.payload?.secondTargetCardId === f.target,
  )!;
  expect(action.runnerProgramSwapQuote?.programCardId).toBe(f.target);
  expect(secret).toBe(266);
});

it("does not spend a restricted installation pool on the program that has already been returned as cost", () => {
  const f = fixture(287, 266);
  expect(f.state.cardInstances[f.returned]!.counters?.bit).toBe(2);
  f.state.runner.credits = 0;
  expect(
    swaps(f.state, f.event).filter(
      (a) =>
        a.payload?.targetCardId === f.returned &&
        a.payload?.secondTargetCardId === f.target,
    ),
  ).toHaveLength(0);
  f.state.runner.credits = 1;
  const after = swap(f.state, f.event, f.returned, f.target);
  expect(after.runner.credits).toBe(0);
  expect(after.cardInstances[f.returned]!.counters?.bit ?? 0).toBe(0);
});

it("follows normal host departure: returning a daemon trashes its hosted program before admission", () => {
  const f = fixture(245, 266);
  const child = moveRunnerCardCopyToGrip(f.state, 226);
  f.state = install(f.state, child, f.returned);
  const beforeMemory = f.state.runner.memoryUsed;
  const after = swap(f.state, f.event, f.returned, f.target);
  expect(after.runner.heap).toContain(child);
  expect(after.runner.grip).toContain(f.returned);
  expect(after.cardInstances[child]!.hostedOn).toBeUndefined();
  expect(after.runner.memoryUsed).toBe(beforeMemory);
});

it("can normally install onto a surviving daemon, with no second action or extra MU", () => {
  const f = fixture();
  const host = moveRunnerCardCopyToGrip(f.state, 245);
  f.state = install(f.state, host);
  const before = f.state.runner.memoryUsed;
  f.state.runner.clicks = 1;
  const after = swap(
    f.state,
    f.event,
    f.returned,
    f.target,
    (a) => a.payload?.hostOnCardId === host,
  );
  expect(after.cardInstances[f.target]!.hostedOn).toBe(host);
  expect(after.runner.memoryUsed).toBe(before - 1);
  expect(after.runner.clicks).toBe(0);
});

it("continues the prebound ordinary MU replacement with zero remaining actions", () => {
  const f = fixture(226, 35);
  for (let i = 0; i < 2; i++)
    f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 226));
  const extra = moveRunnerCardCopyToGrip(f.state, 266);
  f.state = install(f.state, extra);
  expect(f.state.runner.memoryUsed).toBe(4);
  f.state.runner.clicks = 1;
  const initial = structuredClone(f.state);
  const opened = swap(
    f.state,
    f.event,
    f.returned,
    f.target,
    (a) => a.payload?.runnerProgramTrashBeforeInstall === true,
  );
  expect(opened.runner.grip).toContain(f.returned);
  expect(opened.runner.clicks).toBe(0);
  expect(opened.pendingChoice?.continuation?.family).toBe(
    "runner_program_trash_before_install",
  );
  expect(opened.pendingChoice?.continuation).toHaveProperty("programSwapOriginActionId");
  const cause = getPlayerView(opened, "runner").pendingChoice?.continuation;
  expect(cause).toMatchObject({ family: "runner_program_trash_before_install" });
  expect(cause).not.toHaveProperty("preEncounterInstallOriginActionId");
  expect(cause).not.toHaveProperty("programSwapOriginActionId");
  expect(opened.pendingChoice?.minSelections).toBe(1);
  const option = opened.pendingChoice!.options.find((o) => o.value === extra)!;
  expect(option).toBeDefined();
  const after = applyChoice(opened, "runner", option.id);
  expect(after.runner.rig.programs).toContain(f.target);
  expect(after.runner.heap).toContain(extra);
  expect(after.runner.memoryUsed).toBe(4);
  expect(after.runner.clicks).toBe(0);
  expect(after.pendingRunnerProgramSwap).toBeUndefined();
  const replay = replayEvents(
    initial,
    after.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});

it("never offers the event during a run", () => {
  const f = fixture();
  const running = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(swaps(running, f.event)).toHaveLength(0);
});

it("uses the real bank payment window for the same paid install without revealing the still-held target", () => {
  const f = fixture();
  const bank = moveRunnerCardCopyToGrip(f.state, 210);
  f.state = install(f.state, bank);
  f.state.runner.credits = 0;
  f.state.runner.clicks = 1;
  const initial = structuredClone(f.state);
  let after = swap(
    f.state,
    f.event,
    f.returned,
    f.target,
    (a) => a.payload?.runnerProgramTrashBeforeInstall !== true,
  );
  expect(after.runnerCostPenaltySupportWindow).toBeDefined();
  expect(after.pendingRunnerProgramSwap?.programCardId).toBe(f.target);
  expect(after.runner.grip).toContain(f.target);
  expect(after.runner.grip).toContain(f.returned);
  expect(after.runner.clicks).toBe(0);
  const event = after.eventLog.at(-1)!;
  expect(JSON.stringify(event.publicPayload)).not.toContain("Raptor");
  expect(JSON.stringify(event.publicPayload)).not.toContain(f.target);
  expect(event.publicPayload.installedProgramDefinitionId).toBeUndefined();
  after = apply(
    after,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === bank,
  );
  expect(JSON.stringify(after.eventLog.at(-1)!.publicPayload)).not.toContain(
    f.target,
  );
  after = apply(
    after,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.runnerCostPenaltySupportContinuation === true,
  );
  expect(after.runner.rig.programs).toContain(f.target);
  expect(after.runner.clicks).toBe(0);
  expect(after.runner.credits).toBe(1);
  expect(after.pendingRunnerProgramSwap).toBeUndefined();
  const replay = replayEvents(
    initial,
    after.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});
