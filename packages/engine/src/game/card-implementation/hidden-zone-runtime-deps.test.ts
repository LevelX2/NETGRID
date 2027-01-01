import { directNormalInstallFixture } from "../../test-fixtures/direct-stack-install-fixtures";
import { buildDirectStackInstallChoiceForHost } from "../hidden-zone/search-choice-activations";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createHiddenZoneCardImplementationRuntimeDeps,
  type HiddenZoneRuntimeDepsHost,
} from "./hidden-zone-runtime-deps";

const sourceCardId = "source" as CardInstanceId;
const sourceDefinitionId = 2523707740 as CardDefinitionId;

function card(
  id: string,
  type: CardDefinition["type"],
  title = id,
): CardDefinition {
  return {
    id: syntheticCardDefinitionId(id),
    title,
    type,
  } as CardDefinition;
}

function state(
  input: {
    stack?: CardInstanceId[];
    heap?: CardInstanceId[];
    grip?: CardInstanceId[];
    credits?: number;
  } = {},
): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 10,
    pendingChoice: undefined,
    randomCounter: 0,
    run: undefined,
    runner: {
      credits: input.credits ?? 5,
      clicks: 1,
      tags: 0,
      stack: input.stack ?? [],
      grip: input.grip ?? [],
      heap: input.heap ?? [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
      memoryUsed: 0,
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
    eventLog: [],
  } as unknown as GameState;
}

function action(payload: LegalAction["payload"] = {}): LegalAction {
  return {
    actionId: "trigger_ability:source",
    id: "trigger_ability:source",
    side: "runner",
    timingPoint: "runner_action.main",
    type: "trigger_ability",
    label: "Trigger",
    source: sourceCardId,
    payload,
    costs: [],
    targetRequirements: [],
  } as unknown as LegalAction;
}

function host(
  input: {
    definitions?: Record<string, CardDefinition>;
    canInstallIds?: CardInstanceId[];
    privateLookCalls?: unknown[][];
    exposeTargetIds?: CardInstanceId[];
  } = {},
): HiddenZoneRuntimeDepsHost {
  const definitions = input.definitions ?? {};
  const canInstallIds = new Set(input.canInstallIds ?? []);
  const exposeTargetIds = input.exposeTargetIds ?? [];
  const searchTargetHost = (gameState: GameState) => ({
    state: gameState,
    constants: {
      topStackTakeMatchingSourceId: 1920362069 as CardDefinitionId,
      randomStackProgramInstallSourceId: 834252614 as CardDefinitionId,
      stackProgramFreeInstallSourceId: 3946508298 as CardDefinitionId,
      stackSearchGripSourceId: 1905531649 as CardDefinitionId,
      temporaryProgramInstallSourceId: 2781849020 as CardDefinitionId,
    },
    cards: {
      definitionFor: (cardId: CardInstanceId) =>
        definitions[cardId] ?? card(`${cardId}_def`, "program", String(cardId)),
      isUniqueRunnerDefinitionInstalled: () => false,
    },
    install: {
      canInstallRunnerProgramFromZone: (cardId: CardInstanceId) =>
        canInstallIds.has(cardId),
    },
    runnerMemoryLimit: () => 4,
    shuffleRunnerStack: () => undefined,
  });
  const searchHandlerHost = (
    gameState: GameState,
    legalAction: LegalAction,
  ) => ({
    ...searchTargetHost(gameState),
    legalAction,
  });

  return {
    cards: {
      runnerInstalledCardIds: () => ["installed" as CardInstanceId],
      topRunnerHeapCardId: (gameState) => gameState.runner.heap[0],
    },
    hiddenZone: {
      searchActivationTargetHost: (gameState) => searchTargetHost(gameState),
      searchActivationHandlerHost: (gameState, legalAction) =>
        searchHandlerHost(gameState, legalAction),
      arrangeChoiceHandlerHost: () => ({}) as never,
      nonSearchChoiceHandlerHost: () => ({}) as never,
      corpZoneChoiceHandlerHost: () => ({}) as never,
    },
    callbacks: {
      startRunnerPrivateLookChoice: (...args) => {
        input.privateLookCalls?.push(args);
        return true;
      },
      exposeInstalledCorpCardTargets: () => exposeTargetIds,
      exposeInstalledCorpCard: (
        _state,
        legalAction,
        source,
        sourceDefinition,
        target,
      ) => {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          sourceCardId: source,
          sourceDefinitionId: sourceDefinition,
          exposedCardInstanceId: target,
        };
        return { publicPayload: legalAction.payload ?? {} };
      },
      startExposeInstalledCorpCardsChoice: (_state, legalAction) => ({
        publicPayload: legalAction.payload ?? {},
      }),
      exposeOutermostIceOfEachDataFort: (_state, legalAction) => ({
        publicPayload: legalAction.payload ?? {},
      }),
      outermostIceExposures: () => ["exposure"],
      shuffleGripTrashAndStackThenDrawForCardImplementation: (
        _state,
        legalAction,
      ) => ({
        publicPayload: legalAction.payload ?? {},
      }),
    },
  };
}

