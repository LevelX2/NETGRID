import { createGameAfterSetup, getLegalActions } from "../index";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
} from "./mechanic-smoke-fixtures";
import {
  apply,
  offer,
  assertReplay,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { endTurn } from "../../../../tests/maintenance-window/lena-pays-on-time/fixture";

export { apply, offer, assertReplay, endTurn };
export const CONCESSION = 1241;
export const EXTRACTION = 413;
export const NETWORKED_CENTER = 123;
export const RESEARCH_BUNKER = 130;
export const WASHINGTON = 586;
export const COMPETITOR = 295;

export function concessionFixture() {
  let state = createGameAfterSetup({
    matchId: "night-operations-concession",
    seed: "night-operations-concession",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: CONCESSION, quantity: 3 },
        { id: EXTRACTION, quantity: 3 },
        { id: NETWORKED_CENTER, quantity: 1 },
        { id: RESEARCH_BUNKER, quantity: 1 },
        { id: WASHINGTON, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: COMPETITOR, quantity: 2 },
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 20;
  const source = moveCorpCardToHq(state, CONCESSION);
  return { state, source };
}

export function scoreConcession() {
  const f = concessionFixture();
  const source = putCorpRootInRemote(f.state, CONCESSION);
  f.state.cardInstances[source]!.advancementCounters = 3;
  const before = f.state;
  const state = apply(
    before,
    offer(
      before,
      "corp",
      (a) => a.type === "score_agenda" && a.source === source,
    ),
  );
  return { before, state, source };
}

export function concessionIncome(state: GameState) {
  return getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "activated_card_ability" &&
      state.cardInstances[a.source]?.definitionId === CONCESSION,
  );
}
