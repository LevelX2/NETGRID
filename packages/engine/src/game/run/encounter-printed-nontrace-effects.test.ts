import {
  type CardDefinition,
  type CardInstance,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type SubroutineDefinition,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { encounterResolutionHost } from "./encounter-resolution";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import {
  encounterPrintedNonTraceHost,
  resolveClassicDeflectorChoice,
  resolveDirectTrashProgramSubroutine,
  resolveEncounterPrintedNonTraceEffect,
  resolveTrashProgramChoice,
  type EncounterPrintedNonTraceHost,
} from "./encounter-printed-nontrace-effects";

function definition(
  id: number,
  title: string,
  type: CardDefinition["type"],
  options: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id,
    title,
    type,
    ...options,
  } as CardDefinition;
}

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId,
    owner: zone.side,
    controller: zone.side,
    zone,
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    counters: options.counters,
    ...options,
  } as CardInstance;
}

function makeState(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 9,
    activeSide: "runner",
    phase: "run",
    timingPoint: "run.encounter_ice",
    runner: {
      credits: 5,
      clicks: 0,
      tags: 0,
      identity: "runner_identity" as CardInstanceId,
      rig: {
        programs: ["cheap_program", "expensive_program"] as CardInstanceId[],
        hardware: [],
        resources: [],
      },
      heap: [],
      scoreArea: [],
    },
    corp: {
      credits: 4,
      hq: [],
      rd: ["rd_1", "rd_2"] as CardInstanceId[],
      archives: [],
      scoreArea: [],
      servers: [
        {
          id: "rd",
          kind: "rd",
          ice: ["ice_1" as CardInstanceId],
          root: [],
        },
        { id: "hq", kind: "hq", ice: [], root: [] },
        { id: "archives", kind: "archives", ice: [], root: [] },
      ],
    },
    cardInstances: {
      runner_identity: instance("runner_identity", 2123179990, {
        side: "runner",
        zone: "rig",
      }),
      ice_1: instance("ice_1", 435, {
        side: "corp",
        zone: "serverIce",
        serverId: "rd",
      }),
      cheap_program: instance("cheap_program", 1180041019, {
        side: "runner",
        zone: "rig",
      }),
      expensive_program: instance("expensive_program", 304614869, {
        side: "runner",
        zone: "rig",
      }),
      rd_1: instance("rd_1", 1112284426, { side: "corp", zone: "rd" }),
      rd_2: instance("rd_2", 1095506807, { side: "corp", zone: "rd" }),
    },
    run: {
      runId: 1,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIceId: "ice_1" as CardInstanceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
    },
  } as unknown as GameState;
}

