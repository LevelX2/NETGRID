import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { hashState } from "../packages/engine/src/index";
import {
  assertAiInputIsSideSafe,
  simulateAiGame,
  type CorpStrategyBatch,
  type CorpStrategicInput,
} from "../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture } from "../packages/ai/src/simulation/ai-simulation-config";
import { G2_REFERENCE } from "./corp-g2-native.mts";
import { maxActions, prepare, timeoutMs } from "./corp-paired-decks.mts";
import {
  compareCommonPrefix,
  scoreLinearWindow,
} from "./lib/corp-linear-full-evaluation.mts";
import { classifyFullExit } from "./lib/corp-linear-full-exit.mts";

const schema = "corp-linear-full-dev01" as const;
export const start = Object.freeze({
  matchId: "dev01-control-match",
  seed: "corp-linear-full-dev01-synthetic-001",
  simulationRngSeed: "corp-linear-full-dev01-synthetic-001-rng",
  corp: "standard_corp_original_speed_v10",
  runner: "standard_runner_rd_express",
  agendaPointsToWin: 7,
  rulesFormatId: "unlimited",
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  maxActions,
  timeoutMs,
} as const);
type Arm = "A" | "B" | "L";
type Repetition = 1 | 2;
type Call = ReturnType<typeof scoreLinearWindow> & {
  inputHash: string;
  offerHash: string;
  selected?: number;
};
type Proof = {
  index: number;
  command: string;
  input: string;
  legal: string;
  randomness: string;
  history: string;
  stateBefore: string;
  stateAfter: string;
  actionId: string;
  side: "corp" | "runner";
  type: string;
  call?: Call;
};

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function proof(d: AiSimulationAppliedActionCapture): Proof {
  assert(assertAiInputIsSideSafe(d.input), "corp_linear_full:side_safety");
  assert(
    !d.decision.fallbackUsed && !d.decision.timeoutUsed,
    "corp_linear_full:bad_decision",
  );
  assert.equal(
    d.input.actionNumber,
    d.actionIndex,
    "corp_linear_full:action_index",
  );
  assert(
    d.input.legalActions.some((a) => a.actionId === d.legalAction.actionId),
    "corp_linear_full:illegal",
  );
  const s = d.stateBefore,
    t = d.stateAfter;
  assert.equal(d.seed, start.seed, "corp_linear_full:engine_seed");
  assert(
    s.matchId === start.matchId && t.matchId === start.matchId,
    "corp_linear_full:match_binding",
  );
  return {
    index: d.actionIndex,
    side: d.side,
    type: d.legalAction.type,
    actionId: d.legalAction.actionId,
    command: digest([d.application.kind, d.application.command]),
    input: digest(d.input),
    legal: digest(d.input.legalActions),
    randomness: digest([
      s.randomCounter,
      s.randomDrawRecords,
      t.randomCounter,
      t.randomDrawRecords,
      d.application.kind === "direct" ? null : d.application.receipt,
    ]),
    history: digest([s.eventLog.length, t.eventLog.slice(s.eventLog.length)]),
    stateBefore: hashState(s),
    stateAfter: hashState(t),
  };
}
const same = (a: unknown, b: unknown) => digest(a) === digest(b);

function counts(calls: Iterable<Call>) {
  let free = 0,
    linear = 0,
    changedLeaders = 0,
    changedValues = 0,
    confirmed = 0;
  const abstentions: Record<string, number> = {};
  for (const c of calls) {
    free++;
    if (c.selected !== undefined) confirmed++;
    if (c.linearApplied) linear++;
    if (c.reason !== null)
      abstentions[c.reason] = (abstentions[c.reason] ?? 0) + 1;
    if (!same(c.usedLeaders, c.referenceLeaders)) changedLeaders++;
    if (!same(c.used, c.reference)) changedValues++;
  }
  return {
    free,
    confirmed,
    linear,
    changedLeaders,
    changedValues,
    abstentions,
  };
}

