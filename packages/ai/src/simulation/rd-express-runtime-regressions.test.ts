import { planInstanceIdForProposal } from "../plans/plan-instance";
import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import profilesData from "../../../../data/decks/deck-format-profiles-0.8.json";
import profilesData130 from "../../../../data/decks/deck-format-profiles-1.3.0.json";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  buildEngineDeck,
  CLASSIC_FORMAT_PROFILES,
  createDeckSnapshot,
  type DeckFormatProfile,
  type DeckValidationContext,
  type EditableDeck,
} from "@netgrid/decks";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";

import { simulateAiGame } from "../simulation";

const RUNNER_DECK_ID = "standard_runner_rd_express";

describe("R&D Express selfplay runtime regressions", () => {
  it("pays a current program installation from the renewing pool before liquid credits", () => {
    // Freeze the funding precondition. A changing 200-action selfplay line
    // does not guarantee that the Installer precedes Blink.
    const runner = standardSnapshot("standard_runner_blink_pressure_rig");
    const corp = standardSnapshot("standard_corp_original_speed_v10");
    let state = createGameAfterSetup({
      seed: "renewing-installer-coverage",
      runnerDeck: buildEngineDeck(runner),
      corpDeck: buildEngineDeck(corp),
    });
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runnerTurnRunHistory = { current: [], previous: null };
    RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerCredits(5)
      .withRunnerClicks(4)
      .withRunnerCardInGrip(287)
      .withRunnerCardInGrip(219);
    const installPool = getLegalActions(state, "runner").find(
      (action) => action.type === "install_card" && state.cardInstances[action.source]?.definitionId === 287,
    )!;
    const installedPool = applyAction(state, {
      matchId: state.matchId, side: "runner", actionId: installPool.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!installedPool.ok) throw new Error(installedPool.error.message);
    state = installedPool.state;
    const installer = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 287 && c.zone.zone === "rig",
    )!;
    expect(installer.counters?.bit).toBe(2);
    const initial = structuredClone(state);
    resetResidentPlanPortfolioMemory();
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: { ...runner, side: "runner" },
    });
    input.legalActions = input.legalActions.filter(
      (a) => a.type === "install_card" && state.cardInstances[a.source]!.definitionId === 219 && !a.payload?.runnerProgramTrashBeforeInstall,
    );
    expect(input.legalActions.some(a => Number(a.payload?.runnerInstallPaymentHostedCredits) === 2)).toBe(true);
    const selected = chooseAiAction(input);
    const action = input.legalActions.find(a => a.actionId === selected.actionId)!;
    expect(action.payload?.runnerInstallPaymentHostedCredits).toBe(2);
    expect(action.type).toBe("install_card");
    expect(state.cardInstances[action.source]!.definitionId).toBe(219);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    const printedInstallCost = input.playerView.own.gripOrHq.find(c => c.instanceId === action.source)!.installCost!;
    expect(result.state.runner.credits).toBe(initial.runner.credits - printedInstallCost + 2);
    expect(
      result.state.cardInstances[installer.instanceId]!.counters?.bit ?? 0,
    ).toBe(0);
    expect(result.state.runner.rig.programs).toContain(action.source);
    expect(
      replayEvents(
        initial,
        result.state.eventLog.slice(initial.eventLog.length),
      ).actualFinalStateHash,
    ).toBe(hashState(result.state));
  });

  it.each([
    {
      label:
        "keeps a restricted run's exact target and access purpose through Vacuum Link",
      runnerDeckId: "standard_runner_blink_pressure_rig",
      corpDeckId: "standard_corp_original_speed_v10",
      seed: "meta-402-round-2-008",
      maxActions: 75,
    },
    {
      label:
        "releases the superseded coverage requester when a targeted bypass becomes executable",
      runnerDeckId: "standard_runner_blink_pressure_rig",
      corpDeckId: "standard_corp_original_speed_v10",
      seed: "meta-402-round-2-024",
      maxActions: 305,
    },
    {
      label:
        "keeps an event-started run bound through the Vacuum Link rewind choice",
      runnerDeckId: "standard_runner_blink_pressure_rig",
      corpDeckId: "standard_corp_original_speed_v10",
      seed: "meta-402-round-1-035",
      maxActions: 15,
    },
    {
      label: "keeps the opening Cheap Bag match plan-covered",
      corpDeckId: "standard_corp_cheap_bag_tricks",
      seed: "rd-express-corp-panel-01",
      maxActions: 18,
    },
    {
      label: "keeps late Jack 'n' Joe states plan-covered",
      corpDeckId: "standard_corp_chrome_rush_bureau",
      seed: "rd-express-corp-panel-04",
      maxActions: 100,
    },
    {
      label:
        "does not publish an executable-now priority claim with a resource gap",
      corpDeckId: "standard_corp_cheap_bag_tricks",
      seed: "rd-express-corp-panel-10",
      maxActions: 42,
    },
    {
      label: "preserves the Corp optional mandatory-draw choice origin",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-01",
      maxActions: 114,
    },
    {
      label: "preserves the Runner access choice origin",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-03",
      maxActions: 120,
    },
    {
      label: "keeps the consumed HQ-hold continuation identity exact",
      corpDeckId: "standard_classic_corp_remote_lab_deflection_2026_07_01",
      seed: "rd-express-corp-panel-06",
      maxActions: 145,
    },
    {
      label: "keeps Vacuum Link bound to the selected run continuation",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-07",
      maxActions: 65,
    },
    {
      label:
        "keeps Vacuum Link bound across approach, rez, and subroutine events",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-03",
      maxActions: 100,
    },
    {
      label:
        "keeps Vacuum Link bound when the run plan starts the run directly",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-08",
      maxActions: 205,
    },
    {
      label: "resolves Dr. Dreff through the active HQ defense plan",
      corpDeckId: "standard_corp_code_rot_bitte_eintreten_2026_07_16",
      seed: "rd-express-corp-panel-04",
      maxActions: 95,
    },
    {
      label: "plays exact tag cleanup while tags are active",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-08",
      maxActions: 45,
    },
    {
      label: "rotates a full hand with a functionally dead card",
      corpDeckId: "standard_corp_chrome_rush_bureau",
      seed: "rd-express-corp-panel-09",
      maxActions: 90,
    },
    {
      label:
        "ends an empty-Stack turn only after all voluntary routes are rejected",
      corpDeckId: "standard_corp_code_rot_bitte_eintreten_2026_07_16",
      seed: "rd-express-corp-panel-09",
      maxActions: 235,
    },
    {
      label: "keeps the late Superserum Runner turn plan-covered",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-10",
      maxActions: 367,
    },
    {
      label: "keeps the late CODE ROT Runner turn plan-covered",
      corpDeckId: "standard_corp_code_rot_bitte_eintreten_2026_07_16",
      seed: "rd-express-corp-panel-03",
      maxActions: 169,
    },
    {
      label:
        "keeps Vapor Ops score conversion out of terminal action dispositions",
      corpDeckId: "standard_corp_chrome_rush_bureau",
      runnerDeckId: "standard_runner_rd_express",
      seed: "agenda-legal:standard_corp_chrome_rush_bureau:standard_runner_rd_express:1",
      maxActions: 105,
    },
    {
      label: "resolves the active run plan's Trace Base-Link payload",
      corpDeckId: "standard_corp_code_rot_bitte_eintreten_2026_07_16",
      runnerDeckId: "standard_runner_skivviss_mill_pressure",
      seed: "agenda-legal:standard_corp_code_rot_bitte_eintreten_2026_07_16:standard_runner_skivviss_mill_pressure:1",
      maxActions: 71,
    },
    {
      label: "chooses the cheapest Engine-priced Dr. Dreff HQ ICE",
      corpDeckId: "standard_corp_mph465dv",
      runnerDeckId: "standard_classic_runner_prep_economy_pressure_2026_07_01",
      seed: "agenda-legal:standard_corp_mph465dv:standard_classic_runner_prep_economy_pressure_2026_07_01:1",
      maxActions: 213,
    },
    {
      label:
        "continues Encryption Breakthrough through the resident score parent",
      corpDeckId: "standard_corp_mph465dv",
      runnerDeckId: "standard_runner_skivviss_mill_pressure",
      seed: "agenda-legal:standard_corp_mph465dv:standard_runner_skivviss_mill_pressure:1",
      maxActions: 99,
    },
    {
      label:
        "continues Ice Transmutation through the resident score parent against Classic Runner",
      corpDeckId: "standard_corp_siren_fortress",
      runnerDeckId: "standard_classic_runner_prep_economy_pressure_2026_07_01",
      seed: "agenda-legal:standard_corp_siren_fortress:standard_classic_runner_prep_economy_pressure_2026_07_01:2",
      maxActions: 524,
    },
    {
      label:
        "continues Ice Transmutation through the resident score parent against Skivviss",
      corpDeckId: "standard_corp_siren_fortress",
      runnerDeckId: "standard_runner_skivviss_mill_pressure",
      seed: "agenda-legal:standard_corp_siren_fortress:standard_runner_skivviss_mill_pressure:2",
      maxActions: 226,
    },
    {
      label:
        "rejects unnecessary Executive Boot Camp run credits before an already funded rez",
      corpDeckId: "standard_corp_syds_ice_pfandhaus_2026_07_09",
      runnerDeckId: "standard_runner_skivviss_mill_pressure",
      seed: "agenda-legal:standard_corp_syds_ice_pfandhaus_2026_07_09:standard_runner_skivviss_mill_pressure:2",
      maxActions: 85,
    },
  ])(
    "$label",
    ({ label, runnerDeckId, corpDeckId, seed, maxActions }) => {
      const captures: AiSimulationDecisionCheckpointCapture[] = [];
      const summary = simulateStandardGame({
        ...(runnerDeckId ? { runnerDeckId } : {}),
        corpDeckId,
        seed,
        maxActions,
        captures,
      });

      expect(
        summary.errors,
        JSON.stringify(
          captures
            .filter((capture) => {
              const failureVersions = new Set(
                (summary.runtimeFailures ?? []).map(
                  (failure) => failure.stateVersion,
                ),
              );
              return (
                capture.state.stateVersion >= maxActions - 2 ||
                failureVersions.has(capture.state.stateVersion)
              );
            })
            .map(captureDiagnostic),
          undefined,
          2,
        ),
      ).toEqual([]);
      expect(summary.runtimeFailures).toEqual([]);
      expect(summary.metrics.illegalActions).toBe(0);
      expect(summary.replayOk).toBe(true);
    },
    // Functional replay/ownership coverage, not a 120-second performance SLA.
    // The longest 524-action case takes about 231 s in the parallel shard gate.
    360_000,
  );

  it("keeps Vacuum Link bound across consecutive Runner continuation windows", () => {
    const summary = simulateStandardGame({
      corpDeckId: "standard_corp_mp1ddh7c",
      seed: "meta-339-final-019",
      maxActions: 110,
    });

    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(summary.replayOk).toBe(true);
  }, 120_000);

  it("keeps damage-taxed draw funding out of the selected economy route", () => {
    const summary = simulateStandardGame({
      corpDeckId: "standard_corp_mp1ddh7c",
      seed: "meta-339-final-032",
      maxActions: 100,
    });

    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(summary.replayOk).toBe(true);
  }, 120_000);

  it("keeps the next R&D multiaccess target current after declining trash", () => {
    // Freeze the access preconditions, not a numeric turn in a changing game.
    // The Engine creates the breach; the live AI retains one resident run
    // owner through both accesses and the intervening decline.
    const runner = standardSnapshot(RUNNER_DECK_ID);
    const corp = standardSnapshot("standard_corp_original_speed_v10");
    let state = createGameAfterSetup({
      seed: "rd-decline-continuation-fixture",
      runnerDeck: buildEngineDeck(runner),
      corpDeck: buildEngineDeck(corp),
    });
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    state.runner.credits = 0;
    const hardware = Object.values(state.cardInstances).find(
      (card) => card.definitionId === 351,
    )!;
    state.runner.grip = state.runner.grip.filter(
      (id) => id !== hardware.instanceId,
    );
    state.runner.stack = state.runner.stack.filter(
      (id) => id !== hardware.instanceId,
    );
    state.runner.rig.hardware.push(hardware.instanceId);
    Object.assign(hardware, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
    const asset = Object.values(state.cardInstances).find(
      (card) => card.definitionId === 532,
    )!;
    state.corp.hq = state.corp.hq.filter((id) => id !== asset.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== asset.instanceId);
    state.corp.rd.unshift(asset.instanceId);
    Object.assign(asset, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
    const initial = structuredClone(state);
    const apply = (action: LegalAction) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: action.side,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    };
    apply(
      getLegalActions(state, "runner").find(
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      )!,
    );
    expect(state.run?.breach?.queue).toHaveLength(2);
    const runId = state.run!.runId;
    const root = planInstanceIdForProposal({
      moduleId: "runner.convert_run_window",
      dedupeKey: `run:${runId}`,
    });
    resetResidentPlanPortfolioMemory();
    for (const actionType of [
      "access_card",
      "decline_trash",
      "access_card",
    ] as const) {
      const input = buildAiDecisionInput(state, "runner", {
        ownDeckSnapshot: { ...runner, side: "runner" },
      });
      expect(input.playerView.run?.runId).toBe(runId);
      expect(input.playerView.run?.accessedCard?.instanceId).toBe(
        actionType === "decline_trash" ? asset.instanceId : undefined,
      );
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (candidate) => candidate.actionId === decision.actionId,
      )!;
      expect(action.type).toBe(actionType);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
        decisionDebug: {
          planFirstDecision: {
            rootPlanInstanceId: root,
            leafExecutorInstanceId: root,
            route: {
              actionId: action.actionId,
              stateVersion: state.stateVersion,
              planInstanceId: root,
            },
          },
        },
      });
      apply(action);
    }
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });

  it("finishes the former Manhunt action-limit seed", () => {
    const summary = simulateStandardGame({
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-05",
      maxActions: 1_000,
    });

    expect(summary.terminationKind).toBe("game_result");
    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(summary.replayOk).toBe(true);
  }, 120_000);

  it("keeps a Vacuum Link continuation bound across every contiguous Corp rez pass", () => {
    const summary = simulateStandardGame({
      runnerDeckId: "standard_proteus_runner_breaker_lab_2026_05_25",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "selfplay-014-54ad6e1cf68b6922230d1f4bc7d4bab0",
      maxActions: 286,
    });

    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(summary.replayOk).toBe(true);
  }, 120_000);
});

