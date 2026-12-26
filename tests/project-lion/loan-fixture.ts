import { createGameAfterSetup } from "../../packages/engine/src/index";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  toRunnerTurn,
  applyChoices,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type {
  GameState,
  CardInstanceId,
} from "../../packages/shared/src/index";

export function loanSetup(def: number) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const runnerDeck = {
    ...runner,
    cards: [
      380, 312, 278, 223, 214, 220, 221, 222, 224, 225, 226, 227, 228, 229, 230,
    ].map((id) => ({ id, quantity: 3 })),
  };
  const initial = createGameAfterSetup({
    seed: "lion3-loan-563",
    runnerDeck,
    corpDeck: corp,
  });
  const card = (def: number) =>
    initial.runner.grip.find(
      (id) => initial.cardInstances[id]!.definitionId === def,
    )!;
  const begin = toRunnerTurn(initial);

  let s = begin;
  for (const d of [380, def])
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === card(d),
    );

  return { initial, s, loan: card(380), event: card(312), other: card(def) };
}

export function sellCards(state: GameState, ids: CardInstanceId[]) {
  return applyChoices(
    state,
    "runner",
    ids.map(
      (id) => state.pendingChoice!.options.find((o) => o.value === id)!.id,
    ),
  );
}
