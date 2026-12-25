import { planInstanceIdForProposal } from "../plans/plan-instance";
import { buildEngineDeck } from "@netgrid/decks";
import {
  RUNNER_DECK_ID,
  standardSnapshot,
  simulateStandardGame,
  assertSimulation,
} from "./rd-express.test-support";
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
      (action) =>
        action.type === "install_card" &&
        state.cardInstances[action.source]?.definitionId === 287,
    )!;
    const installedPool = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: installPool.actionId,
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
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source]!.definitionId === 219 &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    );
    expect(
      input.legalActions.some(
        (a) => Number(a.payload?.runnerInstallPaymentHostedCredits) === 2,
      ),
    ).toBe(true);
    const selected = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === selected.actionId,
    )!;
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
    const printedInstallCost = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source,
    )!.installCost!;
    expect(result.state.runner.credits).toBe(
      initial.runner.credits - printedInstallCost + 2,
    );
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
      label: "keeps the consumed HQ-hold continuation identity exact",
      corpDeckId: "standard_classic_corp_remote_lab_deflection_2026_07_01",
      seed: "rd-express-corp-panel-06",
      maxActions: 145,
    },
    {
      label: "resolves Dr. Dreff through the active HQ defense plan",
      corpDeckId: "standard_corp_code_rot_bitte_eintreten_2026_07_16",
      seed: "rd-express-corp-panel-04",
      maxActions: 95,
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
      label: "keeps the late CODE ROT Runner turn plan-covered",
      corpDeckId: "standard_corp_code_rot_bitte_eintreten_2026_07_16",
      seed: "rd-express-corp-panel-03",
      maxActions: 169,
    },
  ])("$label", assertSimulation, 360_000);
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
      expect(JSON.stringify(input)).not.toContain(asset.instanceId);
      expect(input.playerView.run?.accessedCard?.instanceId).toBe(
        actionType === "decline_trash" ? "current-access" : undefined,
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
});
