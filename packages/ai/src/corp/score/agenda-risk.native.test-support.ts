import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { DEMO_DECKS, type LegalAction, type Side } from "@netgrid/shared";
import { expect } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

export const RISK_AGENDA = 406;
export const RISK_ICE = 473;

export function agendaRiskFixture(options: {
  name: string;
  credits?: number;
  agendasInHq?: number;
}) {
  const deck = {
    ...DEMO_DECKS.demo_corp_001,
    id: options.name,
    cards: [
      { id: RISK_AGENDA, quantity: 6 },
      { id: RISK_ICE, quantity: 38 },
    ],
  };
  let state = createGameAfterSetup({
    matchId: options.name,
    seed: options.name,
    corpDeck: deck,
  });
  // Declared initial inventory and funding. All later board transitions use
  // offered native actions; no hypothetical PlayerView or copied old quote.
  state.corp.credits = options.credits ?? 12;
  const cards = [...state.corp.hq, ...state.corp.rd];
  const agendas = cards.filter(
    (id) => state.cardInstances[id]!.definitionId === RISK_AGENDA,
  );
  const ice = cards.filter(
    (id) => state.cardInstances[id]!.definitionId === RISK_ICE,
  );
  state.corp.hq = [
    ...agendas.slice(0, options.agendasInHq ?? 1),
    ...ice.slice(0, 3),
  ];
  const hq = new Set(state.corp.hq);
  state.corp.rd = [...ice, ...agendas].filter((id) => !hq.has(id));
  for (const id of cards)
    state.cardInstances[id]!.zone = {
      side: "corp",
      zone: hq.has(id) ? "hq" : "rd",
    };

  function apply(
    action: LegalAction,
    selectedChoices?: Record<string, unknown>,
  ) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  function perform(
    type: LegalAction["type"],
    predicate: (action: LegalAction) => boolean = () => true,
    side: Side = "corp",
  ) {
    const action = getLegalActions(state, side).find(
      (offered) => offered.type === type && predicate(offered),
    );
    if (!action) throw new Error(`Missing ${type} at ${state.timingPoint}`);
    apply(action);
    return action;
  }
  function input() {
    return buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: {
        deckSnapshotId: deck.id,
        side: "corp",
        cards: deck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
  }
  function decide() {
    const currentInput = input();
    const before = hashState(state);
    const decision = chooseAiAction(currentInput);
    expect(hashState(state)).toBe(before);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = currentInput.legalActions.find(
      (offered) => offered.actionId === decision.actionId,
    );
    expect(action).toBeDefined();
    return {
      input: currentInput,
      decision,
      action: action!,
      trace: decision.decisionDebug!.planFirstDecision!,
    };
  }
  function installIce(serverId = "new_remote") {
    return perform(
      "install_card",
      (action) =>
        action.payload?.placement === "ice" &&
        action.payload.serverId === serverId,
    );
  }
  function nextCorpTurn() {
    perform("end_turn");
    perform("end_turn", () => true, "runner");
    perform("mandatory_draw");
  }
  perform("mandatory_draw");
  return {
    get state() {
      return state;
    },
    view: () => getPlayerView(state, "corp"),
    input,
    decide,
    apply,
    perform,
    installIce,
    nextCorpTurn,
  };
}
