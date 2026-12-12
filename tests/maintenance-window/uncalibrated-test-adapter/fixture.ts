import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";
import {
  removeEverywhere,
  toRunnerTurn,
  putCorpIceCopyOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const ADAPTER = 1237;
export function use(
  state: GameState,
  predicate: (a: LegalAction) => boolean,
  selectedChoices?: Record<string, unknown>,
) {
  const action = getLegalActions(state, state.activeSide).find(predicate);
  if (!action)
    throw Error(
      "adapter_fixture_action_missing:" +
        JSON.stringify(
          getLegalActions(state, state.activeSide).map((a) => [
            a.type,
            a.payload,
          ]),
        ),
    );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
export function fixture({
  seed = "adapter",
  copies = 1,
  breaker = 251,
  iceCount = 1,
  spareBreakers = 0,
  support = ADAPTER,
  protection = false,
} = {}) {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards.filter(
        (c) => ![support, breaker, ...(protection ? [250] : [])].includes(c.id),
      ),
      { id: support, quantity: copies },
      { id: breaker, quantity: 1 + spareBreakers },
      ...(protection ? [{ id: 250, quantity: 1 }] : []),
    ],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      runnerDeck,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards.filter((c) => c.id !== 491),
          { id: 491, quantity: iceCount },
        ],
      },
    }),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ids = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === support)
    .map((c) => c.instanceId);
  const target = Object.values(state.cardInstances).find(
    (c) => c.definitionId === breaker,
  )!.instanceId;
  for (const id of [...ids, target]) {
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
    });
  }
  const iceIds = Array.from({ length: iceCount }, () =>
    putCorpIceCopyOnServer(state, "hq", 491),
  );
  const initial = structuredClone(state);
  state = use(state, (a) => a.type === "install_card" && a.source === target);
  const beforeAdapter = structuredClone(state);
  for (const id of ids)
    state = use(state, (a) => a.type === "install_card" && a.source === id);
  const installed = structuredClone(state);
  state = use(
    state,
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = enterEncounter(state);
  return {
    state,
    initial,
    beforeAdapter,
    installed,
    ids,
    target,
    iceIds,
    runnerDeck,
  };
}
export function enterEncounter(state: GameState) {
  for (let i = 0; i < 10 && state.run?.phase !== "encounter_ice"; i++) {
    state = use(
      state,
      (a) =>
        a.type === "rez_ice" ||
        a.type === "decline_rez" ||
        a.type === "continue_run",
    );
  }
  if (state.run?.phase !== "encounter_ice")
    throw Error("adapter_encounter_missing");
  return state;
}
export function strength(state: GameState, id: string) {
  return getPlayerView(state, "runner").own.rig!.find(
    (c) => c.instanceId === id,
  )!.strength!;
}
export const boostActions = (state: GameState) =>
  getLegalActions(state, "runner").filter(
    (a) => a.payload?.runnerAbility === "boost_icebreaker_for_run",
  );
