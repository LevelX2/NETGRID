import assert from "node:assert/strict";
import { hash } from "../corp-paired-decks.mts";
import {
  decisionControl,
  recordCommand,
} from "../lib/corp-decision-control.mts";
import { settings, type Start } from "../meister-c3/development.mts";
import {
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture as Applied } from "../../packages/ai/src/simulation/ai-simulation-config";
import { currentRunBypassesIce } from "../../packages/ai/src/run-analysis/current-run-bypass";

export function responseFacts(
  input: Applied["input"],
  decision: Applied["decision"],
  source: string,
) {
  const run = input.playerView.run;
  return {
    bypass:
      !!run?.bypassFirstIceRemaining || currentRunBypassesIce(run, source),
    rejected: decision.decisionDebug?.whyNot,
  };
}

// Keep only Corp-visible decision facts. Payment and passage come from
// the private engine journal, never from a hypothetical attack path.
function frame(c: Applied) {
  const { stateBefore: before, stateAfter: after, legalAction: action } = c;
  const cmd = recordCommand(c);
  assert(before.turnSerial !== undefined);
  const run = before.run;
  const approach =
    run?.phase === "approach_ice" && run.position?.kind === "ice"
      ? before.corp.servers.find((s) => s.id === run.position!.serverId)?.ice[
          run.position.iceIndex
        ]
      : undefined;
  const view = c.side === "corp" ? c.input.playerView : undefined;
  const ice =
    approach && view
      ? view.servers
          .flatMap((s) => s.ice)
          .find((i) => i.instanceId === approach)
      : undefined;
  const receipt = cmd.cost.rez;
  const source = action.type === "rez_ice" ? action.source : undefined;
  const activated =
    source &&
    !before.cardInstances[source]?.rezzed &&
    after.cardInstances[source]?.rezzed === true;
  return {
    cmd,
    turn: before.turnSerial,
    run: run?.runId,
    server: run?.position?.serverId ?? run?.attackedServerId,
    approach,
    active: approach
      ? before.cardInstances[approach]?.rezzed === true
      : undefined,
    source: action.source,
    // Basic rez actions may carry only the journal cost. A pending
    // payment must never be treated as an immediate debit.
    payment:
      receipt?.status === "paid"
        ? {
            origin: receipt.origin,
            credits: receipt.credits,
            hosted: receipt.hosted,
          }
        : activated && !receipt
          ? {
              origin: action.actionId,
              credits: cmd.cost.journal.credits,
              hosted: 0,
            }
          : undefined,
    access:
      !!run &&
      !!(
        action.type === "access_card" ||
        before.run?.accessedCardId ||
        (run.runId === after.run?.runId && after.run.accessedCardId)
      ),
    ended: !!run && after.run?.runId !== run.runId,
    corp: before.corp.credits,
    runner: before.runner.credits,
    ...(view && {
      rig: view.opponent.rig?.map((x) => [
        x.instanceId,
        x.definitionId,
        x.rezzed,
      ]),
      points: [view.own.agendaPoints, view.opponent.agendaPoints],
      board: view.servers.map((s) => ({
        id: s.id,
        ice: s.ice.map((x) => ({
          id: x.instanceId,
          active: !!x.rezzed,
          card: x.definitionId,
        })),
      })),
    }),
    ...(approach &&
      view && {
        ...responseFacts(c.input, c.decision, approach),
        legal: c.input.legalActions.map((a) => ({
          id: a.actionId,
          type: a.type,
          source: a.source,
          credits: a.costs.reduce((sum, item) => sum + (item.credits ?? 0), 0),
        })),
        printed: ice?.rezCost,
        reason: c.decision.reasonCode,
        evidence: c.decision.evidence,
      }),
  };
}

export function observe(
  start: Start,
  limit = 600,
  progress?: (n: number) => void,
) {
  const frames: ReturnType<typeof frame>[] = [];
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...settings(start),
    maxActions: limit,
    corpProfileId: "corp-maestro-v0.1-hard",
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "reference" },
    corpDecisionDetails: true,
    corpStrategyCapture: (b) => {
      batches.push(b);
    },
    diagnosticAppliedActionCapture(c) {
      assert(
        c.actionIndex === frames.length &&
          c.input.legalActions.some(
            (a) => a.actionId === c.legalAction.actionId,
          ),
      );
      assert(
        assertAiInputIsSideSafe(c.input) &&
          !c.decision.fallbackUsed &&
          !c.decision.timeoutUsed,
      );
      frames.push(frame(c));
      if (frames.length % 50 === 0) progress?.(frames.length);
    },
  });
  assert.deepEqual(game.errors, []);
  assert.deepEqual(game.replayErrors, []);
  assert(
    game.replayOk &&
      game.matchId === start.id &&
      game.actions === frames.length,
  );
  assert(
    game.terminationKind === "game_result" ||
      (game.terminationKind === "action_limit" && frames.length === limit),
  );
  assert.equal(batches.length, 1);
  const batch = batches[0]!;
  decisionControl(
    batch,
    frames.map((f) => f.cmd),
  );
  assert.equal(frames.at(-1)?.cmd.stateHashAfter, game.finalStateHash);
  const decisions = batch.windows.map((w) => {
    const c = w.domain?.search.strategicChoice;
    const at = frames[w.index]!;
    const index = c?.selected;
    const o = c && c.options[c.selected]?.outlook;
    const row = c?.competition?.rows?.find((r) => r.index === index);
    const bound = !!c && c.bindings[c.selected]?.action === at.cmd.action;
    return {
      index: w.index,
      turn: at.turn,
      type: at.cmd.type,
      bound,
      stop: o?.stop,
      steps: o?.steps,
      cash: o?.after.cash,
      budget: o?.after.attack?.rez,
      runner: row?.runEconomy?.startingCredits,
      scenarios: row?.runEconomy?.rezScenarios,
    };
  });
  return {
    start,
    frames,
    decisions,
    termination: game.terminationKind,
    final: game.finalStateHash,
    replay: game.replayOk,
    journal: hash(frames.map((f) => f.cmd)),
  };
}

export type Observation = ReturnType<typeof observe>;
