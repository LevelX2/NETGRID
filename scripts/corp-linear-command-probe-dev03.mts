import assert from "node:assert/strict";
import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { hashState, legalActionsFor } from "../packages/engine/src/index";
import {
  assertAiInputIsSideSafe,
  simulateAiGame,
  type CorpStrategyBatch,
  type CorpStrategicInput,
} from "../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture } from "../packages/ai/src/simulation/ai-simulation-config";
import { G2_REFERENCE } from "./corp-g2-native.mts";
import { prepare } from "./corp-paired-decks.mts";
import { classifyFullExit } from "./lib/corp-linear-full-exit.mts";
import {
  scoreLinearWindow,
  type LinearActionProof,
  type LinearCallProof,
} from "./lib/corp-linear-full-evaluation.mts";
import {
  cases,
  digest,
  pairedResult,
  schema,
  setup,
  slots,
  type Case,
  type Slot,
  type Target,
  type RecordSlot,
} from "./lib/corp-linear-command-probe.mts";

const prefixLimit = (c: Case) => cases[c].index + 1;
function writeExclusive(path: string, value: unknown) {
  const fd = openSync(path, "wx", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(value) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function evidence(d: AiSimulationAppliedActionCapture): LinearActionProof {
  assert(assertAiInputIsSideSafe(d.input), "corp_command_probe:side_safety");
  assert(
    !d.decision.fallbackUsed && !d.decision.timeoutUsed,
    "corp_command_probe:fallback_or_timeout",
  );
  assert.equal(d.input.actionNumber, d.actionIndex);
  assert.equal(d.input.playerView.stateVersion, d.stateBefore.stateVersion);
  assert.equal(d.legalAction.expiresAtStateVersion, d.stateBefore.stateVersion);
  assert.equal(d.input.side, d.side);
  assert.equal(d.legalAction.side, d.side);
  const a = d.input.legalActions.filter(
    (a) => a.actionId === d.legalAction.actionId,
  );
  assert.equal(a.length, 1, "corp_command_probe:legal_binding");
  assert.deepEqual(a[0], d.legalAction);
  const s = d.stateBefore,
    t = d.stateAfter;
  return {
    index: d.actionIndex,
    side: d.side,
    type: d.legalAction.type,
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
type Diagnostic = {
  run: string;
  observe: (confirmed: {
    record: RecordSlot;
    input: CorpStrategicInput;
    window: CorpStrategyBatch["windows"][number];
  }) => void;
};

export function runCommandProbe(
  caseId: Case,
  slot: Slot,
  output: string,
  diagnostic?: Diagnostic,
) {
  const c = cases[caseId],
    maxActions = prefixLimit(caseId);
  const [corp, runner] = [prepare(c.corp), prepare(c.runner)];
  const seed = c.seed,
    simulationRngSeed = seed + ":sim-rng";
  const deckHashes = [corp.snapshot.deckHash, runner.snapshot.deckHash];
  const binding = {
    ...c,
    seed,
    simulationRngSeed,
    matchId: setup.matchId,
    maxActions,
    deckHashes,
  };
  assert(!existsSync(output), "corp_command_probe:already_saved");
  writeExclusive(output + ".attempt", {
    schema,
    caseId,
    slot,
    binding,
    ...(diagnostic ? { diagnostic: diagnostic.run } : {}),
  });
  const proofs: LinearActionProof[] = [];
  let evaluationInput: CorpStrategicInput | undefined;
  let batch: CorpStrategyBatch | undefined,
    call: LinearCallProof | undefined,
    targetCapture: AiSimulationAppliedActionCapture | undefined;
  const game = simulateAiGame({
    replayPolicy: "always",
    ...setup,
    seed,
    simulationRngSeed,
    maxActions,
    deckSnapshots: { corp: corp.snapshot, runner: runner.snapshot },
    corpStrategyCapture(x) {
      assert(!batch);
      batch = x;
    },
    corpStrategyExperiment: {
      ...G2_REFERENCE,
      ...(diagnostic ? { explainDecisions: true as const } : {}),
      evaluate(input: CorpStrategicInput) {
        // G2's protected-continuation contract does not allow actionIndex.
        // Control the entire prefix identically, then make the single
        // predeclared eligible comparison with the requested evaluator.
        const index = proofs.length;
        assert(index <= c.index, "corp_command_probe:comparison_index");
        if (index !== c.index) return scoreLinearWindow(input, false).used;
        assert(!call, "corp_command_probe:duplicate_call");
        if (diagnostic) evaluationInput = input;
        const score = scoreLinearWindow(input, slot.startsWith("L"));
        call = {
          ...score,
          inputHash: digest(input),
          offerHash: digest(input.alternatives),
        };
        return score.used;
      },
    },
    diagnosticAppliedActionCapture(d) {
      assert.equal(d.actionIndex, proofs.length);
      assert.equal(d.seed, seed);
      assert.equal(d.stateBefore.matchId, setup.matchId);
      assert.equal(d.stateAfter.matchId, setup.matchId);
      const p = evidence(d);
      if (proofs.length) assert.equal(p.stateBefore, proofs.at(-1)!.stateAfter);
      proofs.push(p);
      if (d.actionIndex === c.index) targetCapture = d;
    },
  });
  const exit = classifyFullExit(game);
  assert(
    exit.replay && exit.termination === "action_limit",
    "corp_command_probe:non_replay_or_cutoff:" + exit.termination,
  );
  assert.equal(game.actions, maxActions, "corp_command_probe:action_count");
  assert.equal(proofs.length, maxActions, "corp_command_probe:proof_count");
  for (const p of proofs)
    assert.equal(p.stateAfter, game.actionSequence[p.index]?.stateHashAfter);
  const proof = proofs.at(-1)!;
  assert.equal(game.finalStateHash, proof.stateAfter);
  assert(
    batch && targetCapture,
    "corp_command_probe:missing_native_observation",
  );
  const source = batch.study.source;
  assert.equal(source.seed, seed);
  assert.equal(source.simulationRngSeed, simulationRngSeed);
  assert.equal(source.corpDeckHash, deckHashes[0]);
  assert.equal(source.runnerDeckHash, deckHashes[1]);
  assert.equal(source.maxActions, maxActions);
  assert.equal(source.agendaPointsToWin, setup.agendaPointsToWin);
  assert.equal(source.formatId, setup.rulesFormatId);
  assert.equal(source.corpDifficulty, setup.corpDifficulty);
  assert.equal(source.runnerDifficulty, setup.runnerDifficulty);
  const a = targetCapture;
  assert.equal(a.side, "corp", "corp_command_probe:target_side");
  const window = batch.windows.find((w) => w.index === c.index);
  assert(window, "corp_command_probe:missing_window");
  const choice = window.domain?.search.strategicChoice;
  if (call) {
    assert(
      choice && !choice.block && choice.values,
      "corp_command_probe:free_receipt",
    );
    assert.equal(choice.index, c.index);
    assert.equal(choice.version, window.before.stateVersion);
    assert.equal(choice.version, a.stateBefore.stateVersion);
    assert.equal(
      digest(choice.options),
      call.offerHash,
      "corp_command_probe:ordered_offer_digest",
    );
    assert.deepEqual(choice.values, call.used);
    assert(
      Number.isSafeInteger(choice.selected) &&
        choice.selected >= 0 &&
        choice.selected < choice.bindings.length,
    );
    assert.equal(
      choice.bindings[choice.selected]?.action,
      a.legalAction.actionId,
      "corp_command_probe:selected_applied",
    );
    proof.call = { ...call, selected: choice.selected };
  } else assert(!choice?.values, "corp_command_probe:missing_evaluation");

  const chosen = choice?.bindings[choice.selected];
  const revisions = (batch.positionReviews ?? []).filter(
    (r) => r.origin === c.index,
  );
  const successorOffers = legalActionsFor(
    a.stateAfter,
    a.stateAfter.activeSide,
  );
  const target: Target = {
    beforeVersion: a.stateBefore.stateVersion,
    afterVersion: a.stateAfter.stateVersion,
    beforeHash: proof.stateBefore,
    afterHash: proof.stateAfter,
    type: proof.type,
    afterLegalTypes: [...new Set(successorOffers.map((x) => x.type))].sort(),
    followed: revisions.map((r) =>
      [r.goal, r.type, r.reason, r.matched ? "matched" : "not_matched"].join(
        ":",
      ),
    ),
    offers:
      choice?.options.map((o, i) => ({
        index: i,
        role: o.role,
        provider: o.provider,
        type: o.forecast.steps[0]?.use ?? o.investment,
        stop: o.outlook?.stop ?? null,
        limited: o.outlook?.limited ?? null,
      })) ?? [],
    commandCount: new Set(choice?.bindings.map((b) => b.action)).size,
    block: choice?.block ?? (choice ? null : "no_strategic_choice"),
    plannerSelection: choice?.selected ?? null,
    receiptBinding: chosen ? digest(chosen) : null,
  };
  const record: RecordSlot = {
    schema,
    caseId,
    slot,
    binding,
    replay: true,
    endHash: game.finalStateHash,
    target,
    proofs,
    proofHash: digest(proofs),
  };
  writeExclusive(output, record);
  if (diagnostic) {
    assert(evaluationInput, "corp_command_probe:diagnostic_input_missing");
    diagnostic.observe({ record, input: evaluationInput, window });
  }
  console.log(
    JSON.stringify({
      schema,
      caseId,
      slot,
      actions: game.actions,
      replay: true,
      finalHash: game.finalStateHash,
      evaluated: Boolean(call),
      block: target.block,
      offers: target.offers.length,
      linearReason: call?.reason ?? null,
    }),
  );
}

if (import.meta.main) {
  const [mode, first, second, third, ...rest] = process.argv.slice(2);
  if (mode === "--spec" && first === undefined)
    console.log(JSON.stringify({ schema, cases, setup, slots }));
  else if (
    mode === "--slot" &&
    first &&
    Object.hasOwn(cases, first) &&
    slots.includes(second as Slot) &&
    third &&
    !rest.length
  )
    runCommandProbe(first as Case, second as Slot, third);
  else if (
    (mode === "--compare" || mode === "--assert-observed") &&
    first &&
    second &&
    third &&
    rest.length === 2
  ) {
    const result = pairedResult(
      [second, third, ...rest].map(
        (path) => JSON.parse(readFileSync(path, "utf8")) as RecordSlot,
      ),
    );
    writeExclusive(first, { schema, ...result });
    console.log(JSON.stringify(result));
    if (mode === "--assert-observed") {
      // Baselines locked after the predeclared experiment. These assertions are
      // post-replay and must never feed the evaluator or choose an offer.
      const expected = {
        RTO: "unmeasurable",
        ESCROW: "same_leaders",
        "KEIN-AGENDA": "different_command",
      } as const;
      assert.equal(
        result.outcome,
        expected[result.caseId],
        "corp_command_probe:outcome_regression",
      );
      if (result.caseId === "KEIN-AGENDA") {
        assert(
          result.commandChanged &&
            result.B.type === "install_card" &&
            result.L.type === "activated_card_ability",
          "corp_command_probe:expected_native_switch",
        );
      }
    }
  } else
    throw Error(
      "corp_command_probe:usage --spec | --slot CASE SLOT PRIVATE_FILE | --compare|--assert-observed AGGREGATE B1 L1 B2 L2",
    );
}
