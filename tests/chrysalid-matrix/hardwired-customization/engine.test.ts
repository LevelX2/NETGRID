import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  runnerMayTrashAccessedCorpCards,
  runnerMayTrashCorpCards,
} from "../../../packages/engine/src/ability-engine/runner-corp-trash-prohibition";
import {
  apply,
  assertReplay,
  hardwiredFixture,
  offer,
  reachAccess,
} from "./fixture";

it("requires a real source-bound run at zero ordinary clicks, without adding a run-spending cap", () => {
  const f = hardwiredFixture();
  const legal = getLegalActions(f.state, "runner");
  expect(
    legal.some((a) => a.type === "end_turn" || a.type === "gain_credit"),
  ).toBe(false);
  const start = legal.find(
    (a) =>
      a.source === f.source &&
      a.payload?.mandatoryRunOnlyAction === true &&
      a.payload?.serverId === "r1",
  )!;
  expect(start.type).toBe("start_run");
  const started = apply(f.state, start);
  expect(started.runner.clicks).toBe(0);
  expect(started.run?.runActionSpendingCap).toBeUndefined();
  expect(started.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toContain(
    f.source,
  );
  const current = reachAccess(started, f.asset);
  const after = apply(
    current,
    offer(current, "runner", (a) => a.type === "decline_trash"),
  );
  expect(after.run).toBeUndefined();
  expect(
    getLegalActions(after, "runner").some((a) => a.type === "end_turn"),
  ).toBe(true);
  expect(
    getLegalActions(after, "runner").some(
      (a) => a.payload?.mandatoryRunOnlyAction === true,
    ),
  ).toBe(false);
  expect(
    getPlayerView(after, "corp").publicEvents.some(
      (e) => e.publicPayload.mandatoryRunOnlyAction === true,
    ),
  ).toBe(true);
  assertReplay(f.state, after);
});

it("prohibits trash of the accessed Corp card even on an ordinary action, not other Corp trash outside access", () => {
  const f = hardwiredFixture({ clicks: 1 });
  expect(runnerMayTrashCorpCards(f.state)).toBe(true);
  expect(runnerMayTrashAccessedCorpCards(f.state)).toBe(false);
  const normal = offer(
    f.state,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "r1",
  );
  const access = reachAccess(apply(f.state, normal), f.asset);
  expect(
    getLegalActions(access, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(false);
  const control = hardwiredFixture({ installed: false, clicks: 1 });
  const controlAccess = reachAccess(
    apply(
      control.state,
      offer(
        control.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    ),
    control.asset,
  );
  const permitted = offer(
    controlAccess,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  const before = hashState(access);
  const forged = applyAction(access, {
    matchId: access.matchId,
    side: "runner",
    clientKnownStateVersion: access.stateVersion,
    actionId: permitted.actionId,
  });
  expect(forged.ok).toBe(false);
  expect(hashState(access)).toBe(before);
  expect(apply(controlAccess, permitted).corp.archives).toContain(
    control.asset,
  );
});

it("allows a blocked player to finish the turn rather than requiring an impossible run", () => {
  const f = hardwiredFixture();
  f.state.runnerTurnFlags!.runnerRunLockCreditCost = 99;
  const legal = getLegalActions(f.state, "runner");
  expect(legal.some((a) => a.type === "start_run")).toBe(false);
  expect(legal.some((a) => a.type === "end_turn")).toBe(true);
  expect(
    apply(
      f.state,
      offer(f.state, "runner", (a) => a.type === "end_turn"),
    ).activeSide,
  ).toBe("corp");
});

it("can fulfill forced action debt with the source-bound action instead of a normal click", () => {
  const withHardware = hardwiredFixture({ actionDebt: 1 });
  const control = hardwiredFixture({ actionDebt: 1, installed: false });
  expect(withHardware.state.runner.clicks).toBe(4);
  expect(control.state.runner.clicks).toBe(3);
  expect(withHardware.state.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
  expect(
    withHardware.state.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn,
  ).toContain(withHardware.source);
  expect(
    getLegalActions(withHardware.state, "runner").some(
      (act) => act.payload?.mandatoryRunOnlyAction === true,
    ),
  ).toBe(false);
});
