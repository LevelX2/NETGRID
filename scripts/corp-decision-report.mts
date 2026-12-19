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
} from "../packages/ai/src/simulation";
import { G2_REFERENCE, type G2Start } from "./corp-g2-native.mts";
import { prepare, maxActions, hash } from "./corp-paired-decks.mts";
import { renderCorpDecisions } from "./lib/corp-decision-markdown.mjs";

// Local, synthetic G2 starts only. Historical scores and winners play no
// part in either run. The ordinary G2 recording is the control.
const [file, limit] = process.argv.slice(2);
assert(
  file,
  "usage: tsx scripts/corp-decision-report.mts <G2 start.json | B.gz> [actions]",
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
function run(explain: boolean) {
  const batches: CorpStrategyBatch[] = [];
  const inputs: string[] = [];
  const commands: string[] = [];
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
    corpStrategyExperiment: {
      ...G2_REFERENCE,
      ...(explain ? { explainDecisions: true as const } : {}),
      evaluate(input) {
        inputs.push(hash(input));
        return evaluateDeterministicCorpStrategy(input);
      },
    },
    diagnosticAppliedActionCapture(d) {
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
    batch.windows.map((w) => w.domain?.search.strategicChoice),
  ]);
  return { control, game, batch };
}
const baseline = run(false).control;
const { game, batch, control } = run(true);
assert.equal(control, baseline, "corp_report:decision_drift");
const windows = explainCorpDecisions(batch);
for (const w of windows) {
  const d = w.decision;
  if (!d?.evaluated) continue;
  assert(
    d.options.every((o) => o.adjustment === 0),
    "corp_report:score_drift",
  );
  assert.equal(
    d.options[d.selected]!.binding.action,
    w.execution.action,
    "corp_report:execution_drift",
  );
}
// Compare the historical state hashes only after both current runs have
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
  start: start.id,
  version,
  actions: game.actions,
  control,
  finalHash: game.finalStateHash,
  termination: game.terminationKind,
  archive: archiveComparison(),
  windows,
};
const markdown = renderCorpDecisions(report);
const parent = resolve("docs/Berichte");
mkdirSync(parent, { recursive: true });
const output = mkdtempSync(join(parent, "Corp-Planvergleich-"));
writeFileSync(join(output, "Entscheidungen.json"), JSON.stringify(report), {
  flag: "wx",
});
writeFileSync(join(output, "Bericht.md"), markdown, { flag: "wx" });
console.log(output);
