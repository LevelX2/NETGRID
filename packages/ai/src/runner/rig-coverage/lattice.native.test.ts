import standardDeckCatalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";

const LATTICE = 621;
const CODE_GATE = 100; // Tumblers: printed strength 4, one hard ETR.
const WALL = 491;

function deck(id: string): DeckDefinition {
  const entry = standardDeckCatalog.decks.find(
    (entry) => entry.standardDeckId === id,
  );
  if (!entry) throw new Error(`missing_test_deck:${id}`);
  return {
    id,
    name: entry.name,
    side: entry.side as "runner" | "corp",
    identity: entry.identityCardId,
    cards: entry.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}

function step(state: GameState, matches: (action: LegalAction) => boolean) {
  const action = getLegalActions(state, state.activeSide).find(matches);
  if (!action) throw new Error(`missing_native_action:${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.state;
}

function fixture(iceDefinitionId = CODE_GATE) {
  const runnerDeck = deck("standard_runner_rd_express_v2");
  runnerDeck.id = `lattice_native_runner_${iceDefinitionId}`;
  runnerDeck.cards = runnerDeck.cards.map((card) =>
    card.id === 153 ? { id: LATTICE, quantity: card.quantity } : card,
  );
  const corpDeck = deck("standard_corp_code_rot_bitte_eintreten_2026_07_16");
  corpDeck.id = `lattice_native_corp_${iceDefinitionId}`;
  if (!corpDeck.cards.some((card) => card.id === iceDefinitionId))
    corpDeck.cards = [...corpDeck.cards, { id: iceDefinitionId, quantity: 1 }];
  const agenda = corpDeck.cards.find(
    (card) => planningCardFactsByDefinitionId(card.id)?.type === "agenda",
  );
  if (!agenda) throw new Error("missing_native_agenda");
  let state = createGameAfterSetup({
    matchId: `lattice-native-${iceDefinitionId}`,
    seed: "lattice-native",
    runnerDeck,
    corpDeck,
  });
  state = step(state, (action) => action.type === "mandatory_draw");
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(4);
  state = step(state, (action) => action.type === "end_turn");
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(LATTICE)
    .withRunnerCredits(12)
    .withCorpCredits(10)
    .withRezzedCorpIceOnServer("r1", iceDefinitionId)
    .withCorpRemoteRoot("r1", agenda.id, 1, { faceup: true });
  const lattice = state.runner.grip.find(
    (id) => state.cardInstances[id]!.definitionId === LATTICE,
  )!;
  const ownDeckSnapshot = {
    deckSnapshotId: runnerDeck.id,
    side: "runner" as const,
    cards: runnerDeck.cards.map((card) => ({
      cardId: card.id,
      quantity: card.quantity,
    })),
  };
  const input = (current: GameState) =>
    buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot,
    });
  return { state, lattice, input };
}

function assertBoundOwner(
  input: ReturnType<typeof buildAiDecisionInput>,
  decision: ReturnType<typeof chooseAiAction>,
  owner: string,
) {
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(
    plan.portfolio.find(
      (entry) => entry.instanceId === plan.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe(owner);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
    stepId: expect.any(String),
  });
  expect(plan.selectedStep.stepId).toBe(plan.route!.stepId);
  expect(
    input.legalActions.some((action) => action.actionId === decision.actionId),
  ).toBe(true);
}

function installedEncounter(iceDefinitionId = CODE_GATE) {
  const setup = fixture(iceDefinitionId);
  let state = step(
    setup.state,
    (action) =>
      action.type === "install_card" && action.source === setup.lattice,
  );
  state = step(
    state,
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "r1",
  );
  for (
    let count = 0;
    count < 5 && state.timingPoint !== "run.encounter_ice";
    count++
  )
    state = step(state, (action) => action.type === "continue_run");
  expect(state.timingPoint).toBe("run.encounter_ice");
  return { ...setup, state };
}

afterEach(resetResidentPlanPortfolioMemory);

describe("native Lattice coverage and encounter ownership", () => {
  it("installs the held decoder for a known protected agenda under Coverage", () => {
    const { state, lattice, input } = fixture();
    const before = hashState(state);
    const decisionInput = input(state);
    const serialized = JSON.stringify(decisionInput);
    const decision = chooseAiAction(decisionInput);
    const selected = decisionInput.legalActions.find(
      (action) => action.actionId === decision.actionId,
    )!;
    expect(selected).toMatchObject({ type: "install_card", source: lattice });
    assertBoundOwner(decisionInput, decision, "runner.rig_and_coverage");
    expect(hashState(state)).toBe(before);
    expect(JSON.stringify(decisionInput)).toBe(serialized);
    const after = step(
      state,
      (action) => action.actionId === decision.actionId,
    );
    expect(after.runner.rig.programs).toContain(lattice);
    expect(after.runner.credits).toBe(9);
    expect(after.runner.memoryUsed).toBe(1);
  });

  it("executes one two-credit pump and one one-credit break under Run Window", () => {
    const setup = installedEncounter();
    let state = setup.state;
    const initialCredits = state.runner.credits;
    for (const type of ["pump_breaker", "break_subroutine"] as const) {
      const input = setup.input(state);
      const before = hashState(state);
      const decision = chooseAiAction(input);
      const selected = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(selected).toMatchObject({ type, source: setup.lattice });
      assertBoundOwner(input, decision, "runner.convert_run_window");
      expect(hashState(state)).toBe(before);
      state = step(state, (action) => action.actionId === decision.actionId);
    }
    expect(initialCredits - state.runner.credits).toBe(3);
    expect(state.run!.brokenSubroutineIndexes).toEqual([0]);
  });

  it.each(["insufficient_credits", "wrong_ice_type"] as const)(
    "does not certify access through a native %s path",
    (counterexample) => {
      const setup = installedEncounter(
        counterexample === "wrong_ice_type" ? WALL : CODE_GATE,
      );
      if (counterexample === "insufficient_credits")
        setup.state.runner.credits = 2;
      const input = setup.input(setup.state);
      const remote = input.playerView.servers.find(
        (server) => server.id === "r1",
      )!;
      const quote = assessKnownRezzedIcePath(
        remote.ice,
        input.playerView.own.rig!,
        input.playerView.own.credits,
      );
      expect(quote.canReachAccess).toBe(false);
      expect(
        input.legalActions.filter(
          (action) =>
            action.type === "break_subroutine" &&
            action.source === setup.lattice,
        ),
      ).toEqual([]);
    },
  );
});
