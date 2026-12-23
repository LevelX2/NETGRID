import {
  isChoiceSourceOf,
  readChoiceBindings,
  choiceSourceKind,
} from "@netgrid/shared";
import type {
  CardToGripSearchFilter,
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
} from "@netgrid/shared";

type SearchSourceZone = "heap" | "stack";
type SearchInstallCost = "normal" | "free" | "two_reserved_credits";
type SearchCardType = "program" | "event" | "hardware" | "resource";

export type SearchToGripSelectionResult = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  filter: CardToGripSearchFilter;
  sourceZone: SearchSourceZone;
  selectedCardId: CardInstanceId;
  revealToCorp: boolean;
  shuffleNeeded: boolean;
};

export type SearchToGripSelectionsResult = Omit<
  SearchToGripSelectionResult,
  "selectedCardId"
> & {
  selectedCardIds: CardInstanceId[];
};

export type SearchStackInstallSelectionResult = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  filter: "program";
  installCost: SearchInstallCost;
  selectedCardId: CardInstanceId;
  shuffleNeeded: true;
};

export type LookTopStackTakeMatchingSelectionResult = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  count: number;
  allowedTypes: readonly SearchCardType[];
  costPerTaken: number;
  selectedCardIds: CardInstanceId[];
  paidCredits: number;
  shuffleNeeded: boolean;
};

export type TemporaryProgramSelectionResult = {
  selectedCardId: CardInstanceId;
  sourceZone: SearchSourceZone;
  sourceDefinitionId: CardDefinitionId;
  isCardImplementationChoice: boolean;
  shuffleNeeded: boolean;
};

export type PaidStackProgramInstallSelectionResult = {
  selectedCardId: CardInstanceId;
  shuffleNeeded: true;
};

export type RevealedStackProgramInstallSelectionResult = {
  sourceCardId: CardInstanceId;
  selectedCardId: CardInstanceId;
  shuffleNeeded: true;
};

export function resolveSearchToGripSelection(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  legalTargetIdsFor: (input: {
    sourceZone: SearchSourceZone;
    filter: CardToGripSearchFilter;
  }) => readonly CardInstanceId[];
}): SearchToGripSelectionResult {
  const result = resolveSearchToGripSelections({
    ...input,
    selectedCardIds: input.selectedCardId ? [input.selectedCardId] : [],
  });
  const selectedCardId = result.selectedCardIds[0];
  if (!selectedCardId)
    throw new Error("Die gewaehlte Karte ist fuer diese Suche nicht legal.");
  return {
    sourceCardId: result.sourceCardId,
    sourceDefinitionId: result.sourceDefinitionId,
    filter: result.filter,
    sourceZone: result.sourceZone,
    selectedCardId,
    revealToCorp: result.revealToCorp,
    shuffleNeeded: result.shuffleNeeded,
  };
}

export function resolveSearchToGripSelections(input: {
  choice: ChoiceRequest | undefined;
  selectedCardIds: readonly CardInstanceId[];
  legalTargetIdsFor: (input: {
    sourceZone: SearchSourceZone;
    filter: CardToGripSearchFilter;
  }) => readonly CardInstanceId[];
}): SearchToGripSelectionsResult {
  const choice = input.choice;
  if (!choice)
    throw new Error("Es ist keine CardImplementation-Search-Choice offen.");
  const stackSearch = readChoiceBindings(
    choice.source,
    "p3_37.search_stack_to_grip",
  );
  const bindings =
    stackSearch ??
    readChoiceBindings(choice.source, "p3_37.search_trash_to_grip");
  if (
    !bindings?.sourceCardId ||
    !bindings.sourceDefinitionId ||
    !bindings.filter
  )
    throw new Error("Die CardImplementation-Search-Choice ist ungueltig.");
  const { sourceCardId, sourceDefinitionId, filter } = bindings;
  const sourceZone = stackSearch ? "stack" : "heap";
  const legalTargetIds = input.legalTargetIdsFor({ sourceZone, filter });
  const selectedCardIds = [...input.selectedCardIds];
  if (
    selectedCardIds.length < choice.minSelections ||
    selectedCardIds.length > choice.maxSelections
  )
    throw new Error(
      "Die Anzahl gewaehlter Karten passt nicht zu dieser Suche.",
    );
  if (new Set(selectedCardIds).size !== selectedCardIds.length)
    throw new Error("Die gewaehlte Karte ist fuer diese Suche nicht legal.");
  if (selectedCardIds.some((cardId) => !legalTargetIds.includes(cardId)))
    throw new Error("Die gewaehlte Karte ist fuer diese Suche nicht legal.");
  return {
    sourceCardId,
    sourceDefinitionId,
    filter,
    sourceZone,
    selectedCardIds,
    revealToCorp: stackSearch?.reveal === "reveal",
    shuffleNeeded: stackSearch?.shuffle === "shuffle",
  };
}

