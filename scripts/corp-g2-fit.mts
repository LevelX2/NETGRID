import { createHash } from "node:crypto";
import type { CorpStrategicInput } from "../packages/ai/src/simulation";
import { complete, featureNames, features } from "./corp-paired-model.mts";

export const G2_FIT_CONFIG = Object.freeze({
  ridge: Object.freeze([0.005, 0.015, 0.05]),
  influence: Object.freeze([4, 8, 12]),
  defaultRidge: 0.015,
  defaultInfluence: 4,
  l1Preference: 0.01,
  scaleFloor: 0.05,
  directionEpsilon: 1e-10,
  minInformative: 40,
  targetInformative: 80,
  minPerSign: 10,
});
const L2_NAMES = Object.freeze([
  "defense:central×runner_near_win",
  "score:projected_points×scarce_clicks",
  "funding:quoted_closure×visible_credit_gap",
  "liquidity:current_pool×immediate_spend",
  "deck:eligible_role×target_pressure",
]);
export const G2_FEATURES = Object.freeze([...featureNames, ...L2_NAMES]);
const dim = featureNames.length;
const bound = (x: number) => Math.max(-1, Math.min(1, x));
const hashes = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
const isHash = (s: string) => /^[a-f0-9]{64}$/.test(s);
const sortString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function extractG2Vector(
  input: CorpStrategicInput,
  i: number,
): number[] | null {
  const o = input.alternatives[i];
  if (!o || !complete(o)) return null;
  const legacy = features(input, i);
  const old = (k: (typeof featureNames)[number]) =>
    legacy[featureNames.indexOf(k)]!;
  const p = input.context.position;
  const nearWin = p.runnerPoints >= input.context.pointsToWin - 2;
  const closure = o.creditUse;
  // `closes` is a positive evidence flag. An absent quote is not treated as
  // a zero credit gap; that claim simply cannot emit this interaction.
  let quotedClosure = 0;
  if (closure?.onTime && closure.closes) {
    if (
      closure.missingBefore === null ||
      !Number.isFinite(closure.missingBefore)
    )
      throw Error("g2:quoted_closure_without_credit_gap");
    quotedClosure = bound(Math.max(0, closure.missingBefore) / 12);
  }
  const vector = [
    ...legacy,
    Number(nearWin) * old("role:defense") * old("central"),
    old("score:turn") * bound((3 - p.clicks) / 3),
    quotedClosure,
    bound(p.corpCredits / 18) * old("credits"),
    old("deck:eligible") * old("runner:sitePressure"),
  ];
  if (!vector.every(Number.isFinite)) throw Error("g2:nonfinite_feature");
  return vector;
}

type Winner = "corp" | "runner";
export type G2Offer = Readonly<{
  referenceScore: number;
  vector: readonly number[] | null;
  winner: Winner | null;
}>;
export type G2Origin = Readonly<{
  phase: "training";
  id: string;
  corpFamily: string;
  runnerFamily: string;
  referenceIndex: number;
  offers: readonly G2Offer[];
}>;
type FeatureModel = "L1" | "L2";
type Pair = {
  alternativeIndex: number;
  difference: number[];
  outcome: number;
  weight: number;
};
type Example = { origin: G2Origin; pairs: Pair[] };
type Fit = Readonly<{
  method: FeatureModel;
  ridge: number;
  coefficients: readonly number[];
  scales: readonly number[];
}>;
export type G2FrozenModel = Fit &
  Readonly<{
    schema: "netgrid-corp-g2-linear-v1";
    influence: number;
    manifestSha256: string;
    trainingSha256: string;
    features: readonly string[];
    sha256: string;
    internalAdvantage: boolean;
    exploratory: boolean;
  }>;

function checkVector(v: readonly number[] | null): boolean {
  return (
    v === null ||
    (Array.isArray(v) &&
      v.length === G2_FEATURES.length &&
      G2_FEATURES.every((_, i) => Object.hasOwn(v, i) && Number.isFinite(v[i])))
  );
}

