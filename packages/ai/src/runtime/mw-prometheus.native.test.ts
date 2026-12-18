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
