import { ONR_V1_RUNNER_DECK } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { blackballFixture, blackballCorpDeck } from "../blackball/fixture";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
export const chuckLie = 1262;
export const chuckRunnerDeck = [
  ...ONR_V1_RUNNER_DECK.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
  { cardId: chuckLie, quantity: 2 },
];
export const chuckCorpDeck = [
  ...blackballCorpDeck,
  { cardId: 599, quantity: 1 },
];
export function chuckFixture({
  copies = 2,
  limit,
  blackball = false,
}: { copies?: number; limit?: number; blackball?: boolean } = {}) {
  const f = blackballFixture({ blackballInstalled: blackball, roots: 2 });
  const s = f.state;
  const chuckIds = Array.from({ length: copies }, (_, i) => `chuck-lie-${i}`);
  for (const id of chuckIds) {
    s.cardInstances[id] = {
      instanceId: id,
      definitionId: chuckLie,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    s.runner.rig.resources.push(id);
  }
  const hiddenAgenda = addCorpCardToHqForTest(s, 599, "chuck-hq-agenda");
  if (limit !== undefined)
    for (const id of s.corp.hq.slice(limit)) {
      removeFromAllZones(s, id);
      s.corp.rd.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  return { ...f, chuckIds, hiddenAgenda };
}
