import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { gunzipSync } from "node:zlib";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  explainCorpDecisions,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
} from "../packages/ai/src/simulation";
import { G2_REFERENCE, type G2Start } from "./corp-g2-native.mts";
import { prepare, maxActions, hash } from "./corp-paired-decks.mts";
import { renderCorpDecisions } from "./lib/corp-decision-markdown.mjs";
import { reviewHand } from "./lib/corp-hand-review.mts";
import type { AiSimulationAppliedActionCapture as Capture } from "../packages/ai/src/simulation/ai-simulation-config";

// Local, synthetic G2 starts only. Historical scores and winners play no
// part in either run. Standard uses no strategic evaluator in either run.
const args = process.argv.slice(2);
const handFlag = args.indexOf("--hand-at");
if (handFlag >= 0)
  assert(/^\d+$/.test(args[handFlag + 1] ?? ""), "corp_report:hand_index");
const handAt = handFlag < 0 ? undefined : Number(args.splice(handFlag, 2)[1]);
const standard = args.at(-1) === "--standard";
const fundedInstallations = args.at(-1) === "--funded-installations";
const fundingPurposes =
  fundedInstallations || args.at(-1) === "--funding-purposes";
if (standard || fundingPurposes) args.pop();
const [file, limit] = args;
assert(
  file && args.length <= 2,
  "usage: tsx scripts/corp-decision-report.mts <G2 start.json | B.gz> [actions] [--standard | --funding-purposes | --funded-installations] [--hand-at index]",
);
const bytes = readFileSync(file);
const source = JSON.parse(
  (file.endsWith(".gz") ? gunzipSync(bytes) : bytes).toString("utf8"),
);
const start: G2Start = source.start ?? source;
for (const key of [
  "id",
  "corp",
  "runner",
  "seed",
  "simulationRngSeed",
] as const)
  assert(
    typeof start[key] === "string" && start[key].length,
    "corp_report:invalid_start",
  );
const actions = limit === undefined ? maxActions : Number(limit);
assert(
  handAt === undefined ||
    (Number.isSafeInteger(handAt) && handAt >= 0 && handAt < actions),
  "corp_report:hand_index",
);
assert(
  Number.isSafeInteger(actions) && actions > 0 && actions <= maxActions,
  "corp_report:limit",
);
const deckSnapshots = {
  corp: prepare(start.corp).snapshot,
  runner: prepare(start.runner).snapshot,
};
if (source.deckHashes)
  for (const side of ["corp", "runner"] as const)
    assert.equal(
      deckSnapshots[side].deckHash,
      source.deckHashes[side],
      "corp_report:deck_changed",
    );
