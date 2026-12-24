import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CounterType,
  GameState,
  LegalAction,
  PlayerAction,
  ResolvedGameEffect,
  Side,
  SpecialZoneState,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import { buildLegalAction } from "../turn/action-builders";
import {
  applyDelayedInstallStartOfTurn,
  handleRunnerSpecialTriggerExecution,
  delayedInstallPreparedTargetIds,
  delayedInstallPrepareTargetIds,
  resolveDelayedInstallStartTurnChoice,
  topRunnerHeapCardId,
  type RunnerSpecialTriggerExecutionHost,
} from "./runner-special-trigger-execution";

const JUNKYARD_BBS_ID = 661417577;
const SHELL_TRADERS_ID = 3684526583;
const SELF_MODIFYING_CODE_ID = 553111022;

describe("runner special trigger execution", () => {
  it("returns unhandled for actions outside the runner-special boundary", () => {
    const state = createGame({
      seed: "arch-71-runner-special-unhandled",
      setupMode: "completed",
    });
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
      handleRunnerSpecialTriggerExecution(testHost(state), action),
    ).toEqual({
      handled: false,
    });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("leaves the retired Junkyard BBS payload for the canonical ability interpreter", () => {
    const sourceId = "junkyard_1" as CardInstanceId;
    const heapId = "heap_top" as CardInstanceId;
    const state = baseState();
    state.runner.clicks = 2;
    state.runner.credits = 3;
    state.runner.rig.resources = [sourceId];
    state.runner.heap = [heapId];
    state.cardInstances[sourceId] = instance(
      sourceId,
      JUNKYARD_BBS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[heapId] = instance(
      heapId,
      3123514382,
      "runner",
      "heap",
    );
    const host = testHost(state, {
      [JUNKYARD_BBS_ID]: definition(JUNKYARD_BBS_ID, "resource"),
      3123514382: definition(3123514382, "program"),
    });
    const action = triggerAction(
      state,
      {
        cardId: sourceId,
        resourceAbility: "return_top_heap_card",
        targetCardId: heapId,
        targetCardDefinitionId: 3123514382,
      },
      [{ clicks: 1, credits: 1 }],
    );

    expect(handleRunnerSpecialTriggerExecution(host, action)).toEqual({
      handled: false,
    });
    expect(state.runner.heap).toEqual([heapId]);
  });

  it("sets aside a Shell Traders target with stable public marker payload", () => {
    const sourceId = "shell_1" as CardInstanceId;
    const targetId = "grip_program" as CardInstanceId;
    const state = baseState();
    state.runner.clicks = 2;
    state.runner.rig.resources = [sourceId];
    state.runner.grip = [targetId];
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[targetId] = instance(
      targetId,
      3126340663,
      "runner",
      "grip",
    );
    const otherId = "same_definition_in_heap" as CardInstanceId;
    state.cardInstances[otherId] = instance(otherId, 3126340663, "runner", "heap");
    state.runner.heap = [otherId];
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      3126340663: definition(3126340663, "program", {
        installCost: 3,
        memoryCost: 1,
      }),
    });
    const action = triggerAction(
      state,
      {
        cardId: sourceId,
        delayedInstallAbility: "set_aside_from_grip",
        targetCardId: targetId,
        targetCardDefinitionId: 3126340663,
        shellCounterAmount: 3,
      },
      [{ clicks: 1 }],
    );

    expect(delayedInstallPrepareTargetIds(host)).toEqual([targetId]);
    handleRunnerSpecialTriggerExecution(host, action);

    expect(state.runner.clicks).toBe(1);
    expect(state.runner.grip).toEqual([]);
    expect(state.specialZones?.setAside).toEqual([targetId]);
    expect(state.cardInstances[targetId]?.zone).toMatchObject({
      side: "special",
      zone: "set_aside",
      visibility: "public",
    });
    expect(counter(state, targetId, "shell")).toBe(3);
    expect(action.payload).toMatchObject({
      hiddenZoneAction: "delayed_install_set_aside",
      sourceDefinitionId: SHELL_TRADERS_ID,
      targetCardDefinitionId: 3126340663,
      counterType: "shell",
      addedCounterAmount: 3,
      remainingCounters: 3,
      specialZoneVisibility: "public",
    });
  });

  it("removes a Shell counter and installs the prepared card when countdown reaches zero", () => {
    const sourceId = "shell_1" as CardInstanceId;
    const targetId = "prepared_program" as CardInstanceId;
    const state = baseState();
    state.runner.credits = 2;
    state.runner.rig.resources = [sourceId];
    state.specialZones = { setAside: [targetId] } as SpecialZoneState;
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[targetId] = {
      ...instance(targetId, 3126340663, "runner", "set_aside"),
      zone: {
        side: "special",
        zone: "set_aside",
        visibility: "public",
        returnZone: { side: "runner", zone: "rig" },
      },
    } as CardInstance;
    setCounter(state, targetId, "shell", 1);
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      3126340663: definition(3126340663, "program", {
        installCost: 1,
        memoryCost: 1,
      }),
    });
    const action = triggerAction(
      state,
      {
        cardId: sourceId,
        delayedInstallAbility: "remove_shell_counter",
        targetCardId: targetId,
        targetCardDefinitionId: 3126340663,
      },
      [{ credits: 1 }],
    );

    expect(delayedInstallPreparedTargetIds(host)).toEqual([targetId]);
    handleRunnerSpecialTriggerExecution(host, action);

    expect(state.runner.credits).toBe(1);
    expect(state.specialZones?.setAside).toEqual([]);
    expect(state.runner.rig.programs).toEqual([targetId]);
    expect(state.runner.memoryUsed).toBe(1);
    expect(counter(state, targetId, "shell")).toBe(0);
    expect(action.payload).toMatchObject({
      delayedInstallInstalledTarget: true,
      remainingCounters: 0,
      runnerCreditsAfter: 1,
    });
  });

  it("allows paid Shell removal during a Runner run special-effect window", () => {
    const sourceId = "shell_run" as CardInstanceId;
    const targetId = "prepared_run_hardware" as CardInstanceId;
    const state = baseState();
    state.phase = "run";
    state.timingPoint = "run.encounter_ice";
    state.run = {
      runId: 632195,
      attackedServerId: "rd",
      phase: "encounter",
      position: { kind: "ice", iceId: "ice_1", serverId: "rd" },
    } as unknown as NonNullable<GameState["run"]>;
    state.runner.credits = 1;
    state.runner.rig.resources = [sourceId];
    state.specialZones = { setAside: [targetId], removedFromGame: [] };
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[targetId] = {
      ...instance(targetId, 2838917315, "runner", "set_aside"),
      zone: {
        side: "special",
        zone: "set_aside",
        visibility: "public",
      },
    } as CardInstance;
    setCounter(state, targetId, "shell", 2);
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      2838917315: definition(2838917315, "hardware", { installCost: 2 }),
    });

    handleRunnerSpecialTriggerExecution(
      host,
      triggerAction(
        state,
        {
          cardId: sourceId,
          delayedInstallAbility: "remove_shell_counter",
          targetCardId: targetId,
          targetCardDefinitionId: 2838917315,
        },
        [{ credits: 1 }],
      ),
    );

    expect(counter(state, targetId, "shell")).toBe(1);
    expect(state.runner.credits).toBe(0);
    expect(state.run?.runId).toBe(632195);
  });

  it("pays additional install costs on the final Shell counter or removes the target from the game", () => {
    const makeFixture = (canPay: boolean) => {
      const sourceId = `shell_cost_${canPay}` as CardInstanceId;
      const targetId = `prepared_cost_${canPay}` as CardInstanceId;
      const agendaId = "runner_agenda" as CardInstanceId;
      const state = baseState();
      state.runner.credits = 1;
      state.runner.rig.resources = [sourceId];
      state.runner.scoreArea = canPay ? [agendaId] : [];
      state.specialZones = { setAside: [targetId], removedFromGame: [] };
      state.cardInstances[sourceId] = instance(
        sourceId,
        SHELL_TRADERS_ID,
        "runner",
        "rig",
      );
      state.cardInstances[targetId] = {
        ...instance(targetId, 508061845, "runner", "set_aside"),
        zone: {
          side: "special",
          zone: "set_aside",
          visibility: "public",
        },
      } as unknown as CardInstance;
      state.cardInstances[agendaId] = {
        id: agendaId,
        definitionId: 5056917,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      } as unknown as CardInstance;
      setCounter(state, targetId, "shell", 1);
      let spentAgendaPoints = 0;
      const host = testHost(
        state,
        {
          [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
          508061845: definition(508061845, "hardware", { installCost: 4 }),
          5056917: definition(5056917, "agenda"),
        },
        {
          additionalAgendaPointInstallCost: () => 1,
          pickAgendaPointCostSource: () => (canPay ? agendaId : undefined),
          spendAgendaPointFromScoredCard: () => {
            spentAgendaPoints += 1;
          },
        },
      );
      const action = triggerAction(
        state,
        {
          cardId: sourceId,
          delayedInstallAbility: "remove_shell_counter",
          targetCardId: targetId,
          targetCardDefinitionId: 508061845,
        },
        [{ credits: 1 }],
      );
      handleRunnerSpecialTriggerExecution(host, action);
      return { state, targetId, action, spentAgendaPoints };
    };

    const payable = makeFixture(true);
    expect(payable.state.runner.rig.hardware).toContain(payable.targetId);
    expect(payable.spentAgendaPoints).toBe(1);
    expect(payable.action.payload).toMatchObject({
      agendaPointCostPaid: 1,
      delayedInstallNormalCreditCostWaived: true,
      delayedInstallInstalledTarget: true,
    });

    const unaffordable = makeFixture(false);
    expect(unaffordable.spentAgendaPoints).toBe(0);
    expect(unaffordable.state.specialZones?.removedFromGame).toContain(
      unaffordable.targetId,
    );
    expect(unaffordable.state.runner.rig.hardware).not.toContain(
      unaffordable.targetId,
    );
    expect(unaffordable.action.payload).toMatchObject({
      delayedInstallInstalledTarget: false,
      delayedInstallRemovedFromGame: true,
    });
  });

  it("does not add a generic Virus counter when Shell Traders installs Pattel's Virus", () => {
    const sourceId = "shell_1" as CardInstanceId;
    const targetId = "prepared_pattel" as CardInstanceId;
    const pattelId = 258;
    const state = baseState();
    state.runner.rig.resources = [sourceId];
    state.specialZones = { setAside: [targetId] } as SpecialZoneState;
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[targetId] = {
      ...instance(targetId, pattelId, "runner", "set_aside"),
      zone: {
        side: "special",
        zone: "set_aside",
        visibility: "public",
        returnZone: { side: "runner", zone: "rig" },
      },
    } as CardInstance;
    setCounter(state, targetId, "shell", 1);
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      [pattelId]: definition(pattelId, "program", {
        installCost: 1,
        mechanics: ["virus"],
        memoryCost: 1,
      }),
    });
    const action = triggerAction(
      state,
      {
        cardId: sourceId,
        delayedInstallAbility: "remove_shell_counter",
        targetCardDefinitionId: pattelId,
        targetCardId: targetId,
      },
      [{ credits: 1 }],
    );

    handleRunnerSpecialTriggerExecution(host, action);

    expect(state.runner.rig.programs).toEqual([targetId]);
    expect(counter(state, targetId, "shell")).toBe(0);
    expect(counter(state, targetId, "virus")).toBe(0);
  });

  it("does not remove the final Shell counter when the prepared program cannot fit memory", () => {
    const sourceId = "shell_1" as CardInstanceId;
    const targetId = "prepared_program" as CardInstanceId;
    const state = baseState();
    state.runner.rig.resources = [sourceId];
    state.runner.memoryUsed = 4;
    state.runner.memoryLimit = 4;
    state.specialZones = { setAside: [targetId] } as SpecialZoneState;
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[targetId] = {
      ...instance(targetId, 3126340663, "runner", "set_aside"),
      zone: {
        side: "special",
        zone: "set_aside",
        visibility: "public",
        returnZone: { side: "runner", zone: "rig" },
      },
    } as CardInstance;
    setCounter(state, targetId, "shell", 1);
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      3126340663: definition(3126340663, "program", {
        installCost: 1,
        memoryCost: 1,
      }),
    });
    const effects: ResolvedGameEffect[] = [];

    expect(delayedInstallPreparedTargetIds(host)).toEqual([]);
    applyDelayedInstallStartOfTurn(host, effects);

    expect(effects).toEqual([]);
    expect(counter(state, targetId, "shell")).toBe(1);
    expect(state.specialZones?.setAside).toEqual([targetId]);
    expect(state.runner.rig.programs).toEqual([]);
    expect(state.runner.memoryUsed).toBe(4);
  });

  it("can progress a non-final Shell counter under memory pressure", () => {
    const sourceId = "shell_1" as CardInstanceId;
    const targetId = "prepared_program" as CardInstanceId;
    const state = baseState();
    state.runner.rig.resources = [sourceId];
    state.runner.memoryUsed = 4;
    state.runner.memoryLimit = 4;
    state.specialZones = { setAside: [targetId] } as SpecialZoneState;
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[targetId] = {
      ...instance(targetId, 3126340663, "runner", "set_aside"),
      zone: {
        side: "special",
        zone: "set_aside",
        visibility: "public",
        returnZone: { side: "runner", zone: "rig" },
      },
    } as CardInstance;
    setCounter(state, targetId, "shell", 2);
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      3126340663: definition(3126340663, "program", {
        installCost: 2,
        memoryCost: 1,
      }),
    });
    const effects: ResolvedGameEffect[] = [];

    expect(delayedInstallPreparedTargetIds(host)).toEqual([targetId]);
    applyDelayedInstallStartOfTurn(host, effects);

    expect(counter(state, targetId, "shell")).toBe(1);
    expect(state.specialZones?.setAside).toEqual([targetId]);
    expect(state.runner.rig.programs).toEqual([]);
    expect(state.runner.memoryUsed).toBe(4);
    expect(effects).toHaveLength(1);
    expect(delayedInstallPreparedTargetIds(host)).toEqual([]);
  });

  it("requires target choices and continues with the next installed Shell Traders copy", () => {
    const sourceId = "shell_1" as CardInstanceId;
    const secondSourceId = "shell_2" as CardInstanceId;
    const firstTargetId = "prepared_alpha" as CardInstanceId;
    const secondTargetId = "prepared_beta" as CardInstanceId;
    const state = baseState();
    state.runner.rig.resources = [sourceId, secondSourceId];
    state.specialZones = {
      setAside: [firstTargetId, secondTargetId],
    } as SpecialZoneState;
    state.cardInstances[sourceId] = instance(
      sourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    state.cardInstances[secondSourceId] = instance(
      secondSourceId,
      SHELL_TRADERS_ID,
      "runner",
      "rig",
    );
    for (const [cardId, definitionId] of [
      [firstTargetId, "program_alpha"],
      [secondTargetId, "program_beta"],
    ] as const) {
      state.cardInstances[cardId] = {
        ...instance(
          cardId,
          syntheticCardDefinitionId(definitionId),
          "runner",
          "set_aside",
        ),
        zone: {
          side: "special",
          zone: "set_aside",
          visibility: "public",
          returnZone: { side: "runner", zone: "rig" },
        },
      } as CardInstance;
    }
    setCounter(state, firstTargetId, "shell", 2);
    setCounter(state, secondTargetId, "shell", 3);
    const host = testHost(state, {
      [SHELL_TRADERS_ID]: definition(SHELL_TRADERS_ID, "resource"),
      3649366512: definition(3649366512, "program", {
        title: "Alpha Program",
        installCost: 2,
        memoryCost: 1,
      }),
      1174217470: definition(1174217470, "program", {
        title: "Beta Program",
        installCost: 3,
        memoryCost: 1,
      }),
    });
    const effects: ResolvedGameEffect[] = [];

    applyDelayedInstallStartOfTurn(host, effects);

    const choice = state.pendingChoice;
    expect(choice).toMatchObject({
      side: "runner",
      kind: "select_cards",
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
    });
    expect(choice?.source).toMatch(/^runner_start\.delayed_install:shell_1:/);
    expect(choice?.options).toEqual([
      expect.objectContaining({
        id: `card_${firstTargetId}`,
        value: firstTargetId,
        label: "Alpha Program (2)",
        metadata: { delayedInstallRemainingCounters: 2 },
      }),
      expect.objectContaining({
        id: `card_${secondTargetId}`,
        value: secondTargetId,
        label: "Beta Program (3)",
        metadata: { delayedInstallRemainingCounters: 3 },
      }),
    ]);
    expect(counter(state, firstTargetId, "shell")).toBe(2);
    expect(counter(state, secondTargetId, "shell")).toBe(3);
    expect(effects).toEqual([]);
    if (!choice) throw new Error("Shell-Traders-Choice fehlt.");

    const legalAction = buildLegalAction(
      state,
      "runner",
      "resolve_choice",
      choice.prompt,
      "game_rule",
      [],
      {
        choiceId: choice.choiceId,
        choiceVisibility: choice.visibility,
        choiceKind: choice.kind,
      },
    );
    const playerAction: PlayerAction = {
      matchId: state.matchId,
      side: "runner",
      actionId: legalAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [choice.options.find((option) => option.value === secondTargetId)!.id],
      },
    };

    resolveDelayedInstallStartTurnChoice(
      host,
      legalAction,
      playerAction,
      effects,
    );

    expect(state.pendingChoice).toBeUndefined();
    expect(counter(state, firstTargetId, "shell")).toBe(2);
    expect(counter(state, secondTargetId, "shell")).toBe(2);
    expect(
      state.runnerTurnFlags?.delayedInstallStartTurnResolvedSourceIds,
    ).toEqual([sourceId]);
    expect(legalAction.payload).toMatchObject({
      delayedInstallAbility: "start_turn_remove_shell_counter",
      sourceDefinitionId: SHELL_TRADERS_ID,
      targetCardDefinitionId: 1174217470,
      removedCounterAmount: 1,
      remainingCounters: 2,
    });
    expect(effects).toEqual([
      expect.objectContaining({
        reason: "start_of_turn",
        cardDefinitionId: 1174217470,
        removedCounterAmount: 1,
        remainingCounters: 2,
      }),
    ]);

    applyDelayedInstallStartOfTurn(host, effects);

    expect(state.pendingChoice?.source).toMatch(
      /^runner_start\.delayed_install:shell_2:/,
    );
    expect(counter(state, firstTargetId, "shell")).toBe(2);
    expect(counter(state, secondTargetId, "shell")).toBe(2);
  });

  it("leaves the retired Self-Modifying Code payload for the canonical ability interpreter", () => {
    const sourceId = "smc_1" as CardInstanceId;
    const stackProgramId = "stack_program" as CardInstanceId;
    const state = baseState();
    state.timingPoint = "run.encounter_ice";
    state.run = {
      runId: 1,
      attackedServerId: "rd",
      encounteredIceId: "ice_1" as CardInstanceId,
    } as any;
    state.runner.rig.programs = [sourceId];
    state.runner.stack = [stackProgramId];
    state.cardInstances[sourceId] = instance(
      sourceId,
      SELF_MODIFYING_CODE_ID,
      "runner",
      "rig",
    );
    state.cardInstances[stackProgramId] = instance(
      stackProgramId,
      2547400688,
      "runner",
      "stack",
    );
    const activations: CardInstanceId[] = [];
    const host = testHost(
      state,
      {
        [SELF_MODIFYING_CODE_ID]: definition(SELF_MODIFYING_CODE_ID, "program"),
        2547400688: definition(2547400688, "program"),
      },
      {
        startHiddenStackProgramInstallActivation: (sourceCardId) => {
          activations.push(sourceCardId);
          state.pendingChoice = {
            id: "choice_smc",
            source: `v1911.self_modifying_code:${sourceCardId}`,
            kind: "select_cards",
            prompt: "Programm waehlen",
            options: [],
            minSelections: 0,
            maxSelections: 1,
            stateVersion: state.stateVersion + 1,
            visibility: "hidden_info_barrier",
          } as any;
        },
      },
    );
    const action = triggerAction(state, {
      cardId: sourceId,
      v1911HiddenZoneAbility: "hidden_stack_program_install",
    });

    expect(handleRunnerSpecialTriggerExecution(host, action)).toEqual({
      handled: false,
    });
    expect(state.runner.rig.programs).toEqual([sourceId]);
    expect(activations).toEqual([]);
  });

  it("does not import from the public engine index", () => {
    const source = readFileSync(
      new URL("./runner-special-trigger-execution.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain('from "../index"');
    expect(source).not.toContain("from '../index'");
    expect(source).not.toContain('from "../../index"');
    expect(source).not.toContain("from '../../index'");
  });
});

