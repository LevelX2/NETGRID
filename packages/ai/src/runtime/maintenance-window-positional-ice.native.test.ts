import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../engine/src/index";
import { CARD_DEFINITIONS_BY_ID } from "../../../engine/src/card-definitions";
import { scoreRunnerAgendaForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  corpDeck,
  install,
  main,
  runnerMain,
  start,
  visible,
} from "../../../../tests/maintenance-window/positional-ice/fixture";

afterEach(resetResidentPlanPortfolioMemory);

function approach(definitionId: number) {
  const ice = install(
    main("positional-ice-native-ai"),
    definitionId,
    "new_remote",
  );
  const agenda = install(ice.state, 638, ice.serverId);
  scoreRunnerAgendaForTest(agenda.state, 599);
  scoreRunnerAgendaForTest(agenda.state, 617);
  return { state: start(runnerMain(agenda.state), ice.serverId), id: ice.id };
}
function input(state: ReturnType<typeof main>) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}

it.each([
  [654, 4],
  [655, 2],
] as const)(
  "rezzes normal %i through the actual Defense plan, current step, route and executor",
  (definitionId, strength) => {
    // Normal rez has no modifier in this fixture. Bind its exact affordability
    // boundary to the canonical card price; positional strength stays explicit.
    const cost = CARD_DEFINITIONS_BY_ID[definitionId]!.rezCost!;
    const f = approach(definitionId);
    expect(getPlayerView(f.state, "runner").own.agendaPoints).toBe(5);
    f.state.corp.credits = cost;
    const originalHash = hashState(f.state),
      before = input(f.state);
    const decision = chooseCorpAction(before);
    expect(hashState(f.state)).toBe(originalHash);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const selected = getLegalActions(f.state, "corp").find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(selected).toMatchObject({
      type: "rez_ice",
      source: f.id,
      costs: [{ credits: cost }],
    });
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.selectedStep?.planInstanceId).toBe(
      debug.selectedPlan?.instanceId,
    );
    expect(debug.route).toMatchObject({
      actionId: selected.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const state = apply(f.state, selected);
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[f.id]!.rezzed).toBe(true);
    expect(visible(state, f.id).strength).toBe(strength);
  },
);

it.each([654, 655] as const)(
  "does not invent an affordable %i rez when short one credit",
  (definitionId) => {
    const cost = CARD_DEFINITIONS_BY_ID[definitionId]!.rezCost!;
    expect(cost).toBeGreaterThan(0);
    const f = approach(definitionId);
    f.state.corp.credits = cost - 1;
    const current = input(f.state);
    expect(
      current.legalActions.some(
        (a) => a.type === "rez_ice" && a.source === f.id,
      ),
    ).toBe(false);
    const decision = chooseCorpAction(current);
    expect(decision.fallbackUsed).toBe(false);
    const action = current.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("decline_rez");
    expect(apply(f.state, action).cardInstances[f.id]!.rezzed).toBe(false);
  },
);
