import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  restructuringFixture,
  restructuringCorpDeck,
} from "../fortress-restructuring/fixture";
export const falsifiedDebit = 1159;
export const debitDeck = [
  ...restructuringCorpDeck,
  { cardId: falsifiedDebit, quantity: 1 },
];
export function debitFixture({
  tags = 1,
  counters = 0,
  rezzed = false,
  runnerCredits = 4,
  corpCredits = 8,
} = {}) {
  const f = restructuringFixture({
    credits: corpCredits,
    layers: 0,
    pressure: false,
  });
  const debit = addRezzedCorpRootForTest(
    f.state,
    falsifiedDebit,
    "r1",
    "falsified-debit",
  );
  Object.assign(f.state.cardInstances[debit]!, {
    faceup: rezzed,
    rezzed,
    advancementCounters: counters,
  });
  f.state.runner.tags = tags;
  f.state.runner.credits = runnerCredits;
  return { ...f, debit };
}
