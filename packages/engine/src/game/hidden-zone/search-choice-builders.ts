import { bindChoiceSource } from "@netgrid/shared";
import type {
  CardToGripSearchFilter,
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
} from "@netgrid/shared";

type HiddenZonePayload = Record<string, string | number | boolean>;
type ChoiceOptions = ChoiceRequest["options"];
type InstallSourceZone = "heap" | "stack";
type SearchCardType = "program" | "event" | "hardware" | "resource";

export function buildSearchTrashToGripChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  filter: CardToGripSearchFilter;
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `p3_37_search_trash_to_grip_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource("p3_37.search_trash_to_grip", {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      filter: input.filter,
      stateVersion: nextStateVersion,
    }),
    sourceCardInstanceId: input.sourceCardId,
    sourceCardDefinitionId: input.sourceDefinitionId,
    prompt: "Heap durchsuchen",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    cardSearchPresentation: {
      sourceZone: "heap",
      selectableFilter: input.filter,
      reveal: "hidden",
      destination: "grip",
      shuffleAfter: false,
      showNonMatchingCards: true,
    },
  };
}

export function buildSearchTrashToGripPayload(input: {
  sourceDefinitionId: CardDefinitionId;
  filter: CardToGripSearchFilter;
}): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_37_search_trash_to_grip",
    sourceDefinitionId: input.sourceDefinitionId,
    searchedZone: "runner_heap",
    searchFilter: input.filter,
  };
}

export function buildSearchStackToGripChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  filter: CardToGripSearchFilter;
  revealToCorp: boolean;
  shuffleAfterwards: true;
  options: ChoiceOptions;
  selectionCount?: number;
  optional?: true;
  installFoundCard?: true;
  distinctTitleLimit?: number;
  availableTitles?: number;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  const selectionCount = Math.max(1, Math.floor(input.selectionCount ?? 1));
  const limit = input.distinctTitleLimit;
  if (
    limit !== undefined &&
    (!Number.isSafeInteger(limit) ||
      limit < 1 ||
      input.selectionCount !== undefined)
  )
    throw Error("search_title_limit_invalid");
  const count = limit ?? selectionCount;
  const eligible = input.options.filter((o) => o.selectable !== false);
  const available =
    limit !== undefined ? input.availableTitles : eligible.length;
  if (available === undefined) throw Error("search_title_count_missing");
  return {
    choiceId: `p3_37_search_stack_to_grip_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource("p3_37.search_stack_to_grip", {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      filter: input.filter,
      reveal: input.revealToCorp ? "reveal" : "private",
      shuffle: input.shuffleAfterwards ? "shuffle" : "no_shuffle",
      stateVersion: nextStateVersion,
    }),
    sourceCardInstanceId: input.sourceCardId,
    sourceCardDefinitionId: input.sourceDefinitionId,
    prompt: "Stack durchsuchen",
    kind: "select_cards",
    options: input.options,
    minSelections: input.optional ? 0 : count,
    maxSelections: input.optional ? Math.min(count, available) : count,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: input.filter,
      reveal: input.revealToCorp ? "public" : "hidden",
      ...(input.installFoundCard ? { installFoundCard: true as const } : {}),
      ...(limit === undefined ? {} : { distinctTitleLimit: limit }),
      destination: "grip",
      shuffleAfter: input.shuffleAfterwards,
      showNonMatchingCards: true,
      ...(input.revealToCorp ? { publicRevealKind: "reveal" } : {}),
    },
  };
}

export function buildSearchStackToGripPayload(input: {
  sourceDefinitionId: CardDefinitionId;
  filter: CardToGripSearchFilter;
  revealToCorp: boolean;
}): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_37_search_stack_to_grip",
    sourceDefinitionId: input.sourceDefinitionId,
    searchedZone: "runner_stack",
    searchFilter: input.filter,
    searchRevealToCorp: input.revealToCorp,
    shufflePerformed: false,
  };
}

export function buildLookTopStackTakeMatchingChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  count: number;
  allowedTypes: readonly SearchCardType[];
  costPerTaken: number;
  revealTakenToCorp: true;
  shuffleRemainder: boolean;
  options: ChoiceOptions;
  maxSelections: number;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `p3_37_look_top_stack_take_matching_${nextStateVersion}`,
    side: "runner",
    sourceCardInstanceId: input.sourceCardId,
    sourceCardDefinitionId: input.sourceDefinitionId,
    source: bindChoiceSource("p3_37.look_top_stack_take_matching", {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      count: input.count,
      allowedTypes: input.allowedTypes,
      costPerTaken: input.costPerTaken,
      reveal: input.revealTakenToCorp ? "reveal" : "private",
      remainder: input.shuffleRemainder ? "shuffle" : "bottom",
      stateVersion: nextStateVersion,
    }),
    prompt: "Stack-Spitze ansehen und Karten nehmen",
    kind: "select_cards",
    options: input.options,
    minSelections: 0,
    maxSelections: input.maxSelections,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    stackSearchResolution: {
      reveal: "public",
      destination: "grip",
      shuffleAfter: input.shuffleRemainder,
      publicRevealKind: "reveal",
    },
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter:
        input.allowedTypes.length === 1
          ? input.allowedTypes[0]!
          : "matching_cards",
      reveal: "public",
      destination: "grip",
      shuffleAfter: input.shuffleRemainder,
      publicRevealKind: "reveal",
      showNonMatchingCards: true,
      costPerTaken: input.costPerTaken,
    },
  };
}

export function buildLookTopStackTakeMatchingPayload(input: {
  sourceDefinitionId: CardDefinitionId;
  privateLookCount: number;
  costPerTaken: number;
}): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_37_look_top_stack_take_matching",
    sourceDefinitionId: input.sourceDefinitionId,
    privateLookCount: input.privateLookCount,
    searchedZone: "runner_stack",
    costPerTaken: input.costPerTaken,
  };
}

export function buildSearchStackInstallChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  filter: "program";
  installCost: "normal" | "free" | "two_reserved_credits";
  shuffleAfterwards: true;
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  const reserved = input.installCost === "two_reserved_credits";
  return {
    choiceId: `p3_38_search_stack_install_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource("p3_38.search_stack_install", {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      filter: input.filter,
      installCost: input.installCost,
      shuffle: input.shuffleAfterwards ? "shuffle" : "no_shuffle",
      stateVersion: nextStateVersion,
    }),
    sourceCardInstanceId: input.sourceCardId,
    sourceCardDefinitionId: input.sourceDefinitionId,
    prompt: "Stack durchsuchen und Programm installieren",
    ...(reserved
      ? { presentationKey: "runner_reserved_program_search" as const }
      : {}),
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    stackSearchResolution: {
      reveal: reserved ? "hidden" : "public",
      destination: "install_program",
      shuffleAfter: true,
      ...(!reserved ? { publicRevealKind: "reveal" } : {}),
    },
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: input.filter,
      reveal: reserved ? "hidden" : "public",
      destination: "install_program",
      shuffleAfter: true,
      ...(!reserved ? { publicRevealKind: "reveal" } : {}),
      showNonMatchingCards: true,
    },
  };
}

export function buildSearchStackInstallPayload(input: {
  sourceDefinitionId: CardDefinitionId;
  filter: "program";
}): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_search_stack_install",
    sourceDefinitionId: input.sourceDefinitionId,
    searchedZone: "runner_stack",
    searchFilter: input.filter,
    searchDestination: "install_program",
    shufflePerformed: false,
  };
}

export function buildPaidStackProgramInstallChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `v1911_hidden_stack_program_install_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource("v1911.hidden_stack_program_install", {
      sourceCardId: input.sourceCardId,
      stateVersion: nextStateVersion,
    }),
    prompt: "Stack durchsuchen",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    stackSearchResolution: {
      reveal: "public",
      destination: "install_program",
      shuffleAfter: true,
      publicRevealKind: "reveal",
    },
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: "program",
      reveal: "public",
      destination: "install_program",
      shuffleAfter: true,
      publicRevealKind: "reveal",
      showNonMatchingCards: true,
    },
  };
}

export type TemporaryProgramInstallSourcePrefix =
  | "v1911.temporary_program_install"
  | "p3_38.stack_or_trash_program_install";