function makeHost(
  state: GameState,
  options: {
    definitions?: Record<string, CardDefinition>;
    preventTrash?: boolean;
    runnerForgo?: () => void;
    finishRun?: (successful: boolean, legalAction?: LegalAction) => void;
    revealCorpRdTop?: (legalAction: LegalAction) => void;
    startCorpRdArrangeChoice?: EncounterPrintedNonTraceHost["choices"]["startCorpRdArrangeChoice"];
  } = {},
): EncounterPrintedNonTraceHost {
  const definitions: Record<string, CardDefinition> = {
    435: definition(435, "Test ICE", "ice"),
    462: definition(462, "Ice Pick Willie", "ice"),
    484: definition(484, "Secret Spend Compare", "ice"),
    1180041019: definition(1180041019, "Cheap Program", "program", {
      installCost: 1,
      memoryCost: 2,
    }),
    304614869: definition(304614869, "Expensive Program", "program", {
      installCost: 5,
      memoryCost: 1,
    }),
    1112284426: definition(1112284426, "R&D Card 1", "operation"),
    1095506807: definition(1095506807, "R&D Card 2", "operation"),
    ...(options.definitions ?? {}),
  };
  const mustServer = (serverId: string) => {
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) throw new Error(`missing server ${serverId}`);
    return server;
  };
  const definitionFor = (cardId: CardInstanceId): CardDefinition => {
    const instance = state.cardInstances[cardId];
    const found = instance ? definitions[instance.definitionId] : undefined;
    if (!found) throw new Error(`missing definition for ${cardId}`);
    return found;
  };
  return encounterPrintedNonTraceHost(state, {
    cards: { definitionFor },
    servers: {
      mustServer,
      publicServerLabel: (serverId) => String(serverId).toUpperCase(),
    },
    encounter: {
      resolutionHost: encounterResolutionHost(state, {
        applyRunnerForgoNextAction:
          options.runnerForgo ??
          (() => {
            state.runnerTurnFlags ??= {
              stoleAgendaThisTurn: false,
              stoleAgendaLastTurn: false,
            };
            state.runnerTurnFlags.forgoNextActionsPending =
              (state.runnerTurnFlags.forgoNextActionsPending ?? 0) + 1;
          }),
      }),
    },
    payment: {
      spendCorpCredits: (amount) => {
        state.corp.credits -= amount;
      },
    },
    tags: {
      addRunnerTagsWithPrevention: (legalAction, amount) => {
        state.runner.tags += amount;
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          tagsAdded: amount,
          runnerTagsAfter: state.runner.tags,
        };
        return false;
      },
    },
    trash: {
      openRunnerInstalledTrashPreventionWindow: (_targetIds, source) => {
        expect(source).toBe("trash_program_subroutine");
        if (!options.preventTrash) return false;
        state.pendingChoice = {
          choiceId: "trash_prevention",
          side: "runner",
          source: "v120.event_modification.prevent",
          prompt: "Trash verhindern",
          kind: "select_option",
          options: [{ id: "pass", label: "Nicht verhindern" }],
          minSelections: 1,
          maxSelections: 1,
          stateVersion: state.stateVersion + 1,
          visibility: "public",
        };
        return true;
      },
      trashRunnerInstalledProgram: (cardId) => {
        state.runner.rig.programs = state.runner.rig.programs.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.heap.push(cardId);
        state.cardInstances[cardId] = {
          ...state.cardInstances[cardId]!,
          zone: { side: "runner", zone: "heap" },
        };
      },
    },
    choices: {
      selectedChoiceIds: (selectedChoices) =>
        (selectedChoices?.optionIds ?? []) as string[],
      revealCorpRdTop:
        options.revealCorpRdTop ??
        ((legalAction) => {
          legalAction.payload = {
            ...(legalAction.payload ?? {}),
            hiddenZoneAction: "reveal_corp_rd_top",
          };
        }),
      startCorpRdArrangeChoice:
        options.startCorpRdArrangeChoice ??
        ((input) => {
          state.pendingChoice = {
            choiceId: "arrange_choice",
            side: "corp",
            source: `v1911.corp_rd_arrange_top2:${input.sourceIceId}:${input.subroutineIndex}`,
            prompt: "Arrange",
            kind: "select_cards",
            options: [],
            minSelections: 1,
            maxSelections: 1,
            stateVersion: state.stateVersion + 1,
            visibility: "hidden_info_barrier",
          };
        }),
    },
    callbacks: {
      finishRun:
        options.finishRun ??
        (() => {
          delete state.run;
        }),
      applyRunnerForgoNextAction:
        options.runnerForgo ??
        (() => {
          state.runnerTurnFlags ??= {
            stoleAgendaThisTurn: false,
            stoleAgendaLastTurn: false,
          };
          state.runnerTurnFlags.forgoNextActionsPending =
            (state.runnerTurnFlags.forgoNextActionsPending ?? 0) + 1;
        }),
    },
  });
}

