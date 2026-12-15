import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  statisticalCorpDeck,
  statisticalFixture,
} from "../statistical-analysis/fixture";
export const technologySellOff = 1155;
export const sellOffDeck = [
  ...statisticalCorpDeck,
  { cardId: technologySellOff, quantity: 1 },
];
export function sellOffFixture(deckLimit?: number, credits = 1) {
  const f = statisticalFixture(deckLimit === undefined ? {} : { deckLimit });
  const s = f.state;
  // Avoid a competing draw operation in the AI economy scenario.
  const sellOff = addCorpCardToHqForTest(
    s,
    technologySellOff,
    "technology-sell-off",
  );
  s.corp.credits = credits;
  return { ...f, sellOff, before: s.corp.rd.slice() };
}
