import { sellOffFixture, sellOffDeck } from "../technology-sell-off/fixture";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
export const gwenPyro = 1264;
export const gwenCorpDeck = [...sellOffDeck, { cardId: 104, quantity: 1 }];
export function gwenFixture({
  credits = 6,
  variable = false,
  onBoard = true,
  deckLimit = 16,
} = {}) {
  const f = sellOffFixture(deckLimit, credits);
  const s = f.state;
  const gwen = "gwen-unique";
  s.cardInstances[gwen] = {
    instanceId: gwen,
    definitionId: gwenPyro,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: onBoard ? "rig" : "grip" },
    faceup: onBoard,
    rezzed: onBoard,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  (onBoard ? s.runner.rig.resources : s.runner.grip).push(gwen);
  const x = variable
    ? addCorpCardToHqForTest(s, 104, "gwen-x-operation")
    : undefined;
  for (const server of ["hq", "rd", "archives"] as const)
    addRezzedCorpIceForTest(s, 1140, server, `gwen-protection-${server}`);
  return { ...f, gwen, x };
}
