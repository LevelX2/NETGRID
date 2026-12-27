import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { design, hash, prepare } from "../corp-paired-decks.mts";
import {
  decisionControl,
  recordCommand,
} from "../lib/corp-decision-control.mts";
import {
  simulateAiGame,
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";

// Fixed development deck pool, fresh paired seeds. No previous game is replayed here.
export const root = "docs/Berichte/Projekt-Meister/C3";
export function starts() {
  const decks = design().starts.filter((s) => s.phase === "training");
  return decks.slice(0, 80).map(({ corp, runner }, i) => {
    const id = "meister-c3-v1-" + String(i + 1).padStart(3, "0");
    return {
      id,
      corp,
      runner,
      seed: hash([id, "game"]),
      simulationRngSeed: hash([id, "ai"]),
      corpHash: prepare(corp).snapshot.deckHash,
      runnerHash: prepare(runner).snapshot.deckHash,
    };
  });
}
export type Start = ReturnType<typeof starts>[number];
export function settings(s: Start) {
  const corp = prepare(s.corp).snapshot,
    runner = prepare(s.runner).snapshot;
  assert.equal(corp.deckHash, s.corpHash);
  assert.equal(runner.deckHash, s.runnerHash);
  return {
    matchId: s.id,
    seed: s.seed,
    simulationRngSeed: s.simulationRngSeed,
    maxActions: 600,
    agendaPointsToWin: 7,
    rulesFormatId: "unlimited",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    deckSnapshots: { corp, runner },
    replayPolicy: "always",
  } as const;
}

export function screen(s: Start, trial = false) {
  const batches: CorpStrategyBatch[] = [],
    commands: ReturnType<typeof recordCommand>[] = [];
  const game = simulateAiGame({
    ...settings(s),
    corpOrderTrial: trial
      ? { ...maestroPlanCompetition, plannedHqDraw: true }
      : maestroPlanCompetition,
    corpStrategyCapture(b) {
      batches.push(b);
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
  assert.equal(game.replayOk, true);
  assert.deepEqual(game.errors, []);
  assert.equal(game.actions, commands.length);
  assert.equal(batches.length, 1);
  const batch = batches[0]!,
    audit = decisionControl(batch, commands);
  const changes = batch.windows.flatMap((w) => {
    const c = w.domain?.search.strategicChoice;
    if (c?.competition?.reason !== "change") return [];
    assert.equal(c.index, w.index);
    const option = (i: number) => {
      const o = c.options[i]!,
        row = c.competition!.rows!.find((p) => p.index === i)!;
      assert(row && o.outlook);
      return {
        first: o.forecast.steps[0]!.use,
        binding: c.bindings[i]!,
        row,
        end: o.outlook.after,
        path: o.outlook.steps,
        plan: o.forecast.steps,
        provider: o.provider,
      };
    };
    const previous = option(c.reference),
      picked = option(c.selected);
    assert.equal(picked.binding.action, commands[w.index]!.action);
    const { exposure: x, ...a } = previous.row.components,
      { exposure: y, ...b } = picked.row.components;
    const monetary =
      previous.first === "play_operation" && picked.first === "gain_credit";
    const match =
      monetary &&
      previous.end.free > picked.end.free &&
      y > x &&
      previous.row.attack.maximum === picked.row.attack.maximum &&
      previous.row.attack.terminal === picked.row.attack.terminal &&
      previous.end.attack?.rez === picked.end.attack?.rez &&
      Object.keys({ ...a, ...b }).every(
        (k) => a[k as keyof typeof a] === b[k as keyof typeof b],
      );
    return [{ index: c.index, monetary, match, previous, picked }];
  });
  return {
    start: s,
    result: {
      kind: game.terminationKind,
      winner: game.winner,
      points: game.finalAgendaPoints,
      actions: game.actions,
      final: game.finalStateHash,
      replay: game.replayOk,
    },
    windows: batch.windows.length,
    ...(trial
      ? {
          retained: batch.windows.flatMap((w) => {
            const c = w.domain?.search.strategicChoice;
            if (c?.competition?.reason !== "unconfirmed_hq_cover") return [];
            const bound = c.bindings[c.reference]!;
            assert.equal(c.selected, c.reference);
            assert.equal(c.index, w.index);
            assert.equal(commands[c.index]!.action, bound.action);
            assert.equal(commands[c.index]!.type, "play_operation");
            const receipt = audit.windows.find((x) => x.index === c.index)!;
            assert.equal(receipt.root, bound.root);
            assert.equal(receipt.resolution.kind, "plan");
            assert.equal(receipt.resolution.candidateId, bound.candidate);
            assert.equal(receipt.resolution.planId, bound.plan);
            return [
              {
                index: c.index,
                bound,
                reason: c.competition.reason,
                rows: c.competition.rows,
                leaders: c.competition.leaders,
              },
            ];
          }),
        }
      : {}),
    changes,
    audit,
  };
}

export const file = (s: Start) => root + "/screen/" + s.id + ".json";
export const save = (path: string, data: unknown) =>
  writeFileSync(path, JSON.stringify(data) + "\n", { flag: "wx" });
export const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
export function manifest() {
  const m = read(root + "/manifest.json");
  assert.deepEqual(m.starts, starts());
  return m.starts as Start[];
}
export function init() {
  const games = starts();
  for (const n of [32, 64, 80]) {
    const part = games.slice(0, n);
    const pairs = new Set(part.map((g) => g.corp + ":" + g.runner));
    assert.equal(pairs.size, 32);
    for (const key of ["corp", "runner"] as const) {
      const ids = new Set(part.map((g) => g[key]));
      assert.equal(ids.size, key === "corp" ? 8 : 4);
      for (const id of ids)
        assert.equal(part.filter((g) => g[key] === id).length, n / ids.size);
    }
  }
  mkdirSync(root + "/screen", { recursive: true });
  save(root + "/manifest.json", {
    revision: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    blocks: [32, 64, 80],
    target: 9,
    method:
      "first change by exposure per completed H game, no selection on winner",
    starts: games,
  });
}
