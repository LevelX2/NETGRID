import { definitionFor } from "../state/card-server-lookup";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  buildCorpDuringRunCardImplementationActions,
  buildCorpEncounterCardImplementationActions,
  buildRunnerDuringRunCardImplementationActions,
  type RunCardImplementationActionHost,
} from "./card-implementation-run-actions";

function definition(id: number, title: string): CardDefinition {
  return {
    id,
    title,
    side: "runner",
    type: "program",
  } as CardDefinition;
}

function makeState(options: { activeRun?: boolean } = {}): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 3,
    activeSide: "runner",
    phase: options.activeRun === false ? "runner_action_phase" : "run",
    timingPoint:
      options.activeRun === false ? "runner_action.main" : "run.encounter_ice",
    runner: {
      credits: 5,
      clicks: 0,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 5,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [],
    },
    cardInstances: {},
    ...(options.activeRun === false
      ? {}
      : {
          run: {
            runId: 1,
            attackedServerId: "rd",
            phase: "encounter_ice",
            position: { kind: "ice", serverId: "rd", iceIndex: 0 },
          },
        }),
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function action(
  source: CardInstanceId,
  payload: NonNullable<LegalAction["payload"]>,
): LegalAction {
  return {
    id: `runner:activated_card_ability:${source}:during_run`,
    side: "runner",
    type: "activated_card_ability",
    label: "Use run ability",
    source,
    payload,
  } as unknown as LegalAction;
}

function instance(
  id: CardInstanceId,
  definitionId: number,
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id,
    definitionId,
    owner: options.owner ?? "corp",
    controller: options.controller ?? "corp",
    zone: options.zone ?? { side: "corp", zone: "serverIce", serverId: "rd" },
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    strengthModifier: options.strengthModifier ?? 0,
    ...options,
  } as CardInstance;
}

describe("runner during-run CardImplementation actions", () => {
  it("returns no actions and does not touch runtime without an active run", () => {
    const state = makeState({ activeRun: false });
    let runtimeCalls = 0;
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: () => undefined,
        definitionFor: () => definition(2244955947, "Unused"),
        runnerInstalledCardIds: () => ["program_b" as CardInstanceId],
      },
      runtime: {
        pushActivatedActionsForTiming: () => {
          runtimeCalls += 1;
        },
      },
    };

    const result = buildRunnerDuringRunCardImplementationActions(host);

    expect(result).toEqual({ handled: true, legalActions: [] });
    expect(runtimeCalls).toBe(0);
  });

  it("delegates installed runner cards in stable sorted source order", () => {
    const state = makeState();
    const calls: string[] = [];
    const definitions: Record<string, CardDefinition> = {
      program_a: definition(3155259737, "Program A"),
      program_b: definition(1991566114, "Program B"),
    };
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: () => undefined,
        definitionFor: (cardId) => definitions[cardId]!,
        runnerInstalledCardIds: () => [
          "program_b" as CardInstanceId,
          "program_a" as CardInstanceId,
        ],
      },
      runtime: {
        pushActivatedActionsForTiming: (
          legalActions,
          side,
          sourceCardId,
          cardDefinition,
          timing,
        ) => {
          calls.push(`${side}:${sourceCardId}:${cardDefinition.id}:${timing}`);
          if (!Array.isArray(timing) || !timing.includes("during_run")) return;
          legalActions.push(
            action(sourceCardId, {
              sourceDefinitionId: cardDefinition.id,
              cardImplementationAbilityTiming: "during_run",
            }),
          );
        },
      },
    };

    const result = buildRunnerDuringRunCardImplementationActions(host);

    expect(calls).toEqual([
      "runner:program_a:3155259737:during_run,runner_paid",
      "runner:program_b:1991566114:during_run,runner_paid",
    ]);
    expect(
      result.legalActions.map((legalAction) => legalAction.source),
    ).toEqual(["program_a", "program_b"]);
    expect(result.legalActions[0]?.payload).toEqual({
      sourceDefinitionId: 3155259737,
      cardImplementationAbilityTiming: "during_run",
    });
  });

  it("does not mutate host state while building actions", () => {
    const state = makeState();
    const before = JSON.stringify(state);
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: () => undefined,
        definitionFor: () => definition(3155259737, "Program A"),
        runnerInstalledCardIds: () => ["program_a" as CardInstanceId],
      },
      runtime: {
        pushActivatedActionsForTiming: (
          legalActions,
          _side,
          sourceCardId,
          _definition,
          timing,
        ) => {
          if (!Array.isArray(timing) || !timing.includes("during_run")) return;
          legalActions.push(
            action(sourceCardId, {
              sourceDefinitionId: 3155259737,
            }),
          );
        },
      },
    };

    const result = buildRunnerDuringRunCardImplementationActions(host);

    expect(result.legalActions).toHaveLength(1);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("does not offer a run-strength boost outside an ICE encounter", () => {
    const sourceId = "lockjaw" as CardInstanceId;
    const targetId = "breaker" as CardInstanceId;
    const state = makeState();
    state.timingPoint = "run.movement_rez_window";
    state.run!.phase = "movement";
    state.runner.rig.programs = [sourceId, targetId];
    state.cardInstances[sourceId] = instance(sourceId, 1292001620, {
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    });
    state.cardInstances[targetId] = instance(targetId, 1482612353, {
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    });
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: (cardId) => state.cardInstances[cardId],
        definitionFor: (cardId) =>
          definition(
            state.cardInstances[cardId]!.definitionId,
            cardId === targetId ? "Breaker" : "Lockjaw",
          ),
        runnerInstalledCardIds: () => [sourceId, targetId],
        cardImplementationForDefinitionId: (definitionId) =>
          definitionId === 1292001620
            ? {
                runnerRunStrengthBoost: {
                  timing: "during_ice_encounter",
                  amount: 2,
                  cost: { trashSelf: true },
                  target: "installed_runner_icebreaker",
                  duration: "current_run",
                  visibility: "public",
                },
              }
            : undefined,
      },
      actions: {
        buildLegalAction: (_type, _label, source, _costs, payload) =>
          action(source as CardInstanceId, payload ?? {}),
      },
      runtime: { pushActivatedActionsForTiming: () => undefined },
    };

    expect(
      buildRunnerDuringRunCardImplementationActions(host).legalActions,
    ).toEqual([]);
  });
});

