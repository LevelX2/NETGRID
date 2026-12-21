import { afterEach, expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildAiDecisionInput } from "./ai-decision-input";
import { assessKnownRezzedIcePath } from "../visible-run-analysis";
import { completeEncounterPaymentForBreaker } from "../runner/run-window/run-window-encounter-payment";
import {
  pureEndRunEncounterPayment,
  pureEndRunEncounterEconomics,
} from "../runner/run-window/run-window-pure-etr-economics";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);

function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "mw-prometheus-native-ai",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

it("uses the bound run window to break both harmful subroutines and earns native strain", () => {
  const setup = toRunnerTurn(onrV1Game("mw-prometheus-native-ai"));
  const ice = addRezzedCorpIceForTest(setup, 435, "hq", "prometheus-ai-banpei");
  const source = addInstalledRunnerProgramForTest(
    setup,
    1322,
    "prometheus-ai-source",
  );
  setup.runner.memoryUsed = 3;
  setup.runner.credits = 2;
  let state = apply(
    setup,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(state.timingPoint).toBe("run.encounter_ice");
  const before = structuredClone(state);
  for (let i = 0; i < 3; i += 1) {
    const currentInput = input(state);
    const decision = chooseAiAction(currentInput);
    const action = currentInput.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    if (i < 2)
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("runner.convert_run_window");
    else
      expect(
        decision.decisionDebug?.planFirstDecision?.engineWindowAction
          ?.reasonCode,
      ).toBe("engine_window_single_legal_resolution");
    expect(action?.type).toBe(i < 2 ? "break_subroutine" : "continue_run");
    if (i < 2) expect(action?.source).toBe(source);
    if (!action) throw Error("PROMETHEUS_AI_ACTION_NOT_BOUND");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  expect(state.runner.credits).toBe(0);
  expect(state.cardInstances[ice]!.counters?.strain).toBe(1);
  expect(state.cardInstances[source]!.counters?.strain).toBe(1);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(state),
  });

  // Same bound position, but no payable break exists; the planner must not invent one.
  before.runner.credits = 0;
  resetResidentPlanPortfolioMemory();
  const invalid = input(before);
  const decision = chooseAiAction(invalid);
  const chosen = invalid.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(chosen?.type).not.toBe("break_subroutine");
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});

