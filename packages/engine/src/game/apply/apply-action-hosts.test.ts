import { type ChronicleOutputContext, createChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { configureApplyActionCoreHost } from "../apply-action";
import {
  configureApplyActionHostComposition,
  createApplyActionHostComposition,
  type ApplyActionHostCompositionHost,
} from "./apply-action-hosts";

function state(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    matchId: "match_1",
    stateVersion: 1,
    activeSide: "corp",
    phase: "corp_action_phase",
    timingPoint: "corp_action.main",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 4,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity",
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 5,
      clicks: 3,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity",
      servers: [],
    },
    cardInstances: {},
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function legalAction(type: LegalAction["type"]): LegalAction {
  return {
    actionId: `test.${type}`,
    type,
    label: type,
    side: "corp",
    source: "game_rule",
    stateVersion: 1,
    timingPoint: "corp_action.main",
    costs: [],
    payload: {},
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 2,
  } as unknown as LegalAction;
}

function playerAction(actionId = "test.action"): PlayerAction {
  return {
    actionId,
    side: "corp",
    matchId: "match_1",
    clientKnownStateVersion: 1,
  } as PlayerAction;
}

function hostFor(calls: string[]): ApplyActionHostCompositionHost {
  const stateHost = (targetState: GameState) =>
    ({ state: targetState }) as never;
  return {
    perform: {
      turn: {
        turnBasicExecutionHost: (targetState) => {
          calls.push("turn");
          return stateHost(targetState);
        },
      },
      economy: { creditEconomyExecutionHost: stateHost },
      abilities: { triggerAbilityExecutionHost: stateHost },
      cardImplementation: {
        activatedCardImplementationExecutionHost: stateHost,
      },
      play: { playCardExecutionHost: stateHost },
      install: { installCardHost: stateHost },
      board: { boardStateActionExecutionHost: stateHost },
      corp: { scoredAgendaFlowHost: stateHost },
      run: {
        startRunActionExecutionHost: stateHost,
        runMovementHostForState: stateHost,
        runnerBreakerActionExecutionHost: stateHost,
        continueRun: () => calls.push("continueRun"),
      },
      rez: { rezActionExecutionHost: stateHost },
      access: { accessFlowHost: stateHost },
      choices: { pendingChoiceResolutionHost: stateHost },
    },
  };
}

describe("apply-action-hosts", () => {
  // Actual dispatcher and handlers, controlled capability callback: this proves
  // per-call host binding, not a played inspection or automatic-install flow.
  it("keeps a reused composition bound to each incoming transition through precheck and capability hosts", () => {
    const currentState = state();
    const before = structuredClone(currentState);
    const action = { ...legalAction("activated_card_ability"), side: "runner" as const };
    const calls: string[] = [];
    const definition = hostFor(calls);
    const frames: ChronicleOutputContext[] = [];
    const cursors: ReturnType<ChronicleOutputContext["reserveStart"]>[] = [];
    definition.perform.turn.turnBasicExecutionHost = (targetState, output) => {
      expect(targetState).toBe(currentState);
      frames.push(output);
      return { state: targetState } as never;
    };
    definition.perform.play.playCardExecutionHost = (targetState, output) => {
      expect(targetState).toBe(currentState);
      frames.push(output);
      return { state: targetState } as never;
    };
    definition.perform.cardImplementation.activatedCardImplementationExecutionHost = (targetState, receivedAction, output) => ({
      state: targetState,
      action: { legalAction: receivedAction },
      callbacks: {
        handleCorpTraceDamageActivatedAbility: () => false,
        handleScoredAgendaActivatedAbilityAction: () => false,
        resolveActivatedCardImplementationAbility: (received) => {
          expect(received).toBe(action);
          frames.push(output);
          cursors.push(output.reserveStart(), output.reserveStart());
          return true;
        },
      },
    });
    const composition = createApplyActionHostComposition(definition);
    const first = createChronicleOutputContext(currentState);
    const second = createChronicleOutputContext(currentState);
    composition.performAction(currentState, action, playerAction(action.actionId), first);
    composition.performAction(currentState, action, playerAction(action.actionId), second);
    expect(frames).toHaveLength(6);
    for (const frame of frames.slice(0, 3)) expect(frame).toBe(first);
    for (const frame of frames.slice(3)) expect(frame).toBe(second);
    expect(first).not.toBe(second);
    expect(cursors.slice(0, 2)).toEqual(cursors.slice(2));
    expect(cursors[0]!.startId).not.toBe(cursors[1]!.startId);
    expect(currentState).toEqual(before);
    expect(action).not.toHaveProperty("chronicleOutput");
  });

  it("does not import from index or contain public context field logic", () => {
    const source = readFileSync(
      new URL("./apply-action-hosts.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("onr_v1_");
    expect(source).not.toContain("sourceDefinitionId");
  });

  it("creates an ApplyActionCoreHost backed by the perform-action executor", () => {
    const calls: string[] = [];
    const composition = createApplyActionHostComposition(hostFor(calls));
    const currentState = state();
    const action = legalAction("unsupported_action" as LegalAction["type"]);

    composition.applyActionCoreHost.actions.performAction(
      currentState,
      action,
      playerAction(action.actionId),
      createChronicleOutputContext(currentState),
    );

    expect(composition.applyActionCoreHost.actions.performAction).toBe(
      composition.performAction,
    );
    expect(calls).toEqual(["turn"]);
  });

  it("keeps apply-game-action and replay as thin applyAction consumers", () => {
    const applyAction = vi.fn();
    const composition = createApplyActionHostComposition({
      ...hostFor([]),
      actions: { applyAction },
    });

    expect(composition.applyGameActionHost?.actions.applyAction).toBe(
      applyAction,
    );
    expect(composition.replayHost?.actions.applyAction).toBe(applyAction);
  });

  it("configures apply-action without rebuilding public context", () => {
    const previousApply = configureApplyActionCoreHost(undefined);
    const calls: string[] = [];

    try {
      const composition = configureApplyActionHostComposition({
        ...hostFor(calls),
      });

      const configuredApply = configureApplyActionCoreHost(undefined);

      expect(configuredApply).toBe(composition.applyActionCoreHost);
    } finally {
      configureApplyActionCoreHost(previousApply);
    }
  });
});
