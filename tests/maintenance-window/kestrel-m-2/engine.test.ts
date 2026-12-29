import { expect, it } from "vitest";
import { nextSwapTurn } from "../module-swap/fixture";
import { engineCardByDefinitionId } from "../../../packages/cards/src/engine";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { buildMatchPlayerOffer } from "../../../packages/engine/src/game/player-offer";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  install,
  swap,
  swaps,
  apply,
  moveRunnerCardCopyToGrip,
} from "./fixture";

it("registers the bound hardware and stacks MU; repeated exchanges spend one action and normal credits each while retaining the source", () => {
  const card = engineCardByDefinitionId(716)!;
  expect(card.engine.characteristics.numeric.installCost).toBe(4);
  const f = fixture(266, 266);
  const firstLimit = getPlayerView(f.state, "runner").own.memoryLimit!;
  expect(firstLimit).toBe(f.state.runner.memoryLimit + 2);
  f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 716));
  expect(getPlayerView(f.state, "runner").own.memoryLimit).toBe(firstLimit + 2);
  f.state.runner.clicks = 2;
  f.state.runner.credits = 2;
  const before = structuredClone(f.state);
  let after = swap(f.state, f.source, f.returned, f.target);
  after = swap(after, f.source, f.target, f.returned);
  expect(after.runner.clicks).toBe(0);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.rig.hardware).toContain(f.source);
  expect(after.runner.rig.programs).toContain(f.returned);
  expect(after.runner.grip).toContain(f.target);
  expect(after.pendingRunnerProgramSwap).toBeUndefined();
  expect(validateGameState(after).ok).toBe(true);
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});

it("revalidates active hardware, both original targets, credits, side and timing without partial costs", () => {
  const f = fixture();
  const offer = swaps(f.state, f.source).find(
    (a) =>
      a.payload?.targetCardId === f.returned &&
      a.payload?.secondTargetCardId === f.target,
  )!;
  expect(offer.type).toBe("activated_card_ability");
  expect(
    swaps(f.state, f.source).some(
      (a) => a.payload?.targetCardId === a.payload?.secondTargetCardId,
    ),
  ).toBe(false);
  for (const mode of [
    "source",
    "credits",
    "clicks",
    "hidden",
    "foreign",
    "target",
    "stale",
    "side",
  ] as const) {
    const s = structuredClone(f.state);
    if (mode === "source") s.cardInstances[f.source]!.faceup = false;
    if (mode === "credits") s.runner.credits = 0;
    if (mode === "clicks") s.runner.clicks = 0;
    if (mode === "hidden") s.cardInstances[f.returned]!.faceup = false;
    if (mode === "foreign") s.cardInstances[f.returned]!.controller = "corp";
    if (mode === "target") {
      s.runner.grip = s.runner.grip.filter((id) => id !== f.target);
      s.runner.heap.push(f.target);
      s.cardInstances[f.target]!.zone = { side: "runner", zone: "heap" };
    }
    const before = hashState(s);
    const result = applyAction(s, {
      matchId: s.matchId,
      side: mode === "side" ? "corp" : "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: s.stateVersion - (mode === "stale" ? 1 : 0),
    });
    expect(result.ok, mode).toBe(false);
    expect(hashState(result.state), mode).toBe(before);
  }
  const running = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(swaps(running, f.source)).toHaveLength(0);
});

