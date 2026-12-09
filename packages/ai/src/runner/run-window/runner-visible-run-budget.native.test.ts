import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  fixture,
  addRunnerCard,
} from "../../../../../tests/maintenance-window/the-walls-have-ears/fixture";
import {
  encounterIce,
  scoreCorpAgendaForTest,
  scoreRunnerAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);

function runnerWithRig(definitions: readonly [number, string][]) {
  let state = fixture(0);
  RealEngineFixtureBuilder.forState(state).withRunnerGripSize(0);
  for (const [definition, id] of definitions) {
    addRunnerCard(state, definition, id);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  return state;
}
it.each([10, 11])(
  "prices the Corp responses before spending Panorama with %i credits",
  (credits) => {
    const state = runnerWithRig([
      [711, "fork"],
      [710, "crowbar"],
      [712, "bodyguard"],
      [701, "panorama"],
    ]);
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(18)
      .withRunnerCredits(credits)
      .withRunnerClicks(1);
    addRezzedCorpIceForTest(state, 704, "rd", "toll");
    addRezzedCorpIceForTest(state, 703, "rd", "sheet");
    addRezzedCorpIceForTest(state, 691, "rd", "mule");
    addRunnerCard(state, 710, "reserve-crowbar");
    addRunnerCard(state, 711, "reserve-fork");
    addRunnerCard(state, 712, "reserve-bodyguard");
    // A documented current test position, with visible earlier agenda steals.
    addCorpCardToHqForTest(state, 408, "stolen-three");
    addCorpCardToHqForTest(state, 406, "stolen-two");
    scoreRunnerAgendaForTest(state, 408);
    scoreRunnerAgendaForTest(state, 406);
    const before = structuredClone(state);
    const input = nativeInput(state, "runner");
    expect(state).toEqual(before);
    const rd = input.playerView.servers.find((s) => s.id === "rd")!;
    expect(
      rd.ice.filter((card) => card.runnerFutureEncounterAugmentation),
    ).toHaveLength(2);
    expect(
      nativeInput(state, "corp")
        .playerView.servers.find((s) => s.id === "rd")
        ?.ice.some((card) => card.runnerFutureEncounterAugmentation),
    ).toBe(false);
    const panorama = input.legalActions.find(
      (a) => a.source === "panorama" && a.payload?.serverId === "rd",
    )!;
    expect(panorama).toBeDefined();
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) => t.actionId === panorama.actionId,
    )!;
    if (credits === 11) {
      expect(target.pathPassability).not.toBe("blocked_unpayable");
      expect(target.creditsAfterRun).toBe(0);
      return;
    }
    expect(target.pathPassability).toBe("blocked_unpayable");
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type === "gain_credit" || action.type === "draw_card").toBe(
      true,
    );
    const after = apply(state, action, decision.selectedChoices);
    expect(after.cardInstances.panorama?.maintenance).not.toBe(true);
    assertReplay(state, after);
  },
);

it("lets a cash-only ending resolve when a paid prefix cannot reach the inner ICE", () => {
  let state = runnerWithRig([[712, "bodyguard"]]);
  addRezzedCorpIceForTest(state, 703, "rd", "inner-sheet");
  const mule = addRezzedCorpIceForTest(state, 691, "rd", "outer-mule");
  state.cardInstances[mule]!.rezzed = false;
  state.cardInstances[mule]!.faceup = false;
  state.runner.credits = 14;
  state = encounterIce(state, "rd", 691);
  const choice = state.pendingChoice!;
  expect(choice).toBeDefined();
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: ["decline"],
    },
  );
  const input = nativeInput(state, "runner");
  expect(
    input.legalActions.some(
      (a) => a.type === "pump_breaker" && a.source === "bodyguard",
    ),
  ).toBe(true);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "continue_run",
    payload: { encounterWillEndRun: true },
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.convert_run_window");
  const after = apply(state, action, decision.selectedChoices);
  expect(after.run).toBeUndefined();
  expect(after.runner.credits).toBe(12);
  assertReplay(state, after);
});

it.each([
  [6, "blocked"],
  [7, "satisfied"],
] as const)(
  "preserves the full price of removing two scoring upgrades after the ICE at %i credits",
  (credits, status) => {
    const state = runnerWithRig([[711, "fork"]]);
    addRezzedCorpRootForTest(state, 722, "r1", "line-a");
    addRezzedCorpRootForTest(state, 722, "r1", "line-b");
    addRezzedCorpIceForTest(state, 704, "r1", "remote-toll");
    for (const id of ["corp-agenda-a", "corp-agenda-b"]) {
      addCorpCardToHqForTest(state, 408, id);
      scoreCorpAgendaForTest(state, 408);
    }
    state.runner.credits = credits;
    state.corp.credits = 18;
    state.runner.clicks = 2;
    const input = nativeInput(state, "runner");
    const quote = input.playerView.servers.find(
      (s) => s.id === "r1",
    )!.runnerScoringRemoteTrashQuote;
    expect(quote?.alternatives).toHaveLength(4);
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) => t.actionId === "rs.r1",
    )!;
    expect(target.creditsAfterRun).toBe(credits - 1);
    expect(target.prerunReserveQuote).toMatchObject({
      scoringRemoteTrashCredits: 6,
      requiredCredits: 6,
      creditGap: 7 - credits,
      status,
    });
    if (credits === 6) {
      expect(target.recommendation).toBe("gain_credits_first");
      expect(chooseAiAction(input).actionId).not.toBe(target.actionId);
    }
  },
);