describe("hidden-zone card implementation runtime deps", () => {
  it("creates only the hidden-zone/search/expose runtime properties", () => {
    const deps = createHiddenZoneCardImplementationRuntimeDeps(host());
    const expected = [
      "exposeInstalledCorpCard",
      "exposeInstalledCorpCardTargets",
      "exposeOutermostIceEachDataFort",
      "lookTopStackShowToCorpThenInstallMatchingTargetCount",
      "lookTopStackTakeMatchingTargetCount",
      "moveTopHostedProgramToGrip",
      "moveTopTrashToGrip",
      "outermostIceEachDataFortExposeCount",
      "searchStackInstallTargetCount",
      "searchStackToGripTargetCount",
      "searchTrashToGripTargetCount",
      "shuffleGripTrashAndStackThenDraw",
      "stackOrTrashProgramInstallTargetCount",
      "startExposeInstalledCorpCardsChoice",
      "startLookTopStackShowToCorpThenInstallMatchingChoice",
      "startLookTopStackTakeMatchingChoice",
      "startLookTopStackTakeOneArrangeRestChoice",
      "startPrivateLook",
      "shuffleRunnerPile",
      "startSearchStackInstallChoice",
      "startSearchStackToGripChoice",
      "startSearchTrashToGripChoice",
      "startShowHqAgendasForCreditsChoice",
      "startStackOrTrashProgramInstallChoice",
      "startTrashCardsFromGripForCreditsChoice",
      "startTrashOwnInstalledCardsForCreditsChoice",
      "topTrashToGripTargetCount",
      "topTrashToGripTargetId",
      "topHostedProgramToGripTargetId",
      "trashGripCardTargetCount",
      "trashOwnInstalledCardTargetCount",
    ].sort();

    expect(Object.keys(deps).sort()).toEqual(expected);
  });

  it.each([undefined, true] as const)(
    "delegates private look with replacement flag %s and expose callbacks",
    (insteadOfAccess) => {
      const gameState = state();
      const legalAction = action({ existing: true });
      const privateLookCalls: unknown[][] = [];
      const deps = createHiddenZoneCardImplementationRuntimeDeps(
        host({
          privateLookCalls,
          exposeTargetIds: ["target" as CardInstanceId],
        }),
      );

      expect(
        deps.startPrivateLook(
          gameState,
          legalAction,
          sourceCardId,
          sourceDefinitionId,
          "rd",
          2,
          insteadOfAccess,
        ),
      ).toEqual({ publicPayload: { existing: true } });
      expect(privateLookCalls[0]).toEqual([
        gameState,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
        "rd",
        2,
        insteadOfAccess,
      ]);

      expect(
        deps.exposeInstalledCorpCardTargets(gameState, "any_installed"),
      ).toEqual(["target"]);
      expect(
        deps.exposeInstalledCorpCard(
          gameState,
          legalAction,
          sourceCardId,
          sourceDefinitionId,
          "target" as CardInstanceId,
          "any_installed",
        ).publicPayload,
      ).toMatchObject({
        sourceCardId,
        sourceDefinitionId,
        exposedCardInstanceId: "target",
      });
    },
  );

  it("preserves p3_37 search-to-grip choice construction through existing handlers", () => {
    const stackProgram = "stack_program" as CardInstanceId;
    const heapProgram = "heap_program" as CardInstanceId;
    const gameState = state({
      stack: [stackProgram],
      heap: [heapProgram],
    });
    const definitions = {
      [stackProgram]: card("stack_program_def", "program", "Stack Program"),
      [heapProgram]: card("heap_program_def", "program", "Heap Program"),
    };
    for (const [cardId, zone] of [
      [stackProgram, "stack"],
      [heapProgram, "heap"],
    ] as const) {
      gameState.cardInstances[cardId] = {
        instanceId: cardId,
        definitionId: definitions[cardId]!.id,
        owner: "runner",
        controller: "runner",
        faceup: zone === "heap",
        rezzed: false,
        advancementCounters: 0,
        strengthModifier: 0,
        zone: { side: "runner", zone },
      };
    }
    const legalAction = action();
    const deps = createHiddenZoneCardImplementationRuntimeDeps(
      host({ definitions }),
    );

    expect(deps.searchStackToGripTargetCount(gameState, "program")).toBe(1);
    expect(deps.searchTrashToGripTargetCount(gameState, "program")).toBe(1);
    expect(deps.topTrashToGripTargetId(gameState)).toBe(heapProgram);

    const result = deps.startSearchTrashToGripChoice(
      gameState,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      "program",
    );

    expect(gameState.pendingChoice?.choiceId).toBe(
      "p3_37_search_trash_to_grip_11",
    );
    expect(gameState.pendingChoice?.source).toBe(
      "p3_37.search_trash_to_grip:source:2523707740:program:11",
    );
    expect(result.publicPayload).toMatchObject({
      hiddenZoneAction: "p3_37_search_trash_to_grip",
      searchedZone: "runner_heap",
      searchFilter: "program",
    });
  });

  it("preserves search-install target delegation without adding a payment engine", () => {
    const installable = "installable" as CardInstanceId;
    const blocked = "blocked" as CardInstanceId;
    const definitions = {
      [installable]: card("installable_def", "program", "Installable"),
      [blocked]: card("blocked_def", "program", "Blocked"),
    };
    const gameState = state({ stack: [installable, blocked] });
    for (const id of gameState.runner.stack) {
      gameState.cardInstances[id] = {
        instanceId: id,
        definitionId: definitions[id]!.id,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "stack" },
        faceup: false,
        rezzed: false,
        advancementCounters: 0,
        strengthModifier: 0,
      };
    }
    const legalAction = action();
    const runtime = host({ canInstallIds: [installable], definitions });
    const deps = createHiddenZoneCardImplementationRuntimeDeps(runtime);
    expect(deps.searchStackInstallTargetCount(gameState, "program", "free")).toBe(1);

    // Target enumeration supports free installs, direct activation does not.
    expect(() => deps.startSearchStackInstallChoice(
      gameState, legalAction, sourceCardId, sourceDefinitionId, "program", "free", true,
    )).toThrow("direct_stack_install_profile_invalid");
    expect(gameState.pendingChoice).toBeUndefined();
    const { options } = buildDirectStackInstallChoiceForHost(
      runtime.hiddenZone.searchActivationTargetHost(gameState),
      { sourceCardId, sourceDefinitionId, filter: "program", installCost: "free", shuffleAfterwards: true },
    );
    expect(options.find((option) => option.value === blocked)).toMatchObject({
      value: blocked,
      selectable: false,
    });
    const allowed = options.find((option) => option.value === installable);
    expect(allowed).toBeDefined();
    expect(allowed?.selectable).not.toBe(false);
    expect(gameState.runner.stack).toEqual([installable, blocked]);
  });

  it("opens a paid stack search with the native ability and public search payload", () => {
    const { s, opened, target } = directNormalInstallFixture(271);
    expect(opened.pendingChoice?.choiceId).toBe(`p3_38_search_stack_install_${s.stateVersion + 1}`);
    const option = opened.pendingChoice?.options.find(o => o.value === target);
    expect(option).toBeDefined();
    expect(option?.selectable).not.toBe(false);
    expect(opened.pendingChoice?.directStackInstallOrigin?.installCost).toBe("normal");
    expect(opened.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "p3_38_search_stack_install",
      searchDestination: "install_program",
    });
  });

  it("does not import from the public engine index", () => {
    const source = readFileSync(
      new URL("./hidden-zone-runtime-deps.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain('from "../index"');
    expect(source).not.toContain("from '../index'");
    expect(source).not.toContain('from "../../index"');
    expect(source).not.toContain("from '../../index'");
  });
});
