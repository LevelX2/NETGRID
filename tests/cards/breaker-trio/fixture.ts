import type { GameState } from "../../../packages/shared/src/index";
import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  removeEverywhere,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function trioFixture(
  programs: number[],
  iceTitle = "Wall of Static",
  iceCount = 1,
  runnerCredits = 30,
) {
  const iceDef = CARD_DEFINITIONS.find((c) => c.title === iceTitle)!;
  const quantities = new Map<number, number>();
  for (const id of programs) quantities.set(id, (quantities.get(id) ?? 0) + 1);
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => !quantities.has(c.id)),
      ...[...quantities].map(([id, quantity]) => ({ id, quantity })),
    ],
  };
  let state = createGameAfterSetup({
    seed: "mw-breaker-trio",
    runnerDeck,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter((c) => c.id !== iceDef.id),
        { id: iceDef.id, quantity: iceCount },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 50;
  state.runner.credits = runnerCredits;
  const iceIds = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === iceDef.id)
    .map((c) => c.instanceId);
  const server = state.corp.servers.find((s) => s.id === "hq")!;
  for (const id of iceIds) {
    removeEverywhere(state, id);
    server.ice.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: "hq" },
      rezzed: false,
      faceup: false,
    });
  }
  state = toRunnerTurnFromCorpMain(state);
  const ids: string[] = [],
    chosen = new Set<string>();
  for (const definitionId of programs) {
    const card = Object.values(state.cardInstances).find(
      (c) => c.definitionId === definitionId && !chosen.has(c.instanceId),
    )!;
    chosen.add(card.instanceId);
    removeEverywhere(state, card.instanceId);
    state.runner.grip.push(card.instanceId);
    Object.assign(card, {
      zone: { side: "runner", zone: "grip" },
      rezzed: false,
      faceup: false,
    });
    ids.push(card.instanceId);
  }
  const initial = structuredClone(state);
  for (const id of ids)
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" && a.source === id && !a.payload?.hostCardId,
    );
  const installedState = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = enterTrioEncounter(state);
  return { state, initial, installedState, ids, iceIds, iceDef, runnerDeck };
}
export function enterTrioEncounter(state: GameState): GameState {
  if (state.timingPoint === "run.jack_out_window")
    state = apply(state, "runner", (a) => a.type === "continue_run");
  let next = apply(state, "corp", (a) => a.type === "rez_ice");
  if (next.timingPoint === "run.approach_ice")
    next = apply(next, "corp", (a) => a.type === "decline_rez");
  if (next.timingPoint !== "run.encounter_ice")
    throw Error("fixture did not enter the real encounter");
  return next;
}
export function useTrioAction(
  state: GameState,
  predicate: (action: ReturnType<typeof getLegalActions>[number]) => boolean,
) {
  return apply(state, "runner", predicate);
}
export function applyOfferedTrioAction(state: GameState, actionId: string) {
  return applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
}
