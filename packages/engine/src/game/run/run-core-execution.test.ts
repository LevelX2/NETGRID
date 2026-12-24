import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLegalAction } from "../turn/action-builders";
import {
  startRun,
  type RunCoreExecutionHost,
  type StartRunOptions,
} from "./run-core-execution";
import type { RunAccessTransitionHost } from "./run-access-transition";

const INNER_ICE_ID = "ice_inner" as CardInstanceId;
const OUTER_ICE_ID = "ice_outer" as CardInstanceId;
const RD_ICE_ID = "ice_rd" as CardInstanceId;
const REMOTE_ICE_ID = "ice_remote" as CardInstanceId;

function instance(
  id: CardInstanceId,
  definitionId = id,
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    instanceId: id,
    definitionId: syntheticCardDefinitionId(definitionId),
    owner: options.owner ?? "corp",
    controller: options.controller ?? "corp",
    zone: options.zone ?? { side: "corp", zone: "serverIce", serverId: "hq" },
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    strengthModifier: options.strengthModifier ?? 0,
    ...options,
  } as CardInstance;
}

function definition(id: number): CardDefinition {
  return {
    id,
    title: String(id),
    side:
      id === syntheticCardDefinitionId("runner_resource") ? "runner" : "corp",
    type: [
      syntheticCardDefinitionId("inner_ice"),
      syntheticCardDefinitionId("outer_ice"),
    ].includes(id)
      ? "ice"
      : "resource",
  } as CardDefinition;
}

function makeState(): GameState {
  const servers: CorpServer[] = [
    {
      id: "hq",
      kind: "hq",
      label: "HQ",
      ice: [INNER_ICE_ID, OUTER_ICE_ID],
      root: [],
    } as CorpServer,
    {
      id: "rd",
      kind: "rd",
      label: "R&D",
      ice: [RD_ICE_ID],
      root: [],
    } as CorpServer,
    {
      id: "r1",
      kind: "remote",
      label: "Data Fort 1",
      ice: [REMOTE_ICE_ID],
      root: [],
    } as CorpServer,
  ];

  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 41,
    activeSide: "runner",
    phase: "runner_main",
    timingPoint: "runner.main",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 3,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 6,
      badPublicity: 1,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers,
    },
    cardInstances: {
      [INNER_ICE_ID]: instance(INNER_ICE_ID, "inner_ice"),
      [OUTER_ICE_ID]: instance(OUTER_ICE_ID, "outer_ice"),
      [RD_ICE_ID]: instance(RD_ICE_ID, "outer_ice", {
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      }),
      [REMOTE_ICE_ID]: instance(REMOTE_ICE_ID, "outer_ice", {
        zone: { side: "corp", zone: "serverIce", serverId: "r1" },
      }),
    },
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function action(state: GameState): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "start_run",
    "Run",
    "game_rule",
    [],
    {},
  );
}

function hostFor(state: GameState): {
  host: RunCoreExecutionHost;
  calls: string[];
} {
  const calls: string[] = [];
  const mustServer = (
    serverId: Exclude<ServerId, "new_remote"> | string,
  ): CorpServer => {
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) throw new Error(`Server fehlt: ${serverId}`);
    return server;
  };
  const cardInstanceFor = (cardId: CardInstanceId): CardInstance => {
    const card = state.cardInstances[cardId];
    if (!card) throw new Error(`Card fehlt: ${cardId}`);
    return card;
  };

  return {
    calls,
    host: {
      state,
      servers: {
        mustServer,
      },
      turn: {
        ensureRunnerTurnFlags: () => {
          state.runnerTurnFlags ??= { runAttemptsThisTurn: 0 } as NonNullable<
            GameState["runnerTurnFlags"]
          >;
          return state.runnerTurnFlags;
        },
      },
      access: {
        breachStateHost: () => ({
          state,
          cards: {
            definitionFor: (cardId) =>
              definition(cardInstanceFor(cardId).definitionId),
            cardInstanceFor,
          },
          servers: {
            mustServer,
          },
          rng: {
            nextRandom: () => 0,
          },
        }),
        runAccessTransitionHost: () =>
          ({
            state,
          }) as RunAccessTransitionHost,
      },
      run: {
        startRunIceRepositionActionsAvailable: () => false,
        movementHost: () => ({
          state,
          cards: {
            definitionFor: (cardId) =>
              definition(cardInstanceFor(cardId).definitionId),
            cardInstanceFor,
          },
          servers: {
            mustServer,
            publicServerLabel: (serverId) => mustServer(serverId).label,
          },
          rules: {
            corpRunRootRezActionsAvailable: () => false,
            corpRunRootRezWindowOpen: () => false,
            approachIceExposeCanBeOfferedForCurrentIce: () => false,
          },
          encounter: {
            encounterResolutionHost: () => ({}) as never,
            encounterSpecialWindowHost: () => ({}) as never,
            beginEncounter: (iceId) => {
              calls.push(`beginEncounter:${iceId}`);
              if (!state.run) throw new Error("Run fehlt.");
              state.run.phase = "encounter_ice";
              state.run.encounteredIceId = iceId;
              state.timingPoint = "run.encounter_ice";
            },
          },
          access: {
            finalizeDelayedSuccessfulRunAfterPassedIce: () => {
              throw new Error(
                "Unexpected delayed pass decision in run-start fixture.",
              );
            },
            startAccessFromSuccessfulRun: () => calls.push("access"),
          },
          cleanup: {
            finishRun: () => calls.push("finishRun"),
          },
        }),
      },
      callbacks: {
        beginRunnerRunStartOrdering: () => {
          calls.push("cardImplementationRunStart");
          return false;
        },
        applyRunnerTraceCounterRunStartEffects: () => {
          calls.push("traceCounterRunStart");
          return false;
        },
        applyRunStartRandomStrengthBonus: () =>
          calls.push("runStartRandomStrengthBonus"),
        openStartOfRunFortUtilityWindow: () => false,
      },
    },
  };
}

