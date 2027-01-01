import type {
  CardDefinitionId,
  CardInstanceId,
  TemporaryProgramInstallReturn,
} from "@netgrid/shared";
import type { FreeProgramInstallExecutionResult } from "./free-program-install-execution";

export type TemporaryProgramInstallPostInstallSideEffectPlan = {
  kind: "temporary_program_install";
  installedProgramId: CardInstanceId;
  selectedProgramId: CardInstanceId;
  sourceCardId?: CardInstanceId | undefined;
  sourceCardDefinitionId: CardDefinitionId;
  temporaryReturnNeeded: boolean;
  sourceTrashNeeded: false;
  oncePerRunNeeded: false;
  temporaryReturnRecord?: TemporaryProgramInstallReturn | undefined;
};

export function createTemporaryProgramInstallPostInstallSideEffectPlan(input: {
  execution: FreeProgramInstallExecutionResult;
  sourceCardDefinitionId: CardDefinitionId;
  chronicle?: NonNullable<TemporaryProgramInstallReturn["chronicle"]>;
}): TemporaryProgramInstallPostInstallSideEffectPlan {
  const temporaryReturnRecord = input.execution.temporaryReturnNeeded
    ? {
        cardId: input.execution.installedProgramId,
        sourceCardDefinitionId: input.sourceCardDefinitionId,
        ...(input.chronicle&&{chronicle:input.chronicle}),
      }
    : undefined;
  return {
    kind: "temporary_program_install",
    installedProgramId: input.execution.installedProgramId,
    selectedProgramId: input.execution.selectedProgramId,
    sourceCardId: input.execution.sourceCardId,
    sourceCardDefinitionId: input.sourceCardDefinitionId,
    temporaryReturnNeeded: input.execution.temporaryReturnNeeded,
    sourceTrashNeeded: false,
    oncePerRunNeeded: false,
    temporaryReturnRecord,
  };
}

export function applyTemporaryProgramInstallReturnPlan(
  plan: TemporaryProgramInstallPostInstallSideEffectPlan,
  callbacks: {
    recordTemporaryReturn: (record: TemporaryProgramInstallReturn) => void;
  },
): { temporaryReturnRecorded: boolean } {
  if (!plan.temporaryReturnNeeded || !plan.temporaryReturnRecord)
    return { temporaryReturnRecorded: false };
  callbacks.recordTemporaryReturn(plan.temporaryReturnRecord);
  return { temporaryReturnRecorded: true };
}
