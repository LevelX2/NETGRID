import {
  restructuringFixture,
  restructuringCorpDeck,
} from "../fortress-restructuring/fixture";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
export const statisticalAnalysis = 1154;
export const statisticalCorpDeck = [
  ...restructuringCorpDeck,
  { cardId: statisticalAnalysis, quantity: 1 },
  { cardId: 29, quantity: 1 },
];
export function statisticalFixture({
  replacement = false,
  deckLimit,
}: { replacement?: boolean; deckLimit?: number } = {}) {
  const f = restructuringFixture({ credits: 1, layers: 0, pressure: false });
  const s = f.state;
  const analysis = addCorpCardToHqForTest(s, statisticalAnalysis, "stats-op");
  const agenda = addCorpCardToHqForTest(s, 599, "stats-agenda");
  if (deckLimit !== undefined) {
    for (const id of s.corp.rd.slice(deckLimit)) {
      removeFromAllZones(s, id);
      s.corp.archives.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
  }
  const top = s.corp.rd.slice(0, 5);
  const group = replacement
    ? addRezzedCorpRootForTest(s, 29, "r1", "stats-spg")
    : undefined;
  return { ...f, analysis, agenda, top, group };
}
