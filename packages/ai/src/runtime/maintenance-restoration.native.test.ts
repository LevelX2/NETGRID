import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  addAllAtOnceGripCard,
  jackOutAllAtOnceRun,
} from "../../../engine/src/test-fixtures/all-at-once-fixture";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildAiDecisionInput } from "./ai-decision-input";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { strategicSupportPrograms } from "../runner/hand-development/strategic-support-development";

afterEach(resetResidentPlanPortfolioMemory);

function fixture(definition: number, wallet: boolean, clicks = 3) {
  let state = toRunnerTurn(
    onrV1Game(
      `normal-maintenance-restoration-${definition}-${wallet}-${clicks}`,
    ),
  );
  state.runner.credits = 30;
  state.runner.clicks = 12;
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [];
  const source = addAllAtOnceGripCard(state, definition, "restoration_source");
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  addAllAtOnceGripCard(state, 711, "restoration_breaker");
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === "restoration_breaker",
  );
  for (const definition of [710, 712]) {
    const id = addAllAtOnceGripCard(
      state,
      definition,
      `restoration_breaker_${definition}`,
    );
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  }
  addRezzedCorpIceForTest(state, 704, "hq", "restoration_ice");
  if (wallet) {
    addAllAtOnceGripCard(state, 715, "maintenance_wallet");
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === "maintenance_wallet",
    );
  }
  state = apply(
    state,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.serverId === "hq",
  );
  state = jackOutAllAtOnceRun(state);
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  state.runner.credits = 8;
  state.runner.clicks = clicks;
  state.corp.credits = 0;
  addAllAtOnceGripCard(state, 643, "restoration_cover");
  addAllAtOnceGripCard(state, 644, "restoration_trace");
  expect(validateGameState(state).ok).toBe(true);
  return { state, source };
}

function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, card] of Object.entries(state.cardInstances))
    if (card.owner === "runner" && id !== state.runner.identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  const current = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "native-normal-maintenance-restoration",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(current, buildAiDecisionInputDto(current));
  expect(current.playerView.opponent).not.toHaveProperty("gripOrHq");
  return current;
}

function execute(state: GameState, decision: AiDecision) {
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

it.each([false, true])(
  "classifies every normal multiaccess-run maintenance route (wallet: %s)",
  (wallet) => {
    const { state, source } = fixture(701, wallet);
    const current = input(state);
    expect(
      current.legalActions.some(
        (a) => a.type === "repair_card" && a.source === source,
      ),
    ).toBe(true);
    expect(() => chooseAiAction(current)).not.toThrow();
  },
);

it("keeps every income-maintenance payment route owned when the last action prevents immediate reuse", () => {
  const { state, source } = fixture(651, true, 1);
  const current = input(state);
  expect(
    current.legalActions.filter(
      (a) => a.type === "repair_card" && a.source === source,
    ),
  ).toHaveLength(3);
  const decision = chooseAiAction(current);
  expect(
    current.legalActions.find((a) => a.actionId === decision.actionId)!.type,
  ).not.toBe("repair_card");
  execute(state, decision);
});

it("restores the multiaccess provider, keeps the exact current payment and replays its state transition", () => {
  const { state, source } = fixture(701, true);
  const before = structuredClone(state);
  const current = input(state);
  const decision = chooseAiAction(current);
  const action = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("repair_card");
  expect(action.source).toBe(source);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  const next = execute(state, decision);
  expect(next.cardInstances[source]!.maintenance).toBeUndefined();
  expect(next.runner.credits).toBe(before.runner.credits);
  expect(next.runner.memoryUsed).toBe(before.runner.memoryUsed);
  const replay = replayEvents(
    before,
    next.eventLog.slice(before.eventLog.length),
  );
  expect(replay).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(next),
  });
  const followup = input(next);
  const run = chooseAiAction(followup);
  const runAction = followup.legalActions.find(
    (a) => a.actionId === run.actionId,
  )!;
  expect(runAction).toMatchObject({ type: "activated_card_ability", source });
  expect(run.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "runner.pressure_central",
  );
  const running = execute(next, run);
  expect(running.run?.accessCount).toBe(3);
  expect(running.cardInstances[source]!.maintenance).toBe(true);
});

it("keeps multiaccess restoration owned without spending the last action on an unusable follow-up", () => {
  const { state, source } = fixture(701, true, 1);
  const current = input(state);
  const decision = chooseAiAction(current);
  expect(
    current.legalActions.find((a) => a.actionId === decision.actionId)!.type,
  ).not.toBe("repair_card");
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  execute(state, decision);
});

it("preserves run funding instead of spending maintenance credits on an unfunded route", () => {
  const { state } = fixture(701, true);
  addRezzedCorpIceForTest(state, 704, "rd", "restoration_rd_ice");
  state.runner.credits = 0;
  const current = input(state);
  expect(current.legalActions.some((a) => a.type === "repair_card")).toBe(true);
  const decision = chooseAiAction(current);
  expect(
    current.legalActions.find((a) => a.actionId === decision.actionId)!.type,
  ).not.toBe("repair_card");
  execute(state, decision);
});

function conditionalSupportFixture(strain: number, credits = 12) {
  let state = toRunnerTurn(onrV1Game(`conditional-strength-${strain}-${credits}`));
  state.runner.credits = 30;
  state.runner.clicks = 12;
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [];
  for (const definition of [710, 711, 712]) {
    const id = addAllAtOnceGripCard(state, definition, `support_breaker_${definition}`);
    state = apply(state, "runner", (a) => a.type === "install_card" && a.source === id);
  }
  const ice = addRezzedCorpIceForTest(state, 17, "hq", "support_ice");
  state.cardInstances[ice]!.counters = { strain };
  const support = addAllAtOnceGripCard(state, 713, "conditional_support");
  state.runner.credits = credits;
  state.runner.clicks = 4;
  state.corp.credits = 0;
  expect(validateGameState(state).ok).toBe(true);
  return { state, support };
}

it("keeps conditional breaker strength in generated hints and admits its real visible consumer", () => {
  expect(AI_HINTS_BY_CARD.get(713)).toMatchObject({
    functionSignals: expect.arrayContaining(["icebreaker.strength_modifier"]),
    conditions: expect.arrayContaining([{ kind: "requires_encounter" }]),
  });
  const { state, support } = conditionalSupportFixture(1);
  const current = input(state);
  expect(strategicSupportPrograms(current, 3).map((s) => s.card.instanceId)).toContain(support);
  const decision = chooseAiAction(current);
  const action = current.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
    expect.arrayContaining([expect.objectContaining({
      moduleId: "runner.develop_board_and_hand",
      dedupeKey: `card:${support}`,
      viability: "ready",
    })]),
  );
  // An immediate access may outrank bounded inventory value. Admission must
  // survive in the real portfolio without forcing the current selection.
  expect(action.type).toBe("start_run");
  execute(state, decision);
});

it.each([[0, 12], [1, 3]])("defers conditional support without a matching counter or liquid reserve (%s/%s)", (strain, credits) => {
  const { state, support } = conditionalSupportFixture(strain!, credits!);
  const current = input(state);
  expect(strategicSupportPrograms(current, 3).map((s) => s.card.instanceId)).not.toContain(support);
  const decision = chooseAiAction(current);
  expect(current.legalActions.find((a) => a.actionId === decision.actionId)?.source).not.toBe(support);
  execute(state, decision);
});
