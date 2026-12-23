import { choiceSource, isChoiceSource } from "@netgrid/shared";
import type {
  ChoiceSource,
  CardDefinition,
  CardInstance,
  CardInstanceId,
  ChoiceRequest,
} from "@netgrid/shared";

/** Current installed form, shared by admission and mandatory MU replacement. */
export function runnerInstalledProgramMemoryCost(
  instance:
    Pick<CardInstance, "definitionId" | "installedAsRunnerProgram"> | undefined,
  definition: Pick<CardDefinition, "id" | "memoryCost">,
): number {
  if (!instance || instance.definitionId !== definition.id)
    throw new Error(
      "Die installierten Programm-MU haben keine gültige Kartenbindung.",
    );
  const memoryCost =
    instance.installedAsRunnerProgram?.memoryCost ?? definition.memoryCost ?? 0;
  if (!Number.isSafeInteger(memoryCost) || memoryCost < 0)
    throw new Error("Die installierten Programm-MU sind ungültig.");
  return memoryCost;
}

export const RUNNER_PROGRAM_INSTALL_MEMORY_CHOICE_PREFIX =
  "runner.program_install_memory";

export type RunnerProgramInstallMemoryContinuationKind =
  "hidden_search" | "nonsearch" | "access";

export type RunnerProgramInstallMemoryContinuation = {
  kind: RunnerProgramInstallMemoryContinuationKind;
  targetCardId: CardInstanceId;
  originalChoiceId: string;
  /** The interrupted choice, or for `access` its route, which is no choice. */
  originalChoiceSource: string;
  automaticFreedMemory: number;
};

export function runnerProgramInstallMemoryDeficit(input: {
  memoryUsed: number;
  targetMemoryCost: number;
  memoryLimit: number;
  automaticFreedMemory?: number;
}): number {
  return Math.max(
    0,
    input.memoryUsed +
      input.targetMemoryCost -
      Math.max(0, input.automaticFreedMemory ?? 0) -
      input.memoryLimit,
  );
}

export function runnerProgramInstallMemoryReachable(input: {
  memoryUsed: number;
  targetMemoryCost: number;
  memoryLimit: number;
  trashableMemoryCosts: readonly number[];
  automaticFreedMemory?: number;
}): boolean {
  const maximumSelectableFreedMemory = input.trashableMemoryCosts.reduce(
    (sum, amount) => sum + Math.max(0, amount),
    0,
  );
  return (
    runnerProgramInstallMemoryDeficit(input) <= maximumSelectableFreedMemory
  );
}

