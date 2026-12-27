import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import guides from "../../data/decks/standard-deck-guides-2.0.0.json";
import type { CorpStrategyBatch } from "../../packages/ai/src/simulation";
import { rankCorpPlans } from "../../packages/ai/src/simulation/corp-plan-ranking";
import { familySimilarity } from "../corp-g2-design.mts";
import { hash, prepare } from "../corp-paired-decks.mts";
import { complete } from "../corp-paired-model.mts";
import { read } from "../meister-c3/development.mts";
import { design, root } from "./pilot.mts";
import type { Summary } from "./measure.mts";
import type { Lock } from "./worlds.mts";
import type { Played } from "./paired.mts";

type Window = CorpStrategyBatch["windows"][number];
type Choice = NonNullable<
  NonNullable<Window["domain"]>["search"]["strategicChoice"]
>;
type Offer = Choice["options"][number];
type Decision = { index: number; kind: Window["kind"]; choice: Choice | null };
const name = process.argv[2];
assert(name && /^[a-z0-9-]+$/.test(name));
const dir = root + name;
const manifest = read(dir + "/manifest.json");
const plan = design();
assert.deepEqual(manifest.plan, plan);
function count<T>(rows: T[], key: (x: T) => string) {
  const values = new Map<string, number>();
  for (const row of rows) {
    const k = key(row);
    values.set(k, (values.get(k) ?? 0) + 1);
  }
  return Object.fromEntries(values);
}

// Read only the offer tape and pre-execution selection in this phase.
// No deck, seed, opaque identifiers or outcomes in the feature comparison.
const facts = (o: Offer) =>
  [o.role, o.immediate.credits, o.outlook!.after.free] as const;