function run(
  explain: boolean,
  split: boolean,
  installations = false,
  focus?: number,
) {
  let initial: Capture["stateBefore"] | undefined;
  let capture: Capture | undefined;
  const batches: CorpStrategyBatch[] = [];
  const inputs: string[] = [];
  const commands: string[] = [];
  const experiment: CorpStrategyExperiment | undefined = standard
    ? explain
      ? { mode: "observe", explainDecisions: true }
      : undefined
    : {
        ...G2_REFERENCE,
        ...(split ? { fundingPurposes: true as const } : {}),
        ...(installations ? { fundedInstallations: true as const } : {}),
        ...(explain ? { explainDecisions: true as const } : {}),
        evaluate(input) {
          inputs.push(hash(input));
          return evaluateDeterministicCorpStrategy(input);
        },
      };
  const game = simulateAiGame({
    seed: start.seed,
    simulationRngSeed: start.simulationRngSeed,
    matchId: start.id,
    maxActions: actions,
    agendaPointsToWin: 7,
    rulesFormatId: "unlimited",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    deckSnapshots,
    corpStrategyCapture: (b) => batches.push(b),
    ...(experiment ? { corpStrategyExperiment: experiment } : {}),
    diagnosticAppliedActionCapture(d) {
      if (focus !== undefined) {
        if (d.actionIndex === 0) initial = d.stateBefore;
        if (d.actionIndex === focus) capture = d;
      }
      assert(
        assertAiInputIsSideSafe(d.input) &&
          !d.decision.fallbackUsed &&
          !d.decision.timeoutUsed,
        "corp_report:unsafe_decision",
      );
      assert(
        d.actionIndex === commands.length &&
          d.input.legalActions.some(
            (a) => a.actionId === d.legalAction.actionId,
          ),
        "corp_report:binding",
      );
      commands.push(
        hash([
          d.application.kind,
          d.application.command,
          d.legalAction.actionId,
        ]),
      );
    },
  });
  assert(
    game.replayOk && game.errors.length === 0 && batches.length === 1,
    "corp_report:unconfirmed",
  );
  const batch = batches[0]!;
  assert.equal(commands.length, game.actions, "corp_report:action_count");
  const control = hash([
    commands,
    game.actionSequence.map((s) => s.stateHashAfter),
    game.finalStateHash,
    inputs,
    batch.positionReviews,
    batch.study.agendaWindows,
    ...(standard
      ? []
      : [batch.windows.map((w) => w.domain?.search.strategicChoice)]),
  ]);
  return { control, game, batch, commands, initial, capture };
}
const baseline = run(false, fundingPurposes, fundedInstallations).control;
const { game, batch, control, commands, initial, capture } = run(
  true,
  fundingPurposes,
  fundedInstallations,
  handAt,
);
assert.equal(control, baseline, "corp_report:decision_drift");
const windows = explainCorpDecisions(batch);
function handReview() {
  const window = windows.find((w) => w.index === handAt);
  assert(window && initial && capture, "corp_report:missing_hand_window");
  return reviewHand(initial, capture, window);
}
if (standard)
  assert(
    windows.every((w) => !w.decision?.evaluated && !w.observation.scoring),
    "corp_report:unexpected_evaluation",
  );
