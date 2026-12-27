import assert from "node:assert/strict";
import {
  createGame,
  getPlayerView,
  replayEvents,
} from "../../packages/engine/src/index";
import { buildEngineDeck } from "../../packages/decks/src/index";
import type {
  GameState,
  GameEvent,
  PlayerView,
  Side,
} from "../../packages/shared/src/index";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import { hash } from "../corp-paired-decks.mts";
import { settings, type Start } from "../meister-c3/development.mts";
import { play, verifyPair, type Choice, type Selection } from "./paired.mts";

const sides = ["corp", "runner"] as const;
export type Order = Record<Side, number[]>;
export type Lock = { start: Start; choice: Choice };
const piles = (s: GameState) => ({ corp: s.corp.rd, runner: s.runner.stack });

// A card can stay in its pile even after access, preview or search. Protect
// its row independently of zone movement. View equality remains mandatory.
export function observeCards(view: PlayerView, touched: Set<number>) {
  for (const card of [
    view.run?.accessedCard,
    ...(view.own.runnerRdPreview ?? []),
    ...(view.own.runnerStackPreview ?? []),
    ...(view.pendingChoice?.options.map((option) => option.card) ?? []),
  ]) {
    if (card?.known && card.definitionId !== undefined)
      touched.add(card.definitionId);
  }
  for (const event of view.publicEvents) {
    const id = event.publicPayload.cardDefinitionId;
    if (typeof id === "number") touched.add(id);
  }
  return hash(view);
}

function frame(d: Capture, at: number, touched: Set<number>) {
  const s = d.stateBefore;
  return {
    index: d.actionIndex,
    side: d.side,
    version: s.stateVersion,
    corp: observeCards(getPlayerView(s, "corp"), touched),
    runner: observeCards(getPlayerView(s, "runner"), touched),
    input: hash(d.input),
    random: hash([
      s.randomCounter,
      s.randomDrawRecords,
      s.aiTurnPlanRandomCounter,
      s.aiTurnPlanRandomDrawRecords,
    ]),
    command: d.actionIndex === at ? null : hash(d.application),
  };
}

// A fresh game for each side of the pair, including setup and all earlier
// choices. The observer receives only defensive copies after application.
export function runWorld(
  lock: Lock,
  setup: Order,
  keep: boolean,
  afterChoice?: (d: Capture) => void,
) {
  const { start, choice } = lock;
  return recordWorld(
    start,
    setup,
    keep
      ? { kind: "retain", expected: choice }
      : {
          kind: "discover",
          at: choice.index,
          lock(found) {
            assert.equal(hash(found), hash(choice), "world:different_choice");
          },
        },
    afterChoice,
  );
}

export function recordWorld(
  start: Start,
  setup: Order,
  trial: Selection,
  afterChoice?: (d: Capture) => void,
) {
  const at = trial.kind === "retain" ? trial.expected.index : trial.at;
  assert(at !== undefined, "world:missing_index");
  const prefix: ReturnType<typeof frame>[] = [];
  let initial: GameState | undefined, events: GameEvent[] | undefined;
  let before: ReturnType<typeof piles> | undefined;
  const touched = new Set<number>();
  const game = play(start, trial, {
    setup,
    observe(d) {
      if (d.actionIndex === 0) initial = d.stateBefore;
      events = d.stateAfter.eventLog;
      if (d.actionIndex >= at) afterChoice?.(d);
      if (d.actionIndex > at) return;
      const s = d.stateBefore;
      prefix.push(frame(d, at, touched));
      for (const card of Object.values(s.cardInstances))
        if (card.zone.zone !== "rd" && card.zone.zone !== "stack")
          touched.add(card.definitionId);
      if (d.actionIndex === at) before = piles(s);
    },
  });
  assert(initial && events && before && game.choice);
  return {
    game,
    setup,
    initial,
    events,
    before,
    prefix,
    touched: [...touched].sort((a, b) => a - b),
  };
}
export type Run = ReturnType<typeof runWorld>;

export function original(start: Start): Order {
  const decks = settings(start).deckSnapshots;
  return {
    corp: decks.corp.cards.map((_, i) => i),
    runner: decks.runner.cards.map((_, i) => i),
  };
}

// Deterministic experimental design, independent of any outcome. Every row
// keeps its multiplicity. Deck shuffling remains entirely in the Engine.
export function variation(
  start: Start,
  touched: readonly number[],
  n: number,
): Order {
  const decks = settings(start).deckSnapshots;
  const order = original(start);
  for (const side of sides) {
    const groups = new Map<number, number[]>();
    for (const [index, card] of decks[side].cards.entries()) {
      if (touched.includes(card.cardId)) continue;
      if (!groups.has(card.quantity)) groups.set(card.quantity, []);
      groups.get(card.quantity)!.push(index);
    }
    for (const indices of groups.values()) {
      const byDesign = indices
        .map((i) => ({ i, key: hash([start.id, side, n, i]) }))
        .sort((a, b) => a.key.localeCompare(b.key, "en"));
      indices.forEach((i, j) => {
        order[side][i] = byDesign[j]!.i;
      });
    }
  }
  return order;
}

