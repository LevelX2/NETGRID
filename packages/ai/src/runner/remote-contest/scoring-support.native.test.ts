import { afterEach, it, expect } from "vitest";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { getLegalActions } from "@netgrid/engine";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  keepOnlyCorpHqCards,
  putCorpCardOnTopOfRd,
  scoreCorpAgendaForTest,
  installRunnerHardwareForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  apply,
  offer,
  assertReplay,
  reachWindow,
  start,
  addRunnerCard,
} from "../../../../../tests/maintenance-window/the-walls-have-ears/fixture";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
function decide(s: GameState, input = nativeInput(s, "runner")) {
  const d = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  const p = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  expect(p.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: s.stateVersion,
    stepId: p.selectedStep!.stepId,
    planInstanceId: p.leafExecutorInstanceId,
  });
  return {
    action,
    p,
    owner: p.selectedPlan?.moduleId,
    next: () => apply(s, action, d.selectedChoices),
  };
}

function scoringFort() {
  const s = fixture(0);
  addCorpCardToHqForTest(s, 688, "observed");
  scoreCorpAgendaForTest(s, 688);
  const source = addRezzedCorpRootForTest(s, 722, "r1", "accelerator");
  s.corp.credits = 12;
  s.runner.credits = 9;
  s.runner.clicks = 1;
  return { s, source };
}
it.each([
  // Full capacity requires two basic advances plus all active bonuses.
  [1, 3, 3, 2, 3],
  [1, 2, 2, 2, undefined],
  [2, 6, 4, 3, 6],
  [2, 5, 3, 3, 6],
  [3, 11, 5, 4, 9],
  [3, 10, 4, 4, 9],
  // Trashing one copy can make *more* counters affordable.
  [2, 3, 2, 3, undefined],
  [3, 6, 3, 4, 9],
] as const)(
  "recomputes visible capacity before and during a breach of %i copies with %i Corp credits",
  (copies, credits, before, afterOne, reserve) => {
    const { s } = scoringFort();
    for (let i = 1; i < copies; i++)
      addRezzedCorpRootForTest(s, 722, "r1", "accelerator-" + i);
    s.corp.credits = credits;
    const input = nativeInput(s, "runner");
    const remote = input.playerView.servers.find((r) => r.id === "r1")!;
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) => t.targetServerId === "r1",
    )!;
    expect(target.prerunReserveQuote?.scoringRemoteTrashCredits).toBe(reserve);
    // Controlled access lets us inspect the same threat even without a run incentive.
    const window = reachWindow(start(s, "r1"));
    const access = apply(
      window,
      offer(window, "runner", (a) => a.type === "access_card"),
    );
    const atAccess = nativeInput(access, "runner");
    const score = atAccess.playerView.run!.agendaImpactQuote!.score!;
    if (score.status !== "available") throw Error("missing access forecast");
    for (const lines of [
      remote.runnerScoringRemoteTrashQuote!.alternatives,
      score.alternatives,
    ]) {
      expect(lines).toHaveLength(2 ** copies);
      expect(
        lines.find((l) => !l.removedSourceIds.length)?.maxAdvancement,
      ).toBe(before);
      const single = lines.filter((l) => l.removedSourceIds.length === 1);
      expect(single.map((l) => l.maxAdvancement)).toEqual(
        Array(copies).fill(afterOne),
      );
      expect(
        lines.find((l) => l.removedSourceIds.length === copies)
          ?.runnerCreditCost,
      ).toBe(3 * copies);
    }
    const decision = decide(access, atAccess);
    expect(decision.action.type).toBe(
      reserve ? "trash_accessed_card" : "decline_trash",
    );
    const result = decision.next();
    const removed = access.run!.accessedCardId!;
    expect(result.corp.archives.filter((id) => id === removed)).toHaveLength(
      reserve ? 1 : 0,
    );
    expect(result.runner.credits).toBe(
      access.runner.credits - (reserve ? 3 : 0),
    );
    expect(result.runner.clicks).toBe(access.runner.clicks);
    assertReplay(s, result);
  },
);

