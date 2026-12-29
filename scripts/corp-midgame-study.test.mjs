import test from "node:test";
import assert from "node:assert/strict";
import { vectors, evaluate, train } from "./lib/corp-midgame-model.mjs";
import { contrast, sample } from "./corp-midgame-study.mjs";

import * as skill from "./lib/corp-ability-model.mjs";
test("ability evidence is required, order independent and excludes identity", () => {
  const input = example();
  assert.throws(() => skill.vectors(input), /missing_evidence/);
  for (const x of input.alternatives)
    x.abilities = {
      held: [],
      prepared: [],
      live: [],
      reviewed: false,
      sharedCounter: false,
      expiresIncome: false,
      clickPayout: false,
      surplusClicks: false,
      requiresPriorInstall: false,
      laterPayout: false,
      scoreIncome: false,
      conditionalStop: false,
      rezIncome: false,
    };
  const bare = skill.vectors(input);
  input.alternatives[0].abilities.prepared = ["ice_chain"];
  const v = skill.vectors(input);
  const m = skill.train([{ input, left: 0, right: 1, delta: 1 }]);
  assert.deepEqual(
    Object.fromEntries(
      m.names
        .map((name, i) => [name, v[0][i] - bare[0][i]])
        .filter(([, delta]) => delta !== 0),
    ),
    { prepared: 1, fundedPartner: 1, icePartner: 1 },
  );
  assert.deepEqual(v.slice(1), bare.slice(1));
  const original = skill.evaluate(m, input);
  input.context.deckId = "unused";
  input.alternatives.reverse();
  assert.deepEqual(skill.evaluate(m, input), original.reverse());
  input.portfolio = true;
  for (const o of input.alternatives) {
    o.immediate = { credits: 0, clicks: 1 };
    o.creditUse = null;
  }
  const sale = {
    ...input.alternatives[1],
    liquidation: {
      saleClicks: 1,
      conditionalCredits: 4,
      remainingRez: 1,
      currentProtection: "unknown",
      recoveryInHand: false,
    },
  };
  input.alternatives.push(sale);
  const expanded = skill.vectors(input);
  assert.equal(expanded[0].length, 80);
  const choice = {
    reference: 1,
    selected: 1,
    options: input.alternatives,
    bindings: ["a", "b", "c", "d"].map((action) => ({ action })),
  };
  const ws = [{ block: null, i: 2, x: input, choice }];
  assert.equal(sample("seed", ws, "within").chosen.j, 3);
  assert.notEqual(sample("seed", ws, "between").chosen.j, 3);
  const group = { corp: "CA", runner: "RA", round: 1 };
  assert.equal(contrast(group, ["CARA", "C1R1"]), "between");
  assert.equal(contrast({ ...group, round: 2 }, ["CARA", "C1R1"]), "within");
  assert.equal(contrast(group, ["C1R1", "CARA"]), "within");
  assert.notDeepEqual(expanded[1], expanded[3]);
  const more = skill.train([{ input, left: 1, right: 3, delta: 1 }]);
  assert.throws(() => skill.evaluate(m, input));
  const result = skill.evaluate(more, input);
  assert(result[1] > result[3]);
  input.alternatives.reverse();
  assert.deepEqual(skill.evaluate(more, input), result.reverse());
  const board = {
    points: 0,
    runnerPoints: 1,
    free: 2,
    clicks: 2,
    ice: 1,
    agendas: 0,
    progress: 0,
    nextTurn: 0,
    secondTurn: 0,
    attack: null,
  };
  for (const o of input.alternatives)
    o.outlook = {
      before: board,
      after: board,
      steps: [],
      stop: "information_boundary",
    };
  input.alternatives[1].outlook = {
    before: board,
    after: { ...board, free: 5, clicks: 0 },
    steps: [{}, { financed: true }],
    stop: "turn_complete",
  };
  const horizon = skill.vectors(input);
  assert.equal(horizon[0].length, 100);
  assert.notDeepEqual(horizon[0].slice(80), horizon[1].slice(80));
  assert.throws(() => skill.evaluate(more, input));
  const challenger = skill.train([{ input, left: 0, right: 1, delta: 1 }]);
  const values = skill.evaluate(challenger, input);
  input.alternatives.reverse();
  assert.deepEqual(skill.evaluate(challenger, input), values.reverse());
  delete input.alternatives[0].outlook;
  assert.throws(() => skill.vectors(input), /mixed_outlook/);
});
function example() {
  const opportunities = [
    "protected_score",
    "fund_setup",
    "central_protection",
  ].map((goal) => ({ goal, missing: [] }));
  const position = {
    turnSerial: 4,
    clicks: 1,
    corpCredits: 3,
    runnerCredits: 5,
    hqPressure: 0.7,
    hqAgendas: 1,
    visibleBreakers: 1,
    remotePressure: 0.3,
  };
  const context = {
    position,
    intent: {
      active: "corp.remote_scoring",
      reserve: { kind: "credits", required: 4, satisfied: false },
    },
    tools: opportunities.map((o) => ({ ...o, groups: [{ inHand: 1 }] })),
    deck: { automatic: { opportunities } },
  };
  const alternatives = ["defense", "economy", "score"].map((role) => ({
    role,
    site: role === "defense" ? "hq" : null,
    forecast: {
      steps: [],
      remainingCredits: { minimum: 3 },
      remainingClicks: { minimum: 0 },
    },
    runnerWindow: { known: false, reason: "unresolved_window" },
  }));
  return { schema: "corp-strategy-options-v2", context, alternatives };
}
test("a single utility ranks all three tasks independently of order and identity", () => {
  const input = example();
  const model = train([
    { input, left: 0, right: 1, delta: 1 },
    { input, left: 1, right: 2, delta: 0 },
  ]);
  const y = evaluate(model, input);
  assert(y[0] > y[1]);
  input.context.deck.hash = "fresh";
  input.alternatives.reverse();
  assert.deepEqual(evaluate(model, input), y.reverse());
  const reversed = train([
    { input, left: 1, right: 2, delta: -1 },
    { input, left: 0, right: 1, delta: 0 },
  ]);
  assert.deepEqual(model.weights, reversed.weights);
});
test("visible pressure and priced windows change features, missing and protected cases do not become training data", () => {
  const input = example();
  const x = vectors(input);
  input.context.position.visibleBreakers = 0;
  assert.notDeepEqual(vectors(input)[0], x[0]);
  input.alternatives[1].runnerWindow = {
    known: true,
    profile: {
      defenseFirst: { exposure: 2, terminal: false, rez: 3, agendaAccess: 1 },
      keepingScore: null,
    },
  };
  assert.notDeepEqual(vectors(input)[1], x[1]);
  input.context.position.turnSerial = 0;
  assert.throws(() => vectors(input));
  input.context.position.turnSerial = 4;
  delete input.alternatives[0].runnerWindow;
  assert.throws(() => vectors(input));
});
test("sampling ignores blocked lines, winner and later expenses and prefers a three-way contest", () => {
  const x = example();
  const w = {
    block: null,
    i: 2,
    x,
    choice: {
      reference: 0,
      selected: 0,
      options: x.alternatives,
      bindings: ["a", "b", "c"].map((action) => ({ action })),
    },
  };
  const other = {
    ...w,
    i: 3,
    choice: { ...w.choice, options: x.alternatives.slice(0, 2) },
  };
  const a = sample("fixed", [w, other]);
  assert.equal(a.chosen.i, 2);
  assert.equal(a.chosen.j, 2);
  assert.deepEqual(
    a,
    sample("fixed", [
      { ...w, winner: "corp", paid: 15 },
      other,
      { block: "retained" },
    ]),
  );
  assert.equal(sample("fixed", [{ block: "priority" }]).chosen, null);
});
