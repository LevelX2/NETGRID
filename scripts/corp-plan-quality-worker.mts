import assert from "node:assert/strict";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
} from "../packages/ai/src/simulation";
import { hash, prepare } from "./corp-paired-decks.mts";
import { getPlayerView } from "../packages/engine/src/index";
import { boundedNativeProbe } from "./corp-plan-quality-search.mts";
import { reference } from "./corp-paired-native.mts";
type Job = {
  id: string;
  corp: string;
  runner: string;
  seed: string;
  rng: string;
  path: "A" | "B";
  extended: boolean;
  probeIndices?: number[];
};
const j = JSON.parse(process.argv[2]!) as Job;
const begin = performance.now();
let batch: CorpStrategyBatch | undefined;
const actions: unknown[] = [];
const commandProofs: string[] = [];
const probes: Record<number, ReturnType<typeof boundedNativeProbe>> = {};
const actual: Record<
  number,
  {
    action: string;
    creditsBefore: number;
    creditsAfter: number;
    clicksBefore: number;
    clicksAfter: number;
    pointsBefore: number;
    pointsAfter: number;
    side: string;
    serial?: number;
  }
> = {};
const requested = new Set(j.probeIndices ?? []);
assert(requested.size <= 20, "diagnostic sample limit");
const sim = simulateAiGame({
  seed: j.seed,
  simulationRngSeed: j.rng,
  matchId: j.id,
  maxActions: 600,
  agendaPointsToWin: 7,
  rulesFormatId: "unlimited",
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  deckSnapshots: {
    corp: prepare(j.corp).snapshot,
    runner: prepare(j.runner).snapshot,
  },
  ...(j.extended || j.path === "B"
    ? {
        corpStrategyCapture: (b: CorpStrategyBatch) => {
          if (j.extended) batch = b;
        },
      }
    : {}),
  ...(j.path === "B"
    ? {
        corpStrategyExperiment: {
          ...reference,
          evaluate: evaluateDeterministicCorpStrategy,
        },
      }
    : {}),
  diagnosticAppliedActionCapture(c) {
    assert(assertAiInputIsSideSafe(c.input), "unsafe actor input");
    assert(
      !c.decision.fallbackUsed && !c.decision.timeoutUsed,
      "fallback or timeout",
    );
    assert(
      c.input.legalActions.some((a) => a.actionId === c.legalAction.actionId),
      "action not offered",
    );
    commandProofs.push(hash(c.application));
    if (requested.has(c.actionIndex) && c.side === "corp")
      probes[c.actionIndex] = boundedNativeProbe(c.stateBefore);
    if (
      [...requested].some(
        (i) => c.actionIndex >= i && c.actionIndex <= i + 3,
      ) &&
      c.side === "corp"
    ) {
      const f = c.input.playerView.own,
        t = getPlayerView(c.stateAfter, "corp");
      actual[c.actionIndex] = {
        action: c.legalAction.type,
        side: c.side,
        serial: c.input.playerView.turnSerial,
        creditsBefore: f.credits,
        creditsAfter: t.own.credits,
        clicksBefore: f.clicks,
        clicksAfter: t.own.clicks,
        pointsBefore: f.agendaPoints,
        pointsAfter: t.own.agendaPoints,
      };
    }
    actions.push(
      hash([
        c.application,
        c.decision.decisionDebug?.planFirstDecision ?? null,
        c.input,
        c.stateBefore.randomCounter,
        c.stateAfter.randomCounter,
        c.stateAfter.randomDrawRecords,
      ]),
    );
  },
});
const equivalent = hash([
  actions,
  sim.actionSequence,
  sim.finalStateHash,
  sim.winner,
  sim.terminationKind,
]);
const reg =
  sim.replayOk &&
  !sim.errors.length &&
  !sim.replayErrors.length &&
  sim.terminationKind === "game_result";
const windows = (batch?.windows ?? []).map((w) => {
  const c = w.domain?.search.strategicChoice;
  const options =
    c?.options.map((o, i) => ({
      role: o.role,
      provider: o.provider,
      site: o.site,
      horizon: o.horizon,
      full:
        o.outlook?.stop === "game_over" ||
        (o.outlook?.stop === "turn_complete" && !!o.outlook.after.attack),
      action: c.bindings[i]?.action ?? null,
      pointsBefore: o.outlook?.before.points ?? null,
      pointsAfter: o.outlook?.after.points ?? null,
      runnerPoints: o.outlook?.before.runnerPoints ?? null,
      free: o.outlook?.before.free ?? null,
      clicks: o.outlook?.before.clicks ?? null,
      attackBefore: o.outlook?.before.attack?.maximum ?? null,
      attackAfter: o.outlook?.after.attack?.maximum ?? null,
    })) ?? [];
  const domain = w.domain;
  const trace = w.planOffers;
  const layer = domain
    ? {
        legalIce: domain.legalIce.length,
        protectionClaims: domain.protection.length,
        finalScoreClaims: domain.final.length,
        front: domain.search.heads.map((h) => ({
          root: h.root,
          module: h.module,
          searched: h.searched,
          action: hash(h.actionId),
          priority: h.priority,
        })),
        offers:
          trace?.offers.map((o, i) => ({
            module: o.purpose.module,
            beneficiary: o.beneficiary,
            deadline: o.deadline,
            risk: o.risk,
            conditions: o.conditions,
            step: o.step,
            destination: o.destination,
            creditGap: o.budget.creditGap,
            clickGap: o.budget.clickGap,
            deckGoals: o.deckGoals,
            binding: hash(trace.bindings[i] ?? null),
          })) ?? [],
        sharedResources: trace?.competingUses.length ?? null,
        exclusions: domain.exclusions.map((e) => e.reason),
        searchExclusions: domain.search.exclusions.map((e) => e.reason),
      }
    : null;
  return {
    index: w.index,
    kind: w.kind,
    layer,
    free: c ? c.block == null : null,
    block: c?.block ?? null,
    selected: c?.selected ?? null,
    options,
    rejected: c?.rejected.length ?? null,
  };
});
console.log(
  JSON.stringify({
    job: j,
    valid: reg,
    replay: sim.replayOk,
    termination: sim.terminationKind,
    final: sim.finalStateHash,
    winner: reg ? sim.winner : null,
    points: sim.finalAgendaPoints,
    actionCount: actions.length,
    equivalent,
    actionProofs: actions,
    commandProofs,
    probes,
    actual,
    links: requested.size ? (batch?.links ?? []) : [],
    windows,
    positionReviews: (batch?.positionReviews ?? []).map((x) => ({
      index: x.index,
      reason: x.reason,
      matched: x.matched,
    })),
    elapsedSeconds: (performance.now() - begin) / 1000,
    usage: process.resourceUsage(),
  }),
);
