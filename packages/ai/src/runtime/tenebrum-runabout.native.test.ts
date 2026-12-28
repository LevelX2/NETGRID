import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { runnerEncounterPaymentForAction } from "./runner-encounter-credit-budget";
import { runnerRunPathCreditBudgetWithVisiblePools } from "../run-analysis/visible-run-credit-budget";
import {
  apply,
  encounterIce,
  finishRun,
  nextTurn,
  tenebrumRunnerDeck,
  tenebrumSetup,
} from "../../../engine/src/test-fixtures/tenebrum-fixture";
import type { GameState, VisibleCard } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";

afterEach(resetResidentPlanPortfolioMemory);
function runaboutCreditPool(card: VisibleCard | undefined) {
  return card?.counterDisplays?.find(
    (display) =>
      display.creditPool?.refresh?.timing === "run_start" &&
      display.creditPool.uses?.includes("using_icebreaker_during_run_non_noisy"),
  )?.creditPool;
}

function inputFor(s: GameState) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: tenebrumRunnerDeck.id,
      side: "runner",
      cards: tenebrumRunnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
function choose(s: GameState) {
  const input = inputFor(s);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan?.selectedStep).toBeDefined();
  if (plan?.lane === "engine_window") {
    expect(plan.engineWindowAction).toMatchObject({
      actionId: action.actionId,
    });
    expect(plan.executionOrigin).toMatchObject({
      stateVersion: s.stateVersion,
      timingPoint: s.timingPoint,
    });
  } else {
    expect(plan?.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: s.stateVersion,
    });
  }
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return { input, decision, action, state: result.state };
}

it.each([true, false])(
  "native run owner uses the actual run-bound Stealth reserve (active=%s)",
  (active) => {
    const f = tenebrumSetup();
    let s = nextTurn(f.state);
    if (!active) moveRunnerCardToGrip(s, 1053);
    s.runner.credits = active ? 0 : 20;
    const before = structuredClone(s);
    const prior = inputFor(s);
    const runabout = prior.playerView.own.rig!.find(
      (c) => c.instanceId === f.runabout,
    )!;
    const pool = runaboutCreditPool(runabout);
    if (active)
      expect(pool?.runStartQuote).toMatchObject({
        sourceCardInstanceId: f.runabout,
        sourceDefinitionId: 1053,
        stateVersion: s.stateVersion,
        assumption: "next_run_starts_with_source_active",
        amount: 1,
      });
    else expect(pool?.runStartQuote).toBeUndefined();
    expect(
      runnerRunPathCreditBudgetWithVisiblePools(
        s.runner.credits,
        prior.playerView.own.rig!,
      ).stealthCreditsBySourceId?.[f.runabout] ?? 0,
    ).toBe(active ? 1 : 0);
    s = encounterIce(s, "hq", 449);
    const outcome = choose(s);
    expect(outcome.action.type).toBe(
      active ? "break_subroutine" : "continue_run",
    );
    expect(
      outcome.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    if (active) {
      expect(
        runnerEncounterPaymentForAction(outcome.input, outcome.action),
      ).toMatchObject({ affordable: true, cashCost: 0, restrictedSpent: 2 });
      expect(outcome.state.run?.brokenSubroutineIndexes).toEqual([0]);
      const exhausted = inputFor(outcome.state);
      expect(
        runaboutCreditPool(
          exhausted.playerView.own.rig!.find((c) => c.instanceId === f.runabout),
        )?.runStartQuote,
      ).toBeUndefined();
      expect(
        runnerRunPathCreditBudgetWithVisiblePools(
          0,
          exhausted.playerView.own.rig!,
        ).stealthCreditsBySourceId?.[f.runabout] ?? 0,
      ).toBe(0);
      outcome.state = finishRun(outcome.state);
      expect(outcome.state.cardInstances[f.breaker]?.counters?.bit).toBe(1);
    } else {
      expect(outcome.state.run).toBeUndefined();
      expect(outcome.state.runner.credits).toBe(20);
    }
    expect(validateGameState(outcome.state).ok).toBe(true);
    const replay = replayEvents(
      before,
      outcome.state.eventLog.filter(
        (e) => e.stateVersionAfter > before.stateVersion,
      ),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(outcome.state));
  },
);

it("selects a run using the conditional reserve, then pays the same native path through access", () => {
  const f = tenebrumSetup();
  let s = nextTurn(f.state);
  // Controlled, fully public winning target; all actions from this frame are native.
  for (let n = 0; n < 3; n++) scoreRunnerAgendaForTest(s, 588);
  const agenda = putCorpRootInRemote(s, 588);
  s.cardInstances[agenda]!.faceup = true;
  removeFromAllZones(s, f.ice);
  s.corp.servers.find((server) => server.id === "r1")!.ice.push(f.ice);
  Object.assign(s.cardInstances[f.ice]!, {
    zone: { side: "corp", zone: "serverIce", serverId: "r1" },
    faceup: true,
    rezzed: true,
  });
  s.runner.credits = 0;
  const before = structuredClone(s);
  const observed: string[] = [];
  for (let n = 0; n < 14 && !s.winner; n++) {
    const outcome = choose(s);
    if (n === 0) {
      expect(outcome.action).toMatchObject({
        type: "start_run",
        payload: { serverId: "r1" },
      });
      expect(outcome.state.cardInstances[f.runabout]?.counters?.bit).toBe(1);
      expect(
        outcome.decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            actionId: outcome.action.actionId,
            witnessValid: true,
            selectedInLine: true,
          }),
        ]),
      );
    }
    if (outcome.action.type === "break_subroutine") {
      expect(outcome.action.source).toBe(f.breaker);
      expect(
        runnerEncounterPaymentForAction(outcome.input, outcome.action),
      ).toMatchObject({ affordable: true, cashCost: 0, restrictedSpent: 2 });
      expect(outcome.state.cardInstances[f.runabout]?.counters?.bit ?? 0).toBe(
        0,
      );
      expect(outcome.state.cardInstances[f.breaker]?.counters?.bit ?? 0).toBe(
        0,
      );
    }
    observed.push(outcome.action.type);
    s = outcome.state;
  }
  expect(observed).toEqual(
    expect.arrayContaining(["start_run", "break_subroutine", "steal_agenda"]),
  );
  expect(s.winner).toBe("runner");
  expect(s.runner.credits).toBe(0);
  expect(
    replayEvents(before, s.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
});