describe("encounter printed non-trace effects boundary", () => {
  it("resolves direct end-run subroutines through the existing resolved-effect shape", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(435, "Test ICE", "ice"),
      subroutine: { id: "end", type: "end_the_run" } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
    });

    expect(result).toMatchObject({
      handled: true,
      runShouldEnd: true,
      sourceDefinitionId: 435,
      iceId: "ice_1",
    });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({
        kind: "resolve_subroutine",
        sourceDefinitionId: 435,
        subroutineIndex: 0,
        subroutineType: "end_the_run",
        endedRun: true,
      }),
    ]);
  });

  it("schedules end-of-turn trash for printed Puzzle-style end-run subroutines", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;

    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(17, "Puzzle", "ice"),
      subroutine: {
        id: "puzzle_etr_trash",
        type: "end_the_run_and_trash_source_at_end_of_turn",
      } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
    });

    expect(result).toMatchObject({
      handled: true,
      runShouldEnd: true,
      sourceDefinitionId: 17,
      iceId: "ice_1",
      stateChanged: true,
    });
    expect(
      state.runnerTurnFlags?.delayedCorpInstalledCardTrashAtTurnEndIds,
    ).toEqual(["ice_1"]);
    expect(legalAction.payload).toMatchObject({
      delayedCorpInstalledCardTrashAtTurnEnd: true,
      delayedCorpInstalledCardTrashAtTurnEndId: "ice_1",
      sourceDefinitionId: 17,
    });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({
        kind: "resolve_subroutine",
        sourceDefinitionId: 17,
        subroutineType: "end_the_run_and_trash_source_at_end_of_turn",
        endedRun: true,
      }),
    ]);
  });

  it("preserves pay-or-end-run resolved effects for paid and unpaid subroutines", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const paid = new Set([0]);

    const paidResult = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(435, "Test ICE", "ice"),
      subroutine: {
        id: "pay",
        type: "end_the_run_unless_runner_pays",
        amount: 2,
      } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
      paidPayOrEndRunIndexes: paid,
    });
    const unpaidResult = resolveEncounterPrintedNonTraceEffect(
      makeHost(state),
      {
        definition: definition(435, "Test ICE", "ice"),
        subroutine: {
          id: "unpaid",
          type: "end_the_run_unless_runner_pays",
          amount: 3,
        } as SubroutineDefinition,
        subroutineIndex: 1,
        legalAction,
        paidPayOrEndRunIndexes: paid,
      },
    );

    expect(paidResult).toMatchObject({ handled: true, runShouldEnd: false });
    expect(unpaidResult).toMatchObject({ handled: true, runShouldEnd: true });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({ subroutineIndex: 0, paidCredits: 2 }),
      expect.objectContaining({
        subroutineIndex: 1,
        paidCredits: 0,
        endedRun: true,
      }),
    ]);
  });

  it("opens a Corp target choice for program trash and resolves the selected program", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const subroutine = {
      id: "0",
      provenance: ["p", 435, 0],
      type: "trash_installed_program",
    } as SubroutineDefinition;
    const ice = definition(435, "Test ICE", "ice", {
      subroutines: [subroutine],
    });
    const host = makeHost(state, { definitions: { [ice.id]: ice } });
    const result = resolveEncounterPrintedNonTraceEffect(host, {
      definition: ice,
      subroutine,
      subroutineIndex: 0,
      legalAction,
    });

    expect(result).toMatchObject({
      handled: true,
      suspended: true,
      trashedCardIds: [],
    });
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      kind: "select_cards",
      presentationKey: "trash_installed_program",
      options: expect.arrayContaining([
        expect.objectContaining({ id: "card_cheap_program" }),
        expect.objectContaining({ id: "card_expensive_program" }),
      ]),
    });
    expect(state.runner.heap).toEqual([]);
    expect(state.runner.rig.programs).toEqual(["cheap_program", "expensive_program"]);
    resolveTrashProgramChoice(
      host,
      { payload: {} } as LegalAction,
      {
        selectedChoices: { optionIds: ["card_cheap_program"] },
      } as unknown as PlayerAction,
    );
    expect(state.runner.rig.programs).toEqual(["expensive_program"]);
    expect(state.runner.heap).toEqual(["cheap_program"]);
    expect(legalAction.payload).toMatchObject({
      programTrashChoiceOpened: true,
    });
    expect(state.pendingChoice).toBeUndefined();
    expect(state.activeSide).toBe("runner");
    const settled = structuredClone(state);
    expect(() => resolveTrashProgramChoice(host, { payload: {} } as LegalAction, {
      selectedChoices: { optionIds: ["card_cheap_program"] },
    } as unknown as PlayerAction)).toThrow("Programmtrash-Choice ist nicht offen.");
    expect(state).toEqual(settled);
  });

  it("restricts a temporary program-trash subroutine to face-up programs", () => {
    const state = makeState();
    state.cardInstances.expensive_program!.faceup = false;
    state.run!.encounterAdditionalSubroutines = [
      {
        sourceCardInstanceId: "ice_1" as CardInstanceId,
        sourceDefinitionId: 435,
        sourceTitle: "Test ICE",
        subroutineKind: "trash_installed_program",
        position: "before_existing",
        programTarget: "faceup_runner_controlled_programs",
      },
    ];
    const ice = definition(435, "Test ICE", "ice", { subroutines: [] });
    const subroutine = effectiveIceRunSubroutines(
      state,
      "ice_1" as CardInstanceId,
      ice,
    )[0]!;
    const host = makeHost(state, { definitions: { [ice.id]: ice } });
    resolveDirectTrashProgramSubroutine(host, {
      definition: ice,
      subroutine,
      subroutineIndex: 0,
      legalAction: { payload: {} } as LegalAction,
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "card_cheap_program",
    ]);
    resolveTrashProgramChoice(
      host,
      { payload: {} } as LegalAction,
      {
        selectedChoices: { optionIds: ["card_cheap_program"] },
      } as unknown as PlayerAction,
    );
    expect(state.runner.heap).toEqual(["cheap_program"]);
    expect(state.runner.rig.programs).toEqual(["expensive_program"]);
  });

  it("resolves program trash from the exact current set-aside encounter ICE", () => {
    const state = makeState();
    state.corp.servers[0]!.ice = [];
    state.specialZones = {
      setAside: ["ice_1" as CardInstanceId],
      removedFromGame: [],
    };
    state.cardInstances.ice_1 = {
      ...state.cardInstances.ice_1!,
      rezzed: false,
      zone: {
        side: "special",
        zone: "set_aside",
        visibility: "public",
      },
    };
    const subroutine = {
      id: "0",
      provenance: ["p", 435, 0],
      type: "trash_installed_program",
    } as SubroutineDefinition;
    const ice = definition(435, "Test ICE", "ice", {
      subroutines: [subroutine],
    });
    const host = makeHost(state, { definitions: { [ice.id]: ice } });
    resolveDirectTrashProgramSubroutine(host, {
      definition: ice,
      subroutine,
      subroutineIndex: 0,
      legalAction: { payload: {} } as LegalAction,
    });

    const other = "same_type_set_aside" as CardInstanceId;
    state.cardInstances[other] = { ...state.cardInstances.ice_1!, instanceId: other };
    state.specialZones!.setAside.push(other);
    state.run!.encounteredIceId = other;
    const mismatched = structuredClone(state);
    expect(() => resolveTrashProgramChoice(host, { payload: {} } as LegalAction, {
      selectedChoices: { optionIds: ["card_cheap_program"] },
    } as unknown as PlayerAction)).toThrow("passt nicht mehr zum Encounter");
    expect(state).toEqual(mismatched);
    state.run!.encounteredIceId = "ice_1" as CardInstanceId;
    resolveTrashProgramChoice(
      host,
      { payload: {} } as LegalAction,
      {
        selectedChoices: { optionIds: ["card_cheap_program"] },
      } as unknown as PlayerAction,
    );

    expect(state.runner.rig.programs).toEqual(["expensive_program"]);
    expect(state.runner.heap).toEqual(["cheap_program"]);
  });

  it("opens the trash-prevention window only after Corp selects its target", () => {
    const state = makeState();
    const openAction = { payload: {} } as LegalAction;
    const subroutine = {
      id: "0",
      provenance: ["p", 435, 0],
      type: "trash_installed_program",
    } as SubroutineDefinition;
    const ice = definition(435, "Test ICE", "ice", {
      subroutines: [subroutine],
    });
    const host = makeHost(state, {
      definitions: { [ice.id]: ice },
      preventTrash: true,
    });
    resolveDirectTrashProgramSubroutine(host, {
      definition: ice,
      subroutine,
      subroutineIndex: 0,
      legalAction: openAction,
    });
    expect(state.pendingChoice).toMatchObject({ side: "corp", kind: "select_cards" });
    expect(state.runner.heap).toEqual([]);
    expect(state.runner.rig.programs).toEqual(["cheap_program", "expensive_program"]);
    const resolveAction = { payload: {} } as LegalAction;
    resolveTrashProgramChoice(host, resolveAction, {
      selectedChoices: { optionIds: ["card_expensive_program"] },
    } as unknown as PlayerAction);

    expect(state.runner.rig.programs).toEqual([
      "cheap_program",
      "expensive_program",
    ]);
    expect(resolveAction.payload).toEqual({
      cardId: "ice_1",
      sourceDefinitionId: ice.id,
    });
    expect(resolveAction.resolvedEffects).toEqual([
      expect.objectContaining({
        subroutineType: "trash_installed_program",
        cardsTrashed: 0,
      }),
    ]);
    expect(state.pendingChoice).toMatchObject({
      choiceId: "trash_prevention",
      side: "runner",
    });
    expect(state.activeSide).toBe("runner");
  });

  it("revalidates the selected program when resolving the Corp choice", () => {
    const state = makeState();
    const subroutine = {
      id: "0",
      provenance: ["p", 435, 0],
      type: "trash_installed_program",
    } as SubroutineDefinition;
    const ice = definition(435, "Test ICE", "ice", {
      subroutines: [subroutine],
    });
    const host = makeHost(state, { definitions: { [ice.id]: ice } });
    resolveDirectTrashProgramSubroutine(host, {
      definition: ice,
      subroutine,
      subroutineIndex: 0,
      legalAction: { payload: {} } as LegalAction,
    });
    state.runner.rig.programs = ["cheap_program"] as CardInstanceId[];

    const before = structuredClone(state);
    expect(() =>
      resolveTrashProgramChoice(
        host,
        { payload: {} } as LegalAction,
        {
          selectedChoices: { optionIds: ["card_expensive_program"] },
        } as unknown as PlayerAction,
      ),
    ).toThrow("nicht mehr installiert");
    expect(state).toEqual(before);
  });

  it("delegates direct action-forgo markers through the encounter-resolution callback", () => {
    const state = makeState();
    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(435, "Test ICE", "ice"),
      subroutine: {
        id: "forgo",
        type: "set_runner_forgo_next_action",
      } as SubroutineDefinition,
      subroutineIndex: 0,
    });

    expect(result).toMatchObject({
      handled: true,
      runnerForgoNextActions: 1,
    });
    expect(state.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  });

  it("resolves TKO 2.0 as one subroutine in printed end-run then action-forgo order", () => {
    const state = makeState();
    const order: string[] = [];
    const result = resolveEncounterPrintedNonTraceEffect(
      makeHost(state, {
        finishRun: () => {
          order.push("end_run");
          delete state.run;
        },
        runnerForgo: () => {
          order.push("runner_forgoes_next_action");
        },
      }),
      {
        definition: definition(3188103717, "TKO 2.0", "ice"),
        subroutine: {
          id: "tko_single_subroutine",
          type: "end_the_run_and_runner_forgoes_next_action",
        } as SubroutineDefinition,
        subroutineIndex: 0,
        legalAction: { payload: {} } as LegalAction,
      },
    );

    expect(order).toEqual(["end_run", "runner_forgoes_next_action"]);
    expect(result).toMatchObject({
      handled: true,
      runShouldEnd: true,
      runnerForgoNextActions: 1,
    });
    expect(state.run).toBeUndefined();
  });

  it("applies Haunting-style cannot-run lock with the existing payload values", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(2975322553, "Haunting Inquisition", "ice"),
      subroutine: {
        id: "run_lock",
        type: "set_runner_run_lock_actions",
        amount: 6,
      } as SubroutineDefinition,
      subroutineIndex: 1,
      legalAction,
    });

    expect(result).toMatchObject({
      handled: true,
      cannotRunUntilActionsSpent: 6,
    });
    expect(state.runnerTurnFlags?.runLockActionsPending).toBe(6);
    expect(legalAction.payload).toMatchObject({
      v1922CorpIceAbility: "direct_run_lock",
      runLockActionsAdded: 6,
      runLockActionsPending: 6,
      sourceDefinitionId: 2975322553,
    });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({
        kind: "resolve_subroutine",
        sourceDefinitionId: 2975322553,
        subroutineIndex: 1,
        subroutineType: "set_runner_run_lock_actions",
        amount: 6,
      }),
    ]);
  });

  it("keeps next-ICE cannot-break and cannot-jack-out markers in encounter-resolution", () => {
    const state = makeState();
    const noBreak = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(2868353601, "Shock.r", "ice"),
      subroutine: {
        id: "next_no_break",
        type: "set_next_encounter_no_break_subroutines",
      } as SubroutineDefinition,
      subroutineIndex: 0,
    });
    const lock = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(2868353601, "Shock.r", "ice"),
      subroutine: {
        id: "next_lock",
        type: "set_next_encounter_lock",
      } as SubroutineDefinition,
      subroutineIndex: 1,
    });

    expect(noBreak).toMatchObject({
      handled: true,
      nextIceCannotBreak: true,
      setRunMarkers: ["nextEncounterNoBreakSubroutines"],
    });
    expect(lock).toMatchObject({
      handled: true,
      nextIceCannotBreak: true,
      cannotJackOutUntilAfterEncounter: true,
      setRunMarkers: [
        "nextEncounterNoBreakSubroutines",
        "nextEncounterJackOutLock",
      ],
    });
    expect(state.run?.nextEncounterNoBreakSubroutines).toBe(true);
    expect(state.run?.nextEncounterJackOutLock).toBe(true);
  });

  it("opens the existing R&D reorder choice with stable source context", () => {
    const state = makeState();
    state.cardInstances.ice_1 = {
      ...state.cardInstances.ice_1!,
      definitionId: 484,
    };
    const legalAction = { payload: {} } as LegalAction;
    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(484, "Secret Spend Compare", "ice"),
      subroutine: {
        id: "reorder",
        type: "reorder_corp_rd_top2",
      } as SubroutineDefinition,
      subroutineIndex: 2,
      legalAction,
    });

    expect(result).toMatchObject({ handled: true, suspended: true });
    expect(state.pendingChoice).toMatchObject({
      source: "v1911.corp_rd_arrange_top2:ice_1:2",
      visibility: "hidden_info_barrier",
    });
    expect(state.run?.resolvedSubroutineIndexes).toEqual([2]);
  });

  it("redirects a fixed Deflector target to the outermost rezzed ICE", () => {
    const state = makeState();
    state.corp.servers.find((server) => server.id === "archives")!.ice = [
      "archives_inner" as CardInstanceId,
      "archives_outer" as CardInstanceId,
    ];
    state.cardInstances.archives_inner = instance(
      "archives_inner",
      3417295354,
      { side: "corp", zone: "serverIce", serverId: "archives" },
      { rezzed: true, faceup: true },
    );
    state.cardInstances.archives_outer = instance(
      "archives_outer",
      3417295354,
      { side: "corp", zone: "serverIce", serverId: "archives" },
      { rezzed: true, faceup: true },
    );
    const legalAction = { payload: {} } as LegalAction;

    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(13, "Dumpster", "ice"),
      subroutine: {
        id: "dumpster_deflect",
        type: "deflect_run",
        deflectorTarget: "archives",
      } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
    });

    expect(result).toMatchObject({ handled: true, runRedirected: true });
    expect(state.run).toMatchObject({
      attackedServerId: "archives",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "archives", iceIndex: 1 },
      encounteredIceId: "archives_outer",
      jackOutLockedUntilEncounterEnds: true,
    });
    expect(legalAction.payload).toMatchObject({
      classicDeflector: true,
      deflectedRun: true,
      redirectedServerId: "archives",
      redirectedToIceId: "archives_outer",
      redirectedToRezzedIce: true,
    });
  });

  it("moves a Deflector target with no rezzed ICE to the server jack-out window", () => {
    const state = makeState();
    state.corp.servers.find((server) => server.id === "archives")!.ice = [
      "archives_inner" as CardInstanceId,
    ];
    state.cardInstances.archives_inner = instance(
      "archives_inner",
      3417295354,
      { side: "corp", zone: "serverIce", serverId: "archives" },
      { rezzed: false, faceup: false },
    );
    const legalAction = { payload: {} } as LegalAction;

    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(13, "Dumpster", "ice"),
      subroutine: {
        id: "dumpster_deflect",
        type: "deflect_run",
        deflectorTarget: "archives",
      } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
    });

    expect(result).toMatchObject({ handled: true, runRedirected: true });
    expect(state.timingPoint).toBe("run.jack_out_window");
    expect(state.run).toMatchObject({
      attackedServerId: "archives",
      phase: "movement",
      position: { kind: "server", serverId: "archives" },
      lastPassedIceId: "archives_inner",
    });
    expect(state.run?.encounteredIceId).toBeUndefined();
    expect(legalAction.payload).toMatchObject({
      redirectedToRezzedIce: false,
      lastPassedIceId: "archives_inner",
    });
  });

  it("opens and resolves a paid Deflector target choice", () => {
    const state = makeState();
    state.cardInstances.ice_1!.definitionId = 14;
    const entrapmentDefinition = definition(14, "Entrapment", "ice");
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: ["remote_outer" as CardInstanceId],
      root: [],
    });
    state.cardInstances.remote_outer = instance(
      "remote_outer",
      685917163,
      { side: "corp", zone: "serverIce", serverId: "r1" },
      { rezzed: true, faceup: true },
    );
    const legalAction = { payload: {} } as LegalAction;
    const host = makeHost(state, {
      definitions: { [entrapmentDefinition.id]: entrapmentDefinition },
    });

    const opened = resolveEncounterPrintedNonTraceEffect(host, {
      definition: entrapmentDefinition,
      subroutine: {
        id: "entrapment_deflect",
        type: "deflect_run",
        deflectorTarget: "any_data_fort",
        deflectorCost: 2,
      } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
    });

    expect(opened).toMatchObject({ handled: true, suspended: true });
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      visibility: "public",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "decline", label: "Nicht zahlen" },
        { id: "server_rd", label: "RD (2 Credits)" },
        { id: "server_hq", label: "HQ (2 Credits)" },
        { id: "server_archives", label: "ARCHIVES (2 Credits)" },
        { id: "server_r1", label: "R1 (2 Credits)" },
      ],
    });

    resolveClassicDeflectorChoice(
      host,
      { payload: {} } as LegalAction,
      {
        matchId: "match_1",
        side: "corp",
        actionId: "choice",
        clientKnownStateVersion: 10,
        selectedChoices: { optionIds: ["server_r1"] },
      } as PlayerAction,
    );

    expect(state.corp.credits).toBe(2);
    const afterRedirect = structuredClone(state);
    expect(() => resolveClassicDeflectorChoice(
      host,
      { payload: {} } as LegalAction,
      {
        matchId: "match_1",
        side: "corp",
        actionId: "choice",
        clientKnownStateVersion: 10,
        selectedChoices: { optionIds: ["server_r1"] },
      } as PlayerAction,
    )).toThrow("keine Classic-Deflector-Choice offen");
    expect(state).toEqual(afterRedirect);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run).toMatchObject({
      attackedServerId: "r1",
      phase: "encounter_ice",
      encounteredIceId: "remote_outer",
      jackOutLockedUntilEncounterEnds: true,
    });
  });

  it("auto-breaks Trapdoor-style Deflectors when there are no subsidiary data forts", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const result = resolveEncounterPrintedNonTraceEffect(makeHost(state), {
      definition: definition(18, "Trapdoor", "ice"),
      subroutine: {
        id: "trapdoor_deflect",
        type: "deflect_run",
        deflectorTarget: "subsidiary_data_fort",
        deflectorAutoBreakIfNoTarget: true,
      } as SubroutineDefinition,
      subroutineIndex: 0,
      legalAction,
    });

    expect(result).toMatchObject({ handled: true, stateChanged: false });
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run?.resolvedSubroutineIndexes).toEqual([0]);
    expect(legalAction.payload).toMatchObject({
      classicDeflector: true,
      deflectedRun: false,
      deflectorAutoBroken: true,
    });
  });
});
