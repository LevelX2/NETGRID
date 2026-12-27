import { buildEngineDeck } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it, vi } from "vitest";
import {
  apply,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { protectedScoreWindowBeforeStaging } from "../plans/corp-score-install-timing";
import * as support from "../plans/corp-score-support-comparison";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { maestroDecisionOptions } from "../runtime/maestro";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { deck } from "./corp-strategy-choice.test-support";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { deckSnapshotForSimulation } from "./simulation-config-helpers";

const corp = deck("standard_corp_rent_to_own_war_engine");
const cheap = deck("standard_corp_cheap_bag_tricks");
const runner = deck("standard_runner_ice_destruction_runner");

function opening(snapshot: typeof corp, credits: number, hand: number[]) {
  const opening = createGameAfterSetup({
    matchId: "defense-comparison",
    seed: "defense-7125",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  const state = apply(
    opening,
    offered(opening, "corp", (a) => a.type === "mandatory_draw"),
  );
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits);
  for (const id of hand) board.withCorpCardInHq(id);
  state.corp.clicks = 2;
  return { state, board };
}

function alternatives(points: boolean) {
  const { state, board } = opening(corp, 15, [434, 491, 406, 408, 456, 521]);
  board
    .withRunnerCredits(3)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 480)
    .withRezzedCorpIceOnServer("r1", 455)
    .withCorpRemoteRoot("r1", 525, 0, { faceup: true, rezzed: true })
    .withCorpIceOnServer("r2", 490)
    .withCorpIceOnServer("rd", 466)
    .withRunnerProgramInstalled(251)
    .withRunnerResourceInstalled(377)
    .withRunnerResourceInstalled(373)
    .withRunnerResourceInstalled(385);
  state.runner.memoryUsed = 1;
  // The fixture builder addresses the first copy. Take additional physical
  // copies from R&D so the occupied slots and their prices stay distinct.
  function take(id: number) {
    const index = state.corp.rd.findIndex(
      (c) => state.cardInstances[c]?.definitionId === id,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    return state.corp.rd.splice(index, 1)[0]!;
  }
  for (const [serverId, id, rezzed] of [
    ["rd", 449, true],
    ["hq", 449, false],
    ["r1", 490, true],
  ] as const) {
    const ice = take(id);
    state.corp.servers.find((s) => s.id === serverId)!.ice.unshift(ice);
    Object.assign(state.cardInstances[ice]!, {
      zone: { side: "corp", zone: "serverIce", serverId },
      rezzed,
      faceup: rezzed,
    });
  }
  if (points)
    for (const id of [415, 420]) {
      const agenda = take(id);
      state.runner.scoreArea.push(agenda);
      Object.assign(state.cardInstances[agenda]!, {
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
    }
  return state;
}

function inspect(
  state: GameState,
  snapshot: typeof corp,
  player: "Oldboy" | "H",
) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  releaseAiMatchRuntime(state.matchId);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v0.9-hard",
    actionNumber: state.stateVersion,
    ownDeckSnapshot: deckSnapshotForSimulation(
      buildEngineDeck(snapshot),
      undefined,
      snapshot,
    ),
  });
  const options = simulationEngineRuntimeOptions(state, "corp");
  const quote = createMaestroQuote(state, input, snapshot);
  const mode =
    player === "H"
      ? maestroDecisionOptions(input, quote, (corpAgendaProbe) =>
          chooseAiAction(input, {
            ...options,
            persistTacticalPlanMemory: false,
            corpAgendaProbe,
          }),
        )
      : undefined;
  const context = quote({ kind: "context" });
  if (context.kind !== "context") throw Error("missing strategy context");
  const probe: CorpAgendaProbe = { strategy: {} };
  try {
    const decision = chooseAiAction(input, {
      ...options,
      ...mode,
      corpAgendaProbe: probe,
      ...(player === "Oldboy" ? { corpStrategyRequest: context.value } : {}),
    });
    const action = offered(
      state,
      "corp",
      (a) => a.actionId === decision.actionId,
    );
    expect(decision.fallbackUsed).toBeFalsy();
    expect(decision.timeoutUsed).toBeFalsy();
    expect(probe.resolution).toMatchObject({
      kind: "plan",
      actionId: action.actionId,
    });
    assertReplay(state, apply(state, action));
    return { input, action, probe, search: probe.strategy!.search! };
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
}

it.each(["Oldboy", "H"] as const)(
  "keeps three payable preparations bound through the %s strategy comparison",
  (player) => {
    const windows = vi.spyOn(support, "compareCorpScoreSupport");
    try {
      const { input, probe, search } = inspect(
        alternatives(true),
        corp,
        player,
      );
      const ice = input.legalActions.filter(
        (a) =>
          a.type === "install_card" &&
          a.payload?.placement === "ice" &&
          a.payload.serverId === "r2",
      );
      expect(
        ice.map((a) => a.payload?.postInstallRezQuoteFinalCredits).sort(),
      ).toEqual([0, 2, 3]);
      const ids = ice.map((a) => a.actionId).sort();
      const band = probe.strategy!.band!;
      expect([...band.actions].sort()).toEqual(ids);
      const project = probe.projects!.find((p) => p.project === band.project)!;
      const paths = [project.protection!, ...project.protectionAlternatives!];
      expect(paths.map((p) => p.actionId).sort()).toEqual(ids);
      for (const path of paths) {
        expect(path).toMatchObject({
          bound: true,
          affordable: true,
          dominated: false,
          needId: band.need,
        });
        expect(search.heads).toContainEqual(
          expect.objectContaining({
            module: "corp.defend_servers",
            rootKey: band.project,
            actionId: path.actionId,
            need: band.need,
            searched: true,
          }),
        );
        expect(search.strategicChoice?.bindings).toContainEqual(
          expect.objectContaining({
            action: path.actionId,
            site: "r2",
            need: band.need,
          }),
        );
      }
      const war = input.playerView.own.gripOrHq.find(
        (c) => c.definitionId === 408,
      )!;
      const action = input.legalActions.find(
        (a) => a.source === war.instanceId && a.payload?.serverId === "r1",
      )!;
      // Inspect the admitted project, using exactly the normalized input of that
      // comparison. The preview and execution may have separate input objects.
      const comparison = windows.mock.calls.find(
        ([, heads, , , source]) =>
          source.playerView.stateVersion === input.playerView.stateVersion &&
          heads.some((h) => h.currentBinding.actionId === action.actionId),
      );
      expect(comparison).toBeDefined();
      const projectR1 = comparison![5].find(
        (p) =>
          p.agendaInstanceId === war.instanceId &&
          p.serverId === "r1" &&
          p.feasible,
      )!;
      expect(projectR1).toBeDefined();
      const before = (installCredits: number) =>
        protectedScoreWindowBeforeStaging(
          comparison![4],
          projectR1,
          action.actionId,
          { installCredits, installClicks: 1 },
        );
      expect(before(1)).toMatchObject({
        floor: 12,
        required: 15,
        afterInstall: 14,
        shortfall: 1,
      });
      expect(before(0)).toBeUndefined();
    } finally {
      windows.mockRestore();
    }
  },
);

it("prices multiple agenda recipients in the completed H forecast", () => {
  const { search } = inspect(alternatives(false), corp, "H");
  const comparison = search.strategicChoice!.competition!;
  expect(comparison.rows?.map((r) => r.schedule?.floor)).toEqual(
    expect.arrayContaining([0, 12]),
  );
});

it.each(["Oldboy", "H"] as const)(
  "separates local readiness from two consecutive central rezzes for %s",
  (player) => {
    for (const credits of [4, 5]) {
      const { state } = opening(cheap, credits, [411, 473, 491]);
      const first = offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.payload?.serverId === "hq" &&
          state.cardInstances[a.source!]?.definitionId === 473,
      );
      const second = apply(state, first);
      const { probe, search, action } = inspect(second, cheap, player);
      expect(action.payload?.serverId).toBe("rd");
      const gap = 5 - credits;
      expect(probe.strategy!.defense).toContainEqual(
        expect.objectContaining({
          actionId: action.actionId,
          fort: "rd",
          funded: true,
          rezCredits: 3,
          centralPair: {
            fort: "hq",
            ice: first.source,
            credits: 2,
            target: 5,
            gap,
            stateVersion: second.stateVersion,
          },
        }),
      );
      expect(search.strategicChoice!.options).toContainEqual(
        expect.objectContaining({
          defense: expect.objectContaining({
            centralPair: { reserved: 2, target: 5, gap },
          }),
          forecast: expect.objectContaining({
            reserve: { requiredCredits: gap ? 2 : 5, requiredClicks: 0 },
          }),
        }),
      );
    }
  },
);
