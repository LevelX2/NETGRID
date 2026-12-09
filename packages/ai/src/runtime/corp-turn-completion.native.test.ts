import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";

import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";

const PDCA = 64;
const OMNISCIENCE_FOUNDATION = 545;
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: PDCA, quantity: 1 },
    { id: OMNISCIENCE_FOUNDATION, quantity: 1 },
  ],
};

function prepareState(seed: string): GameState {
  resetResidentPlanPortfolioMemory();
  let state = createGameAfterSetup({
    seed,
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, offer(state, "mandatory_draw"));
  while (state.corp.clicks > 0)
    state = apply(state, offer(state, "gain_credit"));
  return state;
}

function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: ReturnType<typeof chooseCorpAction>["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.code);
  return result.state;
}

function offer(state: GameState, type: LegalAction["type"]): LegalAction {
  const action = getLegalActions(state, "corp").find(
    (entry) => entry.type === type,
  );
  if (!action) throw new Error(`Missing Corp action: ${type}`);
  return action;
}

function plan(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "corp-turn-completion",
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const decision = chooseCorpAction(input);
  const action = input.legalActions.find(
    (entry) => entry.actionId === decision.actionId,
  );
  if (!action) throw new Error("Missing current Corp selection");
  return {
    action,
    decision,
    debug: decision.decisionDebug?.planFirstDecision?.turnPlanning,
  };
}

it.each([
  { credits: 1, transition: "runner_turn_start", paid: 1, winner: null },
  {
    credits: 0,
    transition: "obligation_debt_unpaid",
    paid: 0,
    winner: "runner",
  },
])(
  "certifies the current obligation outcome $transition",
  ({ credits, transition, paid, winner }) => {
    const state = prepareState(transition);
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(5)
      .withCorpCredits(credits);
    state.activeObligationDebtCount = 1;

    const { action, decision, debug } = plan(state);
    expect(action.type).toBe("end_turn");
    expect(decision.reasonCode).toBe("plan_first.corp.complete_turn");
    expect(action.corpTurnCompletionQuote).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      transition,
      creditsPaid: paid,
    });
    expect(offer(state, "end_turn").corpTurnCompletionQuote).toBeUndefined();
    expect(debug?.evidenceCodes).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^corp_turn_completion_certificate:/),
        `corp_turn_completion:${transition}`,
      ]),
    );
    const line = debug?.consideredLines?.find(
      (entry) => entry.lineId === debug.selectedLine.lineId,
    );
    expect(line?.projectedEndState).toMatchObject({
      creditMinimum: credits - paid,
      creditMaximum: credits - paid,
      pendingBoundaryKind: "engine_continuation",
    });

    const after = apply(state, action);
    expect(after.corp.credits).toBe(credits - paid);
    expect(after.winner).toBe(winner);
  },
);

it("certifies the action-window exit and plans the native discard on the new state", () => {
  const state = prepareState("corp-overflow");
  expect(state.corp.hq).toHaveLength(6);
  const { action, debug } = plan(state);
  expect(action.corpTurnCompletionQuote?.transition).toBe("corp_discard");
  expect(debug?.selectedLine.stopReason).toBe("observation_boundary");

  const after = apply(state, action);
  expect(after.timingPoint).toBe("corp_discard.select_cards");
  const discard = plan(after);
  expect(discard.action.type).toBe("resolve_choice");
  expect(discard.decision.reasonCode).toBe(
    "plan_first.corp.hand_and_agenda_management",
  );
  expect(
    apply(after, discard.action, discard.decision.selectedChoices).activeSide,
  ).toBe("runner");
});

it("quotes a boundary before a possible Runner response to an end-of-turn tag", () => {
  const state = prepareState("corp-end-turn-tag");
  RealEngineFixtureBuilder.forState(state)
    .withCorpRemoteRoot("r1", OMNISCIENCE_FOUNDATION, 0, {
      rezzed: true,
      faceup: true,
    })
    .withCorpHqSize(5)
    .withCorpCredits(1);
  state.activeObligationDebtCount = 1;
  state.runnerTurnFlags!.runnerReceivedTagThisTurn = true;
  const { action, debug } = plan(state);
  expect(action.corpTurnCompletionQuote?.transition).toBe(
    "engine_continuation",
  );
  expect(action.corpTurnCompletionQuote).not.toHaveProperty("creditsPaid");
  expect(debug?.selectedLine.stopReason).toBe("observation_boundary");

  const after = apply(state, action);
  expect(after.runner.tags).toBe(state.runner.tags + 1);
  expect(after.corp.credits).toBe(0);
});

it("uses the current free action-capacity offer before Corp completion", () => {
  let state = prepareState("corp-pdca-capacity");
  const agenda = Object.values(state.cardInstances).find(
    (card) => card.definitionId === PDCA,
  )!;
  state.corp.hq = state.corp.hq.filter((id) => id !== agenda.instanceId);
  state.corp.rd = state.corp.rd.filter((id) => id !== agenda.instanceId);
  state.corp.scoreArea.push(agenda.instanceId);
  agenda.zone = { side: "corp", zone: "scoreArea" };
  agenda.rezzed = true;
  agenda.faceup = true;
  agenda.counters = { pdca: 1 };

  const activation = plan(state);
  expect(activation.decision.reasonCode).toBe("plan_first.corp.economy");
  expect(activation.action).toMatchObject({
    source: agenda.instanceId,
    payload: { actionEconomyAbility: "pdca_counter_gain_action" },
  });
  state = apply(state, activation.action);
  expect(state.corp.clicks).toBe(1);
  expect(state.cardInstances[agenda.instanceId]?.counters?.pdca ?? 0).toBe(0);
  const credits = state.corp.credits;
  state = apply(state, offer(state, "gain_credit"));
  expect(state.corp.credits).toBe(credits + 1);
  expect(plan(state).action.type).toBe("end_turn");
});
