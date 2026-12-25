import { settlePublicInstallations } from "../../../../engine/src/game/state/public-installation";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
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
    const sheet = addRezzedCorpIceForTest(state, 703, "rd", "sheet");
    const mule = addRezzedCorpIceForTest(state, 691, "rd", "mule");
    addRunnerCard(state, 710, "reserve-crowbar");
    addRunnerCard(state, 711, "reserve-fork");
    addRunnerCard(state, 712, "reserve-bodyguard");
    // A documented current test position, with visible earlier agenda steals.
    addCorpCardToHqForTest(state, 408, "stolen-three");
    addCorpCardToHqForTest(state, 406, "stolen-two");
    scoreRunnerAgendaForTest(state, 408);
    scoreRunnerAgendaForTest(state, 406);
    settlePublicInstallations(state);
    const refs = [sheet, mule].map((id) => {
      const ref = state.cardInstances[id]!.publicInstallation;
      expect(ref).toBeDefined();
      expect(ref).not.toBe(id);
      return ref!;
    });
    expect(new Set(refs).size).toBe(2);
    const before = structuredClone(state);
    const input = nativeInput(state, "runner");
    expect(state).toEqual(before);
    const rd = input.playerView.servers.find((s) => s.id === "rd")!;
    expect(
      rd.ice.filter((card) => card.runnerFutureEncounterAugmentation)
        .map((card) => card.instanceId).sort(),
    ).toEqual([...refs].sort());
    expect(rd.ice.find((card) => card.instanceId === refs[0])).toMatchObject({ definitionId: 703 });
    expect(rd.ice.find((card) => card.instanceId === refs[1])).toMatchObject({ definitionId: 691 });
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
  [6, "blocked", 704, false],
  [7, "satisfied", 704, false],
  [6, "blocked", 456, false],
  [7, "satisfied", 456, false],
  [7, "satisfied", 456, true],
] as const)(
  "preserves the full price of removing two scoring upgrades after the ICE at %i credits (%s, ICE %i, later shortfall %s)",
  (credits, status, ice, shortfall) => {
    const state = runnerWithRig([[711, "fork"]]);
    const sources = ["line-a", "line-b"].map((id) =>
      addRezzedCorpRootForTest(state, 722, "r1", id),
    );
    addRezzedCorpIceForTest(state, ice, "r1", "remote-toll");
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
    const decision = chooseAiAction(input);
    if (credits === 6) {
      expect(target.recommendation).toBe("gain_credits_first");
      expect(decision.actionId).not.toBe(target.actionId);
      return;
    }
    const root = decision.decisionDebug!.planFirstDecision!;
    expect(root.selectedPlan?.moduleId).toBe("runner.contest_remote");
    expect(decision.actionId).toBe(target.actionId);
    let next = apply(state, currentOffer(input, "start_run", "r1"));
    const actions: string[] = [];
    // Separate controlled encounter: keep the admitted root, but remove one
    // credit before the Engine generates the still-affordable break offer.
    if (shortfall) next.runner.credits--;
    const before = shortfall ? structuredClone(next) : state;
    for (let step = 0; next.run && step < 10; step++) {
      const current = nativeInput(next, "runner");
      if (!current.legalActions.length) {
        next = apply(
          next,
          offered(next, "corp", (a) => a.type === "decline_rez"),
        );
        continue;
      }
      const d = chooseAiAction(current);
      const plan = d.decisionDebug!.planFirstDecision!;
      const action = current.legalActions.find(
        (a) => a.actionId === d.actionId,
      )!;
      expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(plan.rootPlanInstanceId).toBe(root.rootPlanInstanceId);
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: next.stateVersion,
        stepId: plan.selectedStep!.stepId,
        planInstanceId: plan.leafExecutorInstanceId,
      });
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      const chosen = d.decisionDebug?.actionAlternatives?.find(
        (a) => a.selected,
      );
      expect(chosen?.actionId).toBe(action.actionId);
      expect(chosen?.excluded).not.toBe(true);
      if (shortfall) {
        expect(
          current.legalActions.some((a) => a.type === "break_subroutine"),
        ).toBe(true);
        expect(action.payload?.encounterWillEndRun).toBe(true);
        expect(plan.assessmentEvidenceCodes).not.toContain(
          "runner_full_path_commitment_preserved",
        );
      }
      actions.push(action.type);
      next = apply(next, action, d.selectedChoices);
    }
    expect(next.run).toBeUndefined();
    assertReplay(before, next);
    if (shortfall) {
      expect(next.runner.credits).toBe(credits - 1);
      expect(next.corp.archives).not.toContain(sources[0]);
      return;
    }
    expect(actions).toContain("break_subroutine");
    expect(actions.filter((t) => t === "trash_accessed_card")).toHaveLength(2);
    expect(next.corp.archives).toEqual(expect.arrayContaining(sources));
    expect(next.runner.credits).toBe(0);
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
    assertReplayFacts(checkpoint.validation);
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
  settlePublicInstallations(state);
  const observedRef = state.cardInstances[observed]!.publicInstallation;
  const rezzedRef = state.cardInstances[rezzed]!.publicInstallation;
  expect(observedRef).toBeDefined();
  expect(rezzedRef).toBeDefined();
  expect(observedRef).not.toBe(rezzedRef);
  expect(observedRef).not.toBe(observed);
  expect(rezzedRef).not.toBe(rezzed);
  const input = nativeInput(state, "runner");
  const remote = input.playerView.servers.find((s) => s.id === "r1")!;
  expect(remote.root).toMatchObject([
    { instanceId: observedRef, definitionId: 722, known: true, rezzed: false },
    { known: false, rezzed: false },
    { instanceId: rezzedRef, definitionId: 722, known: true, rezzed: true },
  ]);
  expect(remote.root[1]?.definitionId).toBeUndefined();
  const alternatives = remote.runnerScoringRemoteTrashQuote!.alternatives;
  expect(alternatives).toHaveLength(4);
  expect(alternatives).toContainEqual(
    expect.objectContaining({
      removedSourceIds: [observedRef, rezzedRef],
      runnerCreditCost: 6,
    }),
  );
  expect(JSON.stringify(remote)).not.toContain(unobserved);
  // One visible rez (3), two basic advances (2), and two repriced bonuses (4).
  for (const [credits, capacity] of [
    [8, 3],
    [9, 4],
  ] as const) {
    const projected = structuredClone(state);
    projected.corp.credits = credits;
    const visible = nativeInput(projected, "runner").playerView.servers.find(
      (s) => s.id === "r1",
    )!;
    expect(
      visible.runnerScoringRemoteTrashQuote!.alternatives.find(
        (line) => !line.removedSourceIds.length,
      )?.maxAdvancement,
    ).toBe(capacity);
    expect(JSON.stringify(visible)).not.toContain(unobserved);
  }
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