it.each([false, true])(
  "prices the inner strength-five ICE after a complete outer break (specialist %s)",
  (specialist) => {
    const setup = toRunnerTurn(onrV1Game("mw-prometheus-path"));
    addRezzedCorpIceForTest(setup, 98, "hq", "sumo");
    addRezzedCorpIceForTest(setup, 449, "hq", "wall");
    const source = addInstalledRunnerProgramForTest(
      setup,
      1322,
      "a-prometheus",
    );
    const wallBreaker = specialist
      ? addInstalledRunnerProgramForTest(setup, 233, "z-dwarf")
      : undefined;
    setup.runner.memoryUsed = specialist ? 4 : 3;
    setup.runner.credits = 3;
    const view = input(setup).playerView;
    const route = view.servers.find((s) => s.id === "hq")!.ice;
    const price = (budget: number) =>
      assessKnownRezzedIcePath(route, view.own.rig!, budget);
    expect(price(2).canReachAccess).toBe(specialist);
    expect(price(3)).toMatchObject({
      canReachAccess: true,
      visibleBreakCost: specialist ? 2 : 3,
      sourceStrainAfterPath: { [source]: specialist ? 1 : 2 },
    });
    // Only the entry is controlled. Both current breaks remain legal and cost one.
    const state = apply(
      setup,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const frame = input(state);
    const decision = chooseAiAction(frame);
    const chosen = frame.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(
      frame.legalActions.some(
        (a) => a.type === "break_subroutine" && a.source === source,
      ),
    ).toBe(true);
    expect(chosen).toMatchObject({
      type: "break_subroutine",
      source: wallBreaker ?? source,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    const after = apply(
      state,
      "runner",
      (a) => a.actionId === decision.actionId,
    );
    const passed = apply(after, "runner", (a) => a.type === "continue_run");
    expect(passed.cardInstances[source]!.counters?.strain ?? 0).toBe(
      specialist ? 0 : 1,
    );
  },
);

it.each([3, 4])(
  "reserves the second pump before paying to pass Padlock with %i credits",
  (credits) => {
    const setup = toRunnerTurn(onrV1Game("mw-prometheus-pump"));
    addRezzedCorpIceForTest(setup, 98, "hq", "sumo");
    addRezzedCorpIceForTest(setup, 1133, "hq", "padlock");
    const source = addInstalledRunnerProgramForTest(setup, 1322, "prometheus");
    setup.runner.memoryUsed = 3;
    setup.runner.credits = credits;
    const state = apply(
      setup,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const frame = input(state);
    const pump = frame.legalActions.find(
      (a) => a.type === "pump_breaker" && a.source === source,
    )!;
    const payment = pureEndRunEncounterPayment(frame, pump)!;
    expect(payment.cost).toBe(2);
    expect(payment.rig.find((c) => c.instanceId === source)?.strength).toBe(4);
    expect(pureEndRunEncounterEconomics(frame, payment)?.totalCost).toBe(
      credits === 4 ? 4 : undefined,
    );
    const decision = chooseAiAction(frame);
    expect(decision.actionId === pump.actionId).toBe(credits === 4);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  },
);

it("charges source wear only for the actual break, not a payment to pass Sibyl", () => {
  const setup = toRunnerTurn(onrV1Game("mw-prometheus-sibyl"));
  addRezzedCorpIceForTest(setup, 98, "hq", "sumo");
  addRezzedCorpIceForTest(setup, 642, "hq", "sibyl");
  const source = addInstalledRunnerProgramForTest(setup, 1322, "prometheus");
  setup.runner.memoryUsed = 3;
  setup.runner.credits = 3;
  const state = apply(
    setup,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const frame = input(state);
  const breakOffer = frame.legalActions.find(
    (a) => a.type === "break_subroutine" && a.source === source,
  )!;
  const paymentOffer = frame.legalActions.find(
    (a) =>
      a.type === "continue_run" &&
      a.payload?.payOrEndRunSubroutinePayment === 2,
  )!;
  const broken = pureEndRunEncounterPayment(frame, breakOffer)!;
  const paid = pureEndRunEncounterPayment(frame, paymentOffer)!;
  expect(broken.rig.find((c) => c.instanceId === source)?.strength).toBe(4);
  expect(paid.rig.find((c) => c.instanceId === source)?.strength).toBe(5);
  expect(pureEndRunEncounterEconomics(frame, broken)?.totalCost).toBe(3);
  expect(pureEndRunEncounterEconomics(frame, paid)?.totalCost).toBe(3);
});

it("pays over-wear debt before gaining usable strength, even after an encounter pump expires", () => {
  const setup = toRunnerTurn(onrV1Game("mw-prometheus-debt"));
  addRezzedCorpIceForTest(setup, 98, "hq", "sumo");
  const source = addInstalledRunnerProgramForTest(setup, 1322, "prometheus");
  setup.runner.memoryUsed = 3;
  setup.runner.credits = 5;
  setup.cardInstances[source]!.counters = { strain: 7 };
  const state = apply(
    setup,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const frame = input(state);
  const breaker = frame.playerView.own.rig!.find(
    (c) => c.instanceId === source,
  )!;
  expect(breaker).toMatchObject({ strength: 0, strengthDebt: 2 });
  const payment = completeEncounterPaymentForBreaker(frame, breaker);
  expect(payment?.cost).toBe(5);
  expect(payment?.rig.find((c) => c.instanceId === source)).toMatchObject({
    strength: 0,
    strengthDebt: 3,
    counters: { strain: 8 },
  });
  const pumped = apply(
    state,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === source,
  );
  const next = input(pumped);
  const paid = completeEncounterPaymentForBreaker(
    next,
    next.playerView.own.rig!.find((c) => c.instanceId === source)!,
  );
  expect(paid?.cost).toBe(4);
  expect(paid?.rig.find((c) => c.instanceId === source)).toMatchObject({
    strength: 0,
    strengthDebt: 3,
    counters: { strain: 8 },
  });
});

it("keeps the selected Run owner through Geisterstadt allocation and approach on a controlled HQ route", () => {
  let s = toRunnerTurn(onrV1Game("mw-ghost-town-native-ai"));
  const virus = addInstalledRunnerProgramForTest(s, 1323, "ghost-town-ai");
  s.cardInstances[virus]!.counters = { virus: 3 };
  addInstalledRunnerProgramForTest(s, 233, "ghost-run-dwarf");
  s.runner.memoryUsed = 3;
  s.runner.credits = 8;
  s.corp.credits = 10;
  const ice = addRezzedCorpIceForTest(s, 449, "hq", "ghost-run-hq-ice");
  const before = structuredClone(s);
  function step(controlledStart = false) {
    const frame = input(s);
    // Restrict only the initial entry offer to the native HQ route. Both
    // subsequent decisions see the full current Engine offer and options.
    if (controlledStart)
      frame.legalActions = frame.legalActions.filter(
        (offer) =>
          offer.type === "start_run" && offer.payload?.serverId === "hq",
      );
    const pick = chooseAiAction(frame);
    const action = frame.legalActions.find(
      (offer) => offer.actionId === pick.actionId,
    );
    expect(pick.fallbackUsed || pick.timeoutUsed).toBe(false);
    if (!action) throw Error(JSON.stringify(pick));
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
      ...(pick.selectedChoices
        ? { selectedChoices: pick.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    s = result.state;
    return { pick, action };
  }
  const { pick, action } = step(true);
  expect(action.type).toBe("start_run");
  expect(s.pendingChoice?.source).toBe("runner_run.counter_bypass_allocate");
  const owner = pick.decisionDebug?.planFirstDecision?.rootPlanInstanceId;
  expect(owner).toBeDefined();
  const altered = input(s);
  altered.playerView.pendingChoice!.options[1]!.metadata!.runCounterBypassUsesRemaining =
    -1;
  expect(() => buildAiDecisionInputDto(altered)).toThrow(
    "invalid_run_counter_bypass_option_budget",
  );
  const allocate = step().pick;
  expect(allocate.selectedChoices?.selectedOptionIds).toEqual(["spend_1"]);
  expect(allocate.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    owner,
  );
  expect(s.cardInstances[virus]!.counters?.virus).toBe(1);
  expect(s.pendingChoice?.source).toBe("runner_run.counter_bypass_approach");
  const approach = step().pick;
  expect(approach.selectedChoices?.selectedOptionIds).toEqual(["bypass"]);
  expect(approach.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    owner,
  );
  expect(s.run?.runnerRunCounterBypass?.budgets[0]?.remaining).toBe(0);
  expect(s.run?.fullyBrokenIceIds ?? []).not.toContain(ice);
  expect(
    replayEvents(before, s.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(s),
  });
});
