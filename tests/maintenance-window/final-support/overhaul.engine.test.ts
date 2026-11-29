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
export function overhaulFixture(targetDefinitionId = 652) {
  let state = createGameAfterSetup({
    seed: "normal-overhaul-20261129",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 669, quantity: 3 },
        { id: 652, quantity: 2 },
        { id: 626, quantity: 2 },
      ],
    },
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state.corp.credits = 30;
  const source = moveCorpCardToHq(state, 669),
    target = putCorpRootInRemote(state, targetDefinitionId);
  state.cardInstances[target]!.rezzed = true;
  state.cardInstances[target]!.faceup = true;
  state.cardInstances[target]!.maintenance = true;
  return { state, source, target };
}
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
  it.each([652, 626])(
    "normally plays for one action and one credit, restores %s and archives the operation",
    (id) => {
      const f = overhaulFixture(id),
        before = structuredClone(f.state),
        offered = plays(f.state, f.source);
      expect(offered).toHaveLength(1);
      expect(offered[0]!.payload?.targetCardId).toBe(f.target);
      expect(offered[0]!.costs).toEqual([{ clicks: 1, credits: 1 }]);
      const next = apply(f.state, offered[0]!);
      expect(next.cardInstances[f.target]!.maintenance).toBeUndefined();
      expect(next.cardInstances[f.target]!.rezzed).toBe(true);
      expect(next.corp.credits).toBe(before.corp.credits - 1);
      expect(next.corp.clicks).toBe(before.corp.clicks - 1);
      expect(next.corp.archives).toContain(f.source);
      replay(before, next);
    },
  );
  it("does not create a free default operation when no complete target payment is possible", () => {
    const f = overhaulFixture();
    f.state.corp.credits = 0;
    expect(plays(f.state, f.source)).toEqual([]);
    f.state.corp.credits = 30;
    delete f.state.cardInstances[f.target]!.maintenance;
    expect(plays(f.state, f.source)).toEqual([]);
  });
  it("keeps the full install or rez reserve while paying from general credits", () => {
    const f = overhaulFixture();
    f.state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: f.target,
      sourceDefinitionId: 652,
      remaining: 3,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    f.state.corp.credits = 3;
    expect(plays(f.state, f.source)).toEqual([]);
    f.state.corp.credits = 4;
    const next = apply(f.state, plays(f.state, f.source)[0]!);
    expect(next.corp.credits).toBe(3);
    expect(next.corpTemporaryInstallRezCredits?.remaining).toBe(3);
  });
  it.each([
    "target repaired",
    "target moved",
    "wrong controller",
    "zero credits",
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
    if (drift === "zero credits") f.state.corp.credits = 0;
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