describe("run-core-execution", () => {
  it("does not import from index or contain public event wiring", () => {
    const source = readFileSync(
      new URL("./run-core-execution.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("BuildEvent");
  });

  it.each([
    ["hq" as const, 1, OUTER_ICE_ID],
    ["rd" as const, 0, RD_ICE_ID],
    ["r1" as Exclude<ServerId, "new_remote">, 0, REMOTE_ICE_ID],
  ])("starts a run against %s at the outermost ICE", (serverId, iceIndex, expectedIceId) => {
    const state = makeState();
    const { host, calls } = hostFor(state);
    const legalAction = action(state);

    startRun(host, serverId, undefined, 2, undefined, legalAction);

    expect(state.phase).toBe("run");
    expect(state.activeSide).toBe("runner");
    expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
    expect(state.run).toMatchObject({
      runId: 42,
      attackedServerId: serverId,
      phase: "encounter_ice",
      position: { kind: "ice", serverId, iceIndex },
      approachedIceId: expectedIceId,
      encounteredIceId: expectedIceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      accessCount: 2,
      badPublicityCredits: 1,
    });
    expect(legalAction.payload).toMatchObject({
      serverId,
      baseAccessCount: 2,
      installedAccessBonus: 0,
      effectiveAccessCount: 2,
    });
    expect(calls).toEqual([
      "cardImplementationRunStart",
      "traceCounterRunStart",
      `beginEncounter:${expectedIceId}`,
    ]);
  });

  it("preserves start-run option payload and cloned run-scoped credit markers", () => {
    const state = makeState();
    const { host } = hostFor(state);
    const legalAction = action(state);
    const temporaryCredits = {
      sourceDefinitionId: 3377491711,
      remaining: 3,
      returnUnusedAtRunEnd: true,
    } as NonNullable<StartRunOptions["runnerRunTemporaryCredits"]>;
    const options: StartRunOptions = {
      successfulRunCreditLoss: 2,
      successfulRunRunnerCreditGain: 1,
      successfulRunSourceCardId: "source_card" as CardInstanceId,
      successfulRunSourceDefinitionId: 462381168,
      successfulRunSourceTitle: "Source",
      runTraceLinkBonus: 2,
      runTraceLinkBonusSourceDefinitionId: 2198629711,
      runnerRunTemporaryCredits: temporaryCredits,
    };

    startRun(host, "hq", 4, 1, options, legalAction);

    expect(state.run).toMatchObject({
      pendingSuccessBonusCredits: 4,
      successfulRunCreditLoss: 2,
      successfulRunRunnerCreditGain: 1,
      successfulRunSourceCardId: "source_card",
      successfulRunSourceDefinitionId: 462381168,
      successfulRunSourceTitle: "Source",
      runTraceLinkBonus: 2,
      runTraceLinkBonusSourceDefinitionId: 2198629711,
      runnerRunTemporaryCredits: temporaryCredits,
    });
    expect(state.run?.runnerRunTemporaryCredits).not.toBe(temporaryCredits);
  });

  it.each([
    ["offene Pflichtaktionen", { runLockActionsPending: 2 }],
    ["offene Sperrkosten", { runnerRunLockCreditCost: 3 }],
  ])("rejects every direct run start while %s remain", (_label, lock) => {
    const state = makeState();
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {}),
      ...lock,
    } as NonNullable<GameState["runnerTurnFlags"]>;
    const { host, calls } = hostFor(state);

    expect(() =>
      startRun(host, "hq", undefined, 1, undefined, action(state)),
    ).toThrow("Run-Sperre");
    expect(state.run).toBeUndefined();
    expect(state.runnerTurnFlags?.runAttemptsThisTurn ?? 0).toBe(0);
    expect(calls).toEqual([]);
  });

  it("fails clearly when required host groups are absent", () => {
    expect(() => startRun({} as RunCoreExecutionHost, "hq")).toThrow(
      "RunCoreExecutionHost missing group: state",
    );
  });
});