function materialize(origins: readonly G2Origin[]): Example[] {
  const seen = new Set<string>();
  const out: Example[] = [];
  for (const origin of origins) {
    const { phase, id, corpFamily, runnerFamily, referenceIndex, offers } =
      origin;
    if (
      phase !== "training" ||
      !id ||
      !corpFamily ||
      !runnerFamily ||
      seen.has(id) ||
      !Array.isArray(offers) ||
      offers.length < 2 ||
      !Number.isInteger(referenceIndex) ||
      !offers[referenceIndex]
    )
      throw Error("g2:invalid_or_duplicate_training_origin");
    seen.add(id);
    for (let i = 0; i < offers.length; i++) {
      const o = offers[i];
      if (
        !o ||
        !Number.isFinite(o.referenceScore) ||
        !checkVector(o.vector) ||
        (o.winner !== null && o.winner !== "corp" && o.winner !== "runner")
      )
        throw Error("g2:invalid_offer_evidence");
    }
    const ref = offers[referenceIndex]!;
    if (ref.winner === null || ref.vector === null) continue;
    const winner = ref.winner;
    const base = ref.vector;
    const pairs = (offers as readonly G2Offer[]).flatMap((o, i) =>
      i === referenceIndex || o.winner === null || o.vector === null
        ? []
        : [
            {
              alternativeIndex: i,
              difference: o.vector.map((value, j) => value - base[j]!),
              outcome: Number(o.winner === "corp") - Number(winner === "corp"),
              weight: 0,
            },
          ],
    );
    if (pairs.length) {
      for (const pair of pairs) pair.weight = 1 / pairs.length;
      out.push({ origin, pairs });
    }
  }
  return out.sort((a, b) => sortString(a.origin.id, b.origin.id));
}

// Private export only: the origin association and actual played labels must
// never enter Git artefacts. A fold key is withheld on its own axis.
export function g2TrainingRows(origins: readonly G2Origin[]) {
  return materialize(origins).flatMap(({ origin, pairs }) =>
    pairs.map(({ alternativeIndex, difference, outcome, weight }) => ({
      phase: "training" as const,
      originId: origin.id,
      referenceIndex: origin.referenceIndex,
      alternativeIndex,
      referenceVector: [...origin.offers[origin.referenceIndex]!.vector!],
      alternativeVector: [...origin.offers[alternativeIndex]!.vector!],
      difference,
      target: outcome,
      weight,
      folds: {
        corpFamily: origin.corpFamily,
        runnerFamily: origin.runnerFamily,
      },
    })),
  );
}

function ridgeFit(
  examples: readonly Example[],
  method: FeatureModel,
  ridge: number,
): Fit {
  if (examples.length === 0 || !G2_FIT_CONFIG.ridge.includes(ridge))
    throw Error("g2:invalid_fold_or_ridge");
  const width = method === "L1" ? dim : G2_FEATURES.length;
  const pairs = examples.flatMap((e) => e.pairs);
  // RMS of within-origin differences on the training fold only. Exact
  // constants obtain zero coefficients; flooring keeps near-constant inputs stable.
  const scales = Array.from({ length: width }, (_, j) =>
    Math.max(
      G2_FIT_CONFIG.scaleFloor,
      Math.sqrt(
        pairs.reduce((sum, p) => sum + p.weight * p.difference[j]! ** 2, 0) /
          examples.length,
      ),
    ),
  );
  const gram = Array.from({ length: width }, () =>
    Array<number>(width).fill(0),
  );
  const xy = Array<number>(width).fill(0);
  for (const p of pairs) {
    const x = scales.map((s, j) => p.difference[j]! / s);
    const w = p.weight / examples.length;
    for (let i = 0; i < width; i++) {
      xy[i] = xy[i]! + w * x[i]! * p.outcome;
      for (let j = 0; j <= i; j++)
        gram[i]![j] = gram[i]![j]! + w * x[i]! * x[j]!;
    }
  }
  // Cholesky for the regularized, symmetric positive definite system.
  for (let i = 0; i < width; i++) {
    gram[i]![i] = gram[i]![i]! + ridge;
    for (let j = 0; j <= i; j++) {
      let v = gram[i]![j]!;
      for (let k = 0; k < j; k++) v -= gram[i]![k]! * gram[j]![k]!;
      if (i === j && (!(v > 0) || !Number.isFinite(v)))
        throw Error("g2:ill_conditioned_ridge");
      gram[i]![j] = i === j ? Math.sqrt(v) : v / gram[j]![j]!;
    }
    for (let j = 0; j < i; j++) xy[i] = xy[i]! - gram[i]![j]! * xy[j]!;
    xy[i] = xy[i]! / gram[i]![i]!;
  }
  for (let i = width - 1; i >= 0; i--) {
    for (let j = i + 1; j < width; j++) xy[i] = xy[i]! - gram[j]![i]! * xy[j]!;
    xy[i] = xy[i]! / gram[i]![i]!;
  }
  const coefficients = xy.map((v, j) => v / scales[j]!);
  if (!coefficients.every(Number.isFinite)) throw Error("g2:nonfinite_fit");
  return { method, ridge, coefficients, scales };
}
const predict = (model: Fit, vector: readonly number[]) =>
  model.coefficients.reduce((sum, w, j) => sum + w * vector[j]!, 0);

