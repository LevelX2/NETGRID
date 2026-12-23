import { sanitizeCounterDisplay } from "../../input-dto/counter-display";
import { validateRunStartCreditPools } from "../../input-dto/player-resources";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import {
  toRunnerTurn,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { visibleRunnerRunContinuationBoard } from "../../../../engine/src/game/view/runner-run-continuation-board";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";

const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  id: "stealth-breach-native",
  cards: [
    { id: 1188, quantity: 3 },
    { id: 1192, quantity: 2 },
    { id: 1179, quantity: 1 },
    { id: 1204, quantity: 2 },
    { id: 1205, quantity: 3 },
    { id: 1262, quantity: 2 },
    { id: 1296, quantity: 1 },
    { id: 1258, quantity: 2 },
    { id: 1282, quantity: 1 },
    { id: 1214, quantity: 1 },
    { id: 595, quantity: 12 },
  ],
};
const snapshot = {
  side: "runner" as const,
  deckSnapshotId: "stealth-breach-native",
  cards: runnerDeck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
};
afterEach(resetResidentPlanPortfolioMemory);
function frame(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: snapshot,
  });
}
function source(state: GameState, id: number, zone: "grip" | "rig" = "grip") {
  const cards =
    zone === "grip"
      ? state.runner.grip
      : [...state.runner.rig.programs, ...state.runner.rig.resources];
  return cards.find(
    (instance) => state.cardInstances[instance]!.definitionId === id,
  )!;
}
function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `stealth-breach:${state.stateVersion}:${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}
function choose(state: GameState) {
  const input = frame(state),
    decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const plan = decision.decisionDebug!.planFirstDecision!;
  if (plan.selectedStep!.planInstanceId === "rules.window_resolution") {
    expect(plan.selectedStep!.stepId).toBe(
      `${input.playerView.timingPoint}:${state.stateVersion}`,
    );
  } else {
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
  }
  return { input, decision, action };
}
function fundingFixture(credits = 13, noisy = false) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `stealth-access-${credits}-${noisy}`,
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCredits(credits)
    .withRunnerClicks(4)
    .withRunnerCardInGrip(1188)
    .withRunnerCardInGrip(1205)
    .withRunnerCardInGrip(1282)
    .withRunnerCardInGrip(1214)
    .withRunnerProgramInstalled(noisy ? 1179 : 1192)
    .withRunnerResourceInstalled(1296);
  state.runner.memoryUsed = 1;
  for (const server of ["hq", "rd"] as const)
    addRezzedCorpIceForTest(state, 491, server, `known-wall-${server}`);
  return state;
}
it("freely installs the accumulating Stealth source, then chooses the Tech Hit and pays the native break from that source", () => {
  const before = fundingFixture();
  const first = choose(before);
  expect(first.action.type).toBe("install_card");
  expect(first.action.source).toBe(source(before, 1188));
  expect(first.decision.evidence).toContain(
    "plan_module:runner.develop_board_and_hand",
  );
  expect(first.action.runnerInitialPoolInstallQuote?.complete).toBe(true);
  let state = apply(before, first.action);
  const stealth = source(state, 1188, "rig");
  expect(cardCounterAmount(state, stealth, "bit")).toBe(2);
  const second = choose(state);
  expect(second.action.source).toBe(source(state, 1205));
  expect(second.decision.evidence).toContain(
    "plan_module:runner.pressure_central",
  );
  state = apply(state, second.action);
  const cash = state.runner.credits;
  let breaks = 0,
    accesses = 0;
  for (let count = 0; count < 30 && state.run && !state.winner; count++) {
    const step = choose(state);
    if (step.action.type === "break_subroutine") breaks++;
    if (step.action.type === "access_card") accesses++;
    state = apply(
      state,
      step.action,
      step.decision.selectionKind === "direct"
        ? step.decision.selectedChoices
        : undefined,
    );
  }
  expect(state.run).toBeUndefined();
  expect(breaks).toBe(1);
  expect(accesses).toBe(2);
  expect(cardCounterAmount(state, stealth, "bit")).toBe(0);
  const exhausted = frame(state).playerView.own.rig!.find(
    (c) => c.instanceId === stealth,
  )!;
  expect(exhausted.counterDisplays).toContainEqual(
    expect.objectContaining({
      amount: 0,
      creditPool: expect.objectContaining({
        runStartQuote: expect.objectContaining({
          assumption: "next_run_starts_with_accumulating_source_active",
          amount: 1,
          creditGain: 1,
        }),
      }),
    }),
  );
  expect(state.runner.credits).toBe(cash);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
it.each([
  { credits: 5, noisy: false },
  { credits: 13, noisy: true },
])(
  "does not buy a legal source without a financed compatible receiving path: %o",
  ({ credits, noisy }) => {
    const state = fundingFixture(credits, noisy);
    const result = choose(state);
    const install = result.input.legalActions.find(
      (a) => a.type === "install_card" && a.source === source(state, 1188),
    );
    expect(install).toBeDefined();
    const evaluation = evaluateRunnerHandDevelopment({
      input: result.input,
      deckCapabilities: result.input.ownDeckCapabilities!,
      strategicIntent: result.input.ownRunnerStrategicIntent!,
    }).find((e) => e.definitionId === 1188)!;
    expect(evaluation.installPreparation?.kind).not.toBe("run_access");
    expect(result.action.actionId).not.toBe(install!.actionId);
  },
);
function crewFixture(hit = 1204) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `crew-before-hit-${hit}`,
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCredits(8)
    .withRunnerClicks(4)
    .withRunnerCardInGrip(1262)
    .withRunnerCardInGrip(hit)
    .withRunnerCardInGrip(1282)
    .withRunnerCardInGrip(1214);
  return state;
}
it("freely installs an affordable Cop for the held HQ Hit and requotes the resulting additional access", () => {
  const before = crewFixture();
  const first = choose(before);
  expect(first.action.type).toBe("install_card");
  expect(first.action.source).toBe(source(before, 1262));
  expect(first.decision.evidence).toContain(
    "plan_module:runner.develop_board_and_hand",
  );
  const quote = first.action.runnerInitialPoolInstallQuote!;
  expect(quote.complete).toBe(true);
  const state = apply(before, first.action);
  if (!quote.complete) throw Error(quote.reason);
  expect(quote.after).toEqual(
    visibleRunnerRunContinuationBoard({
      ...state,
      stateVersion: before.stateVersion,
    }),
  );
  const second = choose(state);
  expect(second.action.source).toBe(source(state, 1204));
  expect(second.decision.evidence).toContain(
    "plan_module:runner.pressure_central",
  );
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
it("does not claim that a Cop improves a held Tech-only R&D Hit", () => {
  const state = crewFixture(1205),
    input = frame(state);
  const evaluation = evaluateRunnerHandDevelopment({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
    strategicIntent: input.ownRunnerStrategicIntent!,
  }).find((e) => e.definitionId === 1262)!;
  expect(
    input.legalActions.some(
      (a) => a.source === source(state, 1262) && a.type === "install_card",
    ),
  ).toBe(true);
  expect(evaluation.installPreparation?.kind).not.toBe("run_access");
});

it("preserves accumulating quotes in the DTO and rejects stale source, state and gain bindings", () => {
  const before = fundingFixture(),
    first = choose(before);
  const state = apply(before, first.action),
    input = frame(state);
  const card = input.playerView.own.rig!.find((c) => c.definitionId === 1188)!;
  const display = card.counterDisplays!.find(
    (d) => d.creditPool?.runStartQuote,
  )!;
  expect(
    sanitizeCounterDisplay(display).creditPool!.runStartQuote,
  ).toMatchObject({
    assumption: "next_run_starts_with_accumulating_source_active",
    amount: 3,
    creditGain: 1,
  });
  for (const change of [
    { creditGain: 2 },
    { sourceCardInstanceId: "unbound-source" },
    { stateVersion: state.stateVersion - 1 },
  ]) {
    const view = structuredClone(input.playerView);
    const altered = view.own
      .rig!.find((c) => c.instanceId === card.instanceId)!
      .counterDisplays!.find((d) => d.creditPool?.runStartQuote)!;
    Object.assign(altered.creditPool!.runStartQuote!, change);
    expect(() => validateRunStartCreditPools(view)).toThrow(
      "runner_run_start_credit_quote_binding_invalid",
    );
  }
});