const basic = (o: Offer) => o.forecast.steps[0]!.use === "gain_credit";
function screen(id: string) {
  const base = dir + "/" + id;
  const windows: Decision[] = read(base + "/offers.json");
  assert(
    windows.every(
      (w, i) =>
        w.choice?.index === w.index && (!i || windows[i - 1]!.index < w.index),
    ),
  );
  const comparisons = windows.flatMap(({ kind, choice: c }) => {
    if (!c?.competition) return [];
    assert(!c.block && !c.centralDefense && !c.hqTransfer && kind === "plan");
    const { reference, selected, options, bindings, competition: b } = c;
    assert.equal(options.length, bindings.length);
    assert(
      bindings.every(
        (x) => x.action && ["P4", "P5", "P6"].includes(x.priority),
      ),
    );
    assert.equal(
      new Set(bindings.map((link) => link.action)).size,
      options.length,
    );
    const rows = b.rows ?? [];
    const leaders: readonly number[] = b.leaders;
    const priced = rows.length === options.length;
    const g2 = options.every(complete);
    const missing = options.flatMap((o, i) => {
      if (rows.some((r) => r.index === i)) return [];
      return [complete(o) ? "complete" : (o.outlook?.stop ?? "absent")];
    });
    assert.equal(rows.length + missing.length, options.length);
    const tie = b.reason === "tie";
    if (tie)
      assert(
        leaders.includes(reference) && reference === selected && !c.values,
      );
    if (priced) {
      assert(g2 && (tie || c.values));
      assert(rows.every((r, i) => r.index === i));
      if (c.values)
        assert.deepEqual(
          c.values,
          rows.map((r) => r.total),
        );
      const native = rankCorpPlans(rows, reference);
      assert.equal(native.reason, b.reason);
      assert.deepEqual(native.leaders, b.leaders);
      assert(leaders.includes(selected));
    }
    const current = options[selected]!;
    const profiles = priced ? options.map((o) => hash(facts(o))) : [];
    const uniqueProfiles = new Set(profiles).size === options.length;
    const basicLeader = leaders.some((i) => basic(options[i]!));
    // First a ceiling for one slot, then the same ceiling with identical
    // treatment of identical triples. Neither is a learned correction.
    function boundary(i: number, grouped: boolean) {
      const probe = rankCorpPlans(
        rows.map((r) => ({
          ...r,
          total:
            r.total +
            ((grouped ? profiles[r.index] === profiles[i] : r.index === i)
              ? 12
              : -12),
        })),
        reference,
      );
      const chosen = probe.reason === "change" ? probe.leaders[0] : reference;
      return {
        allowed:
          probe.leaders.length === 1 && probe.leaders[0] === i && chosen === i,
        reason: probe.reason,
      };
    }
    const alternatives = priced
      ? rows.flatMap((row) => {
          const i = row.index;
          if (i === selected) return [];
          const other = options[i]!;
          const gap = rows[selected]!.total - row.total;
          const leading = leaders.includes(i);
          const probe = boundary(i, false);
          const grouped = boundary(i, true);
          return [
            {
              id,
              index: c.index,
              slot: i,
              gap,
              tie,
              leading,
              rankAllows: probe.allowed,
              profileAllows: grouped.allowed,
              uniqueProfiles,
              basicLeader,
              changeVsReference: b.reason === "change" && i === reference,
              distinct: profiles[selected] !== profiles[i],
              money: basic(current) || basic(other),
              reason: probe.reason,
            },
          ];
        })
      : [];
    return [{ c, priced, g2, missing, tie, alternatives }];
  });
  const first = comparisons.find((x) => x.c.competition!.reason === "change");
  assert.equal(!!first, existsSync(base + "/before.json"));
  const lock: Lock | undefined = first
    ? read(base + "/before.json")
    : undefined;
  const pair = first?.alternatives.find((p) => p.changeVsReference);
  if (first) {
    assert(lock && pair && lock.start.id === id);
    const { c } = first;
    assert.equal(lock.choice.bindings.length, c.bindings.length);
    assert.equal(lock.choice.index, c.index);
    assert.equal(lock.choice.selected, c.selected);
    assert.equal(lock.choice.reference, c.reference);
    assert.deepEqual(lock.choice.receipt, c.competition);
    lock.choice.bindings.forEach((b, i) =>
      assert.partialDeepStrictEqual(c.bindings[i], b),
    );
  }
  return { id, windows, comparisons, first, lock, pair };
}
const screens = plan.planned.map((s) => screen(s.id));
const windows = screens.flatMap((s) => s.windows);
const comparisons = screens.flatMap((s) => s.comparisons);
const alternatives = comparisons.flatMap((c) => c.alternatives);
const unique = alternatives.filter((a) => !a.tie);
const near = unique.filter((a) => a.gap < 24);
const ties = alternatives.filter((a) => a.tie);
const withoutMoney = ties.filter((a) => a.leading && a.distinct && !a.money);
function totals(rows: typeof alternatives) {
  return {
    offers: rows.length,
    windows: new Set(rows.map((r) => r.id + "/" + r.index)).size,
    starts: new Set(rows.map((r) => r.id)).size,
    distinct: rows.filter((r) => r.distinct).length,
    money: rows.filter((r) => r.money).length,
    profileAllows: rows.filter((r) => r.profileAllows).length,
    changeVsReference: rows.filter((r) => r.changeVsReference).length,
    guards: count(rows, (r) =>
      r.rankAllows ? "pass" : r.gap >= 24 ? "gap" : r.reason,
    ),
  };
}
console.log({
  windows: count(windows, (w) => w.choice?.block ?? "compared"),
  priorities: count(
    windows.filter((w) => w.choice?.block === "priority"),
    (w) => w.choice!.bindings[w.choice!.selected]!.priority,
  ),
  rejected: count(
    comparisons.flatMap((x) => x.c.rejected),
    (r) => r.reason,
  ),
  commands: comparisons.reduce((s, x) => s + x.c.bindings.length, 0),
  priceAndProjection: count(comparisons, (x) => [x.priced, x.g2].join("/")),
  missing: count(
    comparisons.flatMap((x) => x.missing),
    (x) => x,
  ),
  ties: count(
    comparisons.filter((x) => x.tie),
    (x) => (x.priced ? "all" : "some"),
  ),
  priced: count(
    comparisons.filter((x) => x.priced),
    (x) => x.c.competition!.reason,
  ),
  near: totals(near),
  afterGuard: totals(near.filter((a) => a.rankAllows)),
  afterGrouping: totals(near.filter((a) => a.profileAllows)),
  atLimit: totals(unique.filter((a) => a.gap === 24)),
  far: totals(unique.filter((a) => a.gap > 24)),
  tiedWindows: totals(ties),
  tiedLeaders: totals(ties.filter((a) => a.leading)),
  withoutMoney: totals(withoutMoney),
});
console.table(near.filter((a) => !a.rankAllows));
assert(withoutMoney.every((a) => a.basicLeader));
console.table(withoutMoney);

