import "./adapter";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "restoration-blueprint-native-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 646, quantity: 3 },
    { id: 28, quantity: 2 },
    { id: 24, quantity: 2 },
    { id: 29, quantity: 2 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "restoration-blueprint-native-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 204, quantity: 1 }],
};

export function offered(
  state: GameState,
  side: "corp" | "runner",
  predicate: (action: LegalAction) => boolean,
): LegalAction {
  const action = getLegalActions(state, side).find(predicate);
  if (!action)
    throw Error(
      `Missing ${side} offer at ${state.stateVersion}/${state.timingPoint}`,
    );
  return action;
}
export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function choice(state: GameState, selected: string): GameState {
  if (!state.pendingChoice) throw Error("Missing real choice");
  return apply(
    state,
    offered(
      state,
      state.pendingChoice.side,
      (action) => action.type === "resolve_choice",
    ),
    { choiceId: state.pendingChoice.choiceId, selectedOptionIds: [selected] },
  );
}
export function main(): GameState {
  const before = createGameAfterSetup({
    seed: "mw-restoration-blueprint-native-20261129",
    corpDeck,
    runnerDeck,
  });
  before.corp.credits = 20;
  return apply(
    before,
    offered(before, "corp", (action) => action.type === "mandatory_draw"),
  );
}
export function installedAgenda(): {
  state: GameState;
  agendaId: CardInstanceId;
} {
  const before = main();
  const agendaId = moveCorpCardToHq(before, 646);
  const state = apply(
    before,
    offered(
      before,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === agendaId &&
        action.payload?.serverId === "new_remote",
    ),
  );
  return { state, agendaId };
}
export function scored(): { state: GameState; agendaId: CardInstanceId } {
  const fixture = installedAgenda();
  // A valid pre-score state; the scoring action and all score effects remain native.
  fixture.state.cardInstances[fixture.agendaId]!.advancementCounters = 5;
  const state = apply(
    fixture.state,
    offered(
      fixture.state,
      "corp",
      (action) =>
        action.type === "score_agenda" && action.source === fixture.agendaId,
    ),
  );
  return { state, agendaId: fixture.agendaId };
}
export function archives(
  state: GameState,
  definitionId = 28,
  faceup = true,
): CardInstanceId {
  const cardId = moveCorpCardToHq(state, definitionId);
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.archives.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "archives" },
    faceup,
    rezzed: false,
    advancementCounters: 0,
  };
  return cardId;
}
export function clearHq(state: GameState): void {
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
}
export function archivesById(
  state: GameState,
  cardId: CardInstanceId,
  faceup = true,
): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  for (const server of state.corp.servers) {
    server.root = server.root.filter((id) => id !== cardId);
    server.ice = server.ice.filter((id) => id !== cardId);
  }
  state.corp.archives.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "archives" },
    faceup,
    rezzed: false,
    advancementCounters: 0,
  };
}
export function installation(
  state: GameState,
  agendaId: CardInstanceId,
  targetId: CardInstanceId,
  serverId = "hq",
): LegalAction {
  return offered(
    state,
    "corp",
    (action) =>
      action.type === "activated_card_ability" &&
      action.source === agendaId &&
      action.payload?.targetCardId === targetId &&
      action.payload.serverId === serverId,
  );
}
