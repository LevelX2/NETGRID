import assert from "node:assert/strict";
import { test } from "node:test";
import type { CorpStrategicInput } from "../packages/ai/src/simulation";
import {
  assertG2Model,
  extractG2Vector,
  fitG2,
  G2_FEATURES,
  G2_FIT_CONFIG,
  g2TrainingRows,
  makeG2Evaluator,
  type G2Origin,
  type G2FrozenModel,
} from "./corp-g2-fit.mts";

const manifestSha256 = "ab".repeat(32);
const binding = { manifestSha256 };
const vec = (n: number) =>
  G2_FEATURES.map((_, i) => (i === 0 ? n : i === 17 ? 0.5 : 0));
const make = (n = 48): G2Origin[] =>
  Array.from({ length: n }, (_, i) => {
    const pos = i % 2 === 0;
    return {
      phase: "training",
      id: `origin-${i}`,
      corpFamily: `corp-${Math.floor(i / 2) % 4}`,
      runnerFamily: `runner-${Math.floor(i / 4) % 3}`,
      referenceIndex: 0,
      offers: [
        {
          referenceScore: 0.4,
          vector: vec(0),
          winner: pos ? "runner" : "corp",
        },
        {
          referenceScore: 0,
          vector: vec(pos ? 1 : -1),
          winner: pos ? "corp" : "runner",
        },
        ...(i % 3 === 0
          ? [
              {
                referenceScore: -0.5,
                vector: vec(0),
                winner: pos ? ("runner" as const) : ("corp" as const),
              },
            ]
          : []),
      ],
    };
  });

test("folds keep complete origins together, normalize alternative weights, and learn the right sign", () => {
  const r = fitG2(make(), binding);
  assert.equal(r.status, "frozen");
  assert(r.model);
  assert.equal(r.model.method, "L1");
  assert(r.model.coefficients[0]! > 0);
  assert.equal(r.model.coefficients[17], 0);
  assert.equal(r.model.features.length, 33);
  assert.equal(r.featureDiagnostics.length, 38);
  assert.deepEqual(r.featureDiagnostics[17], {
    feature: "runner:credits",
    differenceRms: 0,
    variesWithinComparison: false,
  });
  assert.equal(r.coverage.informative, 48);
  assert.equal(r.coverage.positive, 24);
  assert.equal(r.coverage.negative, 24);
  assert.equal(r.coverage.pairs, 64);
  assert.deepEqual(
    g2TrainingRows(make())
      .filter((r) => r.originId === "origin-0")
      .map(({ alternativeIndex, target, weight, folds }) => ({
        alternativeIndex,
        target,
        weight,
        folds,
      })),
    [
      {
        alternativeIndex: 1,
        target: 1,
        weight: 0.5,
        folds: { corpFamily: "corp-0", runnerFamily: "runner-0" },
      },
      {
        alternativeIndex: 2,
        target: 0,
        weight: 0.5,
        folds: { corpFamily: "corp-0", runnerFamily: "runner-0" },
      },
    ],
  );

  assert.equal(r.model.internalAdvantage, true);
  assert.equal(r.model.exploratory, true);
  assert.equal(
    r.candidates.length,
    2 * G2_FIT_CONFIG.ridge.length * G2_FIT_CONFIG.influence.length,
  );
  for (const c of r.candidates) {
    for (const [axis, a] of [
      ["corpFamily", c.corpFamily],
      ["runnerFamily", c.runnerFamily],
    ] as const) {
      assert.equal(a.pooled.weight, 48);
      const expected = new Map<string, number>();
      for (const origin of make()) {
        const family = origin[axis];
        expected.set(family, (expected.get(family) ?? 0) + 1);
      }
      assert.deepEqual(
        a.folds.map((f) => [f.family, f.heldOrigins]).sort(),
        [...expected.entries()].sort(),
      );
      assert.equal(a.pooled.directionAccuracy, 1);
      assert.equal(a.pooled.deterministicChanges, 0);
      assert.equal(a.pooled.deterministicObservedNet, 0);
      assert(a.pooled.mse < a.pooled.zeroMse);
    }
  }
  assert.equal(r.model.sha256, fitG2(make().reverse(), binding).model?.sha256);
});

