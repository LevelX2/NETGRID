import { expect, it } from "vitest";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { explainIceInstallation } from "./corp-ice-installation";

function ivory(maestro: boolean) {
  const seed = "meister-observation-ivory-20261226-01";
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    seed,
    matchId: "meister-dev-A0-1",
    simulationRngSeed: seed + "-rng",
    replayPolicy: "always",
    maxActions: maestro ? 80 : 172,
    agendaPointsToWin: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_ivory_bastion"),
      runner: standardSnapshot("standard_runner_rd_express"),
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

function checkDraw(batch: CorpStrategyBatch) {
  const opening = batch.windows.find((w) => w.index === 3)!;
  const applied = batch.study.agendaWindows.find((w) => w.actionIndex === 3)!;
  const { iceInstall: saved, ...without } = applied;
  const receipt = saved!;
  const read = (iceInstall: typeof receipt) =>
    explainIceInstallation(opening, { ...without, iceInstall });
  expect(read(receipt)).toMatchObject({
    recommendation: { card: "Data Wall 2.0", site: "hq" },
    command: {
      card: "Data Wall 2.0",
      site: "rd",
      cost: { credits: 0, clicks: 1 },
    },
    draw: { action: applied.actionId, target: "rd", version: 3 },
    installed: "rd",
  });
  expect(() => explainIceInstallation(opening, without)).toThrow("ice_receipt");
  expect(() => read({ ...receipt, source: "other" })).toThrow("ice_receipt");
  expect(() => read({ ...receipt, installed: "hq" })).toThrow("ice_location");
  // A command alone cannot certify the card's presence on the board.
  expect(read({ ...receipt, installed: null })?.installed).toBeNull();
  const draw = receipt.draw!;
  for (const swap of [
    null,
    { ...draw, target: "hq" },
    { ...draw, action: opening.comparison!.winner.actionId },
    { ...draw, version: 2 },
    { ...draw, step: "other" },
  ])
    expect(() => read({ ...receipt, draw: swap })).toThrow("ice_draw");
  const frame = structuredClone(opening);
  frame.domain!.resources.steps.find((s) => s.actionId === draw.action)!.fort =
    "hq";
  expect(() => explainIceInstallation(frame, applied)).toThrow("ice_target");
}

it.each([false, true])(
  "separates the actual ICE placement from both a recommendation and an earlier rejection (Maestro %s)",
  (maestro) => {
    const batch = ivory(maestro);
    checkDraw(batch);
    const windows = explainCorpDecisions(batch);
    const prep = windows.find((w) => w.index === (maestro ? 78 : 170))!;
    const ice = prep.defense!.installation!;
    expect(prep.execution.selection).toBe("direct");
    expect(ice.command).toMatchObject({
      action: prep.execution.action,
      site: "hq",
      card: maestro ? "Wall of Static" : "Rock Is Strong",
      cost: { credits: 2, clicks: 1 },
    });
    expect(ice.recommendation).toEqual(ice.command);
    expect(ice.installed).toBe("hq");
    expect(ice.draw).toBeNull();
    const rows = prep.proposals.filter(
      (p) =>
        p.purpose.module === "corp.defend_servers" &&
        p.binding.actionId === ice.command.action,
    );
    expect(rows.map((p) => [p.stage, p.outcome, p.reason])).toEqual([
      [
        "central_scan",
        "removed",
        "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability",
      ],
      ["defense_service", "retained", "generic"],
    ]);
    if (!maestro) {
      expect(
        windows.find((w) => w.index === 25)!.defense!.installation,
      ).toMatchObject({
        command: { site: "new_remote", card: "Data Wall" },
        installed: "r1",
      });
      const frame = batch.windows.find((w) => w.index === 25)!;
      const applied = batch.study.agendaWindows.find(
        (w) => w.actionIndex === 25,
      )!;
      expect(() =>
        explainIceInstallation(frame, {
          ...applied,
          iceInstall: { ...applied.iceInstall!, installed: "r2" },
        }),
      ).toThrow("ice_location");
    }
  },
  120_000,
);