describe("corp encounter CardImplementation actions", () => {
  it("returns no actions outside the encounter timing point", () => {
    const state = makeState();
    state.timingPoint = "runner_action.main";
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: () => instance("ice_1" as CardInstanceId, 2630481112),
        definitionFor: () => definition(2630481112, "Encounter ICE"),
        runnerInstalledCardIds: () => [],
      },
      runtime: {
        pushActivatedActionsForTiming: () => {
          throw new Error("runtime should not be called");
        },
      },
    };

    expect(buildCorpEncounterCardImplementationActions(host)).toEqual({
      handled: true,
      legalActions: [],
    });
  });

  it("delegates rezzed corp encountered ICE with corp_encounter timing", () => {
    const iceId = "ice_1" as CardInstanceId;
    const state = makeState();
    const otherIce = "ice_same_type_other" as CardInstanceId;
    state.cardInstances[otherIce] = instance(otherIce, 2630481112);
    state.cardInstances[iceId] = instance(iceId, 2630481112);
    state.run = {
      ...state.run!,
      encounteredIceId: iceId,
      phase: "encounter_ice",
    };
    const calls: string[] = [];
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: (id) => state.cardInstances[id],
        definitionFor: () => definition(2630481112, "Encounter ICE"),
        runnerInstalledCardIds: () => [],
      },
      runtime: {
        pushActivatedActionsForTiming: (
          legalActions,
          side,
          sourceCardId,
          cardDefinition,
          timing,
        ) => {
          calls.push(`${side}:${sourceCardId}:${cardDefinition.id}:${timing}`);
          legalActions.push(
            action(sourceCardId, {
              sourceDefinitionId: cardDefinition.id,
              cardImplementationAbilityTiming: "corp_encounter",
            }),
          );
        },
      },
    };

    const result = buildCorpEncounterCardImplementationActions(host);

    expect(calls).toEqual(["corp:ice_1:2630481112:corp_encounter"]);
    expect(result.legalActions).toHaveLength(2);
    expect(result.legalActions[0]?.source).toBe(iceId);
    expect(result.legalActions[1]).toMatchObject({
      side: "corp",
      type: "continue_run",
      source: "game_rule",
    });
  });
});

describe("corp during-run CardImplementation actions", () => {
  it("delegates scored corp agendas with both during-run and paid timings", () => {
    const state = makeState();
    state.corp.scoreArea = [
      "agenda_b" as CardInstanceId,
      "agenda_a" as CardInstanceId,
    ];
    state.cardInstances.agenda_a = instance(
      "agenda_a" as CardInstanceId,
      588,
      { zone: { side: "corp", zone: "scoreArea" } },
    );
    state.cardInstances.agenda_b = instance(
      "agenda_b" as CardInstanceId,
      638,
      { zone: { side: "corp", zone: "scoreArea" } },
    );
    const calls: string[] = [];
    const host: RunCardImplementationActionHost = {
      state,
      cards: {
        cardInstanceFor: (cardId) => state.cardInstances[cardId],
        definitionFor: (cardId) => definitionFor(state, cardId),
        runnerInstalledCardIds: () => [],
      },
      runtime: {
        pushActivatedActionsForTiming: (
          legalActions,
          side,
          sourceCardId,
          cardDefinition,
          timing,
        ) => {
          calls.push(`${side}:${sourceCardId}:${cardDefinition.id}:${timing}`);
          legalActions.push({
            ...action(sourceCardId, {
              sourceDefinitionId: cardDefinition.id,
              cardImplementationAbilityTiming: "corp_during_run",
            }),
            side,
          } as LegalAction);
        },
      },
    };

    const result = buildCorpDuringRunCardImplementationActions(host);

    expect(calls).toEqual([
      "corp:agenda_a:588:corp_during_run,corp_paid",
      "corp:agenda_b:638:corp_during_run,corp_paid",
    ]);
    expect(
      result.legalActions.map((legalAction) => legalAction.source),
    ).toEqual(["agenda_a", "agenda_b"]);
  });
});
