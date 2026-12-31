import { createChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  LegalAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  handleTopFiveProgramInstallActivation,
  searchStackInstallTargets,
  searchStackToGripTargets,
  searchTrashToGripTargets,
  temporaryProgramInstallSourceOptions,
  startLookTopStackShowToCorpThenInstallMatchingActivation,
  startLookTopStackTakeMatchingActivation,
  startSearchStackInstallActivation,
  buildDirectStackInstallChoiceForHost,
  startSearchStackToGripActivation,
  startSearchTrashToGripActivation,
  startTemporaryProgramInstallSourceActivation,
  type HiddenZoneSearchActivationHost,
} from "./search-choice-activations";

const sourceCardId = "source" as CardInstanceId;
const sourceDefinitionId = 2523707740 as CardDefinitionId;

function card(
  id: string,
  type: CardDefinition["type"],
  title = id,
  memoryCost = 0,
): CardDefinition {
  return {
    id: syntheticCardDefinitionId(id),
    title,
    type,
    memoryCost,
    subtypes: [],
    side: "runner",
    implementationStatus: "playable_mvp",
    rulesText: "",
    mechanics: [],
  };
}

function makeHost(
  input: {
    stack?: CardInstanceId[];
    heap?: CardInstanceId[];
    definitions?: Record<string, CardDefinition>;
    credits?: number;
    rigPrograms?: CardInstanceId[];
    canInstallIds?: CardInstanceId[];
    run?: NonNullable<HiddenZoneSearchActivationHost["state"]["run"]>;
  } = {},
): HiddenZoneSearchActivationHost {
  const definitions = input.definitions ?? {};
  const canInstallIds = new Set(input.canInstallIds ?? []);
  return {
    legalAction: {
      side: "runner",
      payload: { cardId: sourceCardId },
    } as unknown as LegalAction,
    state: {
      cardInstances: Object.fromEntries(
        Object.entries(definitions).map(([id, definition]) => [
          id,
          {
            instanceId: id,
            definitionId: definition.id,
            owner: "runner",
            controller: "runner",
            zone: {
              side: "runner",
              zone: input.heap?.includes(id) ? "heap" : "stack",
            },
            faceup: input.heap?.includes(id) === true,
            rezzed: false,
            advancementCounters: 0,
            strengthModifier: 0,
          },
        ]),
      ),
      stateVersion: 10,
      pendingChoice: undefined,
      randomCounter: 3,
      run: input.run,
      runner: {
        stack: input.stack ?? [],
        heap: input.heap ?? [],
        grip: [],
        credits: input.credits ?? 5,
        memoryUsed: 0,
        rig: {
          programs: input.rigPrograms ?? [],
          hardware: [],
          resources: [sourceCardId],
        },
      },
    } as unknown as HiddenZoneSearchActivationHost["state"],
    cards: {
      definitionFor: (cardId) => definitions[cardId] ?? card(cardId, "program"),
      isUniqueRunnerDefinitionInstalled: () => false,
    },
    install: {
      canInstallRunnerProgramFromZone: (cardId) => canInstallIds.has(cardId),
    },
    runnerMemoryLimit: () => 4,
    shuffleRunnerStack: () => undefined,
  };
}

