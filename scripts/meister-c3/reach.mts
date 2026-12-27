import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { hash, prepare } from "../corp-paired-decks.mts";
import { root, read, save, screen, type Start } from "./development.mts";
import { cohort } from "./cohort.mts";

type Game = ReturnType<typeof screen>;
const output = root + "/reach";
const { games, completed, targets, guards } = cohort(80);

// Necessary conditions, deliberately broader than the optional veto.
// Until the first veto both decisions and therefore histories agree.
function possible(g: Game) {
  return g.changes
    .filter(
      (c) =>
        c.match &&
        [c.previous, c.picked].every(
          (o) =>
            o.plan[1]?.use === "draw_card" &&
            o.path.length >= 2 &&
            o.path.slice(1).every((s) => s.type === "gain_credit"),
        ),
    )
    .map((c) => c.index);
}
const scope = completed.filter((g) => possible(g).length);
const excluded = games
  .filter((g) => !completed.includes(g))
  .map((g) => ({
    id: g.start.id,
    kind: g.result.kind,
    possible: possible(g),
  }));
const checks = [
  ...scope,
  ...targets
    .filter((t) => t.key === "15/5" || t.key === "22/4")
    .map((t) => t.game),
  guards[0]!.game,
];
const corp = [
  "standard_classic_corp_superserum_control_grid_2026_07_01",
  "standard_corp_chrome_rush_bureau",
];
const runner = [
  "standard_runner_blink_pressure_rig",
  "standard_runner_deep_market_engine",
];
const fresh: Start[] = [];
for (const c of corp)
  for (const r of runner)
    for (const repeat of [1, 2]) {
      const id = "meister-c3-transfer-v1-" + (fresh.length + 1);
      const info = {
        id,
        corp: c,
        runner: r,
        corpHash: prepare(c).snapshot.deckHash,
        runnerHash: prepare(r).snapshot.deckHash,
        seed: hash([id, repeat, "game"]),
        simulationRngSeed: hash([id, repeat, "ai"]),
      };
      assert(
        !games.some(
          (g) =>
            g.start.corpHash === info.corpHash ||
            g.start.runnerHash === info.runnerHash,
        ),
      );
      fresh.push(info);
    }
const plan = {
  current: checks.map((g) => ({
    id: g.start.id,
    hash: hash(g),
    possible: possible(g),
  })),
  fresh,
};
function check(a: Game, b: Game) {
  assert.deepEqual(a.start, b.start);
  assert(a.result.replay && b.result.replay);
  assert(b.retained);
  const k = b.retained[0]?.index;
  if (k === undefined) {
    const { retained, ...rest } = b;
    assert.equal(hash(a), hash(rest));
  } else {
    assert(possible(a).includes(k));
    assert.equal(
      b.audit.steps.findIndex((v, i) => v !== a.audit.steps[i]),
      k,
    );
    const before = (g: Game) =>
      g.audit.windows.filter((w) => w.index < k).map(({ next, ...w }) => w);
    assert.equal(hash(before(a)), hash(before(b)));
    const at = (g: Game) =>
      g.audit.windows.find((w) => w.index === k)!.executed;
    assert.equal(at(a).input, at(b).input);
    const c = a.changes.find((c) => c.index === k)!;
    assert.equal(hash(c.previous.binding), hash(b.retained[0]!.bound));
    assert.equal(
      hash(c.previous.row),
      hash(b.retained[0]!.rows!.find((r) => r.index === c.previous.row.index)),
    );
    assert.equal(
      hash(c.picked.row),
      hash(b.retained[0]!.rows!.find((r) => r.index === c.picked.row.index)),
    );
  }
  return {
    start: a.start.id,
    corp: a.start.corp,
    possible: possible(a),
    changed: b.retained.map((r) => r.index),
    h: a.result,
    trial: b.result,
  };
}
const [op, ...which] = process.argv.slice(2);
const path = (s: Start) => output + "/" + s.id + ".json";
if (op === "init") {
  mkdirSync(output, { recursive: true });
  save(output + "/design.json", plan);
  console.log(
    "eligible",
    scope.map((g) => [g.start.id, possible(g)]),
    "extra starts",
    fresh.length,
  );
} else {
  assert.deepEqual(read(output + "/design.json"), plan);
  const items = [...checks.map((g) => g.start), ...fresh];
  if (op === "run") {
    for (const n of which.map(Number)) {
      const s = items[n - 1]!;
      assert(s);
      const base = n <= checks.length ? checks[n - 1]! : screen(s);
      const variant = screen(s, true);
      const pair = check(base, variant);
      save(path(s), { base, variant, pair });
      console.log(
        n,
        pair.start,
        pair.changed,
        pair.h.winner,
        pair.trial.winner,
      );
    }
  } else {
    assert.equal(op, "report");
    const rows = items.map((s, i) => {
      const { base, variant, pair } = read(path(s));
      assert.deepEqual(base.start, s);
      if (i < checks.length) assert.deepEqual(base, checks[i]);
      assert.deepEqual(check(base, variant), pair);
      if (pair.changed.length && i < checks.length) {
        // Re-use the independently observed first free Runner frame only when the entire game matches.
        const side = read(
          root + "/pairs/" + s.id + "-" + pair.changed[0] + ".json",
        ).comparison;
        assert.deepEqual(variant.result, side.result);
        assert.deepEqual(variant.audit.steps, side.audit.steps);
        assert.deepEqual(variant.audit.windows, side.audit.windows);
        assert.deepEqual(variant.audit.payments, side.audit.payments);
      }
      return pair as ReturnType<typeof check>;
    });
    const main = rows.slice(0, checks.length),
      additional = rows.slice(checks.length);
    const differs = main.filter((x) => x.changed.length);
    console.log(
      JSON.stringify({
        eligible: scope.length,
        denominator: completed.length,
        excluded,
        lossesInScope: scope.filter((g) => g.result.winner === "runner").length,
        switched: differs.map((x) => x.start),
        unchanged: main.filter((x) => !x.changed.length).map((x) => x.start),
        fresh: additional.map((x) => [
          x.start,
          x.h.kind,
          x.trial.kind,
          x.changed,
          x.h.winner,
          x.trial.winner,
        ]),
        digest: hash(rows),
      }),
    );
  }
}
