/** Offline G2 budget and paired evaluation. No dependency on live AI or game state. */
const HOURS_100 = 360_000;
const finiteNonnegative = (n: number) => Number.isFinite(n) && n >= 0;
const sum = (ns: readonly number[]) => ns.reduce((a, b) => a + b, 0);
function quantileFromSorted(sorted: readonly number[], p: number): number | null {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const low = sorted[Math.floor(i)]!, high = sorted[Math.ceil(i)]!;
  return low + (high - low) * (i % 1);
}
export function g2Distribution(values: readonly number[]) {
  if (values.some(n => !Number.isFinite(n))) throw new Error('G2 distribution: nonfinite observation');
  const sorted = [...values].sort((a, b) => a - b);
  return {count: sorted.length, median: quantileFromSorted(sorted, 0.5), p95: quantileFromSorted(sorted, 0.95)};
}
export type G2PilotRow = {
  originId: string; assignedAlternatives: 1 | 2; validPair: boolean;
  informative: boolean; technicalLock: boolean; noFreeAlternative: boolean;
  secondAlternativeExecutable: boolean; workerSeconds: number;
};
export function assessG2Pilot(rows: readonly G2PilotRow[], unresolvedIntegrityViolation: boolean) {
  const ids = new Set<string>();
  if (rows.length > 120 || rows.some(r => !r.originId || ids.has(r.originId) || !ids.add(r.originId) ||
    !finiteNonnegative(r.workerSeconds) || r.workerSeconds <= 0 ||
    (r.informative && !r.validPair) || ((r.technicalLock || r.noFreeAlternative) && r.validPair)
    || (r.assignedAlternatives !== 2 && r.secondAlternativeExecutable))) throw new Error('G2 pilot: inconsistent receipt set');
  const measure = (subset: readonly G2PilotRow[]) => {
    const n = subset.length;
    const valid = subset.filter(r => r.validPair).length;
    const informative = subset.filter(r => r.informative).length;
    const locks = subset.filter(r => r.technicalLock).length;
    const secondExecutable = subset.filter(r => r.secondAlternativeExecutable).length;
    const workerSeconds = sum(subset.map(r => r.workerSeconds));
    return {n, valid, informative, locks, workerSeconds, secondExecutable,
      noFreeAlternative: subset.filter(r => r.noFreeAlternative).length,
      validRate: n ? valid / n : null, technicalLockRate: n ? locks / n : null,
      informativePerWorkerHour: workerSeconds ? 3600 * informative / workerSeconds : null};
  };
  const overall = measure(rows), one = measure(rows.filter(r => r.assignedAlternatives === 1));
  const two = measure(rows.filter(r => r.assignedAlternatives === 2));
  const reasons = [
    ...(one.n < 40 || two.n < 40 ? ['pilot-incomplete'] : []),
    ...((overall.validRate ?? 0) < .7 ? ['valid-pair-rate-below-70pct'] : []),
    ...(overall.informative < 8 ? ['fewer-than-eight-informative-origins'] : []),
    ...((overall.informativePerWorkerHour ?? 0) < 2 ? ['fewer-than-two-informative-origins-per-worker-hour'] : []),
    ...((overall.technicalLockRate ?? 1) > .05 ? ['technical-lock-rate-over-5pct'] : []),
    ...(unresolvedIntegrityViolation ? ['unresolved-integrity-violation'] : []),
  ];
  const secondExecutionRate = two.n ? two.secondExecutable / two.n : null;
  const baseline = one.informativePerWorkerHour, challenge = two.informativePerWorkerHour;
  const chooseTwo = (secondExecutionRate ?? 0) >= .4 && baseline !== null && challenge !== null &&
    challenge > baseline && challenge + 1e-12 >= baseline * 1.15;
  return {eligible: reasons.length === 0, reasons, overall, one, two, secondExecutionRate,
    selectedAlternatives: chooseTwo ? 2 as const : 1 as const};
}
export const G2_STRATA = ['known-known', 'new-known', 'known-new', 'new-new'] as const;
export type G2Stratum = typeof G2_STRATA[number];
export type G2Budget = {
  spentWorkerSeconds: number; // All elapsed worker time, including failed attempts and pilot.
  pilotMainSeconds: readonly number[]; // Per origin in selected treatment, including search and failure.
  pilotEvalGameSeconds: readonly number[]; // Per individual game, including timeouts.
  controlWorkerSeconds?: number; // Prospective overhead for mandatory controls.
  reserveWorkerSeconds?: number;
  capWorkerSeconds?: number; // Lower caps may be used, never >100 h.
};
export function planG2Budget(input: G2Budget) {
  const cap = input.capWorkerSeconds ?? HOURS_100, reserve = input.reserveWorkerSeconds ?? cap * .1;
  const controls = input.controlWorkerSeconds ?? 0, spent = input.spentWorkerSeconds;
  if (![cap,reserve,controls,spent].every(finiteNonnegative) || cap <= 0 || cap > HOURS_100 ||
      [...input.pilotMainSeconds,...input.pilotEvalGameSeconds].some(n => !finiteNonnegative(n) || n === 0))
    throw new Error('G2 budget: invalid measurement or cap');
  function rate(sample: readonly number[]) {
    const dist = g2Distribution(sample);
    const mean = sample.length ? sum(sample) / sample.length : null;
    return {...dist, mean, estimate: mean === null ? null : Math.max(mean, dist.p95!)};
  }
  const main = rate(input.pilotMainSeconds), game = rate(input.pilotEvalGameSeconds);
  const fixedWorkerSeconds = spent + reserve + controls;
  const measurement = {capWorkerSeconds: cap, spentWorkerSeconds: spent, reserveWorkerSeconds: reserve,
    controlWorkerSeconds: controls, mainOriginCost: main, evalGameCost: game};
  if (main.estimate === null || game.estimate === null)
    return {status: 'blocked' as const, reason: 'insufficient-pilot-cost-data', measurement};
  for (const evalStarts of [240, 180, 120] as const) {
    // The full independent design takes priority; shrink whole training rounds first.
    const evalWorkerSeconds = evalStarts * 3 * game.estimate;
    for (const mainStarts of [720,600,480,360] as const) {
      const mainWorkerSeconds = mainStarts * main.estimate;
      const totalWorkerSeconds = fixedWorkerSeconds + evalWorkerSeconds + mainWorkerSeconds;
      if (totalWorkerSeconds <= cap) return {status: 'ready' as const, measurement, mainStarts,
        mainRounds: mainStarts / 120, evalStarts, evalGames: evalStarts * 3,
        evalStrata: {'known-known': evalStarts / 5, 'new-known': evalStarts / 5, 'known-new': evalStarts / 5,
          'new-new': 2 * evalStarts / 5}, mainWorkerSeconds, evalWorkerSeconds, totalWorkerSeconds,
        unusedWorkerSeconds: cap - totalWorkerSeconds};
    }
  }
  return {status: 'blocked' as const, reason: 'balanced-minima-do-not-fit', measurement,
    minimumWorkerSeconds: fixedWorkerSeconds + 360 * main.estimate + 360 * game.estimate};
}
export type G2Lane = 'A' | 'B' | 'C';
export type G2Pair = 'AB' | 'BC' | 'AC';
export type G2EvalLane = {
  status: 'valid' | 'invalid' | 'timeout' | 'missing'; winner?: 'corp' | 'runner';
  workerSeconds?: number; reason?: string;
};
export type G2EvaluationRow = {
  originId: string; corpFamily: string; runnerFamily: string; corpKnown: boolean; runnerKnown: boolean;
  lanes: Partial<Record<G2Lane, G2EvalLane>>;
  // Absent evidentiary verdict is NOT comparable. These are native verdicts, not inferred from wins.
  comparable: Partial<Record<G2Pair, boolean>>;
  addedDecisionMs?: readonly number[];
  modelOpportunities?: number; modelInterventions?: number;
};
export type G2EvaluationOptions = {seed?: number; samples?: number; criticalRegression?: boolean};
const lanes = ['A','B','C'] as const;
const pairs = {BC: ['B','C'], AC: ['A','C'], AB: ['A','B']} as const;
const pairKeys = ['BC','AC','AB'] as const;
const win = (l: G2EvalLane | undefined) => l?.winner === 'corp' ? 1 : 0;
const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const stratum = (r: G2EvaluationRow): G2Stratum =>
  r.corpKnown ? (r.runnerKnown ? 'known-known' : 'known-new') : (r.runnerKnown ? 'new-known' : 'new-new');
