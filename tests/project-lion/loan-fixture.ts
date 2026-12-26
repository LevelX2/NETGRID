import { createGameAfterSetup } from "../../packages/engine/src/index";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  toRunnerTurn,
  applyChoices,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  moveRunnerCardCopyToGrip,
  scoreCorpAgendaForTest,
  moveCorpCardToHq,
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

export function programSale(extra: number) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;

  const cards = [extra, 312, 223];
  const s = toRunnerTurn(
    createGameAfterSetup({
      seed: "lion3-joan",
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => !cards.includes(c.id)),
          ...cards.map((id) => ({ id, quantity: 1 })),
        ],
      },
      corpDeck: corp,
    }),
  );
  const guard = installRunnerProgramForTest(s, extra),
    p = installRunnerProgramForTest(s, 223),
    event = moveRunnerCardToGrip(s, 312);
  return { s, guard, p, event };
}

export function mixedDeparture(corpTrash = false, pool = 7) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const cards = [380, 1064, 312, 290];
  let s = toRunnerTurn(
    createGameAfterSetup({
      seed: "lion3-mix",
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => !cards.includes(c.id)),
          ...cards.map((id) => ({ id, quantity: id === 290 ? 2 : 1 })),
        ],
      },
      corpDeck: {
        ...corp,
        cards: [
          ...corp.cards.filter((c) => ![402, 498].includes(c.id)),
          { id: 402, quantity: 1 },
          { id: 498, quantity: 1 },
        ],
      },
    }),
  );
  s.runner.credits = 40;
  const ids = [];
  for (const def of [1064, 380]) {
    const id = moveRunnerCardCopyToGrip(s, def);
    s = apply(s, "runner", (a) => a.type === "install_card" && a.source === id);
    ids.push(id);
  }
  if (corpTrash) {
    s = apply(s, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === s.runner.clicks);
    s = apply(
      s,
      "runner",
      (a) =>
        a.type === "end_turn" &&
        a.payload?.cardImplementationLifecycleAction !== "end_of_runner_turn",
    );
    s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  }
  scoreCorpAgendaForTest(s, 402);
  s.runner.credits = pool;
  s.runner.tags = 1;
  s.corp.credits = 12;
  const hand = Object.values(s.cardInstances)
    .filter((c) => c.definitionId === 290)
    .map((c) => c.instanceId);
  for (const id of s.runner.grip) {
    s.runner.stack.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
    });
  }
  s.runner.grip = [];
  for (const id of hand) {
    s.runner.stack = s.runner.stack.filter((x) => x !== id);
    s.runner.grip.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: true,
    });
  }
  const source = corpTrash
    ? moveCorpCardToHq(s, 498)
    : moveRunnerCardCopyToGrip(s, 312);
  const side = corpTrash ? "corp" : "runner";
  const opening = apply(
    s,
    side,
    (a) =>
      a.type === (corpTrash ? "play_operation" : "play_event") &&
      a.source === source,
  );
  return { s, opening, ids, side, source } as const;
}