export function buildRunnerProgramInstallMemoryChoice(input: {
  stateVersion: number;
  kind: RunnerProgramInstallMemoryContinuationKind;
  targetCardId: CardInstanceId;
  originalChoiceId: string;
  originalChoiceSource: string;
  automaticFreedMemory?: number;
  options: ChoiceRequest["options"];
}): ChoiceRequest {
  if (input.options.length === 0)
    throw new Error(
      "Es gibt kein installiertes Programm zum Freimachen von MU.",
    );
  const automaticFreedMemory = Math.max(
    0,
    Math.floor(input.automaticFreedMemory ?? 0),
  );
  return {
    choiceId: `runner_program_install_memory_${input.stateVersion + 1}`,
    side: "runner",
    source: choiceSource(
      RUNNER_PROGRAM_INSTALL_MEMORY_CHOICE_PREFIX,
      input.kind,
      input.targetCardId,
      automaticFreedMemory,
      encodeURIComponent(input.originalChoiceId),
      encodeURIComponent(input.originalChoiceSource),
    ),
    prompt: "Programme vor Installation trashen",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: input.options.length,
    stateVersion: input.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

export function parseRunnerProgramInstallMemoryContinuation(
  source: string,
): RunnerProgramInstallMemoryContinuation | undefined {
  const parts = source.split(":");
  const [
    prefix,
    kind,
    targetCardId,
    automaticFreedMemoryRaw,
    originalChoiceIdRaw,
    originalChoiceSourceRaw,
  ] = parts;
  if (
    parts.length !== 6 ||
    prefix !== RUNNER_PROGRAM_INSTALL_MEMORY_CHOICE_PREFIX ||
    (kind !== "hidden_search" && kind !== "nonsearch" && kind !== "access") ||
    !targetCardId ||
    !automaticFreedMemoryRaw ||
    !/^(0|[1-9]\d*)$/.test(automaticFreedMemoryRaw) ||
    !originalChoiceIdRaw ||
    !originalChoiceSourceRaw
  )
    return undefined;
  const automaticFreedMemory = Number(automaticFreedMemoryRaw);
  if (!Number.isSafeInteger(automaticFreedMemory)) return undefined;
  try {
    return {
      kind,
      targetCardId: targetCardId as CardInstanceId,
      automaticFreedMemory,
      originalChoiceId: decodeURIComponent(originalChoiceIdRaw),
      originalChoiceSource: decodeURIComponent(originalChoiceSourceRaw),
    };
  } catch (error) {
    if (error instanceof URIError) return undefined;
    throw error;
  }
}

/** Only a registered choice may be reopened after making room in memory. */
export function interruptedProgramInstallChoiceSource(
  continuation: RunnerProgramInstallMemoryContinuation,
): ChoiceSource {
  if (!isChoiceSource(continuation.originalChoiceSource))
    throw new Error("Die unterbrochene Installationschoice ist unbekannt.");
  return continuation.originalChoiceSource;
}

export function resolveRunnerProgramInstallMemoryTrashSelection(input: {
  choice: ChoiceRequest;
  selectedOptionIds: readonly string[];
  installedProgramIds: readonly CardInstanceId[];
  memoryUsed: number;
  targetMemoryCost: number;
  memoryLimit: number;
  memoryCostFor: (cardId: CardInstanceId) => number;
  usesMemory: (cardId: CardInstanceId) => boolean;
}): {
  continuation: RunnerProgramInstallMemoryContinuation;
  trashCardIds: CardInstanceId[];
  freedMemory: number;
} {
  const continuation = parseRunnerProgramInstallMemoryContinuation(
    input.choice.source,
  );
  if (!continuation)
    throw new Error("Die MU-Installationsfortsetzung ist ungültig.");
  const selectedCardIds = input.selectedOptionIds.map((optionId) => {
    const option = input.choice.options.find(
      (candidate) => candidate.id === optionId,
    );
    if (typeof option?.value !== "string")
      throw new Error("Die MU-Auswahl enthält eine ungültige Option.");
    return option.value as CardInstanceId;
  });
  const trashCardIds = [...new Set(selectedCardIds)];
  if (trashCardIds.length !== selectedCardIds.length)
    throw new Error("Die MU-Auswahl enthält doppelte Programme.");
  if (trashCardIds.length === 0)
    throw new Error("Es wurde kein Programm zum Freimachen von MU gewählt.");
  for (const cardId of trashCardIds) {
    if (!input.installedProgramIds.includes(cardId))
      throw new Error("Die MU-Auswahl enthält kein installiertes Programm.");
  }
  const freedMemory = trashCardIds.reduce(
    (sum, cardId) =>
      sum + (input.usesMemory(cardId) ? input.memoryCostFor(cardId) : 0),
    0,
  );
  if (
    runnerProgramInstallMemoryDeficit({
      memoryUsed: input.memoryUsed,
      targetMemoryCost: input.targetMemoryCost,
      memoryLimit: input.memoryLimit,
      automaticFreedMemory: continuation.automaticFreedMemory + freedMemory,
    }) > 0
  )
    throw new Error("Die MU-Auswahl macht nicht genug MU frei.");
  return { continuation, trashCardIds, freedMemory };
}
