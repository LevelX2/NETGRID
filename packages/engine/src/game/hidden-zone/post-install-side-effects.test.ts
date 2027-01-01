import type { CardDefinitionId, CardInstanceId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { FreeProgramInstallExecutionResult } from "./free-program-install-execution";
import {
  applyTemporaryProgramInstallReturnPlan,
  createTemporaryProgramInstallPostInstallSideEffectPlan,
} from "./post-install-side-effects";

const selectedProgramId = "selected_program" as CardInstanceId;
const installedProgramId = "installed_program" as CardInstanceId;
const sourceCardId = "source_card" as CardInstanceId;
const sourceDefinitionId = 462381168 as CardDefinitionId;

function execution(
  overrides: Partial<FreeProgramInstallExecutionResult> = {},
): FreeProgramInstallExecutionResult {
  return {
    selectedProgramId,
    installedProgramId,
    sourceZone: "stack",
    sourceCardId,
    freeInstall: true,
    temporaryReturnNeeded: false,
    sourceTrashNeeded: false,
    shuffleNeeded: true,
    ...overrides,
  };
}

describe("hidden-zone post-install side effects", () => {
  it("plans and records Sneak Preview temporary return", () => {
    const plan = createTemporaryProgramInstallPostInstallSideEffectPlan({
      execution: execution({
        temporaryReturnNeeded: true,
        sourceTrashNeeded: false,
      }),
      sourceCardDefinitionId: sourceDefinitionId,
    });
    const records: unknown[] = [];
    const result = applyTemporaryProgramInstallReturnPlan(plan, {
      recordTemporaryReturn: (record) => records.push(record),
    });

    expect(plan).toMatchObject({
      kind: "temporary_program_install",
      installedProgramId,
      selectedProgramId,
      temporaryReturnNeeded: true,
      sourceTrashNeeded: false,
      oncePerRunNeeded: false,
    });
    expect(records).toEqual([
      {
        cardId: installedProgramId,
        sourceCardDefinitionId: sourceDefinitionId,
      },
    ]);
    expect(result).toEqual({ temporaryReturnRecorded: true });
  });

  it("does not create Sneak source-trash or once-per-run side effects", () => {
    const plan = createTemporaryProgramInstallPostInstallSideEffectPlan({
      execution: execution({ temporaryReturnNeeded: false }),
      sourceCardDefinitionId: sourceDefinitionId,
    });
    const records: unknown[] = [];

    expect(
      applyTemporaryProgramInstallReturnPlan(plan, {
        recordTemporaryReturn: (record) => records.push(record),
      }),
    ).toEqual({ temporaryReturnRecorded: false });
    expect(plan.temporaryReturnRecord).toBeUndefined();
    expect(plan.sourceTrashNeeded).toBe(false);
    expect(plan.oncePerRunNeeded).toBe(false);
    expect(records).toEqual([]);
  });
});