export function play(
  arm: Arm,
  repetition: Repetition,
  observe?: (
    index: number,
    input: CorpStrategicInput,
    call: Readonly<Call>,
  ) => void,
  diagnostic?: {
    // Private snapshot after application, never passed to evaluate.
    afterApplied?: (
      snapshot: Pick<
        AiSimulationAppliedActionCapture,
        "actionIndex" | "input" | "stateBefore"
      >,
    ) => void;
    window?: (window: CorpStrategyBatch["windows"][number]) => void;
  },
) {
  const proofs: Proof[] = [];
  const calls = new Map<number, Call>();
  let batch: CorpStrategyBatch | undefined;
  const corp = prepare(start.corp),
    runner = prepare(start.runner);
  const deckBindings = {
    corp: {
      version: corp.version,
      contentHash: corp.contentHash,
      snapshotHash: corp.snapshot.deckHash,
    },
    runner: {
      version: runner.version,
      contentHash: runner.contentHash,
      snapshotHash: runner.snapshot.deckHash,
    },
  };
  const time = performance.now();
  let replay: boolean | null = null;
  let termination:
    | "game_result"
    | "action_limit"
    | "runtime_failure"
    | "replay_failure"
    | "evidence_failure" = "evidence_failure";
  let finalHash: string | null = null,
    winner: "corp" | "runner" | null = null;
  let points: { corp: number; runner: number } | null = null;
  let error: string | null = null;
  try {
    const game = simulateAiGame({
      replayPolicy: "always",
      seed: start.seed,
      simulationRngSeed: start.simulationRngSeed,
      matchId: start.matchId,
      maxActions: start.maxActions,
      agendaPointsToWin: start.agendaPointsToWin,
      rulesFormatId: start.rulesFormatId,
      runnerDifficulty: start.runnerDifficulty,
      corpDifficulty: start.corpDifficulty,
      deckSnapshots: { corp: corp.snapshot, runner: runner.snapshot },
      ...(arm === "A"
        ? {}
        : {
            corpStrategyCapture(result: CorpStrategyBatch) {
              assert(!batch, "corp_linear_full:duplicate_batch");
              batch = result;
            },
            corpStrategyExperiment: {
              ...G2_REFERENCE,
              evaluate(x: CorpStrategicInput) {
                const index = proofs.length;
                assert(
                  !calls.has(index),
                  "corp_linear_full:duplicate_evaluation",
                );
                const scored = scoreLinearWindow(x, arm === "L");
                const call: Call = {
                  ...scored,
                  inputHash: digest(x),
                  offerHash: digest(x.alternatives),
                };
                calls.set(index, call);
                observe?.(index, x, call);
                return call.used;
              },
            },
          }),
      diagnosticAppliedActionCapture(capture) {
        assert.equal(
          capture.actionIndex,
          proofs.length,
          "corp_linear_full:action_gap",
        );
        const p = proof(capture);
        if (proofs.length)
          assert.equal(
            p.stateBefore,
            proofs.at(-1)!.stateAfter,
            "corp_linear_full:hash_chain",
          );
        proofs.push(p);
        diagnostic?.afterApplied?.({
          actionIndex: p.index,
          input: capture.input,
          stateBefore: capture.stateBefore,
        });
      },
    });
    const classified = classifyFullExit(game);
    replay = classified.replay;
    termination = classified.termination;
    error = classified.error;
    finalHash = game.finalStateHash;
    points = game.finalAgendaPoints;
    assert.equal(
      game.actions,
      proofs.length,
      "corp_linear_full:missing_proofs",
    );
    for (const p of proofs)
      assert.equal(
        p.stateAfter,
        game.actionSequence[p.index]?.stateHashAfter,
        "corp_linear_full:applied_hash",
      );
    if (proofs.length)
      assert.equal(
        finalHash,
        proofs.at(-1)!.stateAfter,
        "corp_linear_full:final_hash",
      );
    if (arm !== "A" && replay && termination !== "runtime_failure") {
      assert(batch, "corp_linear_full:missing_confirmed_batch");
      const source = batch.study.source;
      assert.equal(source.seed, start.seed);
      assert.equal(source.simulationRngSeed, start.simulationRngSeed);
      assert.equal(source.corpDeckHash, deckBindings.corp.snapshotHash);
      assert.equal(source.runnerDeckHash, deckBindings.runner.snapshotHash);
      assert.equal(source.formatId, start.rulesFormatId);
      assert.equal(source.maxActions, start.maxActions);
      assert.equal(source.agendaPointsToWin, start.agendaPointsToWin);
      assert.equal(source.corpDifficulty, start.corpDifficulty);
      assert.equal(source.runnerDifficulty, start.runnerDifficulty);
      const windows = new Map(batch.windows.map((w) => [w.index, w]));
      for (const [i, call] of calls) {
        const window = windows.get(i);
        const choice = window?.domain?.search.strategicChoice;
        const applied = proofs[i];
        assert(
          window && choice && applied && !choice.block && choice.values,
          "corp_linear_full:missing_offer_receipt",
        );
        assert.equal(choice.index, i, "corp_linear_full:unbound_index");
        assert.equal(
          choice.version,
          window.before.stateVersion,
          "corp_linear_full:unbound_version",
        );
        assert.equal(
          digest(choice.options),
          call.offerHash,
          "corp_linear_full:offer_order",
        );
        assert.deepEqual(
          choice.values,
          call.used,
          "corp_linear_full:score_receipt",
        );
        assert(
          Number.isSafeInteger(choice.selected) &&
            choice.selected >= 0 &&
            choice.selected < choice.options.length &&
            applied.side === "corp",
          "corp_linear_full:invalid_selected",
        );
        assert.equal(
          choice.bindings[choice.selected]?.action,
          applied.actionId,
          "corp_linear_full:unbound_action",
        );
        applied.call = { ...call, selected: choice.selected };
        calls.set(i, applied.call);
        diagnostic?.window?.(window);
      }
    }
    const scored = counts(calls.values());
    assert.equal(
      scored.linear +
        Object.values(scored.abstentions).reduce((a, b) => a + b, 0),
      arm === "L" ? scored.free : 0,
      "corp_linear_full:count_invariant",
    );
    winner = classified.winner;
  } catch (e) {
    const reason = e instanceof Error ? e.message : "";
    const known = /^[a-z][a-z0-9_.:-]{1,120}$/u.test(reason);
    const cause =
      e instanceof Error && e.cause && typeof e.cause === "object"
        ? e.cause
        : null;
    if (
      reason === "corp_position:invalid_run" &&
      cause &&
      "replay" in cause &&
      typeof cause.replay === "boolean"
    ) {
      replay = cause.replay;
      termination = replay ? "runtime_failure" : "replay_failure";
    } else {
      termination =
        reason.startsWith("corp_linear_full:") ||
        reason.startsWith("corp_strategy:") ||
        /^Expected values /u.test(reason)
          ? "evidence_failure"
          : "runtime_failure";
    }
    error = known ? reason : "exception";
    winner = null;
  }
  return {
    schema,
    arm,
    repetition,
    start,
    deckBindings,
    metrics: {
      termination,
      replay,
      error,
      winner,
      points,
      finalHash,
      actions: proofs.length,
      elapsedMs: Math.round(performance.now() - time),
      maxRssKiB: process.resourceUsage().maxRSS,
      commandSequenceSha256: digest(proofs.map((p) => p.command)),
      stateSequenceSha256: digest(
        proofs.map((p) => [p.stateBefore, p.stateAfter]),
      ),
      evidenceSha256: digest(proofs),
      ...counts(calls.values()),
    },
    proofs,
  };
}