type Axis = "corpFamily" | "runnerFamily";
const empty = () => ({
  origins: 0,
  pairs: 0,
  weight: 0,
  error: 0,
  absoluteError: 0,
  zeroError: 0,
  informativeWeight: 0,
  directionHits: 0,
  evaluated: 0,
  bindingRestricted: 0,
  incomplete: 0,
  changed: 0,
  unplayedChange: 0,
  gained: 0,
  lost: 0,
  retained: 0,
});
type Metric = ReturnType<typeof empty>;

function measure(m: Metric, e: Example, fit: Fit, influence: number) {
  m.origins++;
  for (const p of e.pairs) {
    const prediction = predict(fit, p.difference);
    const error = prediction - p.outcome;
    m.pairs++;
    m.weight += p.weight;
    m.error += p.weight * error ** 2;
    m.absoluteError += p.weight * Math.abs(error);
    m.zeroError += p.weight * p.outcome ** 2;
    if (p.outcome) {
      m.informativeWeight += p.weight;
      if (
        Math.abs(prediction) > G2_FIT_CONFIG.directionEpsilon &&
        Math.sign(prediction) === p.outcome
      )
        m.directionHits += p.weight;
    }
  }
  const { offers, referenceIndex } = e.origin;
  const b = offers[referenceIndex]!;
  // Cannot infer what a guard-protected planner would have chosen.
  if (offers.some((o) => o.referenceScore > b.referenceScore)) {
    m.bindingRestricted++;
    return;
  }
  if (offers.some((o) => o.vector === null)) {
    m.incomplete++;
    return;
  }
  m.evaluated++;
  const scores = offers.map(
    (o) => o.referenceScore + influence * bound(predict(fit, o.vector!)),
  );
  let proposed = referenceIndex;
  const best = Math.max(...scores);
  if (scores[referenceIndex] !== best) proposed = scores.indexOf(best);
  if (proposed === referenceIndex) return;
  m.changed++;
  const winner = offers[proposed]!.winner;
  if (winner === null) m.unplayedChange++;
  else if (winner === b.winner) m.retained++;
  else if (winner === "corp") m.gained++;
  else m.lost++;
}
function metrics(m: Metric) {
  const { error, absoluteError, zeroError, directionHits, ...counts } = m;
  return {
    ...counts,
    mse: error / m.weight,
    mae: absoluteError / m.weight,
    zeroMse: zeroError / m.weight,
    directionAccuracy: m.informativeWeight
      ? directionHits / m.informativeWeight
      : null,
    observedNet: m.gained - m.lost,
    deterministicChanges: 0 as const,
    deterministicObservedNet: 0 as const,
  };
}
function evaluateAxis(
  examples: readonly Example[],
  axis: Axis,
  method: FeatureModel,
  ridge: number,
) {
  const families = [...new Set(examples.map((e) => e.origin[axis]))].sort(
    sortString,
  );
  const all = G2_FIT_CONFIG.influence.map(() => empty());
  const byFamily = families.map((family) => {
    const held = examples.filter((e) => e.origin[axis] === family);
    const fit = ridgeFit(
      examples.filter((e) => e.origin[axis] !== family),
      method,
      ridge,
    );
    const summaries = G2_FIT_CONFIG.influence.map((influence, i) => {
      const m = empty();
      for (const e of held) {
        measure(m, e, fit, influence);
        measure(all[i]!, e, fit, influence);
      }
      return metrics(m);
    });
    return { family, heldOrigins: held.length, summaries };
  });
  return G2_FIT_CONFIG.influence.map((influence, i) => ({
    influence,
    pooled: metrics(all[i]!),
    folds: byFamily.map((f) => ({
      family: f.family,
      heldOrigins: f.heldOrigins,
      ...f.summaries[i]!,
    })),
  }));
}

