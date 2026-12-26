import type { CardInstanceId } from "../../packages/shared/src/index";
import { createGameAfterSetup } from "../../packages/engine/src/index";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";

export function departure(n: number, hand: number) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let s = toRunnerTurn(
    createGameAfterSetup({
      seed: "lion3-departure",
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => ![732, 1064, 312].includes(c.id)),
          { id: 732, quantity: 1 },
          { id: 1064, quantity: 2 },
          { id: 312, quantity: 1 },
        ],
      },
      corpDeck: corp,
    }),
  );
  s.runner.credits = 40;
  const ids: CardInstanceId[] = [];
  for (const def of [732, ...Array(n).fill(1064)]) {
    const id = moveRunnerCardCopyToGrip(s, def);
    s = apply(s, "runner", (a) => a.type === "install_card" && a.source === id);
    if (def === 1064) ids.push(id);
  }
  setGripCount(s, hand);
  const event = moveRunnerCardCopyToGrip(s, 312);
  return { s, event, ids };
}