function eligible(r: G2EvaluationRow, k: G2Pair) {
  return r.comparable[k] === true && pairs[k].every(l => r.lanes[l]?.status === 'valid');
}
function rng(seed: number, tag: string) {
  let s = seed >>> 0;
  for (const c of tag) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    let v = s = (s + 0x6d2b79f5) >>> 0;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
type Bucket = {d: number; n: number};
function bootstrap(units: readonly Bucket[], random: () => number, samples: number) {
  if (units.length < 2) return null;
  const reps = Array.from({length: samples}, () => {
    let n = 0, d = 0;
    for (let i=0; i<units.length; i++) {
      const picked = units[Math.floor(random() * units.length)]!;
      d += picked.d; n += picked.n;
    }
    return 100 * d / n;
  }).sort((a,b) => a-b);
  return {lowerPp: quantileFromSorted(reps,.025)!, upperPp: quantileFromSorted(reps,.975)!, units: units.length};
}
function pairReport(rows: readonly G2EvaluationRow[], k: G2Pair, tag: string, seed: number, samples: number) {
  const [base,next] = pairs[k];
  const paired = rows.filter(r => eligible(r,k));
  const corp = new Map<string,Bucket>(), runner = new Map<string,Bucket>();
  const byOrigin: Bucket[] = [];
  let baselineWins = 0, challengerWins = 0, gained = 0, lost = 0;
  for (const r of paired) {
    const b = win(r.lanes[base]), c = win(r.lanes[next]), d = c-b;
    baselineWins += b; challengerWins += c; gained += Number(d > 0); lost += Number(d < 0);
    byOrigin.push({d,n:1});
    for (const [family,map] of [[r.corpFamily,corp], [r.runnerFamily,runner]] as const) {
      const old = map.get(family) ?? {d:0,n:0};
      map.set(family,{d:old.d+d,n:old.n+1});
    }
  }
  const sorted = (map: Map<string,Bucket>) => [...map.entries()].sort(([a],[b]) => cmp(a,b)).map(([,u])=>u);
  const corpUnits = sorted(corp), runnerUnits = sorted(runner);
  const n = paired.length;
  const equal = (units: readonly Bucket[]) => units.length ? 100*sum(units.map(u=>u.d/u.n))/units.length : null;
  const origin95 = bootstrap(byOrigin,rng(seed,tag+'origin'),samples);
  const corp95 = bootstrap(corpUnits,rng(seed,tag+'corp'),samples);
  const runner95 = bootstrap(runnerUnits,rng(seed,tag+'runner'),samples);
  return {base, next, eligibleOrigins:n, notComparableOrigins:rows.length-n, baselineWins, challengerWins,
    baselineRunnerWins:n-baselineWins, challengerRunnerWins:n-challengerWins,
    baselineWinPct:n ? 100*baselineWins/n : null, challengerWinPct:n ? 100*challengerWins/n : null,
    gained,lost,unchanged:n-gained-lost, differencePp:n ? 100*(gained-lost)/n : null,
    equalFamilyPp:{corp:equal(corpUnits),runner:equal(runnerUnits)},
    familyCounts:{corp:corpUnits.length,runner:runnerUnits.length},
    intervals:{origin95,corp95,runner95,conservativeLowerPp:origin95 && corp95 && runner95 ?
      Math.min(origin95.lowerPp,corp95.lowerPp,runner95.lowerPp) : null}};
}
export function aggregateG2Evaluation(input: readonly G2EvaluationRow[], options: G2EvaluationOptions = {}) {
  const seed = options.seed ?? 3345595221, samples = options.samples ?? 4000;
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(samples) || samples < 100 || samples > 100_000)
    throw new Error('G2 evaluation: invalid bootstrap options');
  const rows = [...input].sort((a,b)=>cmp(a.originId,b.originId));
  const originIds = new Set<string>(), corpKnown = new Map<string,boolean>(), runnerKnown = new Map<string,boolean>();
  for (const r of rows) {
    if (!r.originId || !r.corpFamily || !r.runnerFamily || originIds.has(r.originId))
      throw new Error('G2 evaluation: duplicate or empty origin/family');
    originIds.add(r.originId);
    for (const [family,known,labels] of [[r.corpFamily,r.corpKnown,corpKnown],[r.runnerFamily,r.runnerKnown,runnerKnown]] as const) {
      if (labels.has(family) && labels.get(family)!==known) throw new Error('G2 evaluation: mixed known/new family');
      labels.set(family,known);
    }
    for (const l of lanes) {
      const result = r.lanes[l];
      if (!result) continue;
      if (!['valid','invalid','timeout','missing'].includes(result.status) ||
        (result.status === 'valid' ? result.winner !== 'corp' && result.winner !== 'runner' : result.winner !== undefined) ||
        (result.status === 'missing' && result.workerSeconds !== undefined) ||
        (result.workerSeconds !== undefined && !finiteNonnegative(result.workerSeconds)))
        throw new Error('G2 evaluation: invalid lane receipt');
    }
    if (r.addedDecisionMs?.some(n=>!Number.isFinite(n))) throw new Error('G2 evaluation: invalid decision time');
    if ((r.modelOpportunities !== undefined && (!Number.isSafeInteger(r.modelOpportunities) || r.modelOpportunities < 0)) ||
        (r.modelInterventions !== undefined && (!Number.isSafeInteger(r.modelInterventions) || r.modelInterventions < 0 ||
          r.modelOpportunities === undefined || r.modelInterventions > r.modelOpportunities)))
      throw new Error('G2 evaluation: invalid opportunities/interventions');
  }
  const make = (rs: readonly G2EvaluationRow[], bucket: string) => {
    const triads = rs.filter(r=>pairKeys.every(k=>eligible(r,k)));
    const report = (k: G2Pair) => pairReport(rs,k,bucket+'pair'+k,seed,samples);
    const triad = (k: G2Pair) => pairReport(triads,k,bucket+'triad'+k,seed,samples);
    function lane(l: G2Lane) {
      const results = rs.flatMap(r=>r.lanes[l] ? [r.lanes[l]!] : []);
      const valid = results.filter(r=>r.status==='valid').length;
      const corpWins = results.filter(r=>r.winner==='corp').length;
      const durations = results.flatMap(r=>r.workerSeconds === undefined ? [] : [r.workerSeconds]);
      return {valid,corpWins,runnerWins:valid-corpWins,
        attempted:results.filter(r=>r.status!=='missing').length,
        missing:rs.length-results.filter(r=>r.status!=='missing').length,
        invalid:results.filter(r=>r.status==='invalid').length, timeout:results.filter(r=>r.status==='timeout').length,
        technicalReasons:Object.fromEntries([...new Set(results.flatMap(r=>r.reason ? [r.reason] : []))].sort(cmp)
          .map(reason=>[reason,results.filter(r=>r.reason===reason).length])),
        workerSeconds:sum(durations), workerDuration:g2Distribution(durations)};
    }
    const modelOpportunities = rs.flatMap(r=>r.modelOpportunities === undefined ? [] : [r.modelOpportunities]);
    const modelInterventions = rs.flatMap(r=>r.modelInterventions === undefined ? [] : [r.modelInterventions]);
    return {origins:rs.length,completeTriads:triads.length, contrasts:{BC:report('BC'),AC:report('AC'),AB:report('AB')},
      triadContrasts:{BC:triad('BC'),AC:triad('AC'),AB:triad('AB')},
      lanes:{A:lane('A'),B:lane('B'),C:lane('C')},
      addedDecisionMs:g2Distribution(rs.flatMap(r=>r.addedDecisionMs??[])),
      modelOpportunities:{observedOrigins:modelOpportunities.length,count:sum(modelOpportunities)},
      modelInterventions:{observedOrigins:modelInterventions.length,count:sum(modelInterventions)}};
  };
  const overall = make(rows,'overall');
  const strata = {'known-known':make(rows.filter(r=>stratum(r)==='known-known'),'known-known'),
    'new-known':make(rows.filter(r=>stratum(r)==='new-known'),'new-known'),
    'known-new':make(rows.filter(r=>stratum(r)==='known-new'),'known-new'),
    'new-new':make(rows.filter(r=>stratum(r)==='new-new'),'new-new')};
  const belowMinusFive = G2_STRATA.filter(s => (strata[s].contrasts.BC.differencePp ?? 0) < -5);
  const familyStatus = (labels: Map<string, boolean>) => [...labels.values()].filter(known=>!known).length;
  const newFamilies = {corp:familyStatus(corpKnown),runner:familyStatus(runnerKnown)};
  const transferScope = Math.min(newFamilies.corp,newFamilies.runner) >= 8 ? 'target'
    : Math.min(newFamilies.corp,newFamilies.runner) >= 4 ? 'exploratory' : 'unavailable';
  const thresholds = {atLeastThreePp:(overall.contrasts.BC.differencePp ?? -Infinity)>=3,
    positiveConservativeLower:(overall.contrasts.BC.intervals.conservativeLowerPp ?? 0)>0,
    positiveBothNew:(strata['new-new'].contrasts.BC.differencePp ?? 0)>0,
    referenceACPositiveConservativeLower:(overall.contrasts.AC.intervals.conservativeLowerPp ?? 0)>0,
    noCriticalRegression:options.criticalRegression===false, noUnresolvedAdverseStratum:belowMinusFive.length===0};
  const balancedDesign = [120,180,240].includes(rows.length) && G2_STRATA.every((k, i)=>
    strata[k].origins === rows.length * (i === 3 ? 2 : 1) / 5);
  const designAttempted = lanes.every(l=>overall.lanes[l].missing === 0);
  const primaryEvidenceEligible = balancedDesign && designAttempted && thresholds.atLeastThreePp && thresholds.positiveConservativeLower &&
    thresholds.positiveBothNew && thresholds.noCriticalRegression && thresholds.noUnresolvedAdverseStratum &&
    transferScope === 'target';
  return {version:'corp-g2-paired-evaluation-v1' as const, bootstrap:{seed,samples,level:.95},
    overall,strata,newFamilies,transferScope, workerSeconds:sum(lanes.map(l=>overall.lanes[l].workerSeconds)),
    thresholds,belowMinusFive,balancedDesign,designAttempted,primaryEvidenceEligible,
    deploymentEvidenceEligible:primaryEvidenceEligible && thresholds.referenceACPositiveConservativeLower};
}
