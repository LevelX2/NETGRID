import {
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { debitFixture, debitDeck } from "../falsified-debit/fixture";
export const blackball = 1261;
export const blackballCorpDeck = [
  ...debitDeck,
  { cardId: 1160, quantity: 1 },
  { cardId: 1173, quantity: 1 },
];
export function blackballFixture({
  credits = 7,
  roots = 2,
  blackballInstalled = true,
  alreadyDebiting = false,
} = {}) {
  const f = debitFixture({
    corpCredits: credits,
    runnerCredits: 2,
    rezzed: alreadyDebiting,
    counters: alreadyDebiting ? 1 : 0,
    tags: 0,
  });
  const s = f.state;
  const id = "r049-blackball";
  s.cardInstances[id] = {
    instanceId: id,
    definitionId: blackball,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: blackballInstalled ? "rig" : "grip" },
    faceup: blackballInstalled,
    rezzed: blackballInstalled,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  (blackballInstalled ? s.runner.rig.resources : s.runner.grip).push(id);
  const first =
    roots > 0
      ? addRezzedCorpRootForTest(s, 1160, "r2", "blackball-node")
      : undefined;
  const second =
    roots > 1
      ? addRezzedCorpRootForTest(s, 1173, "hq", "blackball-upgrade")
      : undefined;
  const third =
    roots > 2
      ? addRezzedCorpRootForTest(s, 1160, "r3", "blackball-third")
      : undefined;
  addRezzedCorpIceForTest(s, 1140, "r2", "blackball-ignore-ice");
  return { ...f, blackballId: id, first, second, third };
}
