import { toolkitFixture } from "../programmers-toolkit/fixture";
import {
  ONR_V1_CORP_DECK,
  putCorpRootInRemote,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
export const restructuring = 1149,
  wall = 1140,
  onlyHq = 18;
export const restructuringCorpDeck = [
  ...ONR_V1_CORP_DECK.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
  { cardId: restructuring, quantity: 1 },
  { cardId: wall, quantity: 2 },
];
export function restructuringFixture({
  credits = 8,
  layers = 6,
  pressure = true,
  restricted = false,
}: {
  credits?: number;
  layers?: number;
  pressure?: boolean;
  restricted?: boolean;
} = {}) {
  const f = toolkitFixture();
  const s = toCorpTurnFromRunnerMain(f.state);
  s.corp.credits = credits;
  for (const id of s.corp.hq.splice(0)) {
    s.corp.rd.push(id);
    s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const operation = addCorpCardToHqForTest(s, restructuring, "fortress-op");
  const one = addCorpCardToHqForTest(s, wall, "fortress-target-first");
  const two = addCorpCardToHqForTest(s, wall, "fortress-target-second");
  const restrictedIce = restricted
    ? addCorpCardToHqForTest(s, onlyHq, "fortress-restricted-hq")
    : undefined;
  let agenda: string | undefined;
  if (pressure) {
    addCorpCardToHqForTest(s, 599, "protected-agenda");
    agenda = putCorpRootInRemote(s, 599);
    s.cardInstances[agenda]!.advancementCounters = 2;
  }
  const server = "r1" as const;
  const existing = Array.from({ length: layers }, (_, i) =>
    addRezzedCorpIceForTest(s, 1121, server, `fortress-layer-${i}`),
  );
  return {
    state: s,
    operation,
    one,
    two,
    restrictedIce,
    server,
    existing,
    agenda,
  };
}