// Deck relations are an audit of coverage only.
for (const side of ["corp", "runner"] as const) {
  const decks = [...new Set(plan.planned.map((s) => s[side]))].map((id) => {
    const d = prepare(id);
    const guide = guides.guides.find((g) => g.standardDeckId === id);
    assert(guide && guide.sourceDeckVersion === d.version);
    const keyCardIds = guide.contentByLocale.en.keyCards.map((c) => c.cardId);
    assert(keyCardIds.every((k) => d.cards.some((c) => c.cardId === k)));
    return {
      cards: d.cards,
      keyCardIds,
      strategyIds: [
        ...guide.analysis.primaryStrategyIds,
        ...guide.analysis.secondaryStrategyIds,
      ],
    };
  });
  const overlap = decks.flatMap((d, i) =>
    decks.slice(i + 1).map((o) => familySimilarity(d, o)),
  );
  console.log(
    side,
    decks.length,
    "nearest",
    overlap.sort((a, b) => b.overlap - a.overlap)[0],
  );
  assert(!overlap.some((x) => x.near));
}

// Only now associate measured outcomes with the fixed first change.
const report: Summary = read(dir + "/measurements.json");
assert.equal(report.program, hash(manifest));
assert.deepEqual(
  report.origins.map((o) => o.start),
  plan.planned,
);
const observed = screens.flatMap(({ id, first, pair, lock }, i) => {
  const o = report.origins[i]!;
  assert.equal(o.coverage.windows, screens[i]!.windows.length);
  assert.equal(
    o.coverage.complete,
    screens[i]!.comparisons.filter((x) => x.priced).length,
  );
  assert.equal(
    o.coverage.unpriced,
    screens[i]!.comparisons.flatMap((x) => x.missing).length,
  );
  assert.equal("index" in o, !!first);
  if (!first) {
    assert(!o.pairs.length);
    return [];
  }
  assert(pair && lock && "index" in o);
  assert(pair.uniqueProfiles && pair.rankAllows === pair.profileAllows);
  assert.equal(o.index, first.c.index);
  const control: Played = read(dir + "/" + id + "/H.json");
  assert.deepEqual(control.choice, lock.choice);
  assert.deepEqual(control.comparison.options, first.c.options);
  assert.deepEqual(control.comparison.bindings, first.c.bindings);
  const valid = o.pairs.filter((p) => p.status === "valid");
  for (const p of valid) {
    assert(p.h && p.keep);
    assert.equal(
      p.delta,
      Number(p.keep.winner === "corp") - Number(p.h.winner === "corp"),
    );
  }
  assert.equal(o.extraWins, valid.filter((p) => p.delta === 1).length);
  assert.equal(o.extraLosses, valid.filter((p) => p.delta === -1).length);
  return [
    {
      id,
      index: o.index,
      gap: pair.gap,
      rankAllows: pair.rankAllows,
      money: pair.money,
      pairs: valid.length,
      wins: o.extraWins,
      losses: o.extraLosses,
    },
  ];
});
console.table(observed);
const seconds = report.groups.reduce((n, g) => n + g.seconds, 0);
const changes = observed.filter((o) => o.wins || o.losses);
console.log({
  seconds,
  rawPerHour: (3600 * changes.length) / seconds,
  reachablePerHour:
    (3600 * changes.filter((o) => o.rankAllows).length) / seconds,
});
