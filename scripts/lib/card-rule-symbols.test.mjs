import assert from "node:assert/strict";
import { test } from "node:test";
import { ruleTextGroups, frameRuleSymbolSvg } from "./card-rule-symbols.mjs";

const symbols = (text) =>
  ruleTextGroups(text)
    .flatMap((g) => g.items)
    .filter((i) => i.kind === "symbol")
    .map((i) => ({ symbol: i.symbol, amount: i.amount }));
test("DE/EN activation costs use the same existing action and credit symbols", () => {
  assert.deepEqual(symbols("Eine Aktion, 2 Credits: Ziehe 3 Karten."), [
    { symbol: "action", amount: 1 },
    { symbol: "gridmark", amount: 2 },
  ]);
  assert.deepEqual(symbols("Spend an action and 2 credits: Draw 3 cards."), [
    { symbol: "action", amount: 1 },
    { symbol: "gridmark", amount: 2 },
  ]);
  assert.deepEqual(
    symbols("Action, remove 1 rebuild counter: Install a card."),
    [{ symbol: "action", amount: 1 }],
  );
});
test("several actions, single credits and zero prices keep their actual amounts", () => {
  assert.deepEqual(
    symbols("Spend 2 actions and 1 credit. Minimum cost: 0 credits."),
    [
      { symbol: "action", amount: 2 },
      { symbol: "gridmark", amount: 1 },
    ],
  );
});
test("canonical words and punctuation remain recoverable, with no orphan bracket group", () => {
  const text = "Reparatur: 1 Aktion und (2 Credits); +3 Stärke für diesen Run.";
  const groups = ruleTextGroups(text);
  assert.equal(
    groups
      .map((g) => g.raw)
      .join(" ")
      .replace(/\s/gu, ""),
    text.replace(/\s/gu, ""),
  );
  assert.ok(groups.some((g) => g.raw === "(2 Credits);"));
});
test("prose retains its verb and an unquantified action remains prose", () => {
  const groups = ruleTextGroups(
      "You may spend an action to draw. After that action, stop.",
    ),
    items = groups.flatMap((g) => g.items);
  assert.ok(items.some((i) => i.kind === "text" && i.text === "spend"));
  assert.ok(
    groups.some(
      (g) => g.raw === "action," && g.items.every((i) => i.kind === "text"),
    ),
  );
  assert.equal(items.filter((i) => i.kind === "symbol").length, 1);
});
test("credit numbers remain readable on the dark Runner rules panel", () => {
  const svg = frameRuleSymbolSvg({
    symbol: "gridmark",
    amount: 12,
    x: 100,
    y: 200,
    size: 24,
    color: "#c4e7ac",
  });
  assert.match(svg, /fill="#c4e7ac"/);
  assert.match(svg, />12<\/text>/);
});
