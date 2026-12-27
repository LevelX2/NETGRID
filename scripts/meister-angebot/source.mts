import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  simulateAiGame,
  explainCorpDecisions,
  maestroPlanCompetition,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import {
  decisionControl,
  compareDecisionControls,
  recordCommand,
} from "../lib/corp-decision-control.mts";
import { checkProcedures } from "../lib/corp-decision-series.mts";
import { hash, prepare } from "../corp-paired-decks.mts";
import {
  settings,
  starts,
  read,
  file,
  save,
} from "../meister-c3/development.mts";
export const folder = "docs/Berichte/Projekt-Meister/Angebot";
export const series = ["1", "2", "3", "4", "5", "6", "7", "8"];
export const controls = ["38", "fast", "ivory"];
export function config(id: string) {
  if ([...series, "38"].includes(id))
    return settings(starts()[Number(id) - 1]!);
  assert(id === "fast" || id === "ivory");
  const fast = id === "fast",
    seed = "meister-observation-" + id + "-20261226-01";
  return {
    matchId: "meister-dev-A0-" + (fast ? "2" : "1"),
    seed,
    simulationRngSeed: seed + "-rng",
    maxActions: fast ? 62 : 238,
    agendaPointsToWin: 7,
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    rulesFormatId: "unlimited",
    replayPolicy: "always",
    deckSnapshots: {
      corp: prepare(
        fast
          ? "standard_corp_universal_fast_advance"
          : "standard_corp_ivory_bastion",
      ).snapshot,
      runner: prepare(
        fast ? "standard_runner_bit_denial_lock" : "standard_runner_rd_express",
      ).snapshot,
    },
  } as const;
}

export function run(
  id: string,
  details: boolean,
  maestro = true,
  earlierAgenda = false,
) {
  assert(!earlierAgenda || maestro);
  const configForGame = config(id);
  const commands: ReturnType<typeof recordCommand>[] = [];
  const frames: CorpStrategyBatch[] = [];
  const competition = earlierAgenda
    ? { ...maestroPlanCompetition, earlierAgenda: true as const }
    : maestroPlanCompetition;
  const game = simulateAiGame({
    ...configForGame,
    ...(maestro ? { corpOrderTrial: competition } : {}),
    ...(details ? { corpDecisionDetails: true } : {}),
    corpStrategyCapture(b) {
      frames.push(b);
    },
    diagnosticAppliedActionCapture(d) {
      assert(
        assertAiInputIsSideSafe(d.input) &&
          !d.decision.fallbackUsed &&
          !d.decision.timeoutUsed,
      );
      assert.equal(d.actionIndex, commands.length);
      assert(
        d.input.legalActions.some((a) => a.actionId === d.legalAction.actionId),
      );
      commands.push(recordCommand(d));
    },
  });
  assert.deepEqual(game.errors, []);
  assert.equal(game.replayOk, true);
  assert.equal(game.actions, commands.length);
  assert.equal(frames.length, 1);
  const batch = frames[0]!,
    audit = decisionControl(batch, commands);
  const windows = details ? explainCorpDecisions(batch) : [];
  if (details) {
    checkProcedures(!maestro, windows, audit);
    assert.equal(windows.length, audit.windows.length);
    for (const [i, w] of windows.entries()) {
      const c = audit.windows[i]!,
        e = c.executed;
      assert(
        w.index === c.index &&
          w.index === e.index &&
          w.version === e.version &&
          e.action === w.execution.action &&
          w.execution.command === e.type &&
          w.execution.hash === e.stateHashAfter &&
          hash(e) === audit.steps[e.index],
      );
      assert.deepEqual(c.resolution, w.execution.resolution);
    }
  }
  return {
    id,
    maestro,
    config: hash(configForGame),
    ...(earlierAgenda ? { competition } : {}),
    audit,
    windows,
    actions: game.actions,
    termination: game.terminationKind,
    replay: game.replayOk,
    winner: game.winner,
    final: game.finalStateHash,
  };
}

export function capture(id: string) {
  const revision = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const data = run(id, true);
  if (id === "fast" || id === "ivory") {
    const base = run(id, false);
    compareDecisionControls(base.audit, data.audit);
    assert.equal(base.final, data.final);
  } else {
    const s = starts()[Number(id) - 1]!,
      base = read(file(s));
    assert.deepEqual(base.start, s);
    assert.equal(base.result.replay, true);
    assert.equal(base.result.final, data.final);
    assert.equal(data.termination, "game_result");
    compareDecisionControls(base.audit, JSON.parse(JSON.stringify(data.audit)));
  }
  mkdirSync(folder, { recursive: true });
  save(folder + "/" + id + ".json", { revision, digest: hash(data), data });
  console.log(
    id,
    data.termination,
    data.actions,
    data.windows.length,
    data.replay,
  );
}
export function load(id: string) {
  const { data, digest, revision } = read(folder + "/" + id + ".json");
  assert.equal(data.id, id);
  assert.equal(data.config, hash(config(id)));
  assert.equal(digest, hash(data));
  assert.equal(data.replay, true);
  return {
    revision: revision as string,
    digest: digest as string,
    data: data as ReturnType<typeof run>,
  };
}