export function verifyOrder(
  start: Start,
  order: Order,
  touched: readonly number[],
) {
  const snapshots = settings(start).deckSnapshots;
  function ordered(side: Side) {
    const deck = buildEngineDeck(snapshots[side]);
    const rows = order[side];
    assert.deepEqual(
      [...rows].sort((a, b) => a - b),
      deck.cards.map((_, i) => i),
      "world:permutation",
    );
    return {
      ...deck,
      cards: rows.map((n, i) => {
        const card = deck.cards[n]!;
        assert.equal(
          card.quantity,
          deck.cards[i]!.quantity,
          "world:multiplicity",
        );
        assert(i === n || !touched.includes(card.id), "world:seen_card");
        return card;
      }),
    };
  }
  return { corp: ordered("corp"), runner: ordered("runner") };
}

export function initialFor(lock: Lock, order: Order, touched: Run["touched"]) {
  const config = settings(lock.start);
  const decks = verifyOrder(lock.start, order, touched);
  return createGame({
    matchId: config.matchId,
    seed: config.seed,
    rulesFormatId: config.rulesFormatId,
    agendaPointsToWin: config.agendaPointsToWin,
    corpDeck: decks.corp,
    runnerDeck: decks.runner,
    corpDeckMetadata: config.deckSnapshots.corp.publicMetadata,
    runnerDeckMetadata: config.deckSnapshots.runner.publicMetadata,
  });
}

export function restore(lock: Lock, order: Order, run: Run) {
  const { game, initial, events } = run;
  assert.equal(
    hash({ start: game.start, choice: game.choice }),
    hash(lock),
    "world:lock",
  );
  assert.equal(hash(run.setup), hash(order), "world:assignment");
  const regenerated = initialFor(lock, order, run.touched);
  assert.equal(hash(regenerated), hash(initial), "world:initial");
  const prefix = replayEvents(
    regenerated,
    events.slice(0, initial.eventLog.length + lock.choice.index),
  );
  assert(
    prefix.ok && hash(piles(prefix.state)) === hash(run.before),
    "world:decision_piles",
  );
  for (const side of sides) {
    assert.equal(
      hash(getPlayerView(prefix.state, side)),
      run.prefix.at(-1)![side],
      "world:decision_view",
    );
  }
  const replay = replayEvents(regenerated, events);
  assert(
    replay.ok && replay.actualFinalStateHash === game.result.final,
    "world:replay",
  );
  assert.equal(
    replay.state.winner,
    game.result.kind === "game_result" ? game.result.winner : null,
    "world:winner",
  );
  for (const side of sides) {
    const view = getPlayerView(replay.state, side, { publicEventLimit: 0 });
    assert.equal(
      view.own.agendaPoints,
      game.result.points[side],
      "world:points",
    );
  }
  assert.equal(
    run.prefix.length,
    lock.choice.index + 1,
    "world:history_length",
  );
  assert.equal(
    run.prefix.at(-1)!.input,
    game.executed.executed.input,
    "world:current_input",
  );
  assert.equal(
    run.prefix.at(-1)!.version,
    lock.choice.version,
    "world:version",
  );
  assert.equal(
    events.at(-1)!.stateHashAfter,
    game.result.final,
    "world:journal",
  );
  assert.equal(
    events.length,
    game.result.actions + initial.eventLog.length,
    "world:length",
  );
  const pivot = events[initial.eventLog.length + lock.choice.index]!;
  assert.equal(
    pivot.stateHashAfter,
    game.executed.executed.stateHashAfter,
    "world:action",
  );
}

export function compareHistory(baseline: Run, alternate: Run) {
  assert.equal(
    hash(baseline.prefix),
    hash(alternate.prefix),
    "world:different_history",
  );
  const plans = (run: Run) =>
    run.game.audit.windows
      .filter((w) => w.index < run.game.choice.index)
      .map(({ index, resolution, executor, root, need }) => ({
        index,
        resolution,
        executor,
        root,
        need,
      }));
  assert.equal(
    hash(plans(baseline)),
    hash(plans(alternate)),
    "world:earlier_plans",
  );
  assert.equal(
    hash(baseline.touched),
    hash(alternate.touched),
    "world:different_exposure",
  );
  assert.equal(
    hash(baseline.game.comparison),
    hash(alternate.game.comparison),
    "world:different_offers",
  );
  const changed = { corp: 0, runner: 0 };
  for (const side of sides) {
    const base = baseline.before[side],
      variant = alternate.before[side];
    assert.deepEqual([...base].sort(), [...variant].sort(), "world:card_stock");
    for (const [index, id] of variant.entries())
      if (base[index] !== id) changed[side]++;
  }
  return changed;
}

export function validateWorld(
  lock: Lock,
  order: Order,
  baseline: Run,
  a: Run,
  b: Run,
) {
  verifyPair(a.game, b.game);
  for (const run of [a, b]) restore(lock, order, run);
  assert.equal(hash(a.initial), hash(b.initial), "world:setup");
  assert.equal(hash(a.before), hash(b.before), "world:paired_hidden");
  assert.equal(hash(a.prefix), hash(b.prefix), "world:paired_history");
  return compareHistory(baseline, a);
}

// Only the order actually present at the shared decision counts. Different
// draw seeds or repetitions alone are not new origins or new worlds.
export function countWorld(seen: Set<string>, run: Run) {
  const key = hash([run.game.start, run.game.choice, run.before]);
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}
