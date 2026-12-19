import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { placeCorpIce } from "../../game/install/corp-ice-placement";
export function addIce(
  state: GameState,
  serverId: "hq" | "rd",
  definitionId: number,
) {
  const id = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  )!;
  if (!id) throw Error("prototype_test_ice_copy_missing");
  placeCorpIce(
    state,
    state.corp.servers.find((s) => s.id === serverId)!,
    id,
    state.corp.servers.find((s) => s.id === serverId)!.ice.length,
  );
  Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
  return id;
}

export function offer(
  state: GameState,
  side: Side,
  predicate: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) throw Error("prototype_test_offer_missing");
  return action;
}
export function apply(state: GameState, action: LegalAction, ids?: string[]) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(ids
      ? {
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: ids,
          },
        }
      : {}),
  });
  if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
  return result.state;
}
export function choose(state: GameState, ids: string[]) {
  return apply(
    state,
    offer(state, "corp", (a) => a.type === "resolve_choice"),
    ids,
  );
}
export function movePrior(
  state: GameState,
  id: string,
  destination: "corp" | "runner" | "archives",
) {
  removeFromAllZones(state, id);
  const side = destination === "runner" ? "runner" : "corp";
  if (destination === "archives") state.corp.archives.push(id);
  else state[side].scoreArea.push(id);
  Object.assign(state.cardInstances[id]!, {
    controller: side,
    faceup: true,
    rezzed: destination === "corp",
    zone: { side, zone: destination === "archives" ? "archives" : "scoreArea" },
  });
}
export function prototypeFixture(
  prior?: {
    definitionId: number;
    destination?: "corp" | "runner" | "archives";
  },
  layers = false,
  extraDefinitions: readonly number[] = [],
) {
  const extra = [
    ...new Set([
      1246,
      697,
      667,
      89,
      622,
      589,
      590,
      414,
      130,
      ...extraDefinitions,
    ]),
  ];
  let state = createGameAfterSetup({
    seed: "prototype-production",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter((c) => !extra.includes(c.id)),
        ...extra.map((id) => ({ id, quantity: 3 })),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  for (const id of [...state.corp.hq]) {
    removeFromAllZones(state, id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.credits = 20;
  const agenda = putCorpRootInRemote(state, 1246);
  const previous = prior
    ? state.corp.rd.find(
        (id) => state.cardInstances[id]!.definitionId === prior.definitionId,
      )
    : undefined;
  if (previous) movePrior(state, previous, prior?.destination ?? "corp");
  state.cardInstances[agenda]!.advancementCounters = 3;
  const source = moveCorpCardToHq(state, 589);
  const installed = layers
    ? [89, 589, 622].map((id) => addIce(state, "hq", id))
    : [];
  for (const id of installed)
    Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
  return { state, agenda, source, previous, installed };
}
export function score(f: ReturnType<typeof prototypeFixture>) {
  return apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.agenda,
    ),
  );
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok || hashState(replay.state) !== hashState(after))
    throw Error("prototype_replay_mismatch");
}