it("returns overloaded hosted programs through ordinary zone rules, keeps the normal discount and never performs maintenance", () => {
  const f = fixture(686);
  const host = moveRunnerCardCopyToGrip(f.state, 245);
  f.state = install(f.state, host);
  const child = moveRunnerCardCopyToGrip(f.state, 686);
  f.state = install(f.state, child, host);
  const doctor = moveRunnerCardCopyToGrip(f.state, 647);
  f.state = install(f.state, doctor);
  f.state = nextSwapTurn(f.state, [f.target]);
  f.state.cardInstances[child]!.maintenance = true;
  f.state.cardInstances[child]!.counters = { power: 3 };
  f.state.runner.credits = 0;
  const maintenance = structuredClone(f.state.normalMaintenanceThisTurn);
  const after = swap(
    f.state,
    f.source,
    child,
    f.target,
    (a) => a.payload?.hostOnCardId === host,
  );
  expect(after.cardInstances[child]!.maintenance).toBeUndefined();
  expect(after.cardInstances[child]!.hostedOn).toBeUndefined();
  expect(after.cardInstances[child]!.counters?.power ?? 0).toBe(0);
  expect(after.cardInstances[f.target]!.hostedOn).toBe(host);
  expect(after.normalMaintenanceThisTurn).toEqual(maintenance);
  expect(after.runner.credits).toBe(0);
  after.runner.credits = 100;
  const reinstalled = install(after, child, host);
  expect(reinstalled.cardInstances[child]!.maintenance).toBeUndefined();
});

it("binds host departure and the normal mandatory MU replacement before returning anything", () => {
  const f = fixture(245, 35);
  const child = moveRunnerCardCopyToGrip(f.state, 226);
  f.state = install(f.state, child, f.returned);
  expect(
    swaps(f.state, f.source).some(
      (a) =>
        a.payload?.targetCardId === f.returned &&
        a.payload?.hostOnCardId === f.returned,
    ),
  ).toBe(false);
  const afterHost = swap(f.state, f.source, f.returned, f.target);
  expect(afterHost.runner.heap).toContain(child);
  expect(afterHost.runner.grip).toContain(f.returned);

  const full = fixture(226, 35);
  for (let i = 0; i < 2; i++)
    full.state = install(full.state, moveRunnerCardCopyToGrip(full.state, 226));
  for (let i = 0; i < 3; i++)
    full.state = install(full.state, moveRunnerCardCopyToGrip(full.state, 266));
  expect(full.state.runner.memoryUsed).toBe(6);
  full.state.runner.clicks = 1;
  const opened = swap(
    full.state,
    full.source,
    full.returned,
    full.target,
    (a) => a.payload?.runnerProgramTrashBeforeInstall === true,
  );
  expect(opened.pendingChoice?.minSelections).toBe(1);
  expect(opened.runner.clicks).toBe(0);
  const after = applyChoice(
    opened,
    "runner",
    opened.pendingChoice!.options[0]!.id,
  );
  expect(after.runner.rig.programs).toContain(full.target);
  expect(after.runner.memoryUsed).toBe(6);
  expect(after.runner.rig.hardware).toContain(full.source);
});

it("keeps the paid bank continuation private, replayable and bound to the hardware without a second activation", () => {
  const f = fixture();
  const bank = moveRunnerCardCopyToGrip(f.state, 210);
  f.state = install(f.state, bank);
  f.state.runner.credits = 0;
  f.state.runner.clicks = 1;
  const before = structuredClone(f.state);
  const native = getPlayerView(f.state, "runner");
  expect(
    buildMatchPlayerOffer(native).legalActions.some(
      (a) => "runnerProgramSwapQuote" in a,
    ),
  ).toBe(false);
  let after = swap(
    f.state,
    f.source,
    f.returned,
    f.target,
    (a) => a.payload?.runnerProgramTrashBeforeInstall !== true,
  );
  expect(after.runnerCostPenaltySupportWindow).toBeDefined();
  expect(after.pendingRunnerProgramSwap?.sourceCardId).toBe(f.source);
  expect(after.runner.rig.hardware).toContain(f.source);
  const event = after.eventLog.at(-1)!;
  expect(JSON.stringify(event.publicPayload)).not.toContain(f.target);
  expect(event.publicPayload.installedProgramDefinitionId).toBeUndefined();
  expect(event.publicPayload.programInstallContinuationOpened).toBe(true);
  after = apply(
    after,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === bank,
  );
  after = apply(
    after,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.runnerCostPenaltySupportContinuation === true,
  );
  expect(after.runner.clicks).toBe(0);
  expect(after.runner.credits).toBe(1);
  expect(after.runner.rig.programs).toContain(f.target);
  expect(after.runner.rig.hardware).toContain(f.source);
  expect(after.pendingRunnerProgramSwap).toBeUndefined();
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});
