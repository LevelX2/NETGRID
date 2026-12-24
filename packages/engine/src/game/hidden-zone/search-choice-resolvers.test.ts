import type { CardInstanceId, ChoiceRequest } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  resolveLookTopStackTakeMatchingSelection,
  resolveRevealedStackProgramInstallSelection,
  resolveSearchStackInstallSelection,
  resolveSearchToGripSelection,
  resolvePaidStackProgramInstallSelection,
  resolveTemporaryProgramSearchInstallSelection,
} from "./search-choice-resolvers";

function choice(overrides: Partial<ChoiceRequest>): ChoiceRequest {
  return {
    choiceId: "choice_1",
    side: "runner",
    source: "setup.mulligan",
    prompt: "Test",
    kind: "select_cards",
    options: [],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: 1,
    visibility: "hidden_info_barrier",
    ...overrides,
  };
}

describe("hidden-zone search choice resolvers", () => {
  it("validates search-to-grip selections without mutating inputs", () => {
    const selectedCardId = "stack_program" as CardInstanceId;
    const legalTargetIds = [selectedCardId] as CardInstanceId[];
    const heapCardId = "heap_program" as CardInstanceId;
    const heapTargets = [heapCardId];
    const beforeTargets = [...legalTargetIds];
    const legalTargetIdsFor: Parameters<
      typeof resolveSearchToGripSelection
    >[0]["legalTargetIdsFor"] = ({ sourceZone, filter }) =>
      sourceZone === "stack" && filter === "program"
        ? legalTargetIds
        : sourceZone === "heap" && filter === "any_card"
          ? heapTargets
          : [];

    const result = resolveSearchToGripSelection({
      choice: choice({
        source:
          "p3_37.search_stack_to_grip:source_card:462381168:program:reveal:shuffle:13",
      }),
      selectedCardId,
      legalTargetIdsFor,
    });

    expect(result).toEqual({
      sourceCardId: "source_card",
      sourceDefinitionId: 462381168,
      filter: "program",
      sourceZone: "stack",
      selectedCardId,
      revealToCorp: true,
      shuffleNeeded: true,
    });
    expect(legalTargetIds).toEqual(beforeTargets);
    expect(() =>
      resolveSearchToGripSelection({
        choice: choice({
          source:
            "p3_37.search_trash_to_grip:source_card:462381168:any_card:13",
        }),
        selectedCardId,
        legalTargetIdsFor,
      }),
    ).toThrow("Die gewaehlte Karte ist fuer diese Suche nicht legal.");

    const heapResult = resolveSearchToGripSelection({
      choice: choice({
        source: "p3_37.search_trash_to_grip:source_card:462381168:any_card:13",
      }),
      selectedCardId: heapCardId,
      legalTargetIdsFor,
    });
    expect(heapResult).toMatchObject({
      sourceZone: "heap",
      selectedCardId: heapCardId,
      shuffleNeeded: false,
    });
    expect(legalTargetIds).toEqual(beforeTargets);
    expect(heapTargets).toEqual([heapCardId]);
  });

  it("validates stack-install and top-N take-matching intents", () => {
    const installProgramId = "install_program" as CardInstanceId;
    expect(
      resolveSearchStackInstallSelection({
        choice: choice({
          source:
            "p3_38.search_stack_install:source_card:462381168:program:free:shuffle:3",
        }),
        selectedCardId: installProgramId,
        legalTargetIdsFor: () => [installProgramId],
      }),
    ).toEqual({
      sourceCardId: "source_card",
      sourceDefinitionId: 462381168,
      filter: "program",
      installCost: "free",
      selectedCardId: installProgramId,
      shuffleNeeded: true,
    });

    const takenCardId = "taken_program" as CardInstanceId;
    expect(
      resolveLookTopStackTakeMatchingSelection({
        choice: choice({
          source:
            "p3_37.look_top_stack_take_matching:source_card:462381168:5:program,event:2:reveal:shuffle:8",
          options: [takenCardId, "other_card"].map((id) => ({
            id: `card_${id}`,
            value: id,
            label: id,
          })),
        }),
        selectedCardIds: [takenCardId],
        topCardIdsForCount: () => [takenCardId, "other_card" as CardInstanceId],
        legalTargetIdsFor: () => [takenCardId],
        runnerCredits: 2,
      }),
    ).toEqual({
      sourceCardId: "source_card",
      sourceDefinitionId: 462381168,
      count: 5,
      allowedTypes: ["program", "event"],
      costPerTaken: 2,
      selectedCardIds: [takenCardId],
      paidCredits: 2,
      shuffleNeeded: true,
    });
    expect(() =>
      resolveLookTopStackTakeMatchingSelection({
        choice: choice({
          source:
            "p3_37.look_top_stack_take_matching:source_card:462381168:5:program:2:reveal:shuffle:8",
          options: [
            {
              id: `card_${takenCardId}`,
              value: takenCardId,
              label: takenCardId,
            },
          ],
        }),
        selectedCardIds: [takenCardId],
        topCardIdsForCount: () => [takenCardId],
        legalTargetIdsFor: () => [takenCardId],
        runnerCredits: 1,
      }),
    ).toThrow("Der Runner kann die gewaehlten Stack-Karten nicht bezahlen.");
  });

  it("validates SMC, Sneak Preview and Mystery Box install selections", () => {
    const programId = "program" as CardInstanceId;
    expect(
      resolvePaidStackProgramInstallSelection({
        choice: choice({
          source: "v1911.hidden_stack_program_install:source_card:8",
        }),
        selectedCardId: programId,
        stackCardIds: [programId],
        isSelectedProgram: true,
      }),
    ).toEqual({
      selectedCardId: programId,
      shuffleNeeded: true,
    });

    expect(
      resolveTemporaryProgramSearchInstallSelection({
        choice: choice({
          source: "v1911.temporary_program_install_stack_install:8",
        }),
        selectedCardId: programId,
        legalTargetIds: [programId],
        defaultSourceDefinitionId: 932244832,
      }),
    ).toEqual({
      selectedCardId: programId,
      sourceZone: "stack",
      sourceDefinitionId: 932244832,
      isCardImplementationChoice: false,
      shuffleNeeded: true,
    });

    expect(
      resolveTemporaryProgramSearchInstallSelection({
        choice: choice({
          source: "p3_38.stack_or_trash_program_install:source_card:322:heap:8",
        }),
        selectedCardId: programId,
        legalTargetIds: [programId],
        defaultSourceDefinitionId: undefined,
      }),
    ).toEqual({
      selectedCardId: programId,
      sourceZone: "heap",
      sourceDefinitionId: 322,
      isCardImplementationChoice: true,
      shuffleNeeded: true,
    });

    expect(
      resolveRevealedStackProgramInstallSelection({
        choice: choice({
          source:
            "v1915.revealed_stack_program_install:source_card:top_a,top_b:8",
        }),
        selectedCardId: programId,
        currentTopCardIds: [programId],
        isSelectedProgram: true,
      }),
    ).toEqual({
      sourceCardId: "source_card",
      selectedCardId: programId,
      shuffleNeeded: true,
    });
    expect(() =>
      resolvePaidStackProgramInstallSelection({
        choice: choice({
          source: "v1911.hidden_stack_program_install:source_card:8",
        }),
        selectedCardId: programId,
        stackCardIds: [programId],
        isSelectedProgram: false,
      }),
    ).toThrow("Self-Modifying Code kann nur Programme installieren.");
  });
});