function baseState(): GameState {
  const state = createGame({
    seed: "arch-71-runner-special-base",
    setupMode: "completed",
  });
  state.phase = "runner_action_phase";
  state.activeSide = "runner";
  state.runner.clicks = 0;
  state.runner.credits = 0;
  state.runner.grip = [];
  state.runner.heap = [];
  state.runner.stack = [];
  state.runner.rig.programs = [];
  state.runner.rig.hardware = [];
  state.runner.rig.resources = [];
  state.runner.memoryUsed = 0;
  state.runner.memoryLimit = 4;
  state.cardInstances = {};
  return state;
}

function triggerAction(
  state: GameState,
  payload: LegalAction["payload"],
  costs: LegalAction["costs"] = [],
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "trigger_ability",
    "Trigger ausloesen",
    "card",
    costs,
    payload,
  );
}

type HostOverrides = {
  startHiddenStackProgramInstallActivation?: (
    sourceCardId: CardInstanceId,
    legalAction: LegalAction,
  ) => void;
  additionalAgendaPointInstallCost?: (definition: CardDefinition) => number;
  pickAgendaPointCostSource?: () => CardInstanceId | undefined;
  spendAgendaPointFromScoredCard?: (cardId: CardInstanceId) => void;
};

function testHost(
  state: GameState,
  definitions: Record<string, CardDefinition> = {},
  overrides: HostOverrides = {},
): RunnerSpecialTriggerExecutionHost {
  return {
    state,
    actions: {
      spendClick: (stateToMutate, side) => {
        if (side === "runner") stateToMutate.runner.clicks -= 1;
        else stateToMutate.corp.clicks -= 1;
      },
    },
    cards: {
      definitionFor: (stateToRead, cardId) => {
        const card = stateToRead.cardInstances[cardId];
        if (!card) throw new Error(`CardInstance fehlt: ${cardId}`);
        const definitionForCard = definitions[card.definitionId];
        if (!definitionForCard)
          throw new Error(`Definition fehlt: ${card.definitionId}`);
        return definitionForCard;
      },
      mustInstance: (source, cardId) => {
        const card = source[cardId];
        if (!card) throw new Error(`CardInstance fehlt: ${cardId}`);
        return card;
      },
      isUniqueCard: () => false,
      hasInstalledUniqueCardDefinition: () => false,
      hasCardImplementationMemoryUnitModifier: () => false,
      shouldLoadLegacyRecurringCredits: (definitionToRead) =>
        (definitionToRead.recurringCredits ?? 0) > 0,
      hiddenReplacementLongtailKindForDefinition: (definitionToRead) =>
        definitionToRead.id === SHELL_TRADERS_ID
          ? "delayed_install_with_counter_countdown"
          : undefined,
      publicTitle: (definitionId) => String(definitionId),
      additionalAgendaPointInstallCost:
        overrides.additionalAgendaPointInstallCost ?? (() => 0),
    },
    credits: {
      spend: (stateToMutate, side, amount) => {
        if (side === "runner") stateToMutate.runner.credits -= amount;
        else stateToMutate.corp.credits -= amount;
      },
    },
    counters: {
      cardCounter: counter,
      setCardCounter: setCounter,
      addCardCounter: (stateToMutate, cardId, counterType, amount) =>
        setCounter(
          stateToMutate,
          cardId,
          counterType,
          counter(stateToMutate, cardId, counterType) + amount,
        ),
      spendCardCounter: (stateToMutate, cardId, counterType, amount) =>
        setCounter(
          stateToMutate,
          cardId,
          counterType,
          Math.max(0, counter(stateToMutate, cardId, counterType) - amount),
        ),
    },
    zones: {
      removeFromAllZones,
      ensureSpecialZones: (stateToMutate) =>
        (stateToMutate.specialZones ??= {
          setAside: [],
          removedFromGame: [],
        } as SpecialZoneState),
      trashRunnerInstalledCardToHeap: (stateToMutate, cardId) => {
        removeFromAllZones(stateToMutate, cardId);
        stateToMutate.runner.heap.push(cardId);
        stateToMutate.cardInstances[cardId] = {
          ...stateToMutate.cardInstances[cardId]!,
          zone: { side: "runner", zone: "heap" },
          faceup: true,
          rezzed: true,
        };
      },
    },
    runner: {
      canHostProgramOnDaemon: () => false,
      runnerMemoryLimit: (stateToRead) => stateToRead.runner.memoryLimit,
      runnerProgramUsesMemory: (stateToRead, cardId) =>
        stateToRead.runner.rig.programs.includes(cardId),
      pickAgendaPointCostSource:
        overrides.pickAgendaPointCostSource ?? (() => undefined),
      spendAgendaPointFromScoredCard:
        overrides.spendAgendaPointFromScoredCard ?? (() => undefined),
    },
    hiddenZone: {
      startHiddenStackProgramInstallActivation:
        overrides.startHiddenStackProgramInstallActivation ?? (() => undefined),
    },
    lifecycle: {
      executeOnInstall: () => undefined,
    },
  };
}

