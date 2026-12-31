import { test } from "node:test";
import assert from "node:assert/strict";
import { compareDefense, expectations } from "./compare.mts";
import type { RezScenario } from "../../packages/ai/src/corp/defense/agenda-run-economy";

type Game = Parameters<typeof compareDefense>[0];
type Frame = Game["frames"][number];
const rez = { source: "wall", credits: 2 };
const scenario: RezScenario = {
  server: "rd",
  preparationClicks: 0,
  runnerCredits: 1,
  entryCost: 0,
  selected: [rez],
  stops: true,
};
function game(): Game {
  const end: Frame = {
    turn: 4,
    corp: 2,
    runner: 1,
    source: "game_rule",
    access: false,
    ended: false,
    cmd: { index: 2, side: "corp", action: "done", type: "end_turn" },
    board: [{ id: "rd", ice: [{ id: "wall", active: false, card: 450 }] }],
  };
  const attack: Frame = {
    ...end,
    turn: 5,
    run: 3,
    server: "rd",
    approach: "wall",
    source: "wall",
    active: false,
    cmd: { index: 3, side: "corp", action: "pay", type: "rez_ice" },
    legal: [{ id: "pay", type: "rez_ice", source: "wall", credits: 2 }],
    payment: { origin: "pay", credits: 2, hosted: 0 },
    ended: true,
  };
  const decisions = [0, 1].map((index): Game["decisions"][number] => ({
    index,
    turn: 4,
    bound: true,
    type: "gain_credit",
    stop: "turn_complete",
    cash: 2,
    steps: Array.from({ length: 2 - index }, () => ({ type: "gain_credit" })),
    scenarios: [scenario],
  }));
  return {
    start: { id: "native-journal-shape", corp: "corp" },
    termination: "game_result",
    decisions,
    frames: [
      ...decisions.map((d) => ({
        ...end,
        cmd: { ...end.cmd, type: d.type, index: d.index },
      })),
      end,
      attack,
    ],
  };
}

test("unterschiedliche Vorbereitungen, leere Auswahl und kostenloses ICE", () => {
  const free = { source: "free", credits: 0 };
  const prices = expectations([
    { ...scenario, selected: [free, rez] },
    { ...scenario, preparationClicks: 1, selected: [free] },
  ]);
  assert.deepEqual(
    prices.map((q) => q.credits),
    [0, null],
  );
  assert.deepEqual(expectations([{ ...scenario, selected: [] }]), []);
  assert.throws(
    () => expectations([{ ...scenario, selected: [rez, rez] }]),
    /duplicate/,
  );
});

test("eine Gelegenheit pro ICE und Frist, ungespielte und offene Wege bleiben draußen", () => {
  const g = game();
  const r = compareDefense(g);
  assert.deepEqual(r.quotes[0]!.forecasts, [0, 1]);
  assert.equal(r.counts.expected, 1);
  assert.equal(r.counts.credits, 2);
  assert.equal(r.counts.activated, 1);
  for (const change of [
    { bound: false },
    { cash: 3 },
    { steps: [{}, {}] },
    { scenarios: undefined },
  ]) {
    const other = game();
    Object.assign(other.decisions[1]!, change);
    assert.equal(compareDefense(other).counts.expected, 0);
  }
  g.termination = "action_limit";
  assert.equal(compareDefense(g).counts.bound, 0);
});

test("zwei ICE desselben Runs zählen einzeln, der Zugriff nur einmal", () => {
  const g = game();
  const first = g.frames[3]!;
  first.ended = false;
  g.frames[2]!.board![0]!.ice.push({ id: "inner", active: false, card: 444 });
  g.decisions[1]!.scenarios = [
    { ...scenario, selected: [rez, { source: "inner", credits: 0 }] },
  ];
  g.frames.push(
    {
      ...first,
      cmd: { ...first.cmd, index: 4, action: "free" },
      approach: "inner",
      source: "inner",
      corp: 0,
      legal: [{ id: "free", type: "rez_ice", source: "inner", credits: 0 }],
      payment: { origin: "free", credits: 0, hosted: 0 },
    },
    {
      ...first,
      cmd: { index: 5, action: "read", type: "access_card", side: "runner" },
      approach: undefined,
      source: "game_rule",
      ended: true,
      payment: undefined,
      access: true,
    },
  );
  const r = compareDefense(g);
  assert.equal(r.counts.activated, 2);
  assert.equal(r.counts.credits, 2);
  assert.equal(r.counts.runs, 1);
  assert.equal(r.counts.access, 1);
});

test("anderes Fort, andere Instanz und spätere Runde sind keine Treffer", () => {
  for (const change of [{ server: "hq" }, { approach: "copy" }, { turn: 6 }]) {
    const g = game();
    Object.assign(g.frames[3]!, change);
    assert.equal(compareDefense(g).counts.reached, 0);
  }
});

test("keine legale Zahlung, fehlendes Geld und neue Information bleiben getrennt", () => {
  const g = game();
  const f = g.frames[3]!;
  f.cmd.type = "decline_rez";
  delete f.payment;
  const status = () => compareDefense(g).quotes[0]!.response!.status;
  assert.equal(status(), "unexplained");
  f.bypass = true;
  assert.equal(status(), "changed_view");
  f.legal = [];
  assert.equal(status(), "no_longer_legal");
  f.corp = 1;
  assert.equal(status(), "cash_below_quote");
  assert.equal(compareDefense(g).counts.offered, 0);
});

test("spätere Aktivierung heilt keinen Verzicht, Zugriff zählt nur im ersten Run", () => {
  const g = game();
  const f = g.frames[3]!;
  g.frames.push({ ...f, cmd: { ...f.cmd, index: 4 }, run: 4, access: true });
  f.cmd.type = "decline_rez";
  f.rejected = ["preserves_score_reserve_required:2"];
  delete f.payment;
  const r = compareDefense(g);
  assert.equal(r.quotes[0]!.response!.status, "other_priority");
  assert.equal(r.quotes[0]!.response!.laterRez, 4);
  assert.equal(r.counts.activated, 0);
  assert.equal(r.counts.access, 0);
});

test("erst der gebundene Abschluss der Zahlungswahl belegt die Ausgabe", () => {
  const g = game();
  const f = g.frames[3]!;
  delete f.payment;
  f.ended = false;
  const next = {
    ...f,
    cmd: { ...f.cmd, type: "resolve_choice" as const, index: 4 },
    payment: { origin: "different", credits: 1, hosted: 1 },
    ended: true,
  };
  g.frames.push(next);
  assert.equal(compareDefense(g).counts.activated, 0);
  next.payment.origin = "pay";
  const r = compareDefense(g);
  assert.equal(r.counts.credits, 1);
  assert.equal(r.counts.differentPrice, 1);
  assert.equal(r.counts.activated, 1);
});