type StandardDeck = {
  standardDeckId: string;
  version: string;
  name: string;
  side: "runner" | "corp";
  identityCardId: number;
  cards: Array<{ cardId: number; quantity: number }>;
  cardPoolSnapshotId: string;
  cardPoolVersion: string;
  formatProfileId: string;
  formatProfileVersion: string;
  deckHash?: string;
};

function simulateStandardGame(params: {
  difficulty?: "hard";
  runnerDeckId?: string;
  corpDeckId: string;
  seed: string;
  maxActions: number;
  captures?: AiSimulationDecisionCheckpointCapture[];
}) {
  const runner = standardSnapshot(params.runnerDeckId ?? RUNNER_DECK_ID);
  const corp = standardSnapshot(params.corpDeckId);
  return simulateAiGame({
    ...(params.difficulty
      ? {
          runnerDifficulty: params.difficulty,
          corpDifficulty: params.difficulty,
        }
      : {}),
    seed: params.seed,
    maxActions: params.maxActions,
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: runner.publicMetadata,
    corpDeckMetadata: corp.publicMetadata,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    ...(params.captures
      ? {
          testOnlyDecisionCheckpointCapture: {
            actionIndices: Array.from(
              { length: params.maxActions },
              (_, index) => index,
            ),
            capture: (snapshot: AiSimulationDecisionCheckpointCapture) => {
              params.captures!.push(snapshot);
            },
          },
        }
      : {}),
  });
}

