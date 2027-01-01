// Restore only pre-selected checkpoints from completed development games.
// This tool cannot allocate a fresh start or run an outcome comparison.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { hash } from "../corp-paired-decks.mts";
import { recordCommand } from "../lib/corp-decision-control.mts";
import { settings } from "../meister-c3/development.mts";
import { load, source } from "../meister-zwischen/design.mts";
import { read } from "../meister-zwischen/pair.mts";
import {
  simulateAiGame,
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
} from "../../packages/ai/src/simulation";
import { exportAiRuntimeCheckpoint } from "../../packages/ai/src/evaluation/decision-checkpoints/runtime-checkpoint";

const [folder, output, ...matches] = process.argv.slice(2);
assert(folder && output && matches.length);
const plan = load(folder);
assert(plan.phase === "count" && plan.pairs === 8 && plan.details);
const code = source();
assert.equal(code.files.length, 0, "use a clean production tree");
mkdirSync(output, { recursive: true });
for (const n of matches.map(Number)) {
  assert(Number.isInteger(n) && n >= 1 && n <= 8);
  const method = "reference";
  const { start, journal, windows } = read(folder, plan, n - 1, method);
  const active = windows.filter((w) => w.type !== "end_turn");
  const count = 16;
  assert(active.length >= count);
  const sample = Array.from(
    { length: count },
    (_, i) => active[Math.floor(((i + 0.5) * active.length) / count)]!,
  );
  const actionIndices = sample.map((w) => w.index);
  const maxActions = actionIndices.at(-1)! + 1;
  assert(maxActions < journal.length);
  const config = settings(start);
  const files: string[] = [];
  const result = simulateAiGame({
    ...config,
    maxActions,
    corpProfileId: "corp-maestro-v0.1-hard",
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: method },
    corpDecisionDetails: true,
    corpStrategyCapture() {},
    testOnlyDecisionCheckpointCapture: {
      actionIndices,
      capture({ actionIndex, state, input, deckSnapshot }) {
        const window = sample[files.length]!;
        assert(
          window.index === actionIndex &&
            window.choice &&
            input.side === "corp",
        );
        const saved = exportAiRuntimeCheckpoint(
          input,
          deckSnapshot.deckSnapshotId,
        );
        const execution = journal[actionIndex]!;
        assert.equal(hash(input), execution.input, "archived input");
        assert.equal(hash(saved), execution.memory, "archived memory");
        assert.equal(state.randomCounter, execution.random);
        assert(assertAiInputIsSideSafe(input));
        const position = {
          plan: plan.digest,
          base: code.base,
          method,
          state,
          input,
          saved,
          deckSnapshot,
          quoteDeck: config.deckSnapshots.corp,
          execution,
          actionIndex,
          choice: window.choice.bindings[window.choice.selected],
          turn: window.turn,
          kind: window.kind,
          clicks: window.clicks,
          legal: window.legal,
        };
        assert(position.choice);
        const name = n + "-" + files.length + ".json.gz";
        writeFileSync(join(output, name), gzipSync(JSON.stringify(position)), {
          flag: "wx",
        });
        files.push(name);
      },
    },
    diagnosticAppliedActionCapture(c) {
      const row = journal[c.actionIndex]!;
      assert.equal(
        hash(recordCommand(c)),
        row.step,
        "archived step " + c.actionIndex,
      );
      assert.equal(
        hash(
          exportAiRuntimeCheckpoint(
            c.input,
            config.deckSnapshots[c.side].deckSnapshotId,
          ),
        ),
        row.after,
        "archived memory after " + c.actionIndex,
      );
    },
  });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.replayErrors, []);
  assert(
    result.replayOk &&
      result.actions === maxActions &&
      result.terminationKind === "action_limit",
  );
  assert.equal(result.finalStateHash, journal[maxActions - 1]!.state);
  assert.equal(files.length, count);
  const record = {
    plan: plan.digest,
    base: code.base,
    match: start.id,
    active: active.length,
    actionIndices,
    files,
  };
  writeFileSync(join(output, n + ".json"), JSON.stringify(record), {
    flag: "wx",
  });
  console.log(n, start.id, maxActions, files.length, result.finalStateHash);
}