it("prepares the deck through a native memory plan without borrowing its future run credit", () => {
  const f = tenebrumSetup(449, false, 251);
  let s = nextTurn(f.state);
  RealEngineFixtureBuilder.forState(s).withRunnerGripSize(0);
  for (const definitionId of [224, 149, 283]) {
    const source = moveRunnerCardToGrip(s, definitionId);
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
  }
  moveRunnerCardToGrip(s, 223);
  moveRunnerCardToGrip(s, 1053);
  for (const definitionId of [251, 251, 1041]) {
    const id = s.runner.stack.find(
      (id) => s.cardInstances[id]!.definitionId === definitionId,
    )!;
    s.runner.stack = s.runner.stack.filter((c) => c !== id);
    s.runner.grip.push(id);
    s.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  s.runner.credits = 15;
  for (const server of ["rd", "archives"] as const) {
    addRezzedCorpIceForTest(s, 491, server, `tenebrum_setup_wall_${server}`);
  }
  for (const server of s.corp.servers)
    for (const id of server.ice)
      Object.assign(s.cardInstances[id]!, {
        faceup: true,
        rezzed: true,
        strengthModifier: 8,
      });
  expect(getPlayerView(s, "runner").own.memoryUsed).toBe(
    getPlayerView(s, "runner").own.memoryLimit,
  );
  const before = structuredClone(s);
  const outcome = choose(s);
  expect({
    type: outcome.action.type,
    source: outcome.action.source,
    plan: outcome.decision.decisionDebug?.planFirstDecision?.selectedPlan
      ?.moduleId,
  }).toMatchObject({
    type: "install_card",
    source: f.runabout,
    plan: "runner.develop_board_and_hand",
  });
  expect(outcome.state.runner.credits).toBe(s.runner.credits - 6);
  expect(getPlayerView(outcome.state, "runner").own.memoryLimit).toBe(
    getPlayerView(s, "runner").own.memoryLimit! + 1,
  );
  expect(outcome.state.cardInstances[f.runabout]?.counters?.bit ?? 0).toBe(0);
  expect(
    replayEvents(before, outcome.state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(outcome.state) });
  expect(
    outcome.decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: outcome.action.actionId,
        witnessValid: true,
        selectedInLine: true,
      }),
    ]),
  );
  expect(
    runaboutCreditPool(
      inputFor(outcome.state).playerView.own.rig!.find(
        (c) => c.instanceId === f.runabout,
      ),
    )?.runStartQuote,
  ).toMatchObject({ stateVersion: outcome.state.stateVersion, amount: 1 });
  expect(validateGameState(outcome.state)).toMatchObject({ ok: true });
});

it.each(["version", "source", "definition", "amount"] as const)(
  "rejects drift in the Engine's conditional run quote (%s)",
  (drift) => {
    const f = tenebrumSetup();
    const input = inputFor(f.state);
    const quote = runaboutCreditPool(
      input.playerView.own.rig!.find((c) => c.instanceId === f.runabout),
    )!.runStartQuote!;
    expect(quote).toBeDefined();
    if (drift === "version") quote.stateVersion--;
    if (drift === "source") quote.sourceCardInstanceId = f.breaker;
    if (drift === "definition") quote.sourceDefinitionId = 1041;
    if (drift === "amount") quote.amount++;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "runner_run_start_credit_quote_binding_invalid",
    );
  },
);

it("defers the expensive independent reserve without a useful memory milestone despite sufficient cash", () => {
  const f = tenebrumSetup(449, false);
  let s = nextTurn(f.state);
  RealEngineFixtureBuilder.forState(s).withRunnerGripSize(0);
  const reserve = moveRunnerCardToGrip(s, 1053);
  const outcome = choose(s);
  expect(s.runner.credits).toBeGreaterThanOrEqual(6);
  expect(outcome.action.source).not.toBe(f.runabout);
  expect(outcome.decision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        moduleId: "runner.recurring_economy",
        target: { kind: "card", id: reserve },
        phase: "hold",
      }),
    ]),
  );
  expect(validateGameState(outcome.state)).toMatchObject({ ok: true });
});
