import { bindChoiceSource, type RandomPurpose } from "@netgrid/shared";
import type {
  ChoiceSource,
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  handleHiddenZoneSearchChoice,
  type HiddenZoneSearchChoiceHandlerHost,
} from "./search-choice-handlers";
import { handleTopFiveProgramInstallActivation } from "./search-choice-activations";

const programId = "program_1" as CardInstanceId;
const secondProgramId = "program_2" as CardInstanceId;
const hardwareId = "hardware_1" as CardInstanceId;
const sourceCardId = "source_card" as CardInstanceId;
const sourceDefinitionId = 462381168 as CardDefinitionId;
const sneakPreviewInstanceId = "sneak_preview_instance" as CardInstanceId;
const sneakPreviewDefinitionId = 322 as CardDefinitionId;
const stackProgramFreeInstallSourceId = 271 as CardDefinitionId;
const aujourdOuiId = 1712273553 as CardDefinitionId;
const shortCircuitId = 618591423 as CardDefinitionId;

function definition(
  id: CardDefinitionId,
  type: CardDefinition["type"],
  extra: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id,
    title: String(id),
    side:
      type === "agenda" ||
      type === "asset" ||
      type === "ice" ||
      type === "operation" ||
      type === "upgrade"
        ? "corp"
        : "runner",
    type,
    ...extra,
  } as CardDefinition;
}

