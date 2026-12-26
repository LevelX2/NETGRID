import { createGameAfterSetup } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import { PHARMACY } from "./first-damage-reward-fixture";

// Both seeds make Resource Control roll one after the damage discards.
export function paidStressTestFixture(copies: 1 | 2, investmentActive: boolean) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: copies === 1 ? "lion-check-0" : "lion-check-7",
      runnerDeck: {
        ...ONR_V1_1_2K_RUNNER_DECK,
        cards: [
          ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
            (card) => card.id !== 730 && card.id !== PHARMACY,
          ),
          { id: 730, quantity: 1 },
          { id: PHARMACY, quantity: 2 },
        ],
      },
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        cards: [
          ...ONR_V1_1_2K_CORP_DECK.cards.filter(
            (card) => card.id !== 1304 && card.id !== 541,
          ),
          { id: 1304, quantity: 1 },
          { id: 541, quantity: 1 },
        ],
      },
    }),
  );
  const control = putCorpRootInRemote(state, 1304);
  const firm = putCorpRootInRemote(state, 541);
  state.corp.servers.find((server) => server.id === "r1")!.root = [control];
  state.corp.servers.push({
    id: "r2",
    kind: "remote",
    label: "Remote 2",
    root: [firm],
    ice: [],
  });
  const investment = state.cardInstances[firm]!;
  investment.zone = { side: "corp", zone: "serverRoot", serverId: "r2" };
  investment.faceup = investment.rezzed = investmentActive;
  state.cardInstances[control]!.faceup = state.cardInstances[control]!.rezzed = true;

  state.runner.credits = 6;
  for (let i = 0; i < copies; i++) {
    const source = moveRunnerCardCopyToGrip(state, PHARMACY);
    state = apply(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === source,
    );
  }
  const event = moveRunnerCardCopyToGrip(state, 730);
  state.runner.credits = 0;
  return { initial: state, event, firm, control };
}