type PrivateResult = ReturnType<typeof play>;
function validateLocalRecord(path: string) {
  const r = JSON.parse(readFileSync(path, "utf8")) as PrivateResult;
  assert(
    r.schema === schema && same(r.start, start),
    "corp_linear_full:wrong_start",
  );
  assert(
    ["A", "B", "L"].includes(r.arm) && [1, 2].includes(r.repetition),
    "corp_linear_full:wrong_arm",
  );
  assert.equal(
    r.proofs.length,
    r.metrics.actions,
    "corp_linear_full:record_size",
  );
  for (const [i, p] of r.proofs.entries())
    assert.equal(p.index, i, "corp_linear_full:record_index");
  assert.equal(
    digest(r.proofs),
    r.metrics.evidenceSha256,
    "corp_linear_full:record_hash",
  );
  return r;
}
function compare(paths: string[]) {
  assert(
    paths.length === 3 || paths.length === 6,
    "corp_linear_full:expected_three_or_six",
  );
  const records = paths.map(validateLocalRecord);
  assert(
    new Set(records.map((r) => [r.arm, r.repetition].join("/"))).size ===
      paths.length,
    "corp_linear_full:duplicate_arm",
  );
  assert(
    records.every((r) => same(r.deckBindings, records[0]!.deckBindings)),
    "corp_linear_full:deck_identity",
  );
  const get = (arm: Arm, repetition: Repetition) =>
    records.find((r) => r.arm === arm && r.repetition === repetition);
  type Round =
    | { repetition: Repetition; compared: false; reason: string }
    | ({ repetition: Repetition; compared: true } & ReturnType<
        typeof compareCommonPrefix
      >);
  const rounds = ([1, 2] as const).flatMap<Round>((n) => {
    const b = get("B", n),
      l = get("L", n),
      a = get("A", n);
    if (!b && !l && !a) return [];
    assert(a && b && l, "corp_linear_full:missing_round");
    const initial = [a, b, l]
      .map((x) => x.proofs[0]?.stateBefore)
      .filter(Boolean);
    assert(
      initial.every((x) => x === initial[0]),
      "corp_linear_full:initial_state",
    );
    // Invalid arms can still explain their own stopping reason, but do
    // not certify a cross-arm comparison without two confirmed traces.
    if (!validReplay(b) || !validReplay(l))
      return [{ repetition: n, compared: false, reason: "unconfirmed_arm" }];
    return [
      {
        repetition: n,
        compared: true,
        ...compareCommonPrefix(b.proofs, l.proofs),
      },
    ];
  });
  const repeats = (["A", "B", "L"] as const).flatMap((arm) => {
    const a = get(arm, 1),
      b = get(arm, 2);
    if (!a || !b) return [];
    const x = a.metrics,
      y = b.metrics;
    return [
      {
        arm,
        verifiedReplayBoth: validReplay(a) && validReplay(b),
        sameCommands: x.commandSequenceSha256 === y.commandSequenceSha256,
        sameStates: x.stateSequenceSha256 === y.stateSequenceSha256,
        sameEvidence: x.evidenceSha256 === y.evidenceSha256,
        sameExit:
          x.termination === y.termination &&
          x.winner === y.winner &&
          x.finalHash === y.finalHash &&
          same(x.points, y.points),
      },
    ];
  });
  return {
    schema,
    start,
    deckBindings: records[0]!.deckBindings,
    rounds,
    repeats,
    arms: records.map(({ arm, repetition, metrics }) => ({
      arm,
      repetition,
      ...metrics,
    })),
  };
}
function validReplay(r: PrivateResult) {
  return (
    r.metrics.replay === true &&
    (r.metrics.termination === "game_result" ||
      r.metrics.termination === "action_limit")
  );
}
function saveExclusive(path: string, value: unknown) {
  const fd = openSync(path, "wx", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(value) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}
function main() {
  const { values, positionals } = parseArgs({
    options: {
      arm: { type: "string" },
      repeat: { type: "string" },
      output: { type: "string" },
      compare: { type: "boolean" },
      spec: { type: "boolean" },
    },
    allowPositionals: true,
    strict: true,
  });
  if (values.spec && !values.arm && !values.compare && !positionals.length) {
    console.log(JSON.stringify({ schema, start }));
    return;
  }
  if (values.compare && !values.arm && !values.spec) {
    const report = compare(positionals);
    if (values.output) saveExclusive(values.output, report);
    else console.log(JSON.stringify(report));
    return;
  }
  if (
    !values.compare &&
    !values.spec &&
    (values.arm === "A" || values.arm === "B" || values.arm === "L") &&
    (values.repeat === "1" || values.repeat === "2") &&
    values.output &&
    !positionals.length
  ) {
    const arm = values.arm,
      rep = values.repeat === "1" ? 1 : 2;
    assert(!existsSync(values.output), "corp_linear_full:already_saved");
    saveExclusive(values.output + ".attempt", {
      schema,
      arm,
      repetition: rep,
      start,
    });
    const result = play(arm, rep);
    saveExclusive(values.output, result);
    console.log(
      JSON.stringify({ schema, arm, repetition: rep, ...result.metrics }),
    );
    if (!validReplay(result)) process.exitCode = 2;
    return;
  }
  throw Error(
    "corp_linear_full:usage: --spec | --arm A|B|L --repeat 1|2 --output PRIVATE_FILE | --compare [--output AGGREGATE_FILE] A B L [A2 B2 L2]",
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
