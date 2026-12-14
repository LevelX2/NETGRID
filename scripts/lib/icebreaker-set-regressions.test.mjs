import assert from "node:assert/strict";
import { test } from "node:test";
import { checkIcebreakerSet } from "./icebreaker-set-regressions.mjs";

const completedSet = {
  setId: "completed-set",
  cardDefinitionIds: [1, 2],
};
const breaker = (id) => ({ id, type: "program", subtypes: ["icebreaker"] });
const definitions = () => ({ 1: breaker(1), 2: breaker(2) });
const originalSet = () => [completedSet.setId];

test("accepts the reviewed Icebreakers of a completed set", () => {
  assert.deepEqual(
    checkIcebreakerSet(completedSet, definitions(), originalSet),
    [],
  );
});

test("new development sets do not change a completed set's inventory contract", () => {
  const cards = { ...definitions(), 3: breaker(3), 4: breaker(4) };
  const sets = (id) => (id <= 2 ? originalSet() : ["development-set"]);
  assert.deepEqual(checkIcebreakerSet(completedSet, cards, sets), []);
});

test("additional cards in an existing set do not impose an upper bound", () => {
  const cards = { ...definitions(), 3: breaker(3) };
  assert.deepEqual(checkIcebreakerSet(completedSet, cards, originalSet), []);
});

test("a new card cannot hide a missing reviewed card even at the same total count", () => {
  const cards = { 1: breaker(1), 3: breaker(3) };
  assert.deepEqual(checkIcebreakerSet(completedSet, cards, originalSet), [
    "completed-set: erwarteter Icebreaker 2 fehlt im aktiven Pool",
  ]);
});

for (const [label, changed] of [
  ["card type", { ...breaker(2), type: "hardware" }],
  ["Icebreaker subtype", { ...breaker(2), subtypes: [] }],
]) {
  test(`detects a reviewed card losing its ${label}`, () => {
    assert.deepEqual(
      checkIcebreakerSet(
        completedSet,
        { ...definitions(), 2: changed },
        originalSet,
      ),
      ["completed-set: erwarteter Icebreaker 2 fehlt im aktiven Pool"],
    );
  });
}

for (const [label, changedSets] of [
  ["moved to another set", ["another-set"]],
  ["missing set metadata", undefined],
]) {
  test(`detects a reviewed card with ${label}`, () => {
    const sets = (id) => (id === 2 ? changedSets : originalSet());
    assert.deepEqual(checkIcebreakerSet(completedSet, definitions(), sets), [
      "completed-set: Icebreaker 2 ist dem Set nicht zugeordnet",
    ]);
  });
}

test("an additional printing preserves the original set's coverage", () => {
  const sets = () => [...originalSet(), "reprint-set"];
  assert.deepEqual(checkIcebreakerSet(completedSet, definitions(), sets), []);
});

test("completing another set adds an independent inventory check", () => {
  const nextSet = { setId: "next-completed-set", cardDefinitionIds: [3] };
  const sets = (id) => (id === 3 ? [nextSet.setId] : originalSet());
  const cards = { ...definitions(), 3: breaker(3) };
  assert.deepEqual(checkIcebreakerSet(completedSet, cards, sets), []);
  assert.deepEqual(checkIcebreakerSet(nextSet, cards, sets), []);
  assert.deepEqual(checkIcebreakerSet(nextSet, definitions(), sets), [
    "next-completed-set: erwarteter Icebreaker 3 fehlt im aktiven Pool",
  ]);
});
