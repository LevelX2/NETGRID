import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const AGENDA = 406;
const ICE = 473;
const deck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "protected-fort-handoff",
  cards: [
    { id: AGENDA, quantity: 4 },
    { id: ICE, quantity: 40 },
  ],
};

afterEach(resetResidentPlanPortfolioMemory);

it("builds a fort, installs on the last click, defends and scores next turn with the normal owners", () => {
  let state = createGameAfterSetup({
    matchId: deck.id,
    seed: "protected-fort-handoff-0",
    corpDeck: deck,
  });
  // This native fixture starts with funding; every later transition is an
  // Engine action. There are enough agendas in R&D for a feasible full game.
  state.corp.credits = 9;
  const initial = structuredClone(state);
  function apply(action: LegalAction) {
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  function perform(
    type: LegalAction["type"],
    side: Side = "corp",
    predicate: (action: LegalAction) => boolean = () => true,
  ) {
    const action = getLegalActions(state, side).find(
      (offered) => offered.type === type && predicate(offered),
    );
    if (!action) throw new Error(`Missing ${type} in ${state.timingPoint}`);
    apply(action);
  }
  function installIce(serverId: string) {
    perform(
      "install_card",
      "corp",
      (action) =>
        state.cardInstances[action.source]?.definitionId === ICE &&
        action.payload?.placement === "ice" &&
        action.payload.serverId === serverId,
    );
  }
  function nextCorpTurn() {
    perform("end_turn");
    perform("end_turn", "runner");
    perform("mandatory_draw");
  }
  function decide() {
    const input = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: {
        deckSnapshotId: deck.id,
        side: "corp",
        cards: deck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    const inputBefore = JSON.stringify(input);
    const stateBefore = hashState(state);
    const decision = chooseAiAction(input);
    expect(JSON.stringify(input)).toBe(inputBefore);
    expect(hashState(state)).toBe(stateBefore);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (offered) => offered.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    const trace = decision.decisionDebug!.planFirstDecision!;
    expect(trace.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
    expect(trace.route?.stepId).toContain(trace.leafExecutorInstanceId);
    return { action, trace };
  }

  perform("mandatory_draw");
  installIce("hq");
  installIce("rd");
  perform("gain_credit");
  nextCorpTurn();
  for (let count = 0; count < 3; count += 1) perform("gain_credit");
  nextCorpTurn();
  installIce("new_remote");
  installIce("r1");
  expect([state.corp.credits, state.corp.clicks]).toEqual([12, 1]);
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(0);
  const agendaId = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === AGENDA,
  )!;
  const installed = decide();
  expect(installed.action).toMatchObject({
    type: "install_card",
    source: agendaId,
    payload: { serverId: "r1", placement: "root" },
  });
  expect(installed.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  const scoreParent = installed.trace.rootPlanInstanceId;
  apply(installed.action);
  expect(state.corp.clicks).toBe(0);
  expect(state.corp.scoreArea).not.toContain(agendaId);
  expect(
    state.corp.servers.find((server) => server.id === "r1")!.root,
  ).toContain(agendaId);

  perform("end_turn");
  perform("start_run", "runner", (action) => action.payload?.serverId === "r1");
  const attackedRunId = state.run!.runId;
  let rezzedIceId: string | undefined;
  for (let count = 0; state.run && count < 20; count += 1) {
    if (getLegalActions(state, "corp").length > 0) {
      const defense = decide();
      expect(defense.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
      if (defense.action.type === "rez_ice") rezzedIceId = defense.action.source;
      apply(defense.action);
    } else {
      perform("continue_run", "runner");
    }
  }
  expect(state.run).toBeUndefined();
  expect(state.lastSuccessfulRunId).not.toBe(attackedRunId);
  expect(rezzedIceId).toBeDefined();
  expect(state.corp.servers.find((server) => server.id === "r1")!.ice).toContain(rezzedIceId);
  expect(state.cardInstances[rezzedIceId!]!.rezzed).toBe(true);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(0);
  expect(
    state.corp.servers.find((server) => server.id === "r1")!.root,
  ).toContain(agendaId);

  perform("end_turn", "runner");
  perform("mandatory_draw");
  for (const type of [
    "advance_card",
    "advance_card",
    "advance_card",
    "score_agenda",
  ] as const) {
    const scored = decide();
    expect(scored.action).toMatchObject({ type, source: agendaId });
    expect(scored.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(scored.trace.rootPlanInstanceId).toBe(scoreParent);
    apply(scored.action);
  }
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(2);
  expect(state.corp.scoreArea).toContain(agendaId);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw new Error("Replay rejected");
  expect(hashState(replay.state)).toBe(hashState(state));
});
