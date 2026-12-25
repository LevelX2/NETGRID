import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "positional-ice-native-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 654, quantity: 2 },
    { id: 655, quantity: 2 },
    { id: 491, quantity: 3 },
    { id: 622, quantity: 1 },
    { id: 652, quantity: 1 },
    { id: 638, quantity: 1 },
    { id: 599, quantity: 1 },
    { id: 617, quantity: 1 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "positional-ice-native-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 266, quantity: 1 },
    { id: 286, quantity: 1 },
  ],
};
export function offer(
  state: GameState,
  side: Side,
  matches: (action: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(matches);
  if (!action)
    throw Error(
      `Missing ${side} action at ${state.timingPoint}: ${getLegalActions(
        state,
        side,
      )
        .map((a) => a.type + ":" + a.label)
        .join("|")}`,
    );
  return action;
}
export function apply(
  state: GameState,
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
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
export function main(seed = "positional-ice-native") {
  let state = createGameAfterSetup({ seed, runnerDeck, corpDeck });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Controlled setup resources; subsequent installs and run actions are real.
  state.corp.credits = 40;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  return state;
}
export function handCard(state: GameState, definitionId: number) {
  const id = [...state.corp.hq, ...state.corp.rd].find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (!id) throw Error(`Missing fixture definition ${definitionId}`);
  state.corp.rd = state.corp.rd.filter((entry) => entry !== id);
  state.corp.hq = [id, ...state.corp.hq.filter((entry) => entry !== id)];
  state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  return id;
}
export function install(state: GameState, definitionId: number, target = "hq") {
  const id = handCard(state, definitionId);
  const action = offer(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === target,
  );
  const next = apply(state, action),
    zone = next.cardInstances[id]!.zone;
  if (
    zone.side !== "corp" ||
    (zone.zone !== "serverIce" && zone.zone !== "serverRoot")
  )
    throw Error("Expected installed Corp card");
  return { state: next, id, serverId: zone.serverId, action };
}
/** An explicitly controlled already-rezzed fixture, not a claimed rez action. */
export function rezzed(state: GameState, id: string) {
  state.cardInstances[id]!.rezzed = true;
  state.cardInstances[id]!.faceup = true;
}
export function visible(state: GameState, id: string, side: Side = "runner") {
  const card = state.cardInstances[id];
  if (!card || card.zone.side !== "corp" || card.zone.zone !== "serverIce")
    throw Error(`Missing installed fixture ICE ${id}`);
  const serverId = card.zone.serverId;
  const reference = side === "corp" ? id : publicInstallationOf(state, id);
  const result = getPlayerView(state, side)
    .servers.find((s) => s.id === serverId)
    ?.ice.find((c) => c.instanceId === reference);
  if (!result?.known || result.definitionId !== card.definitionId)
    throw Error(`Missing visible fixture ICE ${id}`);
  return result;
}
export function runnerMain(state: GameState, breakerDefinitionId?: number) {
  state = toRunnerTurnFromCorpMain(state);
  if (breakerDefinitionId !== undefined) {
    const id = moveRunnerCardToGrip(state, breakerDefinitionId);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  return state;
}
export function start(state: GameState, serverId = "hq") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
}