function removeFromAllZones(state: GameState, cardId: CardInstanceId): void {
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.stack = state.runner.stack.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.hardware = state.runner.rig.hardware.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.resources = state.runner.rig.resources.filter(
    (id) => id !== cardId,
  );
  if (state.specialZones)
    state.specialZones.setAside = (state.specialZones.setAside ?? []).filter(
      (id) => id !== cardId,
    );
}

function counter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
): number {
  const value = (state.cardInstances[cardId] as any)?.counters?.[counterType];
  return Math.max(0, Math.floor(Number(value ?? 0)));
}

function setCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
  amount: number,
): void {
  const card = state.cardInstances[cardId];
  if (!card) throw new Error(`CardInstance fehlt: ${cardId}`);
  (card as any).counters = {
    ...((card as any).counters ?? {}),
    [counterType]: Math.max(0, Math.floor(amount)),
  };
}

function instance(
  id: CardInstanceId,
  definitionId: number,
  owner: Side,
  zone: "grip" | "heap" | "rig" | "set_aside" | "stack",
): CardInstance {
  const zoneState =
    zone === "set_aside"
      ? { side: "special", zone: "set_aside", visibility: "public" }
      : { side: owner, zone };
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
    zone: zoneState,
  } as unknown as CardInstance;
}

function definition(
  id: CardDefinitionId,
  type: CardDefinition["type"],
  extras: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id,
    title: String(id),
    side:
      type === "asset" || type === "ice" || type === "upgrade"
        ? "corp"
        : "runner",
    type,
    mechanics: [],
    ...extras,
  } as CardDefinition;
}
