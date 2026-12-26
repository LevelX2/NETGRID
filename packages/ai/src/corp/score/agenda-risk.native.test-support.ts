import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  quoteRandomizedIceInstallSelection,
  quoteRandomizedTurnPlanSelection,
  quoteRandomizedTraceBidSelection,
  quoteCorpPunishRoute,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { CorpAgendaProbe } from "../../plans/corp-agenda-probe";

export const RISK_AGENDA = 406;
export const RISK_ICE = 473;

export function agendaRiskFixture(options: {
  name: string;
  credits?: number;
  agendasInHq?: number;
  agendaCount?: number;
  agendaDefinitionId?: number;
  handIceCount?: number;
  runnerScoreAgendas?: number;
  corpScoreAgendas?: number;
  iceDefinitionId?: number;
  runnerProgramId?: number;
  runnerDeckCards?: readonly { id: number; quantity: number }[];
  initializeRunner?: (state: GameState) => void;
  additionalCorpCards?: readonly {
    definitionId: number;
    zone: "hq" | "scoreArea";
  }[];
}) {
  const iceDefinitionId = options.iceDefinitionId ?? RISK_ICE;
  const agendaDefinitionId = options.agendaDefinitionId ?? RISK_AGENDA;
  const inventory = new Map([
    [agendaDefinitionId, options.agendaCount ?? 10],
    [iceDefinitionId, 38],
  ]);
  for (const card of options.additionalCorpCards ?? [])
    inventory.set(
      card.definitionId,
      (inventory.get(card.definitionId) ?? 0) + 1,
    );
  const deck = {
    ...DEMO_DECKS.demo_corp_001,
    id: options.name,
    cards: [...inventory].map(([id, quantity]) => ({ id, quantity })),
  };
  let state = createGameAfterSetup({
    matchId: options.name,
    seed: options.name,
    corpDeck: deck,
    ...(options.runnerProgramId === undefined && !options.runnerDeckCards
      ? {}
      : {
          runnerDeck: {
            ...DEMO_DECKS.demo_runner_001,
            id: `${options.name}-runner`,
            cards: options.runnerDeckCards
              ? [...options.runnerDeckCards]
              : [{ id: options.runnerProgramId!, quantity: 40 }],
          },
        }),
  });
  // Declared initial inventory and funding. All later board transitions use
  // offered native actions; no hypothetical PlayerView or copied old quote.
  state.corp.credits = options.credits ?? 12;
  const cards = [...state.corp.hq, ...state.corp.rd];
  const agendas = cards.filter(
    (id) => state.cardInstances[id]!.definitionId === agendaDefinitionId,
  );
  const ice = cards.filter(
    (id) => state.cardInstances[id]!.definitionId === iceDefinitionId,
  );
  const additionalIds = new Set<string>();
  const additional = (options.additionalCorpCards ?? []).map((card) => {
    const id = cards.find(
      (candidate) =>
        state.cardInstances[candidate]!.definitionId === card.definitionId &&
        !agendas.includes(candidate) &&
        !ice.includes(candidate) &&
        !additionalIds.has(candidate),
    );
    if (!id) throw new Error(`Missing additional card ${card.definitionId}`);
    additionalIds.add(id);
    return { ...card, id };
  });
  state.corp.hq = [
    ...agendas.slice(0, options.agendasInHq ?? 1),
    ...ice.slice(0, options.handIceCount ?? 3),
    ...additional.filter((card) => card.zone === "hq").map((card) => card.id),
  ];
  const hq = new Set(state.corp.hq);
  state.corp.rd = [...ice, ...agendas].filter((id) => !hq.has(id));
  for (const id of cards)
    state.cardInstances[id]!.zone = {
      side: "corp",
      zone: hq.has(id) ? "hq" : "rd",
    };
  const scored = agendas.slice(
    agendas.length - (options.runnerScoreAgendas ?? 0),
  );
  if ((options.runnerScoreAgendas ?? 0) > 0) {
    state.runner.scoreArea = scored;
    const scoredIds = new Set(scored);
    state.corp.rd = state.corp.rd.filter((id) => !scoredIds.has(id));
    for (const id of scored)
      Object.assign(state.cardInstances[id]!, {
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
  }
  if ((options.corpScoreAgendas ?? 0) > 0) {
    const remaining = agendas.filter((id) => !scored.includes(id));
    const ownScored = remaining.slice(-(options.corpScoreAgendas ?? 0));
    state.corp.scoreArea = ownScored;
    state.corp.rd = state.corp.rd.filter((id) => !ownScored.includes(id));
    for (const id of ownScored)
      Object.assign(state.cardInstances[id]!, {
        controller: "corp",
        zone: { side: "corp", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
  }
  for (const card of additional.filter((entry) => entry.zone === "scoreArea")) {
    state.corp.scoreArea.push(card.id);
    Object.assign(state.cardInstances[card.id]!, {
      controller: "corp",
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }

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
  function input(observedState: GameState = state) {
    return buildAiDecisionInput(observedState, "corp", {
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
  function decision(
    observedState: GameState = state,
    corpAgendaProbe?: CorpAgendaProbe,
  ) {
    const before = hashState(observedState);
    const currentInput = input(observedState);
    const inputBefore = JSON.stringify(currentInput);
    const decision = chooseAiAction(currentInput, {
      ...(corpAgendaProbe ? { corpAgendaProbe } : {}),
      quoteRandomizedIceInstallSelection: (request) =>
        quoteRandomizedIceInstallSelection(observedState, request),
      quoteRandomizedTurnPlanSelection: (request) =>
        quoteRandomizedTurnPlanSelection(observedState, request),
      quoteRandomizedTraceBidSelection: (request) =>
        quoteRandomizedTraceBidSelection(observedState, request),
      quoteCorpPunishRoute: (request) =>
        quoteCorpPunishRoute(observedState, request),
    });
    expect(hashState(observedState)).toBe(before);
    expect(JSON.stringify(currentInput) === inputBefore).toBe(true);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    return {
      input: currentInput,
      decision,
      trace: decision.decisionDebug!.planFirstDecision!,
    };
  }
  function decide(corpAgendaProbe?: CorpAgendaProbe) {
    const current = decision(state, corpAgendaProbe);
    const { input: currentInput, decision: chosenDecision } = current;
    const action = currentInput.legalActions.find(
      (offered) => offered.actionId === chosenDecision.actionId,
    );
    expect(action).toBeDefined();
    return {
      input: currentInput,
      decision: chosenDecision,
      action: action!,
      trace: current.trace,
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
  options.initializeRunner?.(state);
  perform("mandatory_draw");
  return {
    get state() {
      return state;
    },
    view: () => getPlayerView(state, "corp"),
    input,
    decide,
    decision,
    apply,
    perform,
    installIce,
    nextCorpTurn,
  };
}
