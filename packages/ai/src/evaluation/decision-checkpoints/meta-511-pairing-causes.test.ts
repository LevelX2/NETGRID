import { expectRecordedDraw } from "./recorded-draw.test-support";
import { expectedPlanId, expectedRunExecutor } from "../../test-fixtures/expected-plan-id.test-support";
import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  quoteCorpPunishRoute,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { runnerDefenseHandBufferFacts } from "../../runner/defense-recovery/defense-signals";

function load(key: string, kind: string) {
  return JSON.parse(
    readFileSync(
      new URL(
        `./fixtures/meta-511-causes/${key}-${kind}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
}
function decisionAt(key: string, alter?: (state: GameState) => void) {
  const cp = load(key, "native");
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  const state = load(key, "engine-state") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  alter?.(state);
  const current = buildAiDecisionInput(state, cp.actor, {
    ownDeckSnapshot: cp.input.ownDeckSnapshot, difficulty: cp.input.difficulty,
    profileId: cp.input.profileId, eventTail: cp.input.eventTail,
  });
  const input: AiDecisionInput = {
    ...current,
    ...buildAiDecisionInputDto(current),
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(input, {
    quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    stepId: pf.selectedStep!.stepId,
    planInstanceId: pf.leafExecutorInstanceId,
  });
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return { input, state, decision, pf };
}
function applySelected(result: ReturnType<typeof decisionAt>) {
  const action = result.input.legalActions.find(
    (a) => a.actionId === result.decision.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(result.state.stateVersion);
  const applied = applyAction(result.state, {
    matchId: result.state.matchId,
    side: result.input.side,
    actionId: action.actionId,
    clientKnownStateVersion: result.state.stateVersion,
    ...(result.decision.selectedChoices
      ? { selectedChoices: result.decision.selectedChoices }
      : {}),
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw new Error("native selected Engine action rejected");
  return applied.state;
}
afterEach(resetResidentPlanPortfolioMemory);

it("SP-565 admits the original free ETR when every paid continuation is inadmissible", () => {
  const r = decisionAt("g15d170");
  expect(r.input.legalActions.find(a => a.actionId === r.decision.actionId)).toMatchObject({
    type: "continue_run", source: "game_rule", timingPoint: "run.encounter_ice",
    costs: [], payload: { encounterContinue: true, encounterWillEndRun: true },
  });
  expect(r.pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(r.pf.rootPlanInstanceId).toBe(
    expectedPlanId("runner.pressure_central", "central:hq"),
  );
  expect(r.pf.leafExecutorInstanceId).toBe(
    expectedRunExecutor(r.input),
  );
  const state = applySelected(r);
  expect(state.run).toBeUndefined();
  expect(state.runner.credits).toBe(13);
  expect(state.runner.clicks).toBe(1);
  expect(hashGameState(state)).toBe(hashGameState(applySelected(r)));
});
it("SP-565 retains access when its paid continuation is actually funded and admitted", () => {
  const r = decisionAt("g15d170", (state) => {
    state.runner.credits = 100;
  });
  expect(r.input.legalActions.find(a => a.actionId === r.decision.actionId)).toMatchObject({
    type: "continue_run", source: "game_rule", timingPoint: "run.encounter_ice",
    costs: [{ credits: 1 }],
    payload: { encounterContinue: true, encounterWillEndRun: false, payOrEndRunSubroutinePayment: 1 },
  });
  expect(r.pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  const state = applySelected(r);
  expect(state.run).toBeDefined();
  expect(state.runner.credits).toBe(99);
});
it.each(["g1d120", "g16d29"])(
  "SP-566 preserves the achieved native damage buffer at %s",
  (key) => {
    const r = decisionAt(key);
    expect(
      runnerDefenseHandBufferFacts(r.input, [], () => false).minimumHandBuffer,
    ).toBe(4);
    expect(r.input.playerView.own.gripOrHq).toHaveLength(4);
    const state = applySelected(r);
    expect(state.runner.grip).toHaveLength(4);
  },
);
it("SP-566 allows cash conversion when it preserves the known buffer", () => {
  const r = decisionAt("g16d29", (state) => {
    const card = state.runner.stack.shift()!;
    state.runner.grip.push(card);
    state.cardInstances[card]!.zone = { side: "runner", zone: "grip" };
  });
  expect(r.input.playerView.own.gripOrHq).toHaveLength(5);
  const cash = r.input.legalActions.find(a => a.type === "play_event" &&
    r.input.playerView.own.gripOrHq.some(c => c.instanceId === a.source && c.definitionId === 309),
  )!;
  expect(cash).toBeDefined();
  // Availability of this safe conversion is independent of whether the global
  // chooser currently prefers a funded central run over additional income.
  const converted = applySelected({ ...r, decision: { actionId: cash.actionId, reasonCode: "test.native_cash_control",
    explanation: "Execute the legal conversion with a preserved buffer", consideredActionIds: [cash.actionId], fallbackUsed: false } });
  expect(converted.runner.grip).toHaveLength(4);
  expect(converted.runner.credits).toBeGreaterThan(r.state.runner.credits);
});
it("SP-566 preserves the buffer after the original Stakeout draw without resetting turn memory", () => {
  const first = decisionAt("g16d28", (state) => {
    expect(state.eventLog.at(-1)?.publicPayload.turnActionOrdinalEnd).toBe(2);
    state.turnActionsSpent = 2;
  });
  expect(referencesDefaultDeckCard(first.decision.actionId, 182)).toBe(true);
  const state = applySelected(first);
  const cp = load("g16d29", "native");
  expectRecordedDraw(state, load("g16d29", "engine-state"), cp.stateHash);
  const current = buildAiDecisionInput(state, cp.actor, {
    ownDeckSnapshot: cp.input.ownDeckSnapshot, difficulty: cp.input.difficulty,
    profileId: cp.input.profileId,
  });
  const input: AiDecisionInput = {
    ...current,
    ...buildAiDecisionInputDto(current),
  };
  // The actual preceding decision owns the live memory; do not restore D29.
  const decision = chooseAiAction(input, {
    quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  expect(
    applySelected({
      input,
      state,
      decision,
      pf: decision.decisionDebug!.planFirstDecision!,
    }).runner.grip,
  ).toHaveLength(4);
});
it("SP-564 selects the native guaranteed Chance punish route above printed Trace 5", () => {
  const r = decisionAt("g12d79");
  expect(r.decision.actionId).toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 496, 3));
  expect(r.pf.selectedPlan?.moduleId).toBe("corp.execute_punish_sequence");
  const state = applySelected(r);
  expect(state.pendingChoice?.kind).toBe("bid_amount");
  expect(state.pendingChoice?.options.some((o) => o.id === "bid_7")).toBe(true);
});
