import test from "node:test";
import assert from "node:assert/strict";
import { cardProfile } from "./lib/corp-midgame-hints.mjs";
test("reviewed functions count physical copies, not aliases, names or fingerprints", () => {
  const cards = [
    { cardId: 100, quantity: 2 },
    { cardId: 101, quantity: 1 },
  ];
  const hints = new Map(
    cards.map(({ cardId }) => [
      cardId,
      {
        cardId,
        side: "corp",
        quality: { hintReviewed: true, needsHumanReview: false },
      },
    ]),
  );
  hints.get(100).functionSignals = ["ice.etr", "corp_ice.end_run"];
  hints.get(101).planRoles = ["remote_asset_economy"];
  const deck = { side: "corp", cards };
  assert.deepEqual(cardProfile(deck, hints), [2 / 3, 0, 0, 0, 0, 1 / 3]);
  assert.deepEqual(
    cardProfile({ ...deck, name: "new", hash: "other" }, hints),
    cardProfile(deck, hints),
  );
  hints.get(100).quality.needsHumanReview = true;
  assert.throws(() => cardProfile(deck, hints), /unreviewed_hint/);
  hints.delete(100);
  assert.throws(() => cardProfile(deck, hints), /unreviewed_hint/);
});
