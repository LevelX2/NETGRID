import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";

function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
import { overhaulFixture } from "./fixture";
const plays = (state: GameState, source: string) =>
  getLegalActions(state, "corp").filter(
    (a) => a.type === "play_operation" && a.source === source,
  );
function replay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok) throw Error(JSON.stringify(result.errors));
  expect(hashState(result.state)).toBe(hashState(after));
}

describe("Overhaul's printed repair payment", () => {
  it("allows wear repair with no overloaded card and no surplus credits", () => {
    const f = overhaulFixture(674);
    delete f.state.cardInstances[f.target]!.maintenance;
    const id = addRezzedCorpIceForTest(f.state, 491, "hq", "lone_wall");
    f.state.cardInstances[id]!.counters = { strain: 1 };
    f.state.corp.credits = 0;
    const before = structuredClone(f.state);
    const actions = plays(f.state, f.source);
    expect(actions.map((x) => x.payload?.iceRepairAmount)).toEqual([1]);
    const next = apply(f.state, actions[0]!);
    expect(next.cardInstances[id]!.counters?.strain ?? 0).toBe(0);
    replay(before, next);
  });
  it.each([1, 2])(
    "offers separate wear and overload modes and removes exactly %s counters",
    (amount) => {
      const f = overhaulFixture(674);
      const id = addRezzedCorpIceForTest(f.state, 491, "hq", "worn_wall");
      f.state.cardInstances[id]!.counters = { strain: 3 };
      f.state.corp.credits = 0;
      const before = structuredClone(f.state);
      const actions = plays(f.state, f.source);
      const byWearAmount = [...actions].sort(
        (a, b) =>
          Number(a.payload?.iceRepairAmount ?? 0) -
          Number(b.payload?.iceRepairAmount ?? 0),
      );
      expect(byWearAmount.map((x) => x.payload?.iceRepairAmount)).toEqual([
        undefined,
        1,
        2,
      ]);
      expect(
        byWearAmount.map((x) => x.executionParameters?.iceRepairAmount),
      ).toEqual([undefined, 1, 2]);
      expect(new Set(actions.map((x) => x.actionId)).size).toBe(3);
      const next = apply(
        f.state,
        actions.find((x) => x.payload?.iceRepairAmount === amount)!,
      );
      expect(next.cardInstances[id]!.counters?.strain).toBe(
        (before.cardInstances[id]!.counters?.strain ?? 0) - amount,
      );
      expect(next.cardInstances[f.target]!.maintenance).toBe(true);
      expect(next.corp.clicks).toBe(before.corp.clicks - 1);
      expect(next.corp.credits).toBe(0);
      expect(next.corp.archives).toContain(f.source);
      expect(next.normalMaintenanceThisTurn).toEqual(
        before.normalMaintenanceThisTurn,
      );
      replay(before, next);
    },
  );
  it.each([674, 671])(
    "plays with zero credits for one action, restores %s and archives the operation",
    (id) => {
      const f = overhaulFixture(id);
      f.state.corp.credits = 0;
      const before = structuredClone(f.state),
        offered = plays(f.state, f.source);
      expect(offered).toHaveLength(1);
      expect(offered[0]!.payload?.targetCardId).toBe(f.target);
      expect(offered[0]!.costs).toEqual([{ clicks: 1, credits: 0 }]);
      expect(offered[0]!.payload?.maintenanceRepairCredits).toBe(0);
      const next = apply(f.state, offered[0]!);
      expect(next.cardInstances[f.target]!.maintenance).toBeUndefined();
      expect(next.cardInstances[f.target]!.rezzed).toBe(true);
      expect(next.corp.credits).toBe(0);
      expect(next.corp.clicks).toBe(before.corp.clicks - 1);
      expect(next.corp.archives).toContain(f.source);
      replay(before, next);
    },
  );
  it("does not offer a free default operation without an overloaded target", () => {
    const f = overhaulFixture();
    f.state.corp.credits = 0;
    delete f.state.cardInstances[f.target]!.maintenance;
    expect(plays(f.state, f.source)).toEqual([]);
  });
  it("keeps the full install or rez reserve when all credits are reserved", () => {
    const f = overhaulFixture();
    f.state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: f.target,
      sourceDefinitionId: 674,
      remaining: 3,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    f.state.corp.credits = 3;
    const next = apply(f.state, plays(f.state, f.source)[0]!);
    expect(next.corp.credits).toBe(3);
    expect(next.corpTemporaryInstallRezCredits?.remaining).toBe(3);
  });
  it.each([
    "target repaired",
    "target moved",
    "wrong controller",
    "zero actions",
    "wrong actor",
    "old version",
  ])("rejects the former offer after %s without mutation", (drift) => {
    const f = overhaulFixture(),
      action = plays(f.state, f.source)[0]!;
    if (drift === "target repaired")
      delete f.state.cardInstances[f.target]!.maintenance;
    if (drift === "target moved") {
      f.state.corp.servers.find((s) => s.id === "r1")!.root = [];
      f.state.corp.hq.push(f.target);
      f.state.cardInstances[f.target]!.zone = { side: "corp", zone: "hq" };
    }
    if (drift === "wrong controller")
      f.state.cardInstances[f.target]!.controller = "runner";
    if (drift === "zero actions") f.state.corp.clicks = 0;
    const before = hashState(f.state),
      result = applyAction(f.state, {
        matchId: f.state.matchId,
        side: drift === "wrong actor" ? "runner" : "corp",
        actionId: action.actionId,
        clientKnownStateVersion:
          f.state.stateVersion - (drift === "old version" ? 1 : 0),
      });
    expect(result.ok).toBe(false);
    expect(hashState(result.state)).toBe(before);
  });
  it("is unavailable during the other side's turn", () => {
    const f = overhaulFixture();
    for (const id of f.state.corp.hq.slice(4)) {
      f.state.corp.hq = f.state.corp.hq.filter((x) => x !== id);
      f.state.corp.rd.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const state = toRunnerTurnFromCorpMain(f.state);
    expect(plays(state, f.source)).toEqual([]);
  });
});