function captureDiagnostic(capture: AiSimulationDecisionCheckpointCapture) {
  return {
    actionIndex: capture.actionIndex,
    side: capture.side,
    stateVersion: capture.state.stateVersion,
    timingPoint: capture.state.timingPoint,
    clicks: capture.input.playerView.own.clicks,
    credits: capture.input.playerView.own.credits,
    stackOrRdCount: capture.input.playerView.own.stackOrRdCount,
    agendaPoints: capture.input.playerView.own.agendaPoints,
    maxHandSize: capture.input.playerView.own.maxHandSize,
    tags: capture.input.playerView.own.tags,
    pendingChoice: capture.input.playerView.pendingChoice,
    eventTail: capture.input.eventTail?.slice(-4),
    grip: capture.input.playerView.own.gripOrHq.map((card) => ({
      instanceId: card.instanceId,
      definitionId: card.definitionId,
      type: card.type,
      subtypes: card.subtypes,
      rulesText: card.rulesText,
    })),
    rig: capture.input.playerView.own.rig?.map((card) => ({
      instanceId: card.instanceId,
      definitionId: card.definitionId,
      type: card.type,
      subtypes: card.subtypes,
    })),
    legalActions: capture.input.legalActions.map((action) => ({
      actionId: action.actionId,
      type: action.type,
      source: action.source,
      payload: action.payload,
    })),
  };
}