for (const w of windows) {
  const d = w.decision;
  if (!d?.evaluated) continue;
  assert(
    d.options.every((o) => o.adjustment === 0) &&
      (!d.paths || d.paths.every((p) => p.adjustment === 0)),
    "corp_report:score_drift",
  );
  assert.equal(
    d.options[d.selected]!.binding.action,
    w.execution.action,
    "corp_report:execution_drift",
  );
}
// Compare the first differing decision too, never later indices. An
// identical Engine state can still have a different retained plan.
function fundingComparison() {
  const reference = run(true, fundedInstallations);
  const old = new Map(
    explainCorpDecisions(reference.batch).map((w) => [w.index, w]),
  );
  const count = Math.min(reference.game.actions, game.actions);
  let common = 0;
  while (
    common < count &&
    commands[common] === reference.commands[common] &&
    game.actionSequence[common]!.stateHashAfter ===
      reference.game.actionSequence[common]!.stateHashAfter
  )
    common++;
  const changedAction = common < count ? common : null;
  const rows = [];
  const expanded = [];
  let changedPlan: number | null = null;
  for (const w of windows) {
    if (w.index >= count || w.index > common) break;
    const b = old.get(w.index);
    assert(b && b.version === w.version, "corp_report:pair_binding");
    const before = b.execution.resolution;
    const after = w.execution.resolution;
    const samePlan =
      before.kind === after.kind &&
      (before.kind !== "plan" ||
        (after.kind === "plan" &&
          before.planId === after.planId &&
          before.candidateId === after.candidateId &&
          before.stepId === after.stepId));
    if (!samePlan && changedPlan === null) changedPlan = w.index;
    const d = w.decision;
    if (!d) continue;
    if (d.paths) {
      const additional = d.paths.filter((p) => p.additional);
      expanded.push({
        index: w.index,
        roots: d.options.length,
        extra: additional.length,
        retained: additional.filter((p) => p.retained).length,
        selected: additional.some((p) => p.selected),
        spread:
          Math.max(...d.paths.map((p) => p.value)) -
          Math.min(...d.paths.map((p) => p.value)),
      });
    }
    const credits = d.options.filter((o) => o.command === "gain_credit");
    const split = credits.filter((o) =>
      credits.some((p) => p !== o && p.binding.action === o.binding.action),
    );
    if (!split.length) continue;
    assert(
      new Set(split.map((o) => o.binding.action)).size === 1,
      "corp_report:multiple_credit_commands",
    );
    const paths = split.map((o) => {
      const best =
        d.paths?.find((p) => p.option === o.index && p.retained) ??
        w.observation.previews
          .filter((p) => p.option === o.index && p.preferred)
          .at(-1);
      if (!o.projected?.length) return null;
      assert.deepEqual(
        best?.path,
        o.projected.map((s) => s.type),
        "corp_report:credit_path",
      );
      return hash([o.projected, best!.followUps, o.stop, o.after]);
    });
    rows.push({
      index: w.index,
      previousOffers: b.decision?.options.length ?? 0,
      offers: d.options.length,
      creditOptions: split.length,
      evaluated: d.evaluated,
      sameProjection: paths.includes(null) ? null : new Set(paths).size === 1,
      creditOnly: split.every(
        (o) =>
          !!o.projected?.length &&
          o.projected.every((step) => step.type === "gain_credit"),
      ),
      limited: d.options.some((o) => o.limited),
      newlyEvaluated: !b.decision?.evaluated && d.evaluated,
      measurable: d.evaluated && !d.open.length,
      differentValues:
        d.evaluated &&
        !d.open.length &&
        new Set(split.map((o) => o.value)).size > 1,
      samePlan,
      sameCommand: commands[w.index] === reference.commands[w.index],
    });
  }
  return {
    referenceControl: reference.control,
    ...(fundedInstallations ? { expanded } : {}),
    referenceActions: reference.game.actions,
    common,
    changedAction,
    changedPlan,
    rows,
  };
}
const comparison = fundingPurposes ? fundingComparison() : undefined;
// Compare the historical state hashes only after the current runs have
// finished. The first deviation ends the shared historical prefix.
function archiveComparison() {
  if (!Array.isArray(source.actions)) return;
  const compared = Math.min(game.actions, source.actions.length);
  for (let i = 0; i < compared; i++) {
    const old = source.actions[i];
    const current = game.actionSequence[i]!;
    assert(
      old.index === i && typeof old.after === "string",
      "corp_report:archive_binding",
    );
    if (old.after !== current.stateHashAfter)
      return {
        equalActions: i,
        firstDifference: {
          index: i,
          side: current.side,
          type: current.actionType,
        },
      };
  }
  return { equalActions: compared, firstDifference: null };
}
const version = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
  windowsHide: true,
}).trim();
const report = {
  schema: "corp-private-comparison-v1",
  standard,
  ...(handAt === undefined ? {} : { hand: handReview() }),
  start: start.id,
  version,
  actions: game.actions,
  control,
  finalHash: game.finalStateHash,
  termination: game.terminationKind,
  archive: archiveComparison(),
  ...(comparison ? { comparison } : {}),
  windows,
};
const markdown = renderCorpDecisions(report);
const parent = resolve("docs/Berichte");
mkdirSync(parent, { recursive: true });
const output = mkdtempSync(
  join(
    parent,
    standard
      ? "Corp-Standardwahl-"
      : fundedInstallations
        ? "Corp-Einbaufolgen-"
        : fundingPurposes
          ? "Corp-Geldauftraege-"
          : "Corp-Planvergleich-",
  ),
);
writeFileSync(join(output, "Entscheidungen.json"), JSON.stringify(report), {
  flag: "wx",
});
writeFileSync(join(output, "Bericht.md"), markdown, { flag: "wx" });
console.log(output);
