import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition } from "@netgrid/shared";
import { metaTenStandardDecks } from "../meta-ten-standard-decks.test-support";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

function deck(id: string): DeckDefinition {
  const source = metaTenStandardDecks.decks.find(
    (entry) => entry.standardDeckId === id,
  );
  if (!source) throw new Error("missing_service_retainer_fixture_deck:" + id);
  return {
    id,
    name: source.name,
    side: source.side,
    identity: source.identityCardId,
    cards: source.cards.map((entry) => ({
      id: entry.cardId,
      quantity: entry.quantity,
    })),
  };
}
afterEach(resetResidentPlanPortfolioMemory);

function fixture(options: {
  defended: boolean;
  handSize: number;
  decoder: boolean;
  incomeOnly?: boolean;
}) {
  const runnerDeck = deck("standard_runner_rd_express_v2");
  runnerDeck.id = "mw-service-retainer-native-runner";
  runnerDeck.cards.push({ id: 625, quantity: options.incomeOnly ? 3 : 1 });
  const corpDeck = deck("standard_corp_code_rot_bitte_eintreten_2026_07_16");
  for (const id of [491, 449, 456])
    if (!corpDeck.cards.some((entry) => entry.id === id))
      corpDeck.cards.push({ id, quantity: 1 });
  let state = createGameAfterSetup({
    seed: "mw-service-retainer-native-install",
    runnerDeck,
    corpDeck,
  });
  const applyType = (side: "corp" | "runner", type: string) => {
    const action = getLegalActions(state, side).find(
      (entry) => entry.type === type,
    );
    if (!action)
      throw new Error("missing_service_retainer_setup_action:" + type);
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    state = result.state;
  };
  applyType("corp", "mandatory_draw");
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  applyType("corp", "end_turn");
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(options.handSize)
    .withRunnerCardInGrip(625)
    .withRunnerCredits(10)
    .withCorpHqSize(0);
  if (options.decoder) builder.withRunnerProgramInstalled(226);
  if (options.defended)
    builder
      .withRezzedCorpIceOnServer("hq", 491)
      .withRezzedCorpIceOnServer("rd", 449)
      .withRezzedCorpIceOnServer("archives", 456);
  if (options.incomeOnly) {
    // Closed late-game investment: no remaining search/draw supply, three
    // income copies, blocked centrals. Keep all actually legal alternatives.
    for (const [id, card] of Object.entries(state.cardInstances))
      if (card.definitionId === 625 && !state.runner.grip.includes(id)) {
        removeEverywhere(state, id);
        state.runner.grip.push(id);
        card.zone = { side: "runner", zone: "grip" };
      }
    for (const id of state.runner.stack.splice(0)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
  }
  expect(state.activeSide).toBe("runner");
  expect(state.pendingChoice).toBeUndefined();
  return { state, runnerDeck };
}

function decisionFor(
  state: ReturnType<typeof fixture>["state"],
  runnerDeck: DeckDefinition,
) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((entry) => ({
        cardId: entry.id,
        quantity: entry.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  );
  expect(selected).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  const moduleId = plan.portfolio.find(
    (entry) => entry.instanceId === plan.leafExecutorInstanceId,
  )?.moduleId;
  expect(plan.route).toMatchObject({
    planInstanceId: plan.leafExecutorInstanceId,
    actionId: selected!.actionId,
    stateVersion: state.stateVersion,
    stepId: plan.selectedStep.stepId,
  });
  expect(plan.selectedStep.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.executionOrigin).toMatchObject({
    rootPlanInstanceId: plan.rootPlanInstanceId,
    leafPlanInstanceId: plan.leafExecutorInstanceId,
    side: "runner",
    stateVersion: state.stateVersion,
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  return { input, decision, selected: selected!, plan, moduleId };
}

function applySelected(
  state: ReturnType<typeof fixture>["state"],
  selected: ReturnType<typeof decisionFor>["selected"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: selected.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.state;
}

function replayMatches(
  initial: ReturnType<typeof fixture>["state"],
  state: ReturnType<typeof fixture>["state"],
) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}

it("installs Service Retainer through its actual development owner within a funded setup sequence", () => {
  expect(AI_HINTS_BY_CARD.get(625)).toMatchObject({
    aiSupportStatus: "ai_supported",
    costProfile: { clicks: 1, credits: 4 },
    effects: expect.arrayContaining([
      {
        kind: "economy",
        scope: "runner",
        timing: "start_of_turn",
        resource: "credits",
        target: "economy.turn_start_credit",
        amount: 1,
        repeatable: true,
      },
    ]),
  });
  const setup = fixture({
    defended: true,
    handSize: 0,
    decoder: false,
    incomeOnly: true,
  });
  let state = setup.state;
  expect(state.runner.grip).toHaveLength(3);
  const initial = structuredClone(state);
  const chosen = decisionFor(state, setup.runnerDeck);
  expect(chosen.selected.type).toBe("install_card");
  expect(state.cardInstances[chosen.selected.source]?.definitionId).toBe(625);
  expect(chosen.moduleId).toBe("runner.develop_board_and_hand");
  const before = state.runner.credits;
  state = applySelected(state, chosen.selected);
  expect(state.runner.credits).toBe(before - 4);
  expect(
    state.runner.rig.resources.some(
      (id) => state.cardInstances[id]?.definitionId === 625,
    ),
  ).toBe(true);
  expect(
    getLegalActions(state, "runner").some(
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source]?.definitionId === 625,
    ),
  ).toBe(true);
  // Classic Unique permits the paid installation and then cleans up copies.
  // The development owner must still reject an unproductive replacement.
  const followUp = decisionFor(state, setup.runnerDeck);
  expect(
    followUp.selected.type === "install_card" &&
      state.cardInstances[followUp.selected.source]?.definitionId === 625,
  ).toBe(false);
  const installedCredits = state.runner.credits;
  for (const [side, type] of [
    ["runner", "end_turn"],
    ["corp", "mandatory_draw"],
    ["corp", "end_turn"],
  ] as const) {
    const action = getLegalActions(state, side).find(
      (entry) => entry.type === type,
    );
    expect(action).toBeDefined();
    state = applySelected(state, action!);
    if (side === "runner") expect(state.runner.credits).toBe(installedCredits);
  }
  expect(state.runner.credits).toBe(installedCredits + 1);
  replayMatches(initial, state);
});

it("keeps an immediate open-central conversion ahead of slow income investment", () => {
  const { state, runnerDeck } = fixture({
    defended: false,
    handSize: 0,
    decoder: false,
  });
  const initial = structuredClone(state);
  const chosen = decisionFor(state, runnerDeck);
  expect(
    chosen.input.legalActions.some(
      (action) =>
        action.type === "install_card" &&
        typeof action.payload?.cardId === "string" &&
        state.cardInstances[action.payload.cardId]?.definitionId === 625,
    ),
  ).toBe(true);
  expect(chosen.selected.type).toBe("start_run");
  expect(chosen.moduleId).toBe("runner.pressure_central");
  const after = applySelected(state, chosen.selected);
  expect(after.run).toBeDefined();
  expect(
    after.runner.rig.resources.some(
      (id) => after.cardInstances[id]?.definitionId === 625,
    ),
  ).toBe(false);
  replayMatches(initial, after);
});

it("preserves safety draw instead of spending its last hand card on slow income", () => {
  const { state, runnerDeck } = fixture({
    defended: true,
    handSize: 0,
    decoder: false,
  });
  const initial = structuredClone(state);
  const chosen = decisionFor(state, runnerDeck);
  expect(chosen.selected.type).toBe("draw_card");
  expect(chosen.moduleId).toBe("runner.rig_and_coverage");
  const after = applySelected(state, chosen.selected);
  expect(after.runner.grip).toHaveLength(state.runner.grip.length + 1);
  expect(after.runner.credits).toBe(state.runner.credits);
  replayMatches(initial, after);
});
