import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
  encounterIce,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { visibleRunnerRunPathCreditBudgetForRig } from "../../../packages/ai/src/run-analysis/visible-run-credit-budget";

const offered = (
  s: GameState,
  side: Side,
  predicate: (a: LegalAction) => boolean,
) => {
  const a = getLegalActions(s, side).find(predicate);
  if (!a) throw Error(`No ${side} action at ${s.timingPoint}`);
  return a;
};
function apply(s: GameState, a: LegalAction) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok) throw Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}
function replay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  if (r.ok) expect(hashState(r.state)).toBe(hashState(after));
}
function fixture() {
  let s = createGameAfterSetup({
    seed: "normal-buffer-core-20261129",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 668, quantity: 3 },
        { id: 631, quantity: 3 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 98, quantity: 3 }],
    },
  });
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.runner.credits = 40;
  s.corp.credits = 40;
  putCorpIceOnServer(s, "hq", 98);
  s = toRunnerTurnFromCorpMain(s);
  const core = moveRunnerCardToGrip(s, 668),
    before = structuredClone(s);
  s = apply(
    s,
    offered(s, "runner", (a) => a.type === "install_card" && a.source === core),
  );
  return { state: s, core, before };
}
describe("finite installed Aster B-3 bank", () => {
  it("normally installs with +1 MU and three purpose-bound finite credits, without a future refill", () => {
    const f = fixture(),
      before = getPlayerView(f.before, "runner"),
      view = getPlayerView(f.state, "runner");
    expect(view.own.memoryLimit).toBe(before.own.memoryLimit! + 1);
    expect(f.state.cardInstances[f.core]!.counters?.bit).toBe(3);
    const rig = view.own.rig!;
    expect(visibleRunnerRunPathCreditBudgetForRig(rig).icebreakerCredits).toBe(
      3,
    );
    expect(
      visibleRunnerRunPathCreditBudgetForRig(rig, {
        creditPoolHorizon: "next_runner_turn",
      }).icebreakerCredits,
    ).toBe(3);
    replay(f.before, f.state);
  });
  it("uses all three hosted credits for actual pump and break payments and keeps the empty MU hardware", () => {
    const f = fixture();
    let s = f.state;
    const breaker = moveRunnerCardToGrip(s, 631);
    s = apply(
      s,
      offered(
        s,
        "runner",
        (a) => a.type === "install_card" && a.source === breaker,
      ),
    );
    s.runner.credits = 1;
    const before = structuredClone(s);
    s = encounterIce(s, "hq", 98);
    s = apply(
      s,
      offered(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      ),
    );
    expect(s.cardInstances[f.core]!.counters?.bit).toBe(1);
    s = apply(
      s,
      offered(
        s,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === breaker,
      ),
    );
    expect(s.cardInstances[f.core]!.counters?.bit ?? 0).toBe(0);
    expect(s.runner.credits).toBe(0);
    expect(s.runner.rig.hardware).toContain(f.core);
    expect(getPlayerView(s, "runner").own.memoryLimit).toBe(
      getPlayerView(before, "runner").own.memoryLimit,
    );
    expect(
      visibleRunnerRunPathCreditBudgetForRig(
        getPlayerView(s, "runner").own.rig!,
        { creditPoolHorizon: "next_runner_turn" },
      ).icebreakerCredits,
    ).toBe(0);
    replay(before, s);
  });
  it("does not fund a normal program installation", () => {
    const f = fixture();
    f.state.runner.credits = 0;
    const program = moveRunnerCardToGrip(f.state, 631);
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "install_card" && a.source === program,
      ),
    ).toBe(false);
    expect(f.state.cardInstances[f.core]!.counters?.bit).toBe(3);
  });
  it("does not reload a partially depleted bank at the next ordinary runner turn", () => {
    const f = fixture();
    f.state.cardInstances[f.core]!.counters!.bit = 1;
    const before = structuredClone(f.state);
    let s = apply(
      f.state,
      offered(f.state, "runner", (a) => a.type === "end_turn"),
    );
    s = apply(
      s,
      offered(s, "corp", (a) => a.type === "mandatory_draw"),
    );
    s = toRunnerTurnFromCorpMain(s);
    expect(s.cardInstances[f.core]!.counters?.bit).toBe(1);
    expect(s.runner.rig.hardware).toContain(f.core);
    replay(before, s);
  });
});
