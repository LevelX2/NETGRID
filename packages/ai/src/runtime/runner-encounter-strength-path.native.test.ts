import { afterEach, expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  fixture,
  use,
} from "../../../../tests/maintenance-window/uncalibrated-test-adapter/fixture";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../index";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { assessVisibleRunnerServerPath } from "../run-analysis/visible-run-server-path";
import { buildAiDecisionInput } from "./ai-decision-input";
afterEach(resetResidentPlanPortfolioMemory);

function attack(outerGap: number, credits: number, copies = 1) {
  const f = fixture({ breaker: 710, copies });
  const state = f.installed;
  state.agendaPointsToWin = 2;
  state.runner.credits = credits;
  state.runner.clicks = 1;
  // Isolate the ordinary run from the fixture's optional run events.
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  RealEngineFixtureBuilder.forState(state).withCorpRemoteAgenda("r1", 2);
  const inner = addRezzedCorpIceForTest(state, 491, "r1", "inner");
  const outer = addRezzedCorpIceForTest(state, 491, "r1", "outer");
  state.cardInstances[inner]!.strengthModifier = 1;
  state.cardInstances[outer]!.strengthModifier = outerGap;
  expect(validateGameState(state).ok).toBe(true);
  const inputFor = (s: typeof state) =>
    buildAiDecisionInput(s, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: f.runnerDeck.id,
        side: "runner",
        cards: f.runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  const input = inputFor(state);
  const fort = input.playerView.servers.find((s) => s.id === "r1")!;
  const path = assessVisibleRunnerServerPath(input, fort);
  return { state, inner, outer, input, inputFor, fort, path, f };
}

it.each([1, 2])(
  "spends each of %i safe sources once on the required walls through the steal",
  (copies) => {
    const { state, input, inputFor, inner, outer, fort, path, f } = attack(
      copies - 1,
      2,
      copies,
    );
    expect(path).toMatchObject({
      canReachAccess: true,
      visibleBreakCost: 2,
      creditsAfterPath: 0,
    });
    expect(
      getPlayerView(state, "corp").opponent.rig?.some(
        (c) => c.runnerEncounterStrength,
      ),
    ).toBe(false);
    const source = input.playerView.own.rig!.find(
      (c) => c.runnerEncounterStrength,
    )!;
    expect(source.runnerEncounterStrength).toMatchObject({
      targetIds: [f.target],
      runId: null,
      amount: 1,
    });
    const forged = structuredClone(input);
    forged.playerView.own.rig!.find(
      (c) => c.runnerEncounterStrength,
    )!.runnerEncounterStrength!.amount = 3;
    expect(() => buildAiDecisionInputDto(forged)).toThrow(
      "invalid_runner_encounter_strength_stock",
    );
    let s = state;
    const uses: string[] = [];
    const spent = new Set<string>();
    for (let n = 0; n < 32 && !s.runner.scoreArea.length; n++) {
      if (s.activeSide === "corp") {
        s = use(s, (a) => a.type === "decline_rez");
        continue;
      }
      const i = inputFor(s),
        d = chooseAiAction(i);
      const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
      const plan = d.decisionDebug!.planFirstDecision!;
      expect(d.timeoutUsed || d.fallbackUsed).toBe(false);
      if (!n) {
        expect(a).toMatchObject({
          type: "start_run",
          payload: { serverId: fort.id },
        });
        expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
      }
      if (f.ids.includes(a.source)) {
        expect(spent.has(a.source)).toBe(false);
        spent.add(a.source);
        expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
        expect(plan.route).toMatchObject({
          actionId: a.actionId,
          stateVersion: s.stateVersion,
        });
        expect(plan.selectedStep?.planInstanceId).toBe(
          plan.leafExecutorInstanceId,
        );
        expect(a.payload).toMatchObject({
          strengthBoostMode: "safe",
          targetCardId: f.target,
        });
        uses.push(s.run!.encounteredIceId!);
      }
      s = use(s, (act) => act.actionId === a.actionId, d.selectedChoices);
      if (uses.length && s.run)
        expect(
          inputFor(s)
            .playerView.own.rig?.filter((c) => c.runnerEncounterStrength)
            .map((c) => c.instanceId)
            .sort(),
        ).toEqual(f.ids.filter((id) => !spent.has(id)).sort());
    }
    expect(uses).toEqual(copies === 1 ? [inner] : [outer, inner]);
    expect(s.runner.scoreArea).toContain(
      state.corp.servers.find((c) => c.id === "r1")!.root[0],
    );
    expect(s.runner.credits).toBe(0);
    const replay = replayEvents(state, s.eventLog.slice(state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(s));
  },
);
it("never spends a single adapter twice, never budgets the die and preserves the current rig", () => {
  const { input, fort, path, f } = attack(1, 2);
  expect(path.canReachAccess).toBe(false);
  expect(
    assessVisibleRunnerServerPath(input, fort, { liquidCredits: 4 }),
  ).toMatchObject({
    canReachAccess: true,
    visibleBreakCost: 4,
    creditsAfterPath: 0,
  });
  const remaining = assessVisibleRunnerServerPath(input, fort);
  expect(remaining).toMatchObject({
    canReachAccess: path.canReachAccess,
    creditsAfterPath: path.creditsAfterPath,
    creditsSpentBeforeUnpayableIce: path.creditsSpentBeforeUnpayableIce,
  });
  expect(remaining.unpayableIceIndex).toBe(path.unpayableIceIndex);
  expect(input.playerView.own.rig!.find((card) => card.instanceId === f.ids[0])?.runnerEncounterStrength).toMatchObject({
    sourceId: f.ids[0],
    targetIds: [f.target],
    amount: 1,
    stateVersion: input.playerView.stateVersion,
    runId: null,
  });
  expect(attack(2, 2).path.canReachAccess).toBe(false);
});
