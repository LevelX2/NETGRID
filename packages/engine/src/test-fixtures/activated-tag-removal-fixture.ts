import { createGameAfterSetup } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export function activatedTagRemovalFixture(tags: number) {
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [{ id: 370, quantity: 1 }, ...ONR_V1_1_2K_RUNNER_DECK.cards],
  };
  const before = toRunnerTurn(
    createGameAfterSetup({
      seed: "audit-tag-removal",
      runnerDeck,
      corpDeck: ONR_V1_1_2K_CORP_DECK,
    }),
  );
  before.runner.tags = tags;
  before.runner.credits = 0;
  const source = moveRunnerCardToGrip(before, 370);
  const state = apply(
    before,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { state, source, runnerDeck };
}