export function resolveSearchStackInstallSelection(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  legalTargetIdsFor: (input: {
    filter: "program";
    installCost: SearchInstallCost;
  }) => readonly CardInstanceId[];
}): SearchStackInstallSelectionResult {
  const choice = input.choice;
  const bindings = readChoiceBindings(
    choice?.source,
    "p3_38.search_stack_install",
  );
  if (!bindings)
    throw new Error("Es ist keine CardImplementation-Install-Choice offen.");
  const { sourceCardId, sourceDefinitionId, filter, installCost, shuffle } =
    bindings;
  if (
    !sourceCardId ||
    !sourceDefinitionId ||
    !filter ||
    !installCost ||
    shuffle !== "shuffle"
  )
    throw new Error("Die CardImplementation-Install-Choice ist ungueltig.");
  const legalTargetIds = input.legalTargetIdsFor({
    filter,
    installCost,
  });
  if (!input.selectedCardId || !legalTargetIds.includes(input.selectedCardId))
    throw new Error("Das gewaehlte Programm ist nicht legal installierbar.");
  return {
    sourceCardId,
    sourceDefinitionId,
    filter,
    installCost,
    selectedCardId: input.selectedCardId,
    shuffleNeeded: true,
  };
}

export function resolveLookTopStackTakeMatchingSelection(input: {
  choice: ChoiceRequest | undefined;
  selectedCardIds: readonly CardInstanceId[];
  topCardIdsForCount: (count: number) => readonly CardInstanceId[];
  legalTargetIdsFor: (input: {
    count: number;
    allowedTypes: readonly SearchCardType[];
  }) => readonly CardInstanceId[];
  runnerCredits: number;
}): LookTopStackTakeMatchingSelectionResult {
  const choice = input.choice;
  const bindings = readChoiceBindings(
    choice?.source,
    "p3_37.look_top_stack_take_matching",
  );
  if (!choice || !bindings)
    throw new Error("Es ist keine Stack-Look-Choice offen.");
  const {
    sourceCardId,
    sourceDefinitionId,
    count,
    allowedTypes,
    costPerTaken,
    reveal,
    remainder,
  } = bindings;
  if (
    !sourceCardId ||
    !sourceDefinitionId ||
    !count ||
    !allowedTypes ||
    costPerTaken === undefined ||
    reveal !== "reveal" ||
    !remainder
  )
    throw new Error("Die Stack-Look-Choice ist ungueltig.");
  const topCardIds = input.topCardIdsForCount(count);
  const selectedCardIds = [...input.selectedCardIds];
  const selectedSet = new Set(selectedCardIds);
  const legalTargets = new Set(
    input.legalTargetIdsFor({ count, allowedTypes }),
  );
  if (
    selectedSet.size !== selectedCardIds.length ||
    selectedCardIds.length > choice.maxSelections ||
    topCardIds.length !== choice.options.length ||
    topCardIds.some((id, index) => choice.options[index]?.value !== id) ||
    selectedCardIds.some(
      (cardId) => !topCardIds.includes(cardId) || !legalTargets.has(cardId),
    )
  )
    throw new Error(
      "Eine gewaehlte Stack-Karte ist fuer diesen Effekt nicht legal.",
    );
  const paidCredits = selectedCardIds.length * costPerTaken;
  if (input.runnerCredits < paidCredits)
    throw new Error(
      "Der Runner kann die gewaehlten Stack-Karten nicht bezahlen.",
    );
  return {
    sourceCardId,
    sourceDefinitionId,
    count,
    allowedTypes,
    costPerTaken,
    selectedCardIds,
    paidCredits,
    shuffleNeeded: remainder === "shuffle",
  };
}