function choice(input: {
  source: ChoiceSource;
  options?: ChoiceRequest["options"];
  side?: ChoiceRequest["side"];
}): ChoiceRequest {
  return {
    choiceId: "choice_1",
    side: input.side ?? "runner",
    source: input.source,
    prompt: "Choice",
    kind: "select_cards",
    options: input.options ?? [
      { id: `card_${programId}`, label: "Program", value: programId },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: 1,
    visibility: "hidden_info_barrier",
  };
}

function playerAction(...optionIds: string[]): PlayerAction {
  return {
    actionId: "choice",
    type: "resolve_choice",
    side: "runner",
    selectedChoices: { selectedOptionIds: optionIds },
  } as unknown as PlayerAction;
}

function host(
  selectedChoice: ChoiceRequest,
  selectedPlayerAction: PlayerAction,
  overrides: {
    stack?: CardInstanceId[];
    heap?: CardInstanceId[];
    credits?: number;
    memoryUsed?: number;
    memoryLimit?: number;
    rigPrograms?: CardInstanceId[];
    definitions?: Record<string, CardDefinition>;
    canInstall?: (cardId: CardInstanceId) => boolean;
    installFromStack?: (cardId: CardInstanceId) => boolean;
    installFromZone?: (cardId: CardInstanceId) => boolean;
    installForFree?: (cardId: CardInstanceId) => CardInstanceId;
  } = {},
): HiddenZoneSearchChoiceHandlerHost {
  const definitions = {
    [programId]: definition(2683187541 as CardDefinitionId, "program", {
      installCost: 1,
      memoryCost: 1,
    }),
    [secondProgramId]: definition(2364053046 as CardDefinitionId, "program", {
      installCost: 1,
      memoryCost: 1,
    }),
    [hardwareId]: definition(2480275603 as CardDefinitionId, "hardware"),
    [sourceCardId]: definition(sourceDefinitionId, "resource"),
    [sneakPreviewInstanceId]: definition(sneakPreviewDefinitionId, "event", {
      title: "Sneak Preview",
      playCost: { kind: "fixed", credits: 3 },
    }),
    ...overrides.definitions,
  };
  const runner = {
    stack: overrides.stack ?? [programId],
    heap: overrides.heap ?? [],
    grip: [] as CardInstanceId[],
    credits: overrides.credits ?? 5,
    memoryUsed: overrides.memoryUsed ?? 0,
    rig: {
      programs: overrides.rigPrograms ?? [sourceCardId],
      resources: [sourceCardId],
      hardware: [],
    },
  };
  const cardInstances: Record<CardInstanceId, any> = {};
  for (const cardId of [
    ...runner.stack,
    ...runner.heap,
    hardwareId,
    sneakPreviewInstanceId,
    ...runner.rig.programs,
    ...runner.rig.resources,
  ]) {
    cardInstances[cardId] = {
      id: cardId,
      owner: "runner",
      definitionId: definitions[cardId]?.id ?? sourceDefinitionId,
      zone: { side: "runner", zone: "stack" },
      faceup: true,
      rezzed: true,
    };
  }
  const legalAction = {
    actionId: "choice",
    type: "resolve_choice",
    side: "runner",
    payload: {},
  } as LegalAction;
  const shuffles: RandomPurpose[] = [];
  const trashed: CardInstanceId[] = [];
  return {
    choice: selectedChoice,
    playerAction: selectedPlayerAction,
    legalAction,
    state: {
      corp: {
        identity: "corp_identity" as CardInstanceId,
        credits: 5, clicks: 0, maxHandSize: 5, badPublicity: 0,
        hq: [], rd: [], archives: [], scoreArea: [], servers: [],
      },
      runner:
        runner as unknown as HiddenZoneSearchChoiceHandlerHost["state"]["runner"],
      cardInstances,
      stateVersion: 1,
      randomCounter: 0,
      run: {
        runId: 944636,
        phase: "movement",
      } as unknown as NonNullable<
        HiddenZoneSearchChoiceHandlerHost["state"]["run"]
      >,
    },
    cards: {
      definitionFor: (cardId) => {
        const cardDefinition = definitions[cardId];
        if (!cardDefinition) throw new Error(`Definition fehlt: ${cardId}`);
        return cardDefinition;
      },
      isUniqueRunnerDefinitionInstalled: () => false,
      runnerProgramUsesMemory: () => true,
    },
    zones: {
      removeFromAllZones: (cardId) => {
        runner.stack = runner.stack.filter((id) => id !== cardId);
        runner.heap = runner.heap.filter((id) => id !== cardId);
        runner.grip = runner.grip.filter((id) => id !== cardId);
        runner.rig.programs = runner.rig.programs.filter((id) => id !== cardId);
        runner.rig.resources = runner.rig.resources.filter(
          (id) => id !== cardId,
        );
      },
      addToGrip: (cardId) => runner.grip.push(cardId),
      trashRunnerInstalledCardToHeap: (cardId) => {
        trashed.push(cardId);
        runner.rig.programs = runner.rig.programs.filter((id) => id !== cardId);
        runner.heap.push(cardId);
        runner.memoryUsed = Math.max(
          0,
          runner.memoryUsed - (definitions[cardId]?.memoryCost ?? 0),
        );
      },
    },
    shuffleRunnerStack: (purpose) => shuffles.push(purpose),
    trashRunnerInstalledCardWithPrevention: (cardId) => {
      trashed.push(cardId);
      runner.rig.programs = runner.rig.programs.filter((id) => id !== cardId);
      runner.heap.push(cardId);
      runner.memoryUsed = Math.max(
        0,
        runner.memoryUsed - (definitions[cardId]?.memoryCost ?? 0),
      );
      return false;
    },
    spendRunnerCredits: (amount) => {
      runner.credits -= amount;
    },
    installRunnerProgramFromStackWithoutClick:
      overrides.installFromStack ?? (() => true),
    startRunnerProgramFreeMemoryChoice: () => false,
    availableRunnerProgramInstallCredits: () => 5,
    runnerMemoryLimit: () => overrides.memoryLimit ?? 4,
    install: {
      canInstallRunnerProgramFromZone: (cardId) =>
        overrides.canInstall?.(cardId) ?? true,
      installRunnerProgramFromZoneWithoutClick:
        overrides.installFromZone ?? (() => true),
      installRunnerProgramForFree: (cardId) =>
        overrides.installForFree?.(cardId) ?? cardId,
      searchStackInstallTargets: () => runner.stack,
      temporaryProgramInstallableProgramIds: (sourceZone) =>
        sourceZone === "heap" ? runner.heap : runner.stack,
      lookTopStackShowToCorpThenInstallMatchingTargets: () => runner.stack,
    },
  };
}

describe("hidden-zone search choice handlers", () => {
  it("handles stack search-to-grip choices and shuffles only stack searches", () => {
    const testHost = host(
      choice({ source: "v098.search_stack:1" }),
      playerAction(`card_${programId}`),
      { stack: [programId, secondProgramId, hardwareId] },
    );

    const shuffledRemainders: CardInstanceId[][] = [];
    testHost.shuffleRunnerStack = () => {
      shuffledRemainders.push([...testHost.state.runner.stack]);
    };
    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      movedCardIds: [programId],
    });
    expect(testHost.state.runner.grip).toEqual([programId]);
    expect(shuffledRemainders).toEqual([[secondProgramId, hardwareId]]);
    expect(testHost.state.runner.heap).toEqual([]);
    expect(testHost.state.runner.stack).toEqual([secondProgramId, hardwareId]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "search_stack",
      searchDestination: "runner_grip",
      shuffled: true,
    });
  });

  it("handles multi-card stack search-to-grip choices with one shuffle", () => {
    const testHost = host(
      {
        ...choice({
          source: `p3_37.search_stack_to_grip:${sourceCardId}:${sourceDefinitionId}:any_card:private:shuffle:7`,
          options: [
            { id: `card_${programId}`, label: "Program", value: programId },
            {
              id: `card_${hardwareId}`,
              label: "Hardware",
              value: hardwareId,
            },
          ],
        }),
        minSelections: 2,
        maxSelections: 2,
      },
      playerAction(`card_${programId}`, `card_${hardwareId}`),
      {
        stack: [secondProgramId, programId, hardwareId],
      },
    );

    const shuffledRemainders: CardInstanceId[][] = [];
    testHost.shuffleRunnerStack = () => {
      shuffledRemainders.push([...testHost.state.runner.stack]);
    };
    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      movedCardIds: [programId, hardwareId],
    });
    expect(testHost.state.runner.grip).toEqual([programId, hardwareId]);
    expect(shuffledRemainders).toEqual([[secondProgramId]]);
    expect(testHost.state.runner.stack).toEqual([secondProgramId]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "p3_37_search_stack_to_grip",
      selectedCount: 2,
      movedCardCount: 2,
      searchDestination: "runner_grip",
      shuffled: true,
    });
    expect(testHost.legalAction.payload).not.toHaveProperty(
      "publicRevealDefinitionId",
    );
  });

  it("keeps a controlled alternate private parameter profile separate from the public profile of the same definition", () => {
    // Synthetic multi-profile continuation, not a new card or a claimed native capability.
    // The existing public capability of the definition is exercised natively in per-card-followups.
    const definitionId = 389 as CardDefinitionId;
    const search = (reveal: "reveal" | "private") => {
      const current = choice({ source: bindChoiceSource("p3_37.search_stack_to_grip", {
        sourceCardId, sourceDefinitionId: definitionId, filter: "program", reveal,
        shuffle: "shuffle", stateVersion: 1,
      }) });
      return host({
        ...current, sourceCardInstanceId: sourceCardId, sourceCardDefinitionId: definitionId,
      }, playerAction(`card_${programId}`), {
        stack: [programId, secondProgramId],
        definitions: { [sourceCardId]: definition(definitionId, "resource") },
      });
    };
    const ordinary = search("private");
    const result = handleHiddenZoneSearchChoice(ordinary);
    expect(result).toMatchObject({ handled: true, movedCardIds: [programId], shufflePerformed: true });
    expect(ordinary.state.runner.grip).toContain(programId);
    expect(ordinary.legalAction.payload).not.toHaveProperty("publicRevealDefinitionId");
    const migrated = search("reveal");
    expect(() => handleHiddenZoneSearchChoice(migrated)).toThrow("revealed_search_only_origin_invalid");
  });

  it("handles trash search-to-grip choices without stack shuffle", () => {
    const testHost = host(
      choice({
        source: `p3_37.search_trash_to_grip:${sourceCardId}:${sourceDefinitionId}:program:reveal:no_shuffle`,
      }),
      playerAction(`card_${programId}`),
      {
        stack: [secondProgramId],
        heap: [programId, hardwareId],
      },
    );

    let shuffles = 0;
    testHost.shuffleRunnerStack = () => { shuffles += 1; };
    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: false,
      movedCardIds: [programId],
    });
    expect(testHost.state.runner.grip).toEqual([programId]);
    expect(testHost.state.runner.heap).toEqual([hardwareId]);
    expect(testHost.state.runner.stack).toEqual([secondProgramId]);
    expect(shuffles).toBe(0);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "p3_37_search_trash_to_grip",
      searchedZone: "runner_heap",
      publicRevealKind: "reveal",
    });
  });

  it("rejects a top-N choice without native authority before payment or movement", () => {
    const testHost = host(
      choice({
        source: `p3_37.look_top_stack_take_matching:${sourceCardId}:${sourceDefinitionId}:2:program:1:reveal:shuffle`,
        options: [
          { id: `card_${programId}`, label: "Program", value: programId },
          {
            id: `card_${secondProgramId}`,
            label: "Program 2",
            value: secondProgramId,
          },
        ],
      }),
      playerAction(`card_${programId}`),
      {
        stack: [programId, secondProgramId, hardwareId],
      },
    );

    const beforeStack=[...testHost.state.runner.stack];
    expect(()=>handleHiddenZoneSearchChoice(testHost)).toThrow("stack_inspection_origin_invalid");
    expect(testHost.state.runner.credits).toBe(5);
    expect(testHost.state.runner.grip).toEqual([]);
    expect(testHost.state.runner.stack).toEqual(beforeStack);
    expect(testHost.legalAction.payload?.paidCredits).toBeUndefined();
  });

  it("handles Self-Modifying Code stack install choices through the install callback", () => {
    const installed: CardInstanceId[] = [];
    const testHost = host(
      choice({
        source: `v1911.hidden_stack_program_install:${sourceCardId}:1`,
      }),
      playerAction(`card_${programId}`),
      {
        installFromStack: (cardId) => {
          installed.push(cardId);
          return true;
        },
      },
    );

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      installedCardId: programId,
    });
    expect(installed).toEqual([programId]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "hidden_stack_program_install",
      installed: true,
      searchDestination: "runner_rig",
    });
  });

  it("handles Sneak Preview source choices by opening a program choice", () => {
    const testHost = host(
      choice({
        source: `p3_38.stack_or_trash_program_install_source:${sneakPreviewInstanceId}:${sneakPreviewDefinitionId}:1`,
        options: [{ id: "source_stack", label: "Stack", value: "stack" }],
      }),
      playerAction("source_stack"),
    );

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      stateChanged: true,
    });
    expect(testHost.state.pendingChoice?.source).toContain(
      `p3_38.stack_or_trash_program_install:${sneakPreviewInstanceId}:${sneakPreviewDefinitionId}:stack`,
    );
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "p3_38_stack_or_trash_program_install_source_selected",
      choiceVisibility: "runner_private",
    });
  });

  it("handles Sneak Preview program choices with free install and temporary return", () => {
    const installed: CardInstanceId[] = [];
    const testHost = host(
      choice({
        source: `p3_38.stack_or_trash_program_install:${sneakPreviewInstanceId}:${sneakPreviewDefinitionId}:stack:1`,
      }),
      playerAction(`card_${programId}`),
      {
        installForFree: (cardId) => {
          installed.push(cardId);
          return cardId;
        },
      },
    );

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      installedCardId: programId,
    });
    expect(installed).toEqual([programId]);
    expect(testHost.state.temporaryProgramInstallReturns).toEqual([
      {
        cardId: programId,
        sourceCardDefinitionId: sneakPreviewDefinitionId,
      },
    ]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "p3_38_stack_or_trash_program_install",
      temporaryInstall: true,
      publicRevealKind: "reveal",
      sourceTitle: "Sneak Preview",
    });
  });

  it("shuffles the stack after Sneak Preview installs from the heap", () => {
    const testHost = host(
      choice({
        source: `p3_38.stack_or_trash_program_install:${sneakPreviewInstanceId}:${sneakPreviewDefinitionId}:heap:1`,
      }),
      playerAction(`card_${programId}`),
      {
        stack: [secondProgramId],
        heap: [programId],
      },
    );

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      installedCardId: programId,
    });
    expect(testHost.legalAction.payload).toMatchObject({
      searchShuffleAfter: true,
      shuffled: true,
    });
  });

  it("keeps Sneak Preview selectable at full MU and resumes after trashing a program", () => {
    const installed: CardInstanceId[] = [];
    const testHost = host(
      choice({
        source: `p3_38.stack_or_trash_program_install:${sneakPreviewInstanceId}:${sneakPreviewDefinitionId}:stack:1`,
      }),
      playerAction(`card_${programId}`),
      {
        memoryUsed: 4,
        rigPrograms: [secondProgramId],
        definitions: {
          [secondProgramId]: definition(
            2364053046 as CardDefinitionId,
            "program",
            { memoryCost: 1 },
          ),
        },
        installForFree: (cardId) => {
          installed.push(cardId);
          return cardId;
        },
      },
    );

    const deferred = handleHiddenZoneSearchChoice(testHost);

    expect(deferred).toMatchObject({ handled: true, stateChanged: true });
    expect(testHost.state.pendingChoice?.source).toContain(
      "runner.program_install_memory:hidden_search",
    );
    expect(testHost.state.pendingChoice?.options).toEqual([
      expect.objectContaining({ value: secondProgramId }),
    ]);
    expect(installed).toEqual([]);

    testHost.choice = testHost.state.pendingChoice!;
    testHost.playerAction = playerAction(`card_${secondProgramId}`);
    testHost.legalAction.payload = {};
    const resolved = handleHiddenZoneSearchChoice(testHost);

    expect(resolved).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      installedCardId: programId,
    });
    expect(testHost.state.runner.rig.programs).not.toContain(secondProgramId);
    expect(testHost.state.runner.heap).toContain(secondProgramId);
    expect(installed).toEqual([programId]);
    expect(testHost.legalAction.payload).toMatchObject({
      runnerProgramTrashBeforeInstallResolved: true,
      trashedCount: 1,
      installedProgramDefinitionId: 2683187541,
    });
  });

  it("handles Mystery Box activation no-install path", () => {
    const testHost = host(choice({ source: "setup.mulligan" }), playerAction(), {
      stack: [hardwareId],
      definitions: {
        [sourceCardId]: definition(430857689 as CardDefinitionId, "program"),
      },
    });
    testHost.legalAction.payload = { cardId: sourceCardId };

    const result = handleTopFiveProgramInstallActivation(testHost);

    expect(result).toMatchObject({
      handled: true,
      shufflePerformed: true,
    });
    expect(testHost.legalAction.payload).toMatchObject({
      programFound: false,
      installedProgramCount: 0,
      selfTrashed: false,
      randomCounterAfter: 0,
    });
  });

  it("handles Mystery Box install choices with source-trash metadata", () => {
    const installed: CardInstanceId[] = [];
    const testHost = host(
      choice({
        source: `v1915.revealed_stack_program_install:${sourceCardId}:${programId}:1`,
      }),
      playerAction(`card_${programId}`),
      {
        definitions: {
          [sourceCardId]: definition(430857689 as CardDefinitionId, "program"),
        },
        installForFree: (cardId) => {
          installed.push(cardId);
          return cardId;
        },
      },
    );

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      installedCardId: programId,
      sourceTrashCardIds: [sourceCardId],
    });
    expect(installed).toEqual([programId]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "revealed_stack_program_install",
      installedProgramDefinitionId: 2683187541,
      installedProgramCount: 1,
      selfTrashed: true,
    });
  });

  it("handles p3_38 stack install choices", () => {
    const testHost = host(
      choice({
        source: `p3_38.search_stack_install:${sourceCardId}:${sourceDefinitionId}:program:free:shuffle`,
      }),
      playerAction(`card_${programId}`),
    );

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      installedCardId: programId,
    });
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "p3_38_search_stack_install",
      searchDestination: "runner_rig",
      installedProgramCount: 1,
    });
  });

  it("defers the shared paid stack-install effect at full MU and resumes after trash", () => {
    const installed: CardInstanceId[] = [];
    const testHost = host(
      choice({
        source: `p3_38.search_stack_install:${sourceCardId}:${sourceDefinitionId}:program:normal:shuffle`,
      }),
      playerAction(`card_${programId}`),
      {
        memoryUsed: 4,
        rigPrograms: [secondProgramId],
        installFromZone: (cardId) => {
          installed.push(cardId);
          return true;
        },
      },
    );

    handleHiddenZoneSearchChoice(testHost);
    expect(testHost.state.pendingChoice?.source).toContain(
      "runner.program_install_memory:hidden_search",
    );
    expect(installed).toEqual([]);

    testHost.choice = testHost.state.pendingChoice!;
    testHost.playerAction = playerAction(`card_${secondProgramId}`);
    testHost.legalAction.payload = {};
    handleHiddenZoneSearchChoice(testHost);

    expect(testHost.state.runner.heap).toContain(secondProgramId);
    expect(installed).toEqual([programId]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction: "p3_38_search_stack_install",
      runnerProgramTrashBeforeInstallResolved: true,
      trashedCount: 1,
    });
  });

  it("turns p3_38 Mystery Box Corp review into the Runner install choice", () => {
    const testHost = host(
      choice({
        side: "corp",
        source: `p3_38.revealed_stack_program_install_corp_review:${sourceCardId}:${sourceDefinitionId}:${programId},${hardwareId}:1`,
        options: [
          {
            id: `shown_${programId}`,
            label: "Program",
            value: programId,
            selectable: false,
          },
          {
            id: `shown_${hardwareId}`,
            label: "Hardware",
            value: hardwareId,
            selectable: false,
          },
          { id: "done", label: "Gesehen", value: "done" },
        ],
      }),
      playerAction("done"),
      { stack: [programId, hardwareId] },
    );
    testHost.state.run!.successfulRunAbilityUsedSourceIds = [sourceCardId];
    testHost.choice.revealedStackInstallChronicle={originStateVersion:1,startId:32,step:0,lastReportedStateVersion:1};

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      stateChanged: true,
    });
    expect(result.deletePendingChoice).toBeUndefined();
    expect(testHost.state.pendingChoice).toMatchObject({
      choiceId: "p3_38_stack_show_install_2",
      side: "runner",
      source: `p3_38.look_top_stack_show_to_corp_then_install_matching:${sourceCardId}:${sourceDefinitionId}:${programId},${hardwareId}:2`,
      visibility: "public",
    });
    expect(
      testHost.state.pendingChoice?.options.map((option) => option.value),
    ).toEqual([programId]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction:
        "p3_38_look_top_stack_show_to_corp_then_install_matching",
      programFound: true,
      choiceVisibility: "public",
      shufflePerformed: false,
    });
  });

  it("resolves p3_38 Mystery Box install choices with revealed stack context", () => {
    const testHost = host(
      choice({
        source: `p3_38.look_top_stack_show_to_corp_then_install_matching:${sourceCardId}:${sourceDefinitionId}:${programId},${hardwareId}:2`,
        options: [
          { id: `card_${programId}`, label: "Program", value: programId },
        ],
      }),
      playerAction(`card_${programId}`),
      { stack: [programId, hardwareId] },
    );
    testHost.state.run!.successfulRunAbilityUsedSourceIds = [sourceCardId];
    testHost.state.stateVersion=2;
    testHost.choice.stateVersion=2;
    testHost.choice.sourceCardInstanceId=sourceCardId;
    testHost.choice.sourceCardDefinitionId=sourceDefinitionId;
    testHost.choice.revealedStackInstallChronicle={originStateVersion:1,startId:32,step:1,lastReportedStateVersion:2};

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
      installedCardId: programId,
      sourceTrashCardIds: [sourceCardId],
    });
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction:
        "p3_38_look_top_stack_show_to_corp_then_install_matching",
      revealCount: 2,
      revealedCardDefinitionIds: [2683187541, 2480275603].join(","),
      revealedProgramCount: 1,
      programFound: true,
      publicRevealDefinitionId: 2683187541,
      installedProgramDefinitionId: 2683187541,
      installedProgramCount: 1,
      selfTrashed: true,
      shufflePerformed: true,
    });
  });

  it("resolves p3_38 Mystery Box Corp review no-program path after confirmation", () => {
    const testHost = host(
      choice({
        side: "corp",
        source: `p3_38.revealed_stack_program_install_corp_review:${sourceCardId}:${sourceDefinitionId}:${hardwareId}:1`,
        options: [
          {
            id: `shown_${hardwareId}`,
            label: "Hardware",
            value: hardwareId,
            selectable: false,
          },
          { id: "done", label: "Gesehen", value: "done" },
        ],
      }),
      playerAction("done"),
      { stack: [hardwareId] },
    );
    testHost.state.run!.successfulRunAbilityUsedSourceIds = [sourceCardId];
    testHost.choice.revealedStackInstallChronicle={originStateVersion:1,startId:32,step:0,lastReportedStateVersion:1};

    const result = handleHiddenZoneSearchChoice(testHost);

    expect(result).toMatchObject({
      handled: true,
      deletePendingChoice: true,
      shufflePerformed: true,
    });
    expect(testHost.state.run?.successfulRunAbilityUsedSourceIds).toEqual([
      sourceCardId,
    ]);
    expect(testHost.legalAction.payload).toMatchObject({
      hiddenZoneAction:
        "p3_38_look_top_stack_show_to_corp_then_install_matching",
      programFound: false,
      installedProgramCount: 0,
      selfTrashed: false,
      shufflePerformed: true,
      randomCounterAfter: 0,
    });
  });

  it("rejects invalid search selections", () => {
    const testHost = host(
      choice({ source: "v098.search_stack:1" }),
      playerAction("card_missing"),
    );

    expect(() => handleHiddenZoneSearchChoice(testHost)).toThrow(
      "Die gewaehlte Kartenoption ist ungueltig.",
    );

    // A real card in the search zone is not selectable unless offered.
    const unavailable = host(
      choice({ source: "v098.search_stack:1" }),
      playerAction(`card_${secondProgramId}`),
      { stack: [programId, secondProgramId] },
    );
    const before = structuredClone(unavailable.state);
    expect(() => handleHiddenZoneSearchChoice(unavailable)).toThrow(
      "Die gewaehlte Kartenoption ist ungueltig.",
    );
    expect(unavailable.state).toEqual(before);
    expect(unavailable.legalAction.payload).toEqual({});

    unavailable.playerAction = playerAction(`card_${programId}`);
    expect(handleHiddenZoneSearchChoice(unavailable)).toMatchObject({
      handled: true,
      movedCardIds: [programId],
    });
    expect(unavailable.state.runner.grip).toEqual([programId]);
    expect(unavailable.state.runner.stack).toEqual([secondProgramId]);
  });
});
