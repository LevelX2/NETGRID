import assert from "node:assert/strict";
import { test } from "node:test";
import { planningCardByDefinitionId } from "../../packages/cards/src/planning/index";
import { catalog } from "./design.mts";
import { protection } from "./first-blood.mts";

test("counts all printed stop-ICE copies once, with the full list as denominator", () => {
  let repeated = false,
    nonStop = false;
  for (const { snapshot } of catalog().values()) {
    if (snapshot.side !== "corp") continue;
    const fact = protection(snapshot);
    let stops = 0,
      total = 0;
    for (const entry of snapshot.cards) {
      total += entry.quantity;
      const card = planningCardByDefinitionId(entry.cardId);
      assert(card);
      if (card.cardType !== "ice") continue;
      if (
        card.engine.printedSubroutines?.some((s) => s.kind === "end_the_run")
      ) {
        stops += entry.quantity;
        if (entry.quantity > 1) repeated = true;
      } else nonStop = true;
    }
    assert.equal(fact.stops, stops);
    assert.equal(fact.total, total);
    assert.equal(fact.share, stops / total);
    assert.deepEqual(
      protection({ ...snapshot, cards: [...snapshot.cards].reverse() }),
      fact,
    );
  }
  assert(repeated && nonStop);
});

test("rejects foreign sides and modified snapshots before analysis", () => {
  const decks = [...catalog().values()];
  assert.throws(
    () => protection(decks.find((d) => d.side === "runner")!.snapshot),
    /expected own Corp/,
  );
  const own = structuredClone(decks.find((d) => d.side === "corp")!.snapshot);
  own.cards[0]!.quantity++;
  assert.throws(() => protection(own), /unbound list/);
});
