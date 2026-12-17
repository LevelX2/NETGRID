import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  installRunnerResourceForTest,
  installRunnerHardwareForTest,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const lars = 1066;
export const hardwired = 1050;
export const aubrey = 1058;
export const nash = 1297;
export const roberto = 1315;
export const matchingAgenda = 418;
export const otherAgenda = 413;
export const requirement = 3;

const withCards = (
  deck: typeof DEMO_DECKS.demo_corp_001,
  id: string,
  ids: number[],
) => ({
  ...deck,
  id,
  cards: [
    ...deck.cards.filter((card) => !ids.includes(card.id)),
    ...[...new Set(ids)].map((cardId) => ({
      id: cardId,
      quantity: ids.filter((id) => id === cardId).length,
    })),
  ],
});
export const larsCorpDeck = withCards(DEMO_DECKS.demo_corp_001, "lars-corp", [
  matchingAgenda,
  matchingAgenda,
  matchingAgenda,
  otherAgenda,
  491,
]);
export const larsRunnerDeck = withCards(
  DEMO_DECKS.demo_runner_001,
  "lars-runner",
  [lars, lars, hardwired, aubrey, nash, 211, roberto],
);

export function putAgenda(
  state: GameState,
  definition: number,
  serverId: `r${number}`,
  advancementCounters = requirement,
) {
  const card = Object.values(state.cardInstances).find(
    (candidate) =>
      candidate.definitionId === definition &&
      candidate.scoredAtStateVersion === undefined &&
      (candidate.zone.zone === "rd" || candidate.zone.zone === "hq"),
  );
  if (!card) throw Error(`No unused Corp agenda of definition ${definition}`);
  const id = card.instanceId;
  removeFromAllZones(state, id);
  state.corp.servers.push({
    id: serverId,
    kind: "remote",
    label: serverId,
    ice: [],
    root: [id],
  });
  Object.assign(state.cardInstances[id]!, {
    zone: { side: "corp", zone: "serverRoot", serverId },
    rezzed: false,
    faceup: false,
    advancementCounters,
  });
  return id;
}

export function larsFixture({
  active = true,
  credits = 4,
  seed = "cm-r029",
  extras = [],
}: {
  active?: boolean;
  credits?: number;
  seed?: string;
  extras?: number[];
} = {}) {
  let state = createGameAfterSetup({
    seed,
    matchId: seed,
    corpDeck: larsCorpDeck,
    runnerDeck: larsRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = active
    ? installRunnerResourceForTest(state, lars)
    : moveRunnerCardCopyToGrip(state, lars);
  const extraSources = new Map(
    extras.map((definition) => [
      definition,
      definition === hardwired
        ? installRunnerHardwareForTest(state, definition)
        : installRunnerResourceForTest(state, definition),
    ]),
  );
  state.runner.credits = credits;
  // Keep the Corp hand empty in this bounded decision fixture, but preserve R&D.
  for (const id of [...state.corp.hq]) {
    removeFromAllZones(state, id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  return { state, source, extraSources };
}

export function score(state: GameState, target: string) {
  return apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "score_agenda" &&
        (a.source === target || a.payload?.cardId === target),
    ),
  );
}

export function standardEnd(state: GameState) {
  return apply(
    state,
    offer(
      state,
      state.activeSide,
      (a) =>
        a.type === "end_turn" &&
        !a.abilityRef &&
        !a.payload?.runnerEndRunPairAction,
    ),
  );
}
