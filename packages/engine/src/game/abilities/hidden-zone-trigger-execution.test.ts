import { RandomPurposeCode, type RandomPurpose } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import { buildLegalAction } from "../turn/action-builders";
import {
  handleHiddenZoneTriggerExecution,
  type HiddenZoneTriggerExecutionHost,
} from "./hidden-zone-trigger-execution";

const MYSTERY_BOX_ID = 3156754700;

describe("hidden zone trigger execution", () => {
  it("returns unhandled for actions outside the hidden-zone trigger boundary", () => {
    const state = baseState();
    const before = JSON.stringify(state);
    const action = buildLegalAction(
      state,
      "runner",
      "draw_card",
      "Karte ziehen",
      "basic_action",
      [{ clicks: 1 }],
    );

    expect(
      handleHiddenZoneTriggerExecution(testHost(state, action), action),
    ).toEqual({
      handled: false,
    });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("starts the same Mystery Box top-5 install choice without rebuilding choice handling", () => {
    const sourceId = "mystery_box_1" as CardInstanceId;
    const programId = "stack_program" as CardInstanceId;
    const resourceId = "stack_resource" as CardInstanceId;
    const state = baseState();
    state.run = {
      runId: 1,
      attackedServerId: "rd",
      successfulRunAbilityUsedSourceIds: [],
    } as any;
    state.runner.rig.programs = [sourceId];
    state.runner.stack = [programId, resourceId];
    state.cardInstances[sourceId] = instance(
      sourceId,
      MYSTERY_BOX_ID,
      "runner",
    );
    state.cardInstances[programId] = instance(programId, 3126340663, "runner");
    state.cardInstances[resourceId] = instance(
      resourceId,
      1272389757,
      "runner",
    );
    const outside = "sixth_program" as CardInstanceId;
    state.cardInstances[outside] = instance(outside, 3126340663, "runner");
    for (let i = 0; i < 3; i++) {
      const filler = `stack_resource_${i}` as CardInstanceId;
      state.cardInstances[filler] = instance(filler, 1272389757, "runner");
      state.runner.stack.push(filler);
    }
    state.runner.stack.push(outside);
    const stackBefore = [...state.runner.stack];
    const action = triggerAction(state, {
      cardId: sourceId,
      v1915RunnerProgramAbility: "top5_program_install",
    });

    expect(
      handleHiddenZoneTriggerExecution(testHost(state, action), action),
    ).toEqual({
      handled: true,
      actionType: "trigger_ability",
    });

    expect(state.run?.successfulRunAbilityUsedSourceIds).toEqual([sourceId]);
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      kind: "select_cards",
      visibility: "public",
      minSelections: 1,
      maxSelections: 1,
    });
    expect(state.pendingChoice?.source).toContain(
      "v1915.revealed_stack_program_install",
    );
    expect(state.pendingChoice?.options.map((option) => option.value)).toEqual([
      programId,
    ]);
    expect(state.runner.stack).toEqual(stackBefore);
    expect(action.payload).toMatchObject({
      v1915RunnerProgramAbility: "top5_program_install",
      cardId: sourceId,
      revealedCardDefinitionIds: stackBefore.slice(0, 5).map((id) => state.cardInstances[id]!.definitionId).join(","),
      revealedProgramCount: 1,
      programFound: true,
      choiceVisibility: "public",
    });
  });

  it("preserves Mystery Box no-program payload and shuffle purpose", () => {
    const sourceId = "mystery_box_1" as CardInstanceId;
    const resourceId = "stack_resource" as CardInstanceId;
    const state = baseState();
    state.randomCounter = 4;
    state.run = {
      runId: 1,
      attackedServerId: "rd",
      successfulRunAbilityUsedSourceIds: [],
    } as any;
    state.runner.rig.programs = [sourceId];
    state.runner.stack = [resourceId];
    state.cardInstances[sourceId] = instance(
      sourceId,
      MYSTERY_BOX_ID,
      "runner",
    );
    state.cardInstances[resourceId] = instance(
      resourceId,
      1272389757,
      "runner",
    );
    const shuffledPurposes: RandomPurpose[] = [];
    const action = triggerAction(state, {
      cardId: sourceId,
      v1915RunnerProgramAbility: "top5_program_install",
    });

    handleHiddenZoneTriggerExecution(
      testHost(state, action, {
        shuffleRunnerStack: (purpose) => {
          shuffledPurposes.push(purpose);
          state.randomCounter += 1;
        },
      }),
      action,
    );

    expect(state.pendingChoice).toBeUndefined();
    expect(shuffledPurposes).toEqual([
      [RandomPurposeCode.RevealedProgramEmptyShuffle, sourceId, 1],
    ]);
    expect(action.payload).toMatchObject({
      revealedCardDefinitionIds: "1272389757",
      revealedProgramCount: 0,
      programFound: false,
      installedProgramCount: 0,
      randomCounterAfter: 5,
    });
  });

  it("does not import from the public engine index", () => {
    const source = readFileSync(
      new URL("./hidden-zone-trigger-execution.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain('from "../index"');
    expect(source).not.toContain("from '../index'");
    expect(source).not.toContain('from "../../index"');
    expect(source).not.toContain("from '../../index'");
  });
});

type HostOptions = {
  shuffleRunnerStack?: (purpose: RandomPurpose) => void;
};

function baseState(): GameState {
  const state = createGame({
    seed: "arch-74-hidden-zone-trigger",
    setupMode: "completed",
  });
  state.runner.rig.programs = [];
  state.runner.stack = [];
  state.cardInstances = {};
  delete state.pendingChoice;
  return state;
}

function triggerAction(
  state: GameState,
  payload: LegalAction["payload"],
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "trigger_ability",
    "Trigger ausloesen",
    "card",
    [],
    payload,
  );
}

function testHost(
  state: GameState,
  legalAction: LegalAction,
  options: HostOptions = {},
): HiddenZoneTriggerExecutionHost {
  return {
    state,
    legalAction,
    cards: {
      definitionFor: (cardId) => definitionFor(state, cardId),
      isUniqueRunnerDefinitionInstalled: () => false,
    },
    install: {
      canInstallRunnerProgramFromZone: () => true,
    },
    runnerMemoryLimit: () => state.runner.memoryLimit,
    shuffleRunnerStack:
      options.shuffleRunnerStack ??
      ((purpose) => {
        void purpose;
        state.randomCounter += 1;
      }),
  };
}

function instance(
  id: CardInstanceId,
  definitionId: number,
  owner: Side,
): CardInstance {
  return {
    id,
    instanceId: id,
    definitionId,
    owner,
    controller: owner,
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: owner, zone: owner === "corp" ? "serverRoot" : "rig" },
  } as unknown as CardInstance;
}

function definitionFor(
  state: GameState,
  cardId: CardInstanceId,
): CardDefinition {
  const card = state.cardInstances[cardId];
  if (!card) throw new Error(`CardInstance fehlt: ${cardId}`);
  const type =
    card.definitionId === 3126340663 || card.definitionId === MYSTERY_BOX_ID
      ? "program"
      : "resource";
  return {
    id: card.definitionId,
    title: cardId,
    side: "runner",
    type,
    mechanics: [],
  } as unknown as CardDefinition;
}
