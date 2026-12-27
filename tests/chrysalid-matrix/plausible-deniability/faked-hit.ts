import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  emptyRunnerGripForTest,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { apply, corpDeck, dept, offer, sysopDef } from "./fixture";

export function fakedHit({
  credits = 1,
  points = 6,
  hold = false,
  defense = true,
  sysopReady = false,
  lethal = true,
  pharmacy = false,
} = {}) {
  const start = createGameAfterSetup({
    seed: "publicity-before-damage",
    matchId: "publicity-before-damage",
    corpDeck: {
      ...corpDeck,
      cards: [...corpDeck.cards, { id: 525, quantity: 1 }],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 166, quantity: 1 },
        ...(pharmacy ? [{ id: 732, quantity: 1 }] : []),
      ],
    },
  });
  const main = apply(
    start,
    offer(start, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = putCorpRootInRemote(main, defense ? dept : 525);
  const sysop = putCorpRootInRemote(main, sysopDef);
  if (sysopReady)
    Object.assign(main.cardInstances[sysop]!, { faceup: true, rezzed: true });
  const before = toRunnerTurnFromCorpMain(main);
  if (pharmacy) installRunnerResourceForTest(before, 732);
  if (lethal) emptyRunnerGripForTest(before);
  const prep = moveRunnerCardToGrip(before, 166);
  before.runner.credits = 5;
  before.corp.credits = credits;
  before.corp.badPublicity = points;
  if (hold) before.reinforcedWindowHold = { corp: true };
  const after = apply(
    before,
    offer(
      before,
      "runner",
      (a) => a.type === "play_event" && a.source === prep,
    ),
  );
  return { before, after, source, sysop };
}