export function resolvePaidStackProgramInstallSelection(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  stackCardIds: readonly CardInstanceId[];
  isSelectedProgram: boolean;
}): PaidStackProgramInstallSelectionResult {
  const choice = input.choice;
  if (
    !choice ||
    !isChoiceSourceOf(choice.source, "v1911.hidden_stack_program_install")
  )
    throw new Error("Es ist keine Self-Modifying-Code-Choice offen.");
  if (
    !input.selectedCardId ||
    !input.stackCardIds.includes(input.selectedCardId)
  )
    throw new Error("Die gewählte Karte liegt nicht im Stack.");
  if (!input.isSelectedProgram)
    throw new Error("Self-Modifying Code kann nur Programme installieren.");
  return {
    selectedCardId: input.selectedCardId,
    shuffleNeeded: true,
  };
}

/** Zone the program comes from, `undefined` when the choice names none. */
export function temporaryProgramInstallSourceZone(
  choice: ChoiceRequest | undefined,
): SearchSourceZone | undefined {
  switch (choice && choiceSourceKind(choice.source)) {
    case "v1911.temporary_program_install_heap_install":
      return "heap";
    case "v1911.temporary_program_install_stack_install":
      return "stack";
    default:
      return readChoiceBindings(
        choice?.source,
        "p3_38.stack_or_trash_program_install",
      )?.sourceZone;
  }
}

export function resolveTemporaryProgramSearchInstallSelection(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  legalTargetIds: readonly CardInstanceId[];
  defaultSourceDefinitionId: CardDefinitionId | undefined;
}): TemporaryProgramSelectionResult {
  const choice = input.choice;
  if (!choice)
    throw new Error("Es ist keine Sneak-Preview-Programmauswahl offen.");
  const sourceZone = temporaryProgramInstallSourceZone(choice);
  if (!sourceZone) throw new Error("Die Sneak-Preview-Choice ist ungueltig.");
  const bindings = readChoiceBindings(
    choice.source,
    "p3_38.stack_or_trash_program_install",
  );
  const isCardImplementationChoice = bindings !== undefined;
  const sourceDefinitionId = bindings
    ? bindings.sourceDefinitionId
    : input.defaultSourceDefinitionId;
  if (!sourceDefinitionId)
    throw new Error("Die Sneak-Preview-Choice ist ungueltig.");
  if (!input.selectedCardId)
    throw new Error("Es wurde kein Programm fuer Sneak Preview gewaehlt.");
  if (!input.legalTargetIds.includes(input.selectedCardId))
    throw new Error("Dieses Programm ist nicht mehr legal installierbar.");
  return {
    selectedCardId: input.selectedCardId,
    sourceZone,
    sourceDefinitionId,
    isCardImplementationChoice,
    shuffleNeeded: isCardImplementationChoice || sourceZone === "stack",
  };
}

export function resolveRevealedStackProgramInstallSelection(input: {
  choice: ChoiceRequest | undefined;
  selectedCardId: CardInstanceId | undefined;
  currentTopCardIds: readonly CardInstanceId[];
  isSelectedProgram: boolean;
}): RevealedStackProgramInstallSelectionResult {
  const choice = input.choice;
  const bindings = readChoiceBindings(
    choice?.source,
    "v1915.revealed_stack_program_install",
  );
  if (!bindings)
    throw new Error(
      "Es ist keine Revealed-Stack-Program-Install-Choice offen.",
    );
  const { sourceCardId } = bindings;
  if (!sourceCardId)
    throw new Error(
      "Die offengelegte Stack-Quelle ist nicht mehr installiert.",
    );
  if (
    !input.selectedCardId ||
    !input.currentTopCardIds.includes(input.selectedCardId)
  )
    throw new Error(
      "Das gewaehlte Programm liegt nicht mehr im Reveal-Fenster.",
    );
  if (!input.isSelectedProgram)
    throw new Error(
      "Der offengelegte Stack-Plan kann nur ein Programm installieren.",
    );
  return {
    sourceCardId,
    selectedCardId: input.selectedCardId,
    shuffleNeeded: true,
  };
}