it("attacks a lone scoring upgrade before matchpoint and pays the live trash price", () => {
  const { s, source } = scoringFort();
  const input = nativeInput(s, "runner");
  const t = evaluateRunnerRunTargets({ input }).find(
    (t) => t.targetServerId === "r1",
  )!;
  expect(t.prerunReserveQuote?.scoringRemoteTrashCredits).toBe(3);
  const run = decide(s, input);
  expect(run.owner).toBe("runner.contest_remote");
  expect(run.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  let state = reachWindow(run.next());
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  const trash = decide(state);
  expect(trash.owner).toBe("runner.convert_run_window");
  expect(state.run?.accessedCardId).toBe(source);
  expect(trash.action).toMatchObject({
    type: "trash_accessed_card",
    source: publicInstallationOf(state, source),
  });
  state = trash.next();
  expect(state.corp.archives).toContain(source);
  expect(state.runner.credits).toBe(6);
  assertReplay(s, state);
});
it("denies the bonus and still steals the following agenda on the same breach", () => {
  const { s, source } = scoringFort();
  s.runner.credits = 4;
  const agenda = addRezzedCorpRootForTest(s, 656, "r1", "target");
  Object.assign(s.cardInstances[agenda]!, { faceup: false, rezzed: false });
  let state = reachWindow(start(s, "r1"));
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  const trash = decide(state);
  expect(state.run?.accessedCardId).toBe(source);
  expect(trash.action).toMatchObject({
    type: "trash_accessed_card",
    source: publicInstallationOf(state, source),
  });
  state = trash.next();
  expect(state.corp.archives.filter((id) => id === source)).toHaveLength(1);
  expect(state.runner.credits).toBe(s.runner.credits - 3);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  const steal = decide(state);
  expect(steal.action.type).toBe("steal_agenda");
  state = steal.next();
  expect(state.runner.scoreArea).toContain(agenda);
  expect(state.runner.credits).toBe(1);
  assertReplay(s, state);
});
it.each([
  ["hq", 0, 3, "decline_trash"],
  ["hq", 0, 6, "decline_trash"],
  ["hq", 0, 8, "trash_accessed_card"],
  ["hq", 0, 16, "trash_accessed_card"],
  ["hq", 2, 4, "decline_trash"],
  ["hq", 2, 6, "trash_accessed_card"],
  ["hq", 2, 8, "trash_accessed_card"],
  ["rd", 2, 8, "trash_accessed_card"],
] as const)(
  "prices a prospective accelerator in %s with %i scored agendas and %i credits",
  (server, scores, credits, expected) => {
    const s = fixture(0);
    for (let n = 0; n < scores; n++) {
      addCorpCardToHqForTest(s, 408, "public-score-" + n);
      scoreCorpAgendaForTest(s, 408);
    }
    const source = addCorpCardToHqForTest(s, 722, "central");
    keepOnlyCorpHqCards(s, [source]);
    if (server === "rd") putCorpCardOnTopOfRd(s, 722);
    s.runner.credits = credits;
    // Controlled central breach. Only the access resolution is chosen by AI.
    const window = reachWindow(start(s, server));
    const state = apply(
      window,
      offer(window, "runner", (a) => a.type === "access_card"),
    );
    const trash = offer(
      state,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    expect(trash.source).toBe(source);
    expect(trash.costs).toEqual([{ credits: 3 }]);
    const d = decide(state);
    expect(d.owner).toBe("runner.convert_run_window");
    expect(d.action.type).toBe(expected);
    expect(d.p.assessmentEvidenceCodes).toContain(
      "plan_action_assessment_evidence:runner_access_prospective_advancement_support",
    );
    const result = d.next();
    const removed = expected === "trash_accessed_card";
    expect(result.corp.archives.includes(source)).toBe(removed);
    expect(result.runner.credits).toBe(credits - (removed ? 3 : 0));
    assertReplay(s, result);
  },
);
it.each([1236, 1237])(
  "retains live encounter support but exchanges spent installation hardware (%i)",
  (def) => {
    const s = fixture(0);
    RealEngineFixtureBuilder.forState(s).withRunnerGripSize(0);
    for (let i = 0; i < 4; i++) addRunnerCard(s, 731, "event-" + i);
    for (const id of ["hq", "rd"] as const)
      addRezzedCorpIceForTest(s, 704, id, id);
    addRunnerCard(s, def, "hardware");
    const target = installRunnerHardwareForTest(s, def);
    addRunnerCard(s, 1224, "sale");
    s.runner.credits = 0;
    s.runner.clicks = 4;
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.payload?.onPlayTrashCardId === target,
      ),
    ).toBe(true);
    const d = decide(s);
    if (def === 1237) {
      expect(d.action.payload?.onPlayTrashCardId).not.toBe(target);
      return;
    }
    expect(d.action.payload?.onPlayTrashCardId).toBe(target);
    const result = d.next();
    expect(result.runner.credits).toBe(4);
    expect(result.runner.grip).toHaveLength(s.runner.grip.length);
    expect(result.runner.heap).toContain(target);
    expect(result.runner.clicks).toBe(3);
    assertReplay(s, result);
  },
);
