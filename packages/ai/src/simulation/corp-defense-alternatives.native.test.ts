import { buildEngineDeck } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it, vi } from "vitest";
import {
  apply,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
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

const openings = new Map<typeof corp, GameState>();
function afterDraw(snapshot: typeof corp) {
  const opening = createGameAfterSetup({
    matchId: "defense-comparison",
    seed: "defense-7125",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  return apply(
    opening,
    offered(opening, "corp", (a) => a.type === "mandatory_draw"),
  );
}

function opening(snapshot: typeof corp, credits: number, hand: number[]) {
  const template = openings.get(snapshot) ?? afterDraw(snapshot);
  openings.set(snapshot, template);
  const state = structuredClone(template);
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits);
  for (const id of hand) board.withCorpCardInHq(id);
  state.corp.clicks = 2;
  return { state, board };
}

// The fixture builder addresses the first copy. Take additional physical
// copies from R&D so the occupied slots and their prices stay distinct.
function takeFromRd(state: GameState, id: number) {
  const index = state.corp.rd.findIndex(
    (c) => state.cardInstances[c]?.definitionId === id,
  );
  expect(index).toBeGreaterThanOrEqual(0);
  return state.corp.rd.splice(index, 1)[0]!;
}

function alternatives(points: boolean) {
  // Only the protection comparison needs three different ICE offers. Keep
  // both agenda recipients and the income alternative for the floor check.
  const hand = points ? [434, 491, 406, 408, 456, 521] : [491, 406, 408, 521];
  const { state, board } = opening(corp, 15, hand);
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
  for (const [serverId, id, rezzed] of [
    ["rd", 449, true],
    ["hq", 449, false],
    ["r1", 490, true],
  ] as const) {
    const ice = takeFromRd(state, id);
    state.corp.servers.find((s) => s.id === serverId)!.ice.unshift(ice);
    Object.assign(state.cardInstances[ice]!, {
      zone: { side: "corp", zone: "serverIce", serverId },
      rezzed,
      faceup: rezzed,
    });
  }
  if (points)
    for (const id of [415, 420]) {
      const agenda = takeFromRd(state, id);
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

function expectProtectionOffers(
  { input, probe, search }: ReturnType<typeof inspect>,
  site: string,
  prices: number[],
) {
  const ice = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === site,
  );
  expect(
    ice.map((a) => a.payload?.postInstallRezQuoteFinalCredits).sort(),
  ).toEqual(prices);
  const ids = ice.map((a) => a.actionId).sort();
  const band = probe.strategy!.band!;
  expect([...band.actions].sort()).toEqual(ids);
  for (const actionId of ids) {
    const binding = search.strategicChoice?.bindings.find(
      (b) => b.action === actionId && b.site === site && b.need === band.need,
    );
    expect(binding).toBeDefined();
    expect(search.heads).toContainEqual(
      expect.objectContaining({
        candidate: binding!.candidate,
        module: "corp.defend_servers",
        rootKey: band.project,
        actionId,
        need: band.need,
        searched: true,
      }),
    );
  }
  return { ids, band };
}

it.each(["Oldboy", "H"] as const)(
  "keeps equally priced wall and code gate distinct for %s",
  (player) => {
    const { state, board } = opening(cheap, 6, [411, 473, 450]);
    board
      .withRezzedCorpIceOnServer("hq", 464)
      .withRezzedCorpIceOnServer("rd", 491);
    expectProtectionOffers(inspect(state, cheap, player), "new_remote", [2, 2]);
  },
);

it.each(["Oldboy", "H"] as const)(
  "keeps three payable preparations bound through the %s strategy comparison",
  (player) => {
    const windows = vi.spyOn(support, "compareCorpScoreSupport");
    try {
      const result = inspect(alternatives(true), corp, player);
      const { input, probe } = result;
      const { ids, band } = expectProtectionOffers(result, "r2", [0, 2, 3]);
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
      }
      const war = input.playerView.own.gripOrHq.find(
        (c) => c.definitionId === 408,
      )!;
      const action = input.legalActions.find(
        (a) => a.source === war.instanceId && a.payload?.serverId === "r1",
      )!;
      // A rezzed asset still needs a fresh assessment of its departure effects.
      expect(action.corpScoreDevelopmentQuote).toMatchObject({
        complete: false,
        reason: "unsupported_installation",
      });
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

it.each(["Oldboy", "H"] as const)(
  "preserves a dormant asset for %s only when another equally protected site is available",
  (player) => {
    for (const other of [true, false]) {
      const { state, board } = opening(cheap, 7, [432]);
      state.turnSerial = 6;
      state.corp.clicks = 3;
      board
        .withRezzedCorpIceOnServer("hq", 449)
        .withRezzedCorpIceOnServer("rd", 491)
        .withCorpIceOnServer("r1", 456)
        .withCorpRemoteRoot("r1", 552);
      const oldRoot = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
      if (other) {
        board.ensureServer("r2");
        const second = takeFromRd(state, 456);
        state.corp.servers.find((s) => s.id === "r2")!.ice.push(second);
        Object.assign(state.cardInstances[second]!, {
          zone: { side: "corp", zone: "serverIce", serverId: "r2" },
          faceup: false,
          rezzed: false,
        });
      }
      beginCorpDevelopmentTurn(state);
      const { input, action, probe } = inspect(state, cheap, player);
      const target = other ? "r2" : "r1";
      expect(probe.strategy!.sites).toMatchObject({ target, policy: "lease" });
      expect(action).toMatchObject({
        type: "install_card",
        source: state.corp.hq[0],
        payload: { placement: "root", serverId: target },
      });
      // Both quotes must match execution, including the unselected replacement.
      for (const serverId of other ? ["r1", "r2"] : ["r1"]) {
        const head = input.legalActions.find(
          (a) =>
            a.type === "install_card" &&
            a.source === action.source &&
            a.payload?.serverId === serverId,
        )!;
        expect(head.payload?.rootReplacement).toBe(
          serverId === "r1" ? "asset_to_agenda" : undefined,
        );
        let after = apply(state, head);
        for (let i = 0; i < 2; i++)
          after = apply(
            after,
            offered(
              after,
              "corp",
              (a) => a.type === "advance_card" && a.source === head.source,
            ),
          );
        expect(
          after.corp.servers.find((s) => s.id === "r1")!.root.includes(oldRoot),
        ).toBe(serverId !== "r1");
        expect(head.corpScoreDevelopmentQuote).toMatchObject({
          complete: true,
          serverId,
          after: {
            clicks: after.corp.clicks,
            liquidCredits: after.corp.credits,
            advancement: after.cardInstances[head.source]!.advancementCounters,
          },
          outcome: { kind: "conditional_next_corp_turn" },
        });
        expect(validateGameState(after).ok).toBe(true);
        assertReplay(state, after);
      }
    }
  },
);

it.each(["Oldboy", "H"] as const)(
  "reuses an already funded fort for %s before drawing a payload and permits building when unfunded",
  (player) => {
    for (const active of [true, false]) {
      const { state, board } = opening(corp, 4, [456]);
      state.turnSerial = 6;
      state.corp.clicks = 1;
      board
        .withRezzedCorpIceOnServer("hq", 449)
        .withRezzedCorpIceOnServer("rd", 491);
      if (active) board.withRezzedCorpIceOnServer("r1", 490);
      else board.withCorpIceOnServer("r1", 490);
      beginCorpDevelopmentTurn(state);
      const { action, probe } = inspect(state, corp, player);
      expect(probe.strategy!.sites).toMatchObject(
        active
          ? { target: "r1", policy: "reuse", need: null }
          : {
              target: "new_remote",
              policy: "new",
              capability: "improve_remote_protection_path",
            },
      );
      expect(action).toMatchObject(
        active
          ? { type: "gain_credit" }
          : {
              type: "install_card",
              payload: { placement: "ice", serverId: "new_remote" },
            },
      );
    }
  },
);

it.each(["Oldboy", "H"] as const)(
  "binds the lease to the executable protected site regardless of the server id for %s",
  (player) => {
    for (const target of ["r1", "r2"] as const) {
      const { state, board } = opening(corp, 5, [415, 434]);
      state.turnSerial = 6;
      board
        .withRezzedCorpIceOnServer("hq", 449)
        .withRezzedCorpIceOnServer("rd", 491)
        .withCorpIceOnServer(target === "r1" ? "r2" : "r1", 490)
        .withRezzedCorpIceOnServer(target, 456);
      beginCorpDevelopmentTurn(state);
      const { action, probe } = inspect(state, corp, player);
      expect(probe.strategy!.sites).toMatchObject({
        target,
        policy: "lease",
        need: null,
      });
      expect(action).toMatchObject({
        type: "install_card",
        source: state.corp.hq[0],
        payload: { placement: "root", serverId: target },
      });
    }
  },
);
