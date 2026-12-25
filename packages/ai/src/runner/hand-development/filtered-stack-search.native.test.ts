import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { DeckDefinition, PlayerAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import fixture from "./fixtures/wartungsfenster-test-decks.json";

const matchId = "native-filtered-stack-search";
const neto = 381;

afterEach(() => releaseAiMatchRuntime(matchId));

it("keeps planning after N.E.T.O. opens a filtered search with no bound acquisition route", () => {
  const runnerDeck: DeckDefinition = {
    ...fixture.decks.runner,
    side: "runner",
    cards: fixture.decks.runner.cards.map((card) =>
      card.id === 686 ? { ...card, id: neto } : card,
    ),
  };
  const before = toRunnerTurn(
    createGameAfterSetup({
      matchId,
      seed: "filtered-stack-search",
      runnerDeck,
      corpDeck: { ...fixture.decks.corp, side: "corp" },
    }),
  );
  RealEngineFixtureBuilder.forState(before)
    .withRunnerGripSize(2)
    .withRunnerCardInGrip(neto)
    .withRunnerClicks(2)
    .withRunnerCredits(3);
  const source = before.runner.grip.find(
    (id) => before.cardInstances[id]?.definitionId === neto,
  );
  const install = getLegalActions(before, "runner").find(
    (action) => action.type === "install_card" && action.source === source,
  );
  expect(install).toBeDefined();
  const installed = applyAction(before, {
    matchId,
    side: "runner",
    actionId: install!.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  if (!installed.ok) throw new Error(JSON.stringify(installed.error));
  const state = installed.state;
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
  const search = input.legalActions.find(
    (action) =>
      action.type === "activated_card_ability" && action.source === source,
  );
  expect(search).toBeDefined();
  expect(input.legalActions.some((action) => action.type === "draw_card")).toBe(
    true,
  );

  const project = (action: NonNullable<typeof search>) =>
    buildActionSemanticCandidates({
      legalActions: [action],
      observerSide: "runner",
      stateVersion: state.stateVersion,
    })[0];
  expect(project(search!)).toMatchObject({
    semanticActionType: "search.filtered_stack_to_grip",
    primaryProjectionStatus: "projected",
  });
  expect(
    project({ ...search!, expiresAtStateVersion: state.stateVersion + 1 }),
  ).toMatchObject({ semanticActionType: "card_ability.unknown" });

  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.decisionDebug?.planFirstDecision?.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: search!.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_filtered_stack_search_has_no_bound_acquisition_route",
    }),
  );
  expect(decision.actionId).not.toBe(search!.actionId);
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: expect.any(String) },
    route: { actionId: decision.actionId, stateVersion: state.stateVersion },
  });
  const actionId = decision.actionId;
  if (!actionId || !input.legalActions.some((a) => a.actionId === actionId))
    throw new Error("Expected a current offered action");
  const invocation: PlayerAction = {
    matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  };
  expect(applyAction(state, invocation)).toMatchObject({ ok: true });
});