export function fitG2(
  origins: readonly G2Origin[],
  binding: { manifestSha256: string },
) {
  if (!isHash(binding.manifestSha256)) throw Error("g2:invalid_manifest_hash");
  const examples = materialize(origins);
  const excluded = {
    withoutReferenceOutcome: 0,
    withoutReferenceProjection: 0,
    withoutPairedObservation: 0,
    observedAlternativesWithoutProjection: 0,
  };
  for (const o of origins) {
    const b = o.offers[o.referenceIndex]!;
    if (b.winner === null) excluded.withoutReferenceOutcome++;
    else if (b.vector === null) excluded.withoutReferenceProjection++;
    else if (
      !o.offers.some(
        (a, i) =>
          i !== o.referenceIndex && a.winner !== null && a.vector !== null,
      )
    )
      excluded.withoutPairedObservation++;
    excluded.observedAlternativesWithoutProjection += o.offers.filter(
      (a, i) =>
        i !== o.referenceIndex && a.winner !== null && a.vector === null,
    ).length;
  }
  const rmsSums = G2_FEATURES.map(() => 0);
  const hasWithinComparisonVariation = G2_FEATURES.map(() => false);
  for (const e of examples)
    for (const p of e.pairs) {
      p.difference.forEach((v, j) => {
        rmsSums[j] = rmsSums[j]! + p.weight * v ** 2;
        if (v !== 0) hasWithinComparisonVariation[j] = true;
      });
    }
  const featureDiagnostics = G2_FEATURES.map((feature, j) => ({
    feature,
    differenceRms: examples.length
      ? Math.sqrt(rmsSums[j]! / examples.length)
      : null,
    variesWithinComparison: hasWithinComparisonVariation[j]!,
  }));
  let positive = 0,
    negative = 0,
    informative = 0;
  for (const { pairs } of examples) {
    // All labels share one fixed B outcome, so a valid origin cannot
    // have both +1 and -1. Count the origin once even with two changes.
    const gains = pairs.some((p) => p.outcome === 1);
    const losses = pairs.some((p) => p.outcome === -1);
    if (gains && losses) throw Error("g2:contradictory_reference_outcome");
    if (gains || losses) informative++;
    if (gains) positive++;
    if (losses) negative++;
  }
  const coverage = {
    suppliedOrigins: origins.length,
    validOrigins: examples.length,
    informative,
    positive,
    negative,
    pairs: examples.reduce((s, e) => s + e.pairs.length, 0),
    corpFamilies: new Set(examples.map((e) => e.origin.corpFamily)).size,
    runnerFamilies: new Set(examples.map((e) => e.origin.runnerFamily)).size,
  };
  if (
    informative < G2_FIT_CONFIG.minInformative ||
    positive < G2_FIT_CONFIG.minPerSign ||
    negative < G2_FIT_CONFIG.minPerSign ||
    coverage.corpFamilies < 2 ||
    coverage.runnerFamilies < 2
  ) {
    return {
      status: "diagnostic_only" as const,
      coverage,
      excluded,
      featureDiagnostics,
      model: null,
      candidates: [],
    };
  }
  const candidateResults = (["L1", "L2"] as const).flatMap((method) =>
    G2_FIT_CONFIG.ridge.flatMap((ridge) => {
      const corp = evaluateAxis(examples, "corpFamily", method, ridge);
      const runner = evaluateAxis(examples, "runnerFamily", method, ridge);
      return corp.map((a, i) => {
        const b = runner[i]!;
        const axes = [a.pooled, b.pooled];
        const mse = (a.pooled.mse + b.pooled.mse) / 2;
        const zeroMse = (a.pooled.zeroMse + b.pooled.zeroMse) / 2;
        return {
          method,
          ridge,
          influence: a.influence,
          corpFamily: a,
          runnerFamily: b,
          mse,
          zeroMse,
          worstObservedNet: Math.min(...axes.map((v) => v.observedNet)),
          unplayedChange: axes.reduce((n, v) => n + v.unplayedChange, 0),
          internalAdvantage:
            axes.every((v) => v.mse < v.zeroMse && v.observedNet >= 0) &&
            axes.some((v) => v.observedNet > 0),
        };
      });
    }),
  );
  const advantages = candidateResults.filter((c) => c.internalAdvantage);
  let chosen = candidateResults.find(
    (c) =>
      c.method === "L1" &&
      c.ridge === G2_FIT_CONFIG.defaultRidge &&
      c.influence === G2_FIT_CONFIG.defaultInfluence,
  )!;
  if (advantages.length) {
    const best = Math.min(...advantages.map((c) => c.mse));
    const comparable = advantages.filter(
      (c) => c.mse <= best + c.zeroMse * G2_FIT_CONFIG.l1Preference,
    );
    comparable.sort(
      (a, b) =>
        Number(a.method === "L2") - Number(b.method === "L2") ||
        b.worstObservedNet - a.worstObservedNet ||
        a.unplayedChange - b.unplayedChange ||
        a.mse - b.mse ||
        a.influence - b.influence ||
        a.ridge - b.ridge,
    );
    chosen = comparable[0]!;
  }
  const fit = ridgeFit(examples, chosen.method, chosen.ridge);
  const unsigned = {
    schema: "netgrid-corp-g2-linear-v1" as const,
    ...fit,
    coefficients: Object.freeze(fit.coefficients),
    scales: Object.freeze(fit.scales),
    influence: chosen.influence,
    manifestSha256: binding.manifestSha256,
    trainingSha256: hashes(examples.map((e) => e.origin)),
    features: Object.freeze(G2_FEATURES.slice(0, fit.coefficients.length)),
    internalAdvantage: chosen.internalAdvantage,
    exploratory:
      informative < G2_FIT_CONFIG.targetInformative ||
      !chosen.internalAdvantage,
  };
  const model: G2FrozenModel = Object.freeze({
    ...unsigned,
    sha256: hashes(unsigned),
  });
  return {
    status: "frozen" as const,
    coverage,
    excluded,
    featureDiagnostics,
    model,
    candidates: candidateResults,
  };
}

