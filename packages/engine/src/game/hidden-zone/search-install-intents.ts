import {
  readChoiceBindings,
  type CardDefinitionId,
  type CardInstanceId,
  type ChoiceRequest,
} from "@netgrid/shared";
import {
  resolvePaidStackProgramInstallSelection,
  resolveTemporaryProgramSearchInstallSelection,
  temporaryProgramInstallSourceZone,
} from "./search-choice-resolvers";

type HiddenZonePayload = Record<string, string | number | boolean>;

export type SearchInstallSourceZone = "stack" | "heap";
export type SearchInstallDestination = "install_program";

export type SearchInstallIntent = {
  selectedCardId: CardInstanceId;
  selectedCardDefinitionId: CardDefinitionId;
  sourceCardId?: CardInstanceId | undefined;
  sourceDefinitionId: CardDefinitionId;
  sourceZone: SearchInstallSourceZone;
  destination: SearchInstallDestination;
  shuffleNeeded: boolean;
  sourceTrashNeeded: boolean;
  freeInstall: boolean;
  temporaryReturnNeeded: boolean;
};

export type SearchInstallExecutionPlan = SearchInstallIntent & {
  canPay: boolean;
  needsMemory: boolean;
  shouldOpenMemoryChoice: boolean;
  canAttemptInstall: boolean;
};

export type TemporaryProgramSearchInstallExecutionPlan = SearchInstallIntent & {
  isCardImplementationChoice: boolean;
};

export function resolvePaidStackProgramInstallIntent(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  stackCardIds: readonly CardInstanceId[];
  selectedCardDefinition:
    | {
        id: CardDefinitionId;
        type: string;
        installCost?: number | undefined;
        memoryCost?: number | undefined;
      }
    | undefined;
  availableInstallCredits: number;
  runnerMemoryUsed: number;
  runnerMemoryLimit: number;
  sourceDefinitionId: CardDefinitionId;
}): SearchInstallExecutionPlan {
  const selection = resolvePaidStackProgramInstallSelection({
    choice: input.choice,
    selectedCardId: input.selectedCardId,
    stackCardIds: input.stackCardIds,
    isSelectedProgram: input.selectedCardDefinition?.type === "program",
  });
  const selectedDefinition = input.selectedCardDefinition;
  if (!selectedDefinition)
    throw new Error("Self-Modifying Code kann nur Programme installieren.");
  const sourceCardId = readChoiceBindings(
    input.choice?.source,
    "v1911.hidden_stack_program_install",
  )?.sourceCardId;
  const installCost = selectedDefinition.installCost ?? 0;
  const memoryCost = selectedDefinition.memoryCost ?? 0;
  const canPay = input.availableInstallCredits >= installCost;
  const needsMemory =
    input.runnerMemoryUsed + memoryCost > input.runnerMemoryLimit;
  return {
    selectedCardId: selection.selectedCardId,
    selectedCardDefinitionId: selectedDefinition.id,
    sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    sourceZone: "stack",
    destination: "install_program",
    shuffleNeeded: selection.shuffleNeeded,
    sourceTrashNeeded: true,
    freeInstall: false,
    temporaryReturnNeeded: false,
    canPay,
    needsMemory,
    shouldOpenMemoryChoice: canPay && needsMemory,
    canAttemptInstall: canPay,
  };
}

export function resolveTemporaryProgramSearchInstallIntent(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  legalTargetIdsForSourceZone: (
    sourceZone: SearchInstallSourceZone,
  ) => readonly CardInstanceId[];
  selectedCardDefinition:
    | {
        id: CardDefinitionId;
        type: string;
      }
    | undefined;
  defaultSourceDefinitionId: CardDefinitionId | undefined;
}): TemporaryProgramSearchInstallExecutionPlan {
  const sourceZone = temporaryProgramInstallSourceZone(input.choice);
  const selection = resolveTemporaryProgramSearchInstallSelection({
    choice: input.choice,
    selectedCardId: input.selectedCardId,
    legalTargetIds: sourceZone
      ? input.legalTargetIdsForSourceZone(sourceZone)
      : [],
    defaultSourceDefinitionId: input.defaultSourceDefinitionId,
  });
  const selectedDefinition = input.selectedCardDefinition;
  if (!selectedDefinition || selectedDefinition.type !== "program")
    throw new Error(
      "Die temporaere Programminstallation darf nur Programme installieren.",
    );
  const sourceCardId = readChoiceBindings(
    input.choice?.source,
    "p3_38.stack_or_trash_program_install",
  )?.sourceCardId;
  return {
    selectedCardId: selection.selectedCardId,
    selectedCardDefinitionId: selectedDefinition.id,
    sourceCardId,
    sourceDefinitionId: selection.sourceDefinitionId,
    sourceZone: selection.sourceZone,
    destination: "install_program",
    shuffleNeeded: selection.shuffleNeeded,
    sourceTrashNeeded: false,
    freeInstall: true,
    temporaryReturnNeeded: true,
    isCardImplementationChoice: selection.isCardImplementationChoice,
  };
}

export function buildTemporaryProgramSearchInstallResolvedPayload(
  plan: TemporaryProgramSearchInstallExecutionPlan,
): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    hiddenZoneAction: plan.isCardImplementationChoice
      ? "p3_38_stack_or_trash_program_install"
      : "temporary_program_install",
    sourceDefinitionId: plan.sourceDefinitionId,
    searchReveal: plan.sourceZone === "stack" ? "public" : "hidden",
    searchDestination: plan.destination,
    searchShuffleAfter: plan.shuffleNeeded,
    shuffled: plan.shuffleNeeded,
    temporaryInstall: plan.temporaryReturnNeeded,
    selectedCount: 1,
    installedProgramDefinitionId: plan.selectedCardDefinitionId,
    ...(plan.sourceZone === "stack"
      ? {
          publicRevealKind: "reveal",
          publicRevealDefinitionId: plan.selectedCardDefinitionId,
        }
      : {}),
  };
}

export function buildPaidStackProgramInstallMemoryDeferredPayload(
  plan: SearchInstallExecutionPlan,
  input: {
    installDeferredForMemory: boolean;
  },
): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    sourceDefinitionId: plan.sourceDefinitionId,
    hiddenZoneAction: "hidden_stack_program_install",
    publicRevealKind: "reveal",
    publicRevealDefinitionId: plan.selectedCardDefinitionId,
    selectedCount: 1,
    searchDestination: plan.destination,
    shuffled: plan.shuffleNeeded,
    installDeferredForMemory: input.installDeferredForMemory,
    installed: false,
  };
}

export function buildPaidStackProgramInstallResolvedPayload(
  plan: SearchInstallExecutionPlan,
  input: {
    installed: boolean;
  },
): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    sourceDefinitionId: plan.sourceDefinitionId,
    hiddenZoneAction: "hidden_stack_program_install",
    publicRevealKind: "reveal",
    publicRevealDefinitionId: plan.selectedCardDefinitionId,
    selectedCount: 1,
    searchDestination: input.installed ? "runner_rig" : "runner_stack",
    shuffled: plan.shuffleNeeded,
    installed: input.installed,
    ...(!plan.canPay ? { installBlockedReason: "insufficient_credits" } : {}),
  };
}
