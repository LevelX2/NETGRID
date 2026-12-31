import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { hash } from "../corp-paired-decks.mts";
import { settings, type Start } from "../meister-c3/development.mts";
import {
  recordCommand,
  decisionControl,
} from "../lib/corp-decision-control.mts";
import {
  simulateAiGame,
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import { exportAiRuntimeCheckpoint } from "../../packages/ai/src/evaluation/decision-checkpoints/runtime-checkpoint";

export type Method = "reference" | "uniform" | "pre_stage_2";

// All callbacks observe a single native game. A prefix ends at the first
// different execution, including a change to its binding or plan memory.
export function play(
  start: Start,
  method: Method,
  details: boolean,
  limit: number,
  progress?: (step: number) => void,
) {
  const batches: CorpStrategyBatch[] = [];
  const commands: ReturnType<typeof recordCommand>[] = [];
  const memory: string[] = [],
    after: string[] = [],
    elapsed: number[] = [];
  const random: number[] = [];
  const saved: (Record<string, string> | undefined)[] = [];
  const started = performance.now();
  const config = { ...settings(start), maxActions: limit };
  const game = simulateAiGame({
    ...config,
    corpProfileId: "corp-maestro-v0.1-hard",
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: method },
    ...(details ? { corpDecisionDetails: true as const } : {}),
    corpStrategyCapture(b) {
      batches.push(b);
    },
    diagnosticDecisionTime(index, _side, ms) {
      elapsed[index] = ms;
    },
    testOnlyDecisionCheckpointCapture: {
      select: () => true,
      capture({ actionIndex, state, input, deckSnapshot }) {
        random[actionIndex] = state.randomCounter;
        memory[actionIndex] = hash(
          exportAiRuntimeCheckpoint(input, deckSnapshot.deckSnapshotId),
        );
      },
    },
    diagnosticAppliedActionCapture(c) {
      assert(
        c.actionIndex === commands.length &&
          c.input.legalActions.some(
            (a) => a.actionId === c.legalAction.actionId,
          ),
      );
      assert(
        assertAiInputIsSideSafe(c.input) &&
          !c.decision.fallbackUsed &&
          !c.decision.timeoutUsed,
      );
      const checkpoint = exportAiRuntimeCheckpoint(
        c.input,
        config.deckSnapshots[c.side].deckSnapshotId,
      );
      after.push(hash(checkpoint));
      if (c.side === "corp") {
        const { residentPlanPortfolio, ...other } = checkpoint;
        saved[c.actionIndex] = Object.fromEntries(
          Object.entries({ ...other, ...residentPlanPortfolio })
            .filter(([, value]) => value !== undefined)
            .map(([key, value]) => [key, hash(value)]),
        );
      }
      commands.push(recordCommand(c));
      if (commands.length % 50 === 0) progress?.(commands.length);
    },
  });
  assert.deepEqual(game.errors, []);
  assert.deepEqual(game.replayErrors, []);
  assert.equal(game.replayOk, true);
  assert.equal(game.actions, commands.length);
  assert.equal(game.matchId, start.id);
  assert.equal(batches.length, 1);
  assert.equal(commands.at(-1)?.stateHashAfter, game.finalStateHash);
  assert(
    game.terminationKind === "game_result" ||
      (game.terminationKind === "action_limit" &&
        game.actions === config.maxActions),
  );
  const batch = batches[0]!;
  const audit = decisionControl(batch, commands);
  const windows = batch.windows.map((w, j) => {
    const { index, kind } = w;
    const c = w.domain?.search.strategicChoice;
    const { executed, resolution, executor, root, need } = audit.windows[j]!;
    const reference = c?.bindings[c.reference];
    const line = w.observation?.lines.find(
      (l) => l.candidate === reference?.candidate,
    );
    const main = game.actionSequence[index]!;
    assert.equal(main.stateHashAfter, executed.stateHashAfter);
    assert(Number.isFinite(elapsed[index]));
    return {
      index,
      kind,
      turn: main.turnNumber,
      clicks: main.actionsRemainingBefore,
      elapsed: elapsed[index]!,
      action: executed.action,
      type: executed.type,
      resolution,
      executor,
      root,
      need,
      referenceLine: line,
      legal: main.legalActionCount,
      choice: c,
      ...(details
        ? {
            candidates: w.observation?.heads,
            lines: w.observation?.lines,
            search: w.observation?.search,
            previews: w.observation?.previews,
          }
        : {}),
    };
  });
  return {
    start,
    method,
    details,
    windows,
    journal: commands.map((cmd, i) => {
      assert(memory[i] && after[i] && Number.isInteger(random[i]));
      return {
        index: i,
        input: cmd.input,
        action: cmd.action,
        type: cmd.type,
        side: cmd.side,
        binding: cmd.binding,
        state: cmd.stateHashAfter,
        memory: memory[i]!,
        after: after[i]!,
        saved: saved[i],
        random: random[i]!,
        step: audit.steps[i]!,
      };
    }),
    result: {
      kind: game.terminationKind,
      winner: game.winner,
      reason: game.gameEndReason,
      actions: game.actions,
      hash: game.finalStateHash,
      replay: game.replayOk,
      points: game.finalAgendaPoints,
      ms: performance.now() - started,
    },
  };
}
export type Run = ReturnType<typeof play>;
export type Window = Run["windows"][number];
