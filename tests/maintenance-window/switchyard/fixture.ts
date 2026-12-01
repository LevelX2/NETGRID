import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "switchyard-native-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 652, quantity: 3 },
    { id: 622, quantity: 2 },
    { id: 491, quantity: 4 },
    { id: 655, quantity: 2 },
    { id: 79, quantity: 2 },
    { id: 89, quantity: 2 },
    { id: 118, quantity: 1 },
    { id: 658, quantity: 1 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "switchyard-native-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 248, quantity: 1 },
    { id: 306, quantity: 1 },
  ],
};
export function offer(
  state: GameState,
  side: "corp" | "runner",
  predicate: (a: LegalAction) => boolean,
): LegalAction {
  const found = getLegalActions(state, side).find(predicate);
  if (!found)
    throw Error(
      `Missing ${side} action at ${state.timingPoint}: ${getLegalActions(
        state,
        side,
      )
        .map((a) => a.type + ":" + a.label)
        .join("|")}`,
    );
  return found;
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
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
export function choose(
  state: GameState,
  ...selectedOptionIds: string[]
): GameState {
  const choice = state.pendingChoice;
  if (!choice) throw Error("No current choice");
  return apply(
    state,
    offer(state, choice.side, (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds },
  );
}
export function movement(state: GameState, sourceId?: string, iceId?: string) {
  const options = state.pendingChoice?.options.filter(
    (o) =>
      o.id.startsWith("ice_move_") &&
      (!sourceId || o.metadata?.sourceCardInstanceId === sourceId) &&
      (!iceId || o.metadata?.targetCardInstanceId === iceId),
  );
  if (!options?.length) throw Error("No current movement option");
  return options[0]!;
}
export function handCard(state: GameState, definitionId: number) {
  const id = [...state.corp.hq, ...state.corp.rd].find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (!id) throw Error(`No uninstalled fixture card ${definitionId}`);
  state.corp.rd = state.corp.rd.filter((entry) => entry !== id);
  state.corp.hq = [id, ...state.corp.hq.filter((entry) => entry !== id)];
  state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  return id;
}
export function install(
  state: GameState,
  definitionId: number,
  target: string,
) {
  const id = handCard(state, definitionId);
  const next = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === target,
    ),
  );
  const zone = next.cardInstances[id]!.zone;
  if (
    zone.side !== "corp" ||
    (zone.zone !== "serverRoot" && zone.zone !== "serverIce")
  )
    throw Error("Expected installed Corp zone");
  return { state: next, id, serverId: zone.serverId };
}
export function main(
  options: {
    copies?: number;
    donors?: number[];
    localIce?: number[];
    herman?: boolean;
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "switchyard-run-start",
    runnerDeck,
    corpDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Controlled resources; installations and root rezzes below use real actions.
  state.corp.credits = 100;
  state.corp.clicks = 30;
  const sourceIds: string[] = [];
  let targetId = "new_remote";
  for (let i = 0; i < (options.copies ?? 1); i++) {
    const source = install(state, 652, targetId);
    state = source.state;
    targetId = source.serverId;
    sourceIds.push(source.id);
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source.id,
      ),
    );
  }
  let hermanId: string | undefined;
  if (options.herman) {
    const h = install(state, 118, targetId);
    state = h.state;
    hermanId = h.id;
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_card" && a.source === h.id),
    );
  }
  const localIceIds: string[] = [];
  for (const definition of options.localIce ?? []) {
    const card = install(state, definition, targetId);
    state = card.state;
    localIceIds.push(card.id);
  }
  const iceIds: string[] = [],
    originIds: string[] = [];
  for (const definition of options.donors ?? [622]) {
    const donor = install(state, definition, "new_remote");
    state = donor.state;
    iceIds.push(donor.id);
    originIds.push(donor.serverId);
    // Controlled previously rezzed installation, not a claimed setup rez.
    state.cardInstances[donor.id]!.rezzed = true;
    state.cardInstances[donor.id]!.faceup = true;
  }
  return {
    state,
    sourceId: sourceIds[0]!,
    sourceIds,
    targetId,
    iceId: iceIds[0]!,
    iceIds,
    originId: originIds[0]!,
    originIds,
    localIceIds,
    hermanId,
  };
}
export function start(
  f: ReturnType<typeof main>,
  prepare?: (state: GameState) => void,
) {
  const initial = toRunnerTurnFromCorpMain(f.state);
  prepare?.(initial);
  const state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.targetId,
    ),
  );
  return { ...f, initial, state };
}
export function finishStoppedRun(state: GameState): GameState {
  for (let i = 0; state.run && i < 12; i++) {
    const action =
      getLegalActions(state, "corp").find((a) => a.type === "decline_rez") ??
      getLegalActions(state, "runner").find((a) => a.type === "jack_out") ??
      getLegalActions(state, "runner").find((a) => a.type === "continue_run");
    if (!action) throw Error("Expected normal stop or jack-out");
    state = apply(state, action);
  }
  if (state.run) throw Error("Run did not end");
  return state;
}