test("ungespielte, unvollständige und gebundene Angebote werden nicht als beobachtete Siege ausgegeben", () => {
  const origins = make();
  const first = origins[0]!;
  origins[0] = {
    ...first,
    offers: [
      ...first.offers,
      { referenceScore: 0.3, vector: vec(1.2), winner: null },
    ],
  };
  const second = origins[1]!;
  origins[1] = {
    ...second,
    offers: [
      ...second.offers,
      { referenceScore: -0.1, vector: null, winner: null },
    ],
  };
  const third = origins[2]!;
  origins[2] = {
    ...third,
    offers: [
      ...third.offers,
      { referenceScore: 0.5, vector: vec(0), winner: null },
    ],
  };
  const r = fitG2(origins, binding);
  assert(r.model);
  assert.equal(r.coverage.pairs, 64);
  for (const c of r.candidates) {
    assert.equal(c.corpFamily.pooled.bindingRestricted, 1);
    assert.equal(c.runnerFamily.pooled.incomplete, 1);
    assert(c.corpFamily.pooled.unplayedChange > 0);
    assert.equal(c.corpFamily.pooled.lost, 0);
    assert.equal(
      c.corpFamily.pooled.gained + c.corpFamily.pooled.unplayedChange,
      c.corpFamily.pooled.changed,
    );
  }
});

test("minimum information gate and distinct sign directions keep external testing disabled", () => {
  const a = fitG2(make(38), binding);
  assert.equal(a.status, "diagnostic_only");
  assert.equal(a.model, null);
  const mostlyConstant = make().map(
    (o, i): G2Origin =>
      i % 2
        ? { ...o, offers: o.offers.map((a) => ({ ...a, winner: "corp" })) }
        : o,
  );
  assert.equal(fitG2(mostlyConstant, binding).model, null);
  assert.throws(
    () => fitG2([...make(), make()[0]!], binding),
    /duplicate_training_origin/,
  );
  const pilot = { ...make()[0]!, phase: "pilot" } as unknown as G2Origin;
  assert.throws(() => fitG2([pilot], binding), /invalid_or_duplicate/);
});

test("two same-direction alternatives count as one informative origin", () => {
  const starts = make(38).map((o) => ({
    ...o,
    offers: [...o.offers, { ...o.offers[1]!, referenceScore: -0.5 }],
  }));
  const result = fitG2(starts, binding);
  assert.equal(result.coverage.informative, 38);
  assert.equal(result.coverage.positive, 19);
  assert.equal(result.coverage.negative, 19);
  assert.equal(result.status, "diagnostic_only");
});

test("a model without an internal selection advantage freezes only the preregistered exploratory L1", () => {
  const data = make().map(
    (o): G2Origin => ({
      ...o,
      offers: o.offers.map((a) => ({ ...a, vector: vec(0) })),
    }),
  );
  const r = fitG2(data, binding);
  assert(r.model);
  assert.equal(r.model.method, "L1");
  assert.equal(r.model.ridge, G2_FIT_CONFIG.defaultRidge);
  assert.equal(r.model.influence, G2_FIT_CONFIG.defaultInfluence);
  assert.equal(r.model.exploratory, true);
  assert.equal(r.model.internalAdvantage, false);
});

test("freeze binds config and manifest; zero control and incomplete offers preserve exact deterministic scores", () => {
  const m = fitG2(make(), binding).model!;
  assert(Object.isFrozen(m) && Object.isFrozen(m.coefficients));
  assert.doesNotThrow(() =>
    assertG2Model(JSON.parse(JSON.stringify(m)), manifestSha256),
  );
  assert.throws(
    () => assertG2Model(m, "00".repeat(32)),
    /invalid_frozen_model/,
  );
  const changed: G2FrozenModel = {
    ...m,
    coefficients: m.coefficients.map((v) => v + 1),
  };
  assert.throws(() => assertG2Model(changed), /invalid_frozen_model/);
  const incomplete = {
    alternatives: [{}, {}],
  } as unknown as CorpStrategicInput;
  assert.equal(extractG2Vector(incomplete, 0), null);
  assert.deepEqual(
    makeG2Evaluator(m, manifestSha256)(incomplete, [5, 6]),
    [5, 6],
  );
  assert.deepEqual(
    makeG2Evaluator(m, manifestSha256, true)(incomplete, [5, 6]),
    [5, 6],
  );
  assert.throws(
    () => makeG2Evaluator(m, manifestSha256, true)(incomplete, [5]),
    /invalid_deterministic_scores/,
  );
});