export function buildTemporaryProgramInstallSourceChoice(input: {
  stateVersion: number;
  sourcePrefix: "p3_38.stack_or_trash_program_install";
  sourceCardId?: CardInstanceId | undefined;
  sourceDefinitionId: CardDefinitionId;
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `v1911_temporary_program_install_source_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource(`${input.sourcePrefix}_source`, {
      sourceCardId: input.sourceCardId,
      sourceDefinitionId: input.sourceDefinitionId,
      stateVersion: nextStateVersion,
    }),
    prompt: "Sneak-Preview-Quelle wählen",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    ...(input.sourceCardId
      ? {
          sourceCardInstanceId: input.sourceCardId,
          sourceCardDefinitionId: input.sourceDefinitionId,
        }
      : {}),
  };
}

export function buildTemporaryProgramInstallSourceChoicePayload(): HiddenZonePayload {
  return {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "temporary_program_install_source_choice",
    choiceVisibility: "runner_private",
  };
}

export function buildTemporaryProgramInstallChoice(input: {
  stateVersion: number;
  sourceZone: InstallSourceZone;
  sourcePrefix: TemporaryProgramInstallSourcePrefix;
  sourceCardId?: CardInstanceId | undefined;
  sourceDefinitionId: CardDefinitionId;
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `v1911_temporary_program_install_${input.sourceZone}_install_${nextStateVersion}`,
    side: "runner",
    source:
      input.sourcePrefix === "v1911.temporary_program_install"
        ? bindChoiceSource(
            `v1911.temporary_program_install_${input.sourceZone}_install`,
            { stateVersion: nextStateVersion },
          )
        : bindChoiceSource(input.sourcePrefix, {
            sourceCardId: input.sourceCardId,
            sourceDefinitionId: input.sourceDefinitionId,
            sourceZone: input.sourceZone,
            stateVersion: nextStateVersion,
          }),
    prompt:
      input.sourceZone === "heap"
        ? "Programm aus dem Heap installieren"
        : "Programm aus dem Stack installieren",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "hidden_info_barrier",
    ...(input.sourceCardId
      ? {
          sourceCardInstanceId: input.sourceCardId,
          sourceCardDefinitionId: input.sourceDefinitionId,
        }
      : {}),
    cardSearchPresentation: {
      sourceZone: input.sourceZone,
      selectableFilter: "program",
      reveal: input.sourceZone === "stack" ? "public" : "hidden",
      destination: "install_program",
      shuffleAfter: input.sourceZone === "stack",
      ...(input.sourceZone === "stack" ? { publicRevealKind: "reveal" } : {}),
      showNonMatchingCards: true,
      temporaryReturnAtEndOfTurn: true,
    },
  };
}

export function buildRevealedStackProgramInstallChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  topCards: readonly CardInstanceId[];
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `v1915_revealed_stack_program_install_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource("v1915.revealed_stack_program_install", {
      sourceCardId: input.sourceCardId,
      topCardIds: input.topCards,
      stateVersion: nextStateVersion,
    }),
    sourceCardInstanceId: input.sourceCardId,
    sourceCardDefinitionId: input.sourceDefinitionId,
    prompt: "Programm aus offengelegtem Stack installieren",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "public",
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: "program",
      reveal: "public",
      destination: "install_program",
      shuffleAfter: true,
      publicRevealKind: "reveal",
      showNonMatchingCards: false,
    },
  };
}

export function buildRevealedStackProgramInstallCorpReviewChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  topCards: readonly CardInstanceId[];
  options: ChoiceOptions;
  programFound: boolean;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `p3_38_revealed_stack_program_install_corp_review_${nextStateVersion}`,
    side: "corp",
    source: bindChoiceSource(
      "p3_38.revealed_stack_program_install_corp_review",
      {
        sourceCardId: input.sourceCardId,
        sourceDefinitionId: input.sourceDefinitionId,
        topCardIds: input.topCards,
        stateVersion: nextStateVersion,
      },
    ),
    prompt: input.programFound
      ? "Stack-Spitze ansehen"
      : "Keine Programmkarte im offengelegten Stack",
    kind: "select_cards",
    options: [
      ...input.options,
      { id: "done", label: "Gesehen", value: "done" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "public",
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: "matching_cards",
      reveal: "public",
      destination: "install_program",
      shuffleAfter: true,
      publicRevealKind: "reveal",
      showNonMatchingCards: true,
    },
  };
}

export function buildLookTopStackShowToCorpThenInstallMatchingChoice(input: {
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  topCards: readonly CardInstanceId[];
  options: ChoiceOptions;
}): ChoiceRequest {
  const nextStateVersion = input.stateVersion + 1;
  return {
    choiceId: `p3_38_stack_show_install_${nextStateVersion}`,
    side: "runner",
    source: bindChoiceSource(
      "p3_38.look_top_stack_show_to_corp_then_install_matching",
      {
        sourceCardId: input.sourceCardId,
        sourceDefinitionId: input.sourceDefinitionId,
        topCardIds: input.topCards,
        stateVersion: nextStateVersion,
      },
    ),
    sourceCardInstanceId: input.sourceCardId,
    sourceCardDefinitionId: input.sourceDefinitionId,
    prompt: "Gezeigtes Programm installieren",
    kind: "select_cards",
    options: input.options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: nextStateVersion,
    visibility: "public",
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: "program",
      reveal: "public",
      destination: "install_program",
      shuffleAfter: true,
      publicRevealKind: "reveal",
      showNonMatchingCards: false,
    },
  };
}
