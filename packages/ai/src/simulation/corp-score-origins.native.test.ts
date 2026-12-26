import { expect, it } from "vitest";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";

function fastAdvance(maestro: boolean) {
  const seed = "meister-observation-fast-20261226-01";
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    seed,
    matchId: "meister-dev-A0-2",
    simulationRngSeed: seed + "-rng",
    replayPolicy: "always",
    maxActions: 35,
    agendaPointsToWin: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_universal_fast_advance"),
      runner: standardSnapshot("standard_runner_bit_denial_lock"),
    },
    corpDecisionDetails: true,
    corpStrategyCapture: (batch) => batches.push(batch),
    ...(maestro ? { corpOrderTrial: maestroPlanCompetition } : {}),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(batches).toHaveLength(1);
  return batches[0]!;
}

it.each([false, true])(
  "preserves two origins of one install through the actual reduction (Maestro %s)",
  (maestro) => {
    const batch = fastAdvance(maestro);
    const windows = explainCorpDecisions(batch);
    const install = windows.find((w) => w.index === 28)!;
    const rows = install.proposals.filter(
      (p) =>
        p.binding.actionId === install.execution.action &&
        p.stage === "score_discovery",
    );
    expect(rows.map((p) => p.scoreOrigin)).toEqual([1, 3]);
    const [regular, closeout] = rows.map((p) => install.score[p.scoreOrigin!]!);
    expect(regular).toMatchObject({
      project: closeout!.project,
      fort: "r1",
      agenda: closeout!.agenda,
      feasible: false,
      disposition: "corp_score_protection_required",
      scoreCredits: 3,
      advanceClicks: 3,
      selection: { cut: "same_project", via: [3] },
    });
    expect(closeout).toMatchObject({
      feasible: true,
      closeout: true,
      sameTurn: { clicks: 2, credits: 10 },
      selection: { cut: null, via: [3] },
    });
    expect(install.score.map((p) => p.selection.via)).toEqual([
      [],
      [3],
      [],
      [3],
    ]);
    const domain = batch.windows.find((w) => w.index === 28)!.domain!;
    expect(domain.reconciled[regular!.selection.reconciled!]).toMatchObject({
      project: closeout!.project,
      actions: [install.execution.action],
      sameTurn: closeout!.sameTurn,
    });
    expect(
      windows.find((w) => w.index === 29)!.score.map((p) => p.selection.via),
    ).toEqual([[2], [2], [2]]);
    expect(
      windows.find((w) => w.index === 31)!.score.map((p) => p.selection.via),
    ).toEqual([[0], [0], [0]]);
  },
);
