import type {
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  handlePlayCardExecution,
  type PlayCardExecutionHost,
} from "./play-card-execution";

const EVENT_ID = "event_1" as CardInstanceId;
const OPERATION_ID = "operation_1" as CardInstanceId;
const RUNNER_EVENT_DEFINITION_ID = 42;
const CORP_OPERATION_DEFINITION_ID = 596;
const STATE_VERSION = 5;

function state(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: STATE_VERSION,
    activeSide: "runner",
    phase: "runner_action_phase",
    timingPoint: "runner_action.main",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 3,
      tags: 0,
      stack: [],
      grip: [EVENT_ID],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 5,
      clicks: 3,
      hq: [OPERATION_ID],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      badPublicity: 2,
      servers: [],
    },
    cardInstances: {
      [EVENT_ID]: instance(EVENT_ID, RUNNER_EVENT_DEFINITION_ID, {
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "grip" },
      }),
      [OPERATION_ID]: instance(OPERATION_ID, CORP_OPERATION_DEFINITION_ID, {
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "hq" },
      }),
    },
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function instance(
  id: CardInstanceId,
  definitionId: number,
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id,
    definitionId,
    instanceId: id,
    owner: options.owner ?? "runner",
    controller: options.controller ?? "runner",
    zone: options.zone ?? { side: "runner", zone: "grip" },
    faceup: options.faceup ?? false,
    rezzed: options.rezzed ?? false,
    advancementCounters: 0,
    strengthModifier: 0,
    ...options,
  } as unknown as CardInstance;
}

function legalAction(
  type: LegalAction["type"],
  cardId: CardInstanceId,
  credits = 1,
): LegalAction {
  return {
    actionId: `${type}.${cardId}`,
    type,
    label: type,
    side: type === "play_operation" ? "corp" : "runner",
    source: cardId,
    stateVersion: STATE_VERSION,
    timingPoint:
      type === "play_operation" ? "corp_action.main" : "runner_action.main",
    costs: [{ clicks: 1, credits }],
    payload: { cardId },
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: STATE_VERSION,
  } as unknown as LegalAction;
}

type HostOverrides = {
  zones?: Partial<PlayCardExecutionHost["zones"]>;
  payment?: Partial<PlayCardExecutionHost["payment"]>;
  events?: Partial<PlayCardExecutionHost["events"]>;
  operations?: Partial<PlayCardExecutionHost["operations"]>;
  cardImplementation?: Partial<PlayCardExecutionHost["cardImplementation"]>;
};

function hostFor(
  targetState: GameState,
  calls: string[],
  overrides: HostOverrides = {},
): PlayCardExecutionHost {
  const host: PlayCardExecutionHost = {
    state: targetState,
    programSwap: {
      returnInstalledProgramToGrip: () => {
        throw Error("Unexpected program swap");
      },
      removeFromAllZones: () => {
        throw Error("Unexpected program swap");
      },
      spendClick: () => {
        throw Error("Unexpected program swap");
      },
      spendCredits: () => {
        throw Error("Unexpected program swap");
      },
      installProgram: () => {
        throw Error("Unexpected program swap");
      },
    },
    zones: {
      removeFromAllZones: (cardId) => {
        calls.push(`remove:${cardId}`);
        targetState.runner.grip = targetState.runner.grip.filter(
          (id) => id !== cardId,
        );
        targetState.corp.hq = targetState.corp.hq.filter((id) => id !== cardId);
      },
    },
    payment: {
      spendClick: (side) => calls.push(`click:${side}`),
      spendCredits: (side, amount) => calls.push(`credits:${side}:${amount}`),
    },
    events: {
      runnerEventResolver: () => ({
        resolve: (_state, action) =>
          calls.push(`runnerResolver:${action.type}`),
      }),
    },
    operations: {
      canPlayCorpOperation: () => true,
      resolveCorpOperation: (operationDefinition, action) =>
        calls.push(
          `operationResolver:${operationDefinition.id}:${action.type}`,
        ),
      resolveRunnerLastTurnInstalledResourceTargetId: (targetCardId) =>
        targetCardId ? (targetCardId as CardInstanceId) : undefined,
    },
    cardImplementation: {
      canPlayPrintedCostOnPlay: () => false,
      executeOnPlayAbility: (_action, playDefinition, cardId) =>
        calls.push(`onPlay:${playDefinition.id}:${cardId}`),
      resolveRunnerTargetedEventImplementation: () => false,
      resolvePostOnPlayGenericFollowups: () => undefined,
      hasPrintedCostOnPlay: () => false,
      additionalOperationCost: () => 0,
      needsLastTurnResourceTarget: () => false,
    },
  };

  return {
    state: targetState,
    programSwap: host.programSwap,
    zones: { ...host.zones, ...overrides.zones },
    payment: { ...host.payment, ...overrides.payment },
    events: { ...host.events, ...overrides.events },
    operations: { ...host.operations, ...overrides.operations },
    cardImplementation: {
      ...host.cardImplementation,
      ...overrides.cardImplementation,
    },
  };
}

