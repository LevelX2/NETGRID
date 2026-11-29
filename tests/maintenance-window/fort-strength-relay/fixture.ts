import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  LegalAction,
  Side,
} from "../../../packages/shared/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  removeEverywhere,
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/card-definitions";

export const programIds = [629, 630, 631, 664, 665, 666];
export function offered(
  state: GameState,
  side: Side,
  predicate: (a: LegalAction) => boolean,
) {
  const a = getLegalActions(state, side).find(predicate);
  if (!a)
    throw Error(
      `Missing ${side}/${state.timingPoint}: ${JSON.stringify(getLegalActions(state, side).map((a) => ({ type: a.type, payload: a.payload })))}`,
    );
  return a;
}
export function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
export function assertReplay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  if (!r.ok) throw Error(JSON.stringify(r.errors));
  if (hashState(r.state) !== hashState(after)) throw Error("Replay drift");
}
export function fortFixture(
  programs: number[] = programIds,
  targetDefinitionId = 670,
  extraCorpIds: number[] = [],
  extraRunnerIds: number[] = [],
) {
  const runnerCards = [
    ...new Set([...programIds, ...programs, ...extraRunnerIds, 640, 660, 673]),
  ];
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
        (c) => !runnerCards.includes(c.id),
      ),
      ...runnerCards.map((id) => ({
        id,
        quantity: id === 640 ? 2 : id === 664 || id === 665 ? 3 : 1,
      })),
    ],
  };
  const corpExtras = [
    ...new Set([
      670,
      491,
      659,
      657,
      671,
      672,
      targetDefinitionId,
      ...extraCorpIds,
    ]),
  ];
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards.filter((c) => !corpExtras.includes(c.id)),
      ...corpExtras.map((id) => ({ id, quantity: id === 491 ? 3 : 1 })),
    ],
  };
  let state = createGameAfterSetup({
    seed: "fort-strength-relay-native",
    runnerDeck,
    corpDeck,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.runner.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", targetDefinitionId);
  const memories = Object.values(state.cardInstances).filter(
    (c) => c.definitionId === 640,
  );
  for (const c of memories) {
    removeEverywhere(state, c.instanceId);
    state.runner.rig.hardware.push(c.instanceId);
    Object.assign(c, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  }
  const ids = programs.map((definitionId) => {
    const c = Object.values(state.cardInstances).find(
      (c) => c.definitionId === definitionId,
    )!;
    removeEverywhere(state, c.instanceId);
    state.runner.rig.programs.push(c.instanceId);
    Object.assign(c, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
    return c.instanceId;
  });
  state.runner.memoryUsed = programs.reduce(
    (n, id) => n + (CARD_DEFINITIONS_BY_ID[id]!.memoryCost ?? 0),
    0,
  );
  const corpMainState = structuredClone(state);
  state = toRunnerTurnFromCorpMain(state);
  const event = moveRunnerCardToGrip(state, 673);
  return {
    state,
    before: structuredClone(state),
    ice,
    event,
    ids,
    runnerDeck,
    corpDeck,
    corpMainState,
  };
}
export function encounter(f: ReturnType<typeof fortFixture>) {
  let s = apply(
    f.state,
    offered(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "rez_ice"),
  );
  return s;
}
