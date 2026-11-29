import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  LegalAction,
  DeckDefinition,
} from "../../../packages/shared/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function apply(state: GameState, action: LegalAction) {
  if (!action) throw Error("real offered action required");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}:${result.error.message}`);
  return result.state;
}
export const runnerDeck: DeckDefinition = {
  ...ONR_V1_1_2K_RUNNER_DECK,
  cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 651, quantity: 2 }],
};
export const corpDeck: DeckDefinition = {
  ...ONR_V1_1_2K_CORP_DECK,
  cards: [
    ...ONR_V1_1_2K_CORP_DECK.cards,
    { id: 544, quantity: 5 },
    { id: 30, quantity: 1 },
  ],
};
export function fixture(
  credits = 6,
  deck = runnerDeck,
  corporationDeck = corpDeck,
) {
  let state = createGameAfterSetup({
    seed: "front-money-native",
    corpDeck: corporationDeck,
    runnerDeck: deck,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state = toRunnerTurnFromCorpMain(state);
  // A deliberately empty Archives access keeps these bounded run fragments
  // independent of the setup discard; no card identity is supplied to the AI.
  for (const id of state.corp.archives) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.archives = [];
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 651);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === source,
    )!,
  );
  state.runner.credits = credits;
  return { state, source };
}
export function sourceActions(state: GameState, source: string) {
  return getLegalActions(state, "runner").filter((a) => a.source === source);
}
export function strong(state: GameState, source: string, server = "archives") {
  return sourceActions(state, source).find(
    (a) => a.runnerPrepaidRunQuote?.targetServerId === server,
  )!;
}
export function placeCorpRoot(
  state: GameState,
  definitionId: number,
  serverId: string,
  copy = 0,
) {
  const card = Object.values(state.cardInstances).filter(
    (c) => c.definitionId === definitionId,
  )[copy]!;
  if (!card) throw Error("missing fixture source");
  state.corp.hq = state.corp.hq.filter((id) => id !== card.instanceId);
  state.corp.rd = state.corp.rd.filter((id) => id !== card.instanceId);
  state.corp.archives = state.corp.archives.filter(
    (id) => id !== card.instanceId,
  );
  for (const server of state.corp.servers)
    server.root = server.root.filter((id) => id !== card.instanceId);
  state.corp.servers.find((s) => s.id === serverId)!.root.push(card.instanceId);
  card.zone = { side: "corp", zone: "serverRoot", serverId: serverId as any };
  card.rezzed = true;
  card.faceup = true;
  return card.instanceId;
}
export function finishEmptyArchivesRun(state: GameState) {
  for (let n = 0; state.run && n < 15; n++) {
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find((a) => a.type === "access_card") ??
      actions.find((a) => a.type === "continue_run");
    if (!action)
      throw Error(
        "unexpected Archives continuation:" +
          JSON.stringify({
            timing: state.timingPoint,
            phase: state.run?.phase,
            actions: actions.map((a) => ({ type: a.type, payload: a.payload })),
          }),
      );
    state = apply(state, action);
  }
  if (state.run) throw Error("bounded Archives continuation did not finish");
  return state;
}