function standardDeck(standardDeckId: string): StandardDeck {
  const deck = (standardDeckCatalog as { decks: StandardDeck[] }).decks.find(
    (candidate) => candidate.standardDeckId === standardDeckId,
  );
  if (!deck) throw new Error(`Missing standard deck ${standardDeckId}.`);
  return deck;
}

function standardSnapshot(standardDeckId: string) {
  const deck = standardDeck(standardDeckId);
  const profile = [
    ...(profilesData.profiles as DeckFormatProfile[]),
    ...(profilesData130.profiles as DeckFormatProfile[]),
    ...CLASSIC_FORMAT_PROFILES,
  ]
    .reverse()
    .find(
      (candidate) =>
        candidate.profileId === deck.formatProfileId &&
        candidate.version === deck.formatProfileVersion,
    );
  if (!profile)
    throw new Error(`Missing deck format profile for ${standardDeckId}.`);

  const now = `${standardDeckCatalog.curatedAt}T00:00:00.000Z`;
  const editable: EditableDeck = {
    deckId: deck.standardDeckId,
    deckVersion: "1",
    name: deck.name,
    side: deck.side,
    identityCardId: deck.identityCardId,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    cardPoolVersion: deck.cardPoolVersion,
    formatProfileId: deck.formatProfileId,
    formatProfileVersion: deck.formatProfileVersion,
    cards: deck.cards,
    createdAt: now,
    updatedAt: now,
  };
  const context: DeckValidationContext = {
    cardsById: createRuntimeCardsById(),
    profile,
  };
  return createDeckSnapshot(editable, context, {
    snapshotId: `standard_${deck.standardDeckId}_${deck.version}`,
    ...(profile.rulesBaselineIds[0]
      ? { rulesBaselineId: profile.rulesBaselineIds[0] }
      : {}),
  });
}
