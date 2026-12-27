import assert from "node:assert/strict";
import {
  DEMO_DECKS,
  type CardInstanceId,
} from "../../packages/shared/src/index";
import {
  createGameAfterSetup,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  apply,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";

export function detectiveBatch() {
  const { demo_runner_001: runner, demo_corp_001: corp } = DEMO_DECKS;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "lion3-batch",
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => ![732, 1064].includes(c.id)),
          { id: 732, quantity: 1 },
          { id: 1064, quantity: 2 },
        ],
      },
      corpDeck: {
        ...corp,
        cards: [
          ...corp.cards.filter((c) => c.id !== 498),
          { id: 498, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 40;
  const ids: CardInstanceId[] = [];
  for (const definition of [732, 1064, 1064]) {
    const id = moveRunnerCardCopyToGrip(state, definition);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    if (definition === 1064) ids.push(id);
  }
  const base = toCorpTurnFromRunnerMain(state);
  const op = moveCorpCardToHq(base, 498);
  base.corp.credits = 12;
  base.runner.tags = 1;
  setGripCount(base, 3);
  assert.deepEqual(validateGameState(base).errors, []);
  const selection = apply(
    base,
    "corp",
    (a) => a.type === "play_operation" && a.source === op,
  );

  return { base, op, selection, ids };
}