export function assertG2Model(model: G2FrozenModel, manifestSha256?: string) {
  const { sha256, ...unsigned } = model;
  const length = model.method === "L1" ? dim : G2_FEATURES.length;
  if (
    model.schema !== "netgrid-corp-g2-linear-v1" ||
    !["L1", "L2"].includes(model.method) ||
    !G2_FIT_CONFIG.ridge.includes(model.ridge) ||
    !G2_FIT_CONFIG.influence.includes(model.influence) ||
    !isHash(model.manifestSha256) ||
    !isHash(model.trainingSha256) ||
    (manifestSha256 !== undefined && manifestSha256 !== model.manifestSha256) ||
    model.features.length !== length ||
    model.coefficients.length !== length ||
    model.scales.length !== length ||
    !G2_FEATURES.slice(0, length).every(
      (name, i) =>
        model.features[i] === name &&
        Number.isFinite(model.coefficients[i]) &&
        Number.isFinite(model.scales[i]) &&
        model.scales[i]! >= G2_FIT_CONFIG.scaleFloor,
    ) ||
    hashes(unsigned) !== sha256
  )
    throw Error("g2:invalid_frozen_model");
}

// Construct once per worker. Scoring never sees outcome rows, family/deck
// identifiers, private state, or an external holdout manifest. It cannot bind an action.
export function makeG2Evaluator(
  model: G2FrozenModel,
  manifestSha256: string,
  zeroControl = false,
) {
  assertG2Model(model, manifestSha256);
  const frozen = structuredClone(model);
  return (input: CorpStrategicInput, scores: readonly number[]): number[] => {
    if (
      scores.length !== input.alternatives.length ||
      !input.alternatives.every(
        (_, i) => Object.hasOwn(scores, i) && Number.isFinite(scores[i]),
      )
    )
      throw Error("g2:invalid_deterministic_scores");
    if (zeroControl || input.alternatives.some((o) => !complete(o)))
      return [...scores];
    return scores.map(
      (s, i) =>
        s +
        frozen.influence * bound(predict(frozen, extractG2Vector(input, i)!)),
    );
  };
}