describe("play-card-execution", () => {
  it("does not import from index or contain public event wiring", () => {
    const source = readFileSync(
      new URL("./play-card-execution.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("BuildEvent");
  });

  it("returns unhandled for unrelated actions", () => {
    const calls: string[] = [];
    const result = handlePlayCardExecution(
      hostFor(state(), calls),
      legalAction("gain_credit", EVENT_ID),
    );

    expect(result).toEqual({ handled: false });
    expect(calls).toEqual([]);
  });

  it("plays a runner event by spending, moving to heap and resolving event logic", () => {
    const calls: string[] = [];
    const targetState = state();
    const action = legalAction("play_event", EVENT_ID, 2);

    const result = handlePlayCardExecution(hostFor(targetState, calls), action);

    expect(result.handled).toBe(true);
    expect(targetState.runner.grip).not.toContain(EVENT_ID);
    expect(targetState.runner.heap).toContain(EVENT_ID);
    expect(targetState.cardInstances[EVENT_ID]).toMatchObject({
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
    expect(calls).toEqual([
      "click:runner",
      "credits:runner:2",
      `remove:${EVENT_ID}`,
      "runnerResolver:play_event",
    ]);
  });

  it("rejects a Runner event whose action cost does not match its fixed play-cost contract", () => {
    const calls: string[] = [];
    const targetState = state();

    expect(() =>
      handlePlayCardExecution(
        hostFor(targetState, calls),
        legalAction("play_event", EVENT_ID, 1),
      ),
    ).toThrow("Die Event-Kosten sind nicht mehr gueltig.");
    expect(calls).toEqual([]);
    expect(targetState.runner.grip).toContain(EVENT_ID);
    expect(targetState.runner.heap).not.toContain(EVENT_ID);
  });

  it("uses on-play CardImplementation for runner events before resolver fallback", () => {
    const calls: string[] = [];
    const targetState = state();

    handlePlayCardExecution(
      hostFor(targetState, calls, {
        cardImplementation: { canPlayPrintedCostOnPlay: () => true },
      }),
      legalAction("play_event", EVENT_ID, 2),
    );

    expect(calls).toEqual([
      "click:runner",
      "credits:runner:2",
      `remove:${EVENT_ID}`,
      `onPlay:${RUNNER_EVENT_DEFINITION_ID}:${EVENT_ID}`,
    ]);
  });

  it("rejects a stale or falsely hosted HQ operation before paying", () => {
    const targetState = state();
    const before = JSON.stringify(targetState);
    const calls: string[] = [];
    const currentAction = legalAction("play_operation", OPERATION_ID, 3);
    const invalidActions: LegalAction[] = [
      { ...currentAction, expiresAtStateVersion: STATE_VERSION - 1 },
      {
        ...currentAction,
        payload: {
          ...currentAction.payload,
          corpOperationOrigin: "scored_agenda_hosted",
          corpOperationHostId: "forged_agenda",
          corpOperationHostDefinitionId: 1003,
        },
      },
    ];
    for (const invalidAction of invalidActions)
      expect(() =>
        handlePlayCardExecution(hostFor(targetState, calls), invalidAction),
      ).toThrow("corp_operation_origin_unbound");
    expect(calls).toEqual([]);
    expect(JSON.stringify(targetState)).toBe(before);
  });

  it("plays a corp operation by spending, moving to archives and resolving operation logic", () => {
    const calls: string[] = [];
    const targetState = state();
    const action = legalAction("play_operation", OPERATION_ID, 3);

    const result = handlePlayCardExecution(hostFor(targetState, calls), action);

    expect(result.handled).toBe(true);
    expect(targetState.corp.hq).not.toContain(OPERATION_ID);
    expect(targetState.corp.archives).toContain(OPERATION_ID);
    expect(targetState.cardInstances[OPERATION_ID]).toMatchObject({
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "archives" },
    });
    expect(calls).toEqual([
      "click:corp",
      "credits:corp:3",
      `remove:${OPERATION_ID}`,
      `operationResolver:${CORP_OPERATION_DEFINITION_ID}:play_operation`,
    ]);
  });

  it("rejects a Corp operation without an explicit credit cost", () => {
    const calls: string[] = [];
    const targetState = state();
    const malformedAction = legalAction("play_operation", OPERATION_ID, 3);
    malformedAction.costs = [{ clicks: 1 }];

    expect(() =>
      handlePlayCardExecution(hostFor(targetState, calls), malformedAction),
    ).toThrow("Die Operation hat keine gueltigen Credit-Kosten.");
    expect(calls).toEqual([]);
    expect(targetState.corp.hq).toContain(OPERATION_ID);
  });

  it("does not pay an operation with the included install/rez reserve", () => {
    const calls: string[] = [];
    const targetState = state();
    targetState.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: "contract",
      sourceDefinitionId: 117,
      remaining: 3,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    const before = JSON.stringify(targetState);
    expect(() =>
      handlePlayCardExecution(
        hostFor(targetState, calls),
        legalAction("play_operation", OPERATION_ID, 3),
      ),
    ).toThrow("nicht zweckgebundene Credits");
    expect(calls).toEqual([]);
    expect(JSON.stringify(targetState)).toBe(before);

    targetState.corp.credits = 6;
    const paid = handlePlayCardExecution(
      hostFor(targetState, calls),
      legalAction("play_operation", OPERATION_ID, 3),
    );
    expect(paid.handled).toBe(true);
    expect(calls).toEqual([
      "click:corp",
      "credits:corp:3",
      `remove:${OPERATION_ID}`,
      `operationResolver:${CORP_OPERATION_DEFINITION_ID}:play_operation`,
    ]);
    expect(targetState.corp.hq).not.toContain(OPERATION_ID);
    expect(targetState.corp.archives).toContain(OPERATION_ID);
  });

  it("does not synthesize card-specific hidden-zone or bad-publicity payloads", () => {
    const hiddenCalls: string[] = [];
    const hiddenState = state();
    hiddenState.cardInstances[OPERATION_ID] = instance(OPERATION_ID, 596, {
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "hq" },
    });
    const hiddenAction = legalAction("play_operation", OPERATION_ID, 2);
    hiddenAction.payload = {
      ...(hiddenAction.payload ?? {}),
      traceSuccessTargetCardId: "resource_1",
    };

    handlePlayCardExecution(
      hostFor(hiddenState, hiddenCalls, {
        cardImplementation: {
          hasPrintedCostOnPlay: () => true,
          additionalOperationCost: () => 2,
          needsLastTurnResourceTarget: () => true,
        },
      }),
      hiddenAction,
    );

    expect(hiddenAction.payload).not.toHaveProperty("hiddenZoneBarrier");
    expect(hiddenAction.payload).not.toHaveProperty("hiddenZoneAction");

    const badPublicityCalls: string[] = [];
    const badPublicityState = state();
    badPublicityState.cardInstances[OPERATION_ID] = instance(
      OPERATION_ID,
      596,
      { owner: "corp", controller: "corp", zone: { side: "corp", zone: "hq" } },
    );
    const badPublicityAction = legalAction("play_operation", OPERATION_ID);

    handlePlayCardExecution(
      hostFor(badPublicityState, badPublicityCalls),
      badPublicityAction,
    );

    expect(badPublicityAction.payload).not.toHaveProperty("badPublicityAfter");
  });
});
