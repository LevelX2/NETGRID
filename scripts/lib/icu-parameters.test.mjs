import assert from "node:assert/strict";
import { test } from "node:test";
import { icuParameters } from "./icu-parameters.mjs";

test("numeric select and plural branches do not contribute parameter names", () => {
  const message =
    "{choice, select, 1 {Credit} other {Credits}} " +
    "{amount, plural, =0 {none} one {one credit} other {# credits}}";
  assert.deepEqual(icuParameters(message), new Set(["amount", "choice"]));
});

test("collects arguments from every branch of nested plural and select expressions", () => {
  const message =
    "{side, select, corp {{count, plural, " +
    "=0 {{emptyReason}} one {{card}} " +
    "other {{visibility, select, public {{fort}} other {{fallback}}} # cards}}} " +
    "other {{runner}}}";
  assert.deepEqual(
    icuParameters(message),
    new Set([
      "card",
      "count",
      "emptyReason",
      "fallback",
      "fort",
      "runner",
      "side",
      "visibility",
    ]),
  );
});

test("counts arguments inside rich-text tags once, without tags or quoted literals", () => {
  const message =
    "<b>{amount, number}<em>{name}</em></b> '{literal}' " +
    "{amount} {name, select, other {<em>{amount}</em>}}";
  assert.deepEqual(icuParameters(message), new Set(["amount", "name"]));
});

test("a plural without its required other branch is rejected", () => {
  assert.deepEqual(
    icuParameters("{n, plural, one {Card} other {Cards}}"),
    new Set(["n"]),
  );
  assert.throws(() => icuParameters("{n, plural, one {Card}}"), SyntaxError);
});
