import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerDefenseSupportSignals } from "../defense-recovery/defense-signals";
import { visibleRunnerTraceThreat } from "../visible-runner-threat";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import { runnerReactiveDefenseOutputFacts } from "./reactive-defense-role-facts";
import fixture from "./fixtures/wartungsfenster-test-decks.json";

beforeEach(resetResidentPlanPortfolioMemory);

function execute(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}

/** Current Engine actions and generated semantics on an authored visible board.
 * Supporting trace cards are actually installed, with their real costs. */
function nativeEvaluation(
  source = 644,
  traceThreat = true,
  installed: readonly number[] = [],
) {
  const additionalCards = [187, 188, 212, 644];
  const runnerDeck: DeckDefinition = {
    ...fixture.decks.runner,
    id: "native-trace-defense-functional-coverage",
    side: "runner",
    cards: [
      ...fixture.decks.runner.cards.filter(
        (card) => !additionalCards.includes(card.id),
      ),
      ...additionalCards.map((id) => ({ id, quantity: 1 })),
    ],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `native-trace-functional-${source}-${traceThreat}-${installed.join("-")}`,
      traceRulesProfile: "modern_open",
      runnerDeck,
      corpDeck: { ...fixture.decks.corp, side: "corp" },
    }),
  );
  const board = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCredits(20)
    .withRunnerClicks(4)
    .withCorpHqSize(0);
  if (traceThreat) board.withRezzedCorpIceOnServer("rd", 658);
  for (const id of installed) {
    RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(id);
    const install = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "install_card" &&
        action.source !== undefined &&
        state.cardInstances[action.source]?.definitionId === id,
    );
    if (!install) throw Error("Missing native trace-support installation");
    state = execute(state, install);
  }
  RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(source);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const evaluations = evaluateRunnerHandDevelopment({
    input,
    actionCandidates: candidates,
    ...(input.ownDeckCapabilities
      ? { deckCapabilities: input.ownDeckCapabilities }
      : {}),
  });
  const evaluation = evaluations.find((card) => card.definitionId === source);
  if (!evaluation) throw Error("Missing native trace-defense hand evaluation");
  return { state, input, candidates, evaluations, evaluation };
}

it("projects final trace failure as a new function admitted by the actual Defense owner", () => {
  expect(AI_HINTS_BY_CARD.get(644)?.effects).toContainEqual({
    kind: "trace_defense",
    scope: "trace",
    timing: "trace_window",
    target: "trace.final_unsuccessful",
    finite: true,
  });
  const current = nativeEvaluation();
  expect(visibleRunnerTraceThreat(current.input)).toBe(true);
  expect(current.evaluation).toMatchObject({
    developmentRole: "defense_support",
    currentNeed: "setup",
    deferReason: "none",
    persistentInstallEvaluation: {
      capabilityDelta: "new_coverage",
      newFunctionalCoverage: ["trace_final_unsuccessful"],
    },
  });
  const support = runnerDefenseSupportSignals(
    current.input,
    current.candidates,
    current.evaluations,
  );
  expect(support.defenseSupportInstallActionIds).toContain(
    current.evaluation.legalActionId,
  );

  // Isolate this capability while preserving exact native offers, their costs,
  // the PlayerView action set and the current planning identity.
  current.input.legalActions = current.input.legalActions.filter(
    (action) =>
      action.actionId === current.evaluation.legalActionId ||
      ["gain_credit", "end_turn"].includes(action.type),
  );
  current.input.playerView.legalActions = current.input.legalActions;
  current.input.planningStateIdentity = buildPlanningStateIdentity(
    current.input,
  );
  const decision = chooseAiAction(current.input);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(decision).toMatchObject({
    actionId: current.evaluation.legalActionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(plan?.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(plan?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: current.state.stateVersion,
    planInstanceId: plan?.selectedStep?.planInstanceId,
    stepId: plan?.selectedStep?.stepId,
  });
  const install = getLegalActions(current.state, "runner").find(
    (action) => action.actionId === decision.actionId,
  )!;
  const after = execute(current.state, install);
  expect(after.runner.rig.hardware).toContain(install.source);
  expect(after.runner.credits).toBe(17);
  expect(after.runner.clicks).toBe(3);
  const replay = replayEvents(
    current.state,
    after.eventLog.slice(current.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});

it("retains the function but holds its installation without visible trace need", () => {
  const current = nativeEvaluation(644, false);
  expect(visibleRunnerTraceThreat(current.input)).toBe(false);
  expect(current.evaluation).toMatchObject({
    developmentRole: "defense_support",
    currentNeed: "none",
    persistentInstallEvaluation: {
      capabilityDelta: "new_coverage",
      newFunctionalCoverage: ["trace_final_unsuccessful"],
    },
  });
  const support = runnerDefenseSupportSignals(
    current.input,
    current.candidates,
    current.evaluations,
  );
  expect(support.defenseSupportInstallActionIds).not.toContain(
    current.evaluation.legalActionId,
  );
});

it.each([
  [188, ["trace_base_link", "trace_link_boost"]],
  [212, ["trace_link_boost"]],
  [187, ["trace_success_effect_cancel"]],
] as const)(
  "keeps final failure independent of installed trace intervention %i",
  (installed, coverage) => {
    const current = nativeEvaluation(644, true, [installed]);
    expect(current.evaluation.persistentInstallEvaluation).toMatchObject({
      capabilityDelta: "new_coverage",
      newFunctionalCoverage: ["trace_final_unsuccessful"],
      installedSameFunctionalGroupCount: 0,
      duplicateRole: "none",
    });
    expect(
      current.evaluation.persistentInstallEvaluation
        ?.existingFunctionalCoverage,
    ).toEqual(expect.arrayContaining([...coverage]));
  },
);

it("keeps paid success-effect cancellation distinct and out of fictitious income", () => {
  const current = nativeEvaluation(187, true, [644]);
  expect(current.evaluation.developmentRole).toBe("defense_support");
  expect(current.evaluation.persistentInstallEvaluation).toMatchObject({
    capabilityDelta: "new_coverage",
    newFunctionalCoverage: ["trace_success_effect_cancel"],
    installedSameFunctionalGroupCount: 0,
  });
  expect(
    current.evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).not.toContain("economy_engine");
  expect(
    current.evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).not.toContain("action_economy");
});

it("preserves independent real outputs alongside typed reactive trace defense", () => {
  const trace = AI_HINTS_BY_CARD.get(644)?.effects ?? [];
  expect(runnerReactiveDefenseOutputFacts(trace)).toEqual({
    economy: false,
    drawOrSearch: false,
    actionEconomy: false,
  });
  const genuineEconomyAndDraw = [
    ...(AI_HINTS_BY_CARD.get(625)?.effects ?? []),
    ...(AI_HINTS_BY_CARD.get(634)?.effects ?? []),
  ];
  expect(
    runnerReactiveDefenseOutputFacts([...trace, ...genuineEconomyAndDraw]),
  ).toMatchObject({
    economy: true,
    drawOrSearch: true,
  });
});