describe("hidden-zone search choice activations", () => {
  it.each(["heap", "stack", "normal", "free", "two_reserved_credits"] as const)(
    "preserves complete duplicate-title options and target-query counts for %s",
    (variant) => {
      const ids = Array.from(
        { length: 48 },
        (_, index) =>
          `duplicate_${String(index).padStart(2, "0")}` as CardInstanceId,
      );
      const matching = ids.filter((_, index) => index % 2 === 0);
      const allowed = matching.filter((_, index) => index % 2 === 0);
      const definitions = Object.fromEntries(
        ids.map((id, index) => [
          id,
          card(id, index % 2 === 0 ? "program" : "resource", "Same Title"),
        ]),
      );
      const host = makeHost({
        stack: variant === "heap" ? [] : ids,
        heap: variant === "heap" ? ids : [],
        definitions,
        canInstallIds: variant === "two_reserved_credits" ? allowed : matching,
      });
      const definitionFor = host.cards.definitionFor;
      const canInstall = host.install.canInstallRunnerProgramFromZone;
      const definitionCalls: CardInstanceId[] = [];
      const installCalls: CardInstanceId[] = [];
      host.cards.definitionFor = (id) => {
        definitionCalls.push(id);
        return definitionFor(id);
      };
      host.install.canInstallRunnerProgramFromZone = (id, zone, cost) => {
        installCalls.push(id);
        return canInstall(id, zone, cost);
      };
      const start = () => {
        if (variant === "heap")
          startSearchTrashToGripActivation(host, {
            sourceCardId,
            sourceDefinitionId,
            filter: "program",
          });
        else if (variant === "stack")
          startSearchStackToGripActivation(host, {
            sourceCardId,
            sourceDefinitionId,
            filter: "program",
            revealToCorp: true,
            shuffleAfterwards: true,
          });
        else // Controlled option-construction probe, not a native activation.
          host.state.pendingChoice=buildDirectStackInstallChoiceForHost(host, {
            sourceCardId,
            sourceDefinitionId,
            filter: "program",
            installCost: variant,
            shuffleAfterwards: true,
          });
      };
      const expectedOrder =
        variant === "heap"
          ? ids
          : [...ids].sort(
              (a, b) =>
                definitions[a]!.id - definitions[b]!.id ||
                (a < b ? -1 : a > b ? 1 : 0),
            );
      start();
      expect(host.state.pendingChoice?.options).toEqual(
        expectedOrder.map((id) => ({
          id: `card_${id}`,
          value: id,
          label: "Same Title",
          ...(variant === "heap" ? { publicLabel: "Same Title" } : {}),
          ...(!matching.includes(id) ? { selectable: false } : {}),
          ...(variant === "two_reserved_credits" && matching.includes(id)
            ? {
                metadata: {
                  optionKind: allowed.includes(id)
                    ? "installable_with_reserve"
                    : "not_installable_with_reserve",
                },
              }
            : {}),
        })),
      );
      expect(definitionCalls).toEqual(
        variant === "normal" || variant === "free"
          ? expectedOrder
          : [...ids, ...expectedOrder],
      );
      expect(installCalls).toEqual(
        variant === "normal" || variant === "free"
          ? ids
          : variant === "two_reserved_credits"
            ? expectedOrder.filter((id) => matching.includes(id))
            : [],
      );
      // A new call re-evaluates the current source, not a stale target set.
      delete host.state.pendingChoice;
      const changed = matching[0]!;
      if (variant === "normal" || variant === "free") {
        host.install.canInstallRunnerProgramFromZone = (id) =>
          id !== changed && matching.includes(id);
      } else {
        definitions[changed] = card(changed, "resource", "Same Title");
      }
      start();
      const updated = host.state
        .pendingChoice as HiddenZoneSearchActivationHost["state"]["pendingChoice"];
      expect(updated?.options).toHaveLength(48);
      expect(
        updated?.options.find((option) => option.value === changed)?.selectable,
      ).toBe(false);
    },
  );

  it("builds p3_37 search-to-grip pending choices with stable payload markers", () => {
    const stackProgram = "stack_program" as CardInstanceId;
    const stackResource = "stack_resource" as CardInstanceId;
    const heapProgram = "z_heap_program" as CardInstanceId;
    const heapResource = "a_heap_resource" as CardInstanceId;
    const host = makeHost({
      stack: [stackProgram, stackResource],
      heap: [heapProgram, heapResource],
      definitions: {
        [stackProgram]: card("stack_program_def", "program", "Stack Program"),
        [stackResource]: card(
          "stack_resource_def",
          "resource",
          "Stack Resource",
        ),
        [heapProgram]: card("heap_program_def", "program", "Heap Program"),
        [heapResource]: card("heap_resource_def", "resource", "Heap Resource"),
      },
    });

    expect(searchStackToGripTargets(host, "program")).toEqual([stackProgram]);
    const stackResult = startSearchStackToGripActivation(host, {
      sourceCardId,
      sourceDefinitionId,
      filter: "program",
      revealToCorp: true,
      shuffleAfterwards: true,
    });
    expect(host.state.pendingChoice?.choiceId).toBe(
      "p3_37_search_stack_to_grip_11",
    );
    expect(host.state.pendingChoice?.source).toBe(
      "p3_37.search_stack_to_grip:source:2523707740:program:reveal:shuffle:11",
    );
    expect(stackResult.publicPayload).toMatchObject({
      hiddenZoneAction: "p3_37_search_stack_to_grip",
      searchedZone: "runner_stack",
      searchRevealToCorp: true,
    });

    delete host.state.pendingChoice;
    expect(searchTrashToGripTargets(host, "program")).toEqual([heapProgram]);
    const trashResult = startSearchTrashToGripActivation(host, {
      sourceCardId,
      sourceDefinitionId,
      filter: "program",
    });
    expect(
      (host.state.pendingChoice as unknown as { choiceId: string }).choiceId,
    ).toBe("p3_37_search_trash_to_grip_11");
    expect(trashResult.publicPayload).toMatchObject({
      hiddenZoneAction: "p3_37_search_trash_to_grip",
      searchedZone: "runner_heap",
      searchFilter: "program",
    });
    expect(
      (host.state.pendingChoice as unknown as { options: unknown[] }).options,
    ).toMatchObject([
      { value: heapProgram },
      { value: heapResource, selectable: false },
    ]);
  });

  it("builds top-n take matching activation with stable cost and reveal metadata", () => {
    const program = "program" as CardInstanceId;
    const resource = "resource" as CardInstanceId;
    const outside = "outside_program" as CardInstanceId;
    const host = makeHost({
      stack: [program, resource, outside],
      definitions: {
        [program]: card("program_def", "program", "Program"),
        [outside]: card("outside_def", "program", "Outside Program"),
        [resource]: card("resource_def", "resource", "Resource"),
      },
      credits: 1,
    });

    const before = [...host.state.runner.stack];
    const result = startLookTopStackTakeMatchingActivation(host, {
      sourceCardId,
      sourceDefinitionId,
      count: 2,
      allowedTypes: ["program"],
      costPerTaken: 1,
      revealTakenToCorp: true,
      shuffleRemainder: true,
    });

    expect(host.state.pendingChoice?.choiceId).toBe(
      "p3_37_look_top_stack_take_matching_11",
    );
    expect(host.state.pendingChoice?.maxSelections).toBe(1);
    expect(host.state.pendingChoice?.options.map(option => option.value)).toEqual([program, resource]);
    expect(host.state.pendingChoice?.options.find(option => option.value === program)?.selectable).not.toBe(false);
    expect(host.state.runner.stack).toEqual(before);
    expect(host.state.pendingChoice?.options[1]).toMatchObject({
      value: resource,
      selectable: false,
    });
    expect(result.publicPayload).toMatchObject({
      hiddenZoneAction: "p3_37_look_top_stack_take_matching",
      privateLookCount: 2,
      costPerTaken: 1,
    });
  });

  it("builds p3_38 search stack install activation from installable candidates", () => {
    const installable = "installable" as CardInstanceId;
    const blocked = "blocked" as CardInstanceId;
    const host = makeHost({
      stack: [installable, blocked],
      canInstallIds: [installable],
      definitions: {
        [installable]: card("installable_def", "program", "Installable"),
        [blocked]: card("blocked_def", "program", "Blocked"),
      },
    });

    expect(searchStackInstallTargets(host, "program", "free")).toEqual([
      installable,
    ]);
    const input={sourceCardId,sourceDefinitionId,filter:"program" as const,installCost:"free" as const,shuffleAfterwards:true as const};
    const preview=buildDirectStackInstallChoiceForHost(host,input);
    expect(preview.choiceId).toBe("p3_38_search_stack_install_11");
    expect(preview).toMatchObject({sourceCardInstanceId:sourceCardId,sourceCardDefinitionId:sourceDefinitionId});
    expect(preview.options[1]).toMatchObject({value:blocked,selectable:false});
    // This typed preview has no active native free-start capability.
    expect(()=>startSearchStackInstallActivation(host,input)).toThrow("direct_stack_install_profile_invalid");
    expect(host.state.pendingChoice).toBeUndefined();
  });

  it("starts p3_38 Mystery Box with a Corp review before Runner program choice", () => {
    const program = "program" as CardInstanceId;
    const resource = "resource" as CardInstanceId;
    const run = { runId: 1 };
    const host = makeHost({
      run: run as NonNullable<HiddenZoneSearchActivationHost["state"]["run"]>,
      stack: [program, resource],
      rigPrograms: [sourceCardId],
      canInstallIds: [program],
      definitions: {
        [sourceCardId]: card(
          "revealed_stack_program_install",
          "program",
          "Mystery Box",
        ),
        [program]: card("program_def", "program", "Program"),
        [resource]: card("resource_def", "resource", "Resource"),
      },
    });

    // Controlled same-transition reservation by another independent producer.
    const output=createChronicleOutputContext(host.state);
    const earlierStart=output.reserveStart();
    const result = startLookTopStackShowToCorpThenInstallMatchingActivation(
      host,
      {
        sourceCardId,
        sourceDefinitionId,
        count: 5,
        allowedTypes: ["program"],
        installCost: "free",
        trashSourceIfInstalled: true,
        shuffleAfterwards: true,
      },
      output,
    );

    expect(result.publicPayload).toMatchObject({
      hiddenZoneAction:
        "p3_38_look_top_stack_show_to_corp_then_install_matching",
      revealCount: 2,
      programFound: true,
      choiceVisibility: "corp_review",
      shufflePerformed: false,
    });
    expect(host.state.pendingChoice).toMatchObject({
      choiceId: "p3_38_revealed_stack_program_install_corp_review_11",
      side: "corp",
      source: `p3_38.revealed_stack_program_install_corp_review:${sourceCardId}:${sourceDefinitionId}:${program},${resource}:11`,
      visibility: "public",
      minSelections: 1,
      maxSelections: 1,
    });
    expect(
      host.state.pendingChoice?.options.map((option) => option.id),
    ).toEqual([`shown_${program}`, `shown_${resource}`, "done"]);
    expect(host.state.pendingChoice?.revealedStackInstallChronicle).toMatchObject({originStateVersion:11,startId:earlierStart.startId+1,step:0});
    expect(host.legalAction.revealedStackInstallChronicle?.cursor.startId).toBe(earlierStart.startId+1);
    expect(host.state.run?.successfulRunAbilityUsedSourceIds).toBeUndefined();
  });

  it("builds Sneak Preview source activation from heap and stack options", () => {
    const heapProgram = "heap_program" as CardInstanceId;
    const stackProgram = "stack_program" as CardInstanceId;
    const host = makeHost({
      stack: [stackProgram],
      heap: [heapProgram],
      canInstallIds: [heapProgram, stackProgram],
      definitions: {
        [heapProgram]: card("heap_program_def", "program", "Heap Program"),
        [stackProgram]: card("stack_program_def", "program", "Stack Program"),
      },
    });

    expect(
      temporaryProgramInstallSourceOptions(host).map((option) => option.value),
    ).toEqual(["heap", "stack"]);
    startTemporaryProgramInstallSourceActivation(host, {
      sourcePrefix: "p3_38.stack_or_trash_program_install",
      sourceCardId: "sneak_preview_instance" as CardInstanceId,
      sourceDefinitionId: 4073938019 as CardDefinitionId,
    });

    expect(host.state.pendingChoice?.choiceId).toBe(
      "v1911_temporary_program_install_source_11",
    );
    expect(host.state.pendingChoice?.source).toBe(
      "p3_38.stack_or_trash_program_install_source:sneak_preview_instance:4073938019:11",
    );
    expect(host.legalAction.payload).toMatchObject({
      hiddenZoneAction: "temporary_program_install_source_choice",
      choiceVisibility: "runner_private",
    });
  });

  it("starts Mystery Box public install choice without changing payload fields", () => {
    const program = "program" as CardInstanceId;
    const resource = "resource" as CardInstanceId;
    const run = { runId: 1 };
    const host = makeHost({
      run: run as NonNullable<HiddenZoneSearchActivationHost["state"]["run"]>,
      stack: [program, resource],
      rigPrograms: [sourceCardId],
      definitions: {
        [sourceCardId]: card(
          "revealed_stack_program_install",
          "program",
          "Mystery Box",
        ),
        [program]: card("program_def", "program", "Program"),
        [resource]: card("resource_def", "resource", "Resource"),
      },
    });

    const result = handleTopFiveProgramInstallActivation(host);

    expect(result.handled).toBe(true);
    expect(host.state.pendingChoice?.choiceId).toBe(
      "v1915_revealed_stack_program_install_11",
    );
    expect(host.state.pendingChoice?.visibility).toBe("public");
    expect(host.legalAction.payload).toMatchObject({
      cardId: sourceCardId,
      programFound: true,
      choiceVisibility: "public",
    });
    expect(host.state.run?.successfulRunAbilityUsedSourceIds).toEqual([
      sourceCardId,
    ]);
  });
});
