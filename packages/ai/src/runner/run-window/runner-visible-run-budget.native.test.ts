import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { buildAiDecisionInputDto } from "../../input-dto";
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
  reachWindow,
  start,
} from "../../../../../tests/maintenance-window/the-walls-have-ears/fixture";
import {
  encounterIce,
  scoreCorpAgendaForTest,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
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
      (t) => t.actionId === currentOffer(input, "start_run", "r1").actionId,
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

it.each([
  [8, "continue_run"],
  [9, "pump_breaker"],
] as const)(
  "reprices the observed HQ probe at %i credits after the outer rez",
  (credits, actionType) => {
    const checkpoint = JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-781fac2f-hq-encounter-budget-d174.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    expect(Object.values(checkpoint.validation).every(Boolean)).toBe(true);
    const input: AiDecisionInput = {
      ...checkpoint.input,
      ...buildAiDecisionInputDto(checkpoint.input),
    };
    expect(input.playerView.own.credits).toBe(8);
    // One extra general credit changes the complete price test without
    // changing any of the current native encounter offers.
    input.playerView.own.credits = credits;
    restoreAiRuntimeCheckpoint(
      input,
      checkpoint.input.ownDeckSnapshot.deckSnapshotId,
      checkpoint.runtime,
    );

    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(action).toMatchObject(
      actionType === "continue_run"
        ? { type: actionType, costs: [] }
        : { type: actionType, source: "c4ea", costs: [{ credits: 2 }] },
    );
    expect(decision.fallbackUsed).toBe(false);
  },
);

it("reserves trash credits for an accessed scoring upgrade that remains installed", () => {
  let state = runnerWithRig([[711, "fork"]]);
  const observed = addRezzedCorpRootForTest(state, 722, "r1", "observed");
  state.cardInstances[observed]!.rezzed = false;
  state.cardInstances[observed]!.faceup = false;
  state.runner.credits = 2;
  for (const suffix of ["scored-a", "scored-b"]) {
    addCorpCardToHqForTest(state, 408, suffix);
    scoreCorpAgendaForTest(state, 408);
  }
  const before = structuredClone(state);
  state = reachWindow(start(state, "r1"));
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "access_card"),
  );
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "decline_trash"),
  );
  expect(state.run).toBeUndefined();
  assertReplay(before, state);

  // The new hidden copy is the same definition in the same fort.
  const unobserved = addCorpCardToHqForTest(state, 722, "unobserved");
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === unobserved &&
        a.payload?.serverId === "r1",
    ),
  );
  state = toRunnerTurnFromCorpMain(state);

  const rezzed = addRezzedCorpRootForTest(state, 722, "r1", "rezzed");
  addRezzedCorpIceForTest(state, 704, "r1", "remote-toll");
  state.corp.credits = 18;
  state.runner.credits = 6;
  state.runner.clicks = 2;
  const input = nativeInput(state, "runner");
  const remote = input.playerView.servers.find((s) => s.id === "r1")!;
  expect(remote.root).toMatchObject([
    { instanceId: observed, known: true, rezzed: false },
    { known: false, rezzed: false },
    { instanceId: rezzed, known: true, rezzed: true },
  ]);
  const alternatives = remote.runnerScoringRemoteTrashQuote!.alternatives;
  expect(alternatives).toHaveLength(4);
  expect(alternatives).toContainEqual(
    expect.objectContaining({
      removedSourceIds: [observed, rezzed],
      runnerCreditCost: 6,
    }),
  );
  expect(JSON.stringify(remote)).not.toContain(unobserved);
  expect(
    nativeInput(state, "corp").playerView.servers.find((s) => s.id === "r1"),
  ).not.toHaveProperty("runnerScoringRemoteTrashQuote");
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === currentOffer(input, "start_run", "r1").actionId,
  )!;
  expect(target.prerunReserveQuote).toMatchObject({
    scoringRemoteTrashCredits: 6,
    creditGap: 1,
  });
});
