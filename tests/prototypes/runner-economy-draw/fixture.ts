import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "runner-economy-draw-prototype-fixture",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 632, quantity: 2 },
    { id: 633, quantity: 2 },
    { id: 634, quantity: 2 },
    { id: 369, quantity: 1 },
  ],
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "runner-economy-draw-corp-fixture",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 525, quantity: 1 }],
};

export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  if (!action)
    throw new Error("prototype fixture requires a real offered action");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok)
    throw new Error(result.error.code + ": " + result.error.message);
  return result.state;
}
export function fixture(definitionId: number, credits = 10) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "runner-economy-draw-native-v1",
      runnerDeck,
      corpDeck,
    }),
  );
  for (const id of state.runner.grip) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    state.runner.stack.push(id);
  }
  state.runner.grip = [];
  moveToGrip(state, definitionId);
  state.runner.credits = credits;
  return state;
}
export function moveToGrip(state: GameState, definitionId: number) {
  const id = state.runner.stack.find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (!id) throw new Error("fixture card not in stack: " + definitionId);
  state.runner.stack = state.runner.stack.filter((other) => other !== id);
  state.runner.grip.push(id);
  state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  return id;
}
export function actionFor(
  state: GameState,
  definitionId: number,
  type: LegalAction["type"],
) {
  return getLegalActions(state, "runner").find(
    (action) =>
      action.type === type &&
      state.cardInstances[action.source]?.definitionId === definitionId,
  );
}
export function installDesk(state: GameState) {
  return apply(state, actionFor(state, 634, "install_card")!);
}
export function choice(state: GameState, selectedOptionId: string) {
  return apply(
    state,
    getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    )!,
    {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [selectedOptionId],
    },
  );
}
export function putCitySurveillanceInPlay(state: GameState) {
  const instance = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 525,
  )!;
  state.corp.hq = state.corp.hq.filter((id) => id !== instance.instanceId);
  state.corp.rd = state.corp.rd.filter((id) => id !== instance.instanceId);
  state.corp.archives = state.corp.archives.filter(
    (id) => id !== instance.instanceId,
  );
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [instance.instanceId],
  });
  Object.assign(instance, {
    zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    rezzed: true,
    faceup: true,
  });
}

/** A native, public ETR barrier on each central; the fixture has no installed breaker. */
export function protectCentrals(state: GameState) {
  const barriers = Object.values(state.cardInstances).filter(
    (card) => card.definitionId === 589,
  );
  if (barriers.length !== 3)
    throw new Error("fixture requires exactly three existing barriers");
  for (const [index, serverId] of ["hq", "rd", "archives"].entries()) {
    const card = barriers[index]!;
    state.corp.hq = state.corp.hq.filter((id) => id !== card.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== card.instanceId);
    state.corp.archives = state.corp.archives.filter(
      (id) => id !== card.instanceId,
    );
    state.corp.servers
      .find((server) => server.id === serverId)!
      .ice.push(card.instanceId);
    Object.assign(card, {
      zone: { side: "corp", zone: "serverIce", serverId },
      rezzed: true,
      faceup: true,
    });
  }
}
