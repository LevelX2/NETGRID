import type { CardDefinitionId, CardInstanceId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  createTemporaryProgramFreeInstallInput,
  executeFreeProgramInstallPlan,
  type FreeProgramInstallExecutionInput,
} from "./free-program-install-execution";
import type { TemporaryProgramSearchInstallExecutionPlan } from "./search-install-intents";

const programId = "program_1" as CardInstanceId;
const sourceCardId = "source_card" as CardInstanceId;
const programDefinitionId = 2683187541 as CardDefinitionId;
const sourceDefinitionId = 462381168 as CardDefinitionId;

function sneakPlan(
  overrides: Partial<TemporaryProgramSearchInstallExecutionPlan> = {},
): TemporaryProgramSearchInstallExecutionPlan {
  return {
    selectedCardId: programId,
    selectedCardDefinitionId: programDefinitionId,
    sourceDefinitionId,
    sourceZone: "stack",
    destination: "install_program",
    shuffleNeeded: true,
    sourceTrashNeeded: false,
    freeInstall: true,
    temporaryReturnNeeded: true,
    isCardImplementationChoice: false,
    ...overrides,
  };
}

describe("free program install execution", () => {
  it("executes the install callback with the selected program id", () => {
    const calls: string[] = [];
    const plan: FreeProgramInstallExecutionInput = {
      selectedProgramId: programId,
      sourceZone: "stack",
      freeInstall: true,
      temporaryReturnNeeded: false,
      sourceTrashNeeded: false,
      shuffleNeeded: true,
    };

    const result = executeFreeProgramInstallPlan({
      plan,
      callbacks: {
        installProgramForFree: (cardId) => {
          calls.push(cardId);
          return cardId;
        },
      },
    });

    expect(calls).toEqual([programId]);
    expect(result).toEqual({
      ...plan,
      installedProgramId: programId,
    });
  });

  it("carries Sneak Preview temporary return and stack shuffle metadata", () => {
    const plan = createTemporaryProgramFreeInstallInput(sneakPlan());

    expect(plan).toEqual({
      selectedProgramId: programId,
      sourceZone: "stack",
      sourceCardId: undefined,
      freeInstall: true,
      temporaryReturnNeeded: true,
      sourceTrashNeeded: false,
      shuffleNeeded: true,
    });
  });

  it("carries Sneak Preview heap metadata without shuffle", () => {
    const plan = createTemporaryProgramFreeInstallInput(
      sneakPlan({
        sourceZone: "heap",
        shuffleNeeded: false,
      }),
    );

    expect(plan).toMatchObject({
      selectedProgramId: programId,
      sourceZone: "heap",
      freeInstall: true,
      temporaryReturnNeeded: true,
      sourceTrashNeeded: false,
      shuffleNeeded: false,
    });
  });

  it("fails when the install callback does not return an installed id", () => {
    expect(() =>
      executeFreeProgramInstallPlan({
        plan: createTemporaryProgramFreeInstallInput(sneakPlan()),
        callbacks: {
          installProgramForFree: () => undefined,
        },
      }),
    ).toThrow("Das kostenlose Programm konnte nicht installiert werden.");
  });
});
