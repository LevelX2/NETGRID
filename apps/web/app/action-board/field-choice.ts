import {
  type PlayerView,
  optionPresentation,
  type SelectionId,
  visibleServerCards,
} from "../../lib/presented-player-view";
import {
  cardSearchZone,
  isDataFortReclamationRezChoice,
  isHandDiscardChoice,
  isFortIceReorderChoice,
  isHqBottomCardChoice,
  isNewBloodReorderChoice,
} from "./card-choice";
import {
  type VisibleCard,
  RULES_FORMAT_PRESENTATION,
  programInstallMemoryForSelection,
  isChoiceSourceOf,
} from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import {
  type PublicCardPresentationsById,
  requirePublicCardTitle,
} from "../public-card-presentation";
import type {
  FieldCardChoiceInfo,
  RunnerProgramInstallTrashChoiceInfo,
} from "./board-types";
import {
  normalizeActionPresentationLocale,
  actionPresentationText,
} from "../../i18n/action-presentation";
import { choicePromptPresentationLabel } from "./choice-prompt";
import { rigHostLabel } from "./install";
import { isGripTrashChoice } from "./trash-targets";

export function shouldUseFieldCardChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  view: PlayerView,
): boolean {
  if (choice.kind !== "select_cards") return false;
  if (isDataFortReclamationRezChoice(choice)) return false;
  if (isHandDiscardChoice(choice)) return false;
  if (
    isChoiceSourceOf(choice.source, "v1922.corp_archives_to_hq") ||
    isChoiceSourceOf(choice.source, "corp.installed_archives_recovery")
  )
    return false;
  // The order matters here, and only the card window shows it.
  if (isFortIceReorderChoice(choice) || isNewBloodReorderChoice(choice))
    return false;
  if (cardSearchZone(choice)) return false;
  const selectableOptions = choice.options.filter(
    (option) => option.selectable !== false,
  );
  if (selectableOptions.length === 0) return false;
  const auxiliaryOptionIds = new Set(
    fieldCardChoiceAuxiliaryOptions(choice).map((option) => option.id),
  );
  const cardOptions = selectableOptions.filter(
    (option) => !auxiliaryOptionIds.has(option.id),
  );
  if (cardOptions.length === 0)
    return isHqBottomCardChoice(choice) && auxiliaryOptionIds.size > 0;
  const fieldCards =
    (isHqBottomCardChoice(choice) && view.side === "corp") ||
    (isGripTrashChoice(choice) && view.side === "runner")
      ? view.own.gripOrHq
      : visibleFieldCards(view);
  return cardOptions.every((option) =>
    fieldCards.some((card) =>
      fieldCardChoiceOptionTargetsCard(option, card, choice, view),
    ),
  );
}

export function fieldCardChoiceAuxiliaryOptions(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): NonNullable<PlayerView["pendingChoice"]>["options"] {
  if (isHqBottomCardChoice(choice))
    return choice.options.filter(
      (option) =>
        option.selectable !== false &&
        option.metadata?.optionKind === "overload_without_targets",
    );
  if (
    !isChoiceSourceOf(
      choice.source,
      "card_implementation.scored_agenda_free_rez",
    )
  )
    return [];
  return choice.options.filter(
    (option) =>
      option.selectable !== false && optionPresentation(option) === "skip",
  );
}

export function fieldCardChoiceOptionsForCard(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
  view: PlayerView,
  card: Pick<VisibleCard, "instanceId">,
): NonNullable<PlayerView["pendingChoice"]>["options"] {
  if (!choice || !shouldUseFieldCardChoice(choice, view)) return [];
  return choice.options.filter(
    (option) =>
      option.selectable !== false &&
      fieldCardChoiceOptionTargetsCard(option, card, choice, view),
  );
}

export function fieldCardChoiceOptionForCard(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
  view: PlayerView,
  card: Pick<VisibleCard, "instanceId">,
): NonNullable<PlayerView["pendingChoice"]>["options"][number] | null {
  return fieldCardChoiceOptionsForCard(choice, view, card)[0] ?? null;
}

function fieldCardChoiceOptionTargetsCard(
  option: NonNullable<PlayerView["pendingChoice"]>["options"][number],
  card: Pick<VisibleCard, "instanceId">,
  choice: NonNullable<PlayerView["pendingChoice"]>,
  view: PlayerView,
): boolean {
  if (
    isChoiceSourceOf(choice.source, "card_implementation.trash_unrezzed_ice")
  ) {
    const position = option.metadata?.targetIcePosition;
    const server = view.servers.find(
      (s) => s.id === option.metadata?.targetServerId,
    );
    return (
      typeof position === "number" &&
      server?.ice[position]?.instanceId === card.instanceId
    );
  }
  return (
    option.value === card.instanceId ||
    option.card?.instanceId === card.instanceId ||
    option.id === `card_${card.instanceId}`
  );
}

export function fieldCardChoiceInfo(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  selectedOptionIds: SelectionId[],
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
  view?: PlayerView,
): FieldCardChoiceInfo {
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  const auxiliaryOptionIds = new Set(
    fieldCardChoiceAuxiliaryOptions(choice).map((option) => option.id),
  );
  const selectedCount = selectedOptionIds.filter(
    (optionId) =>
      !auxiliaryOptionIds.has(optionId) &&
      choice.options.some(
        (option) => option.id === optionId && option.selectable !== false,
      ),
  ).length;
  const exactSelection = minSelections === maxSelections;
  const canSubmit =
    selectedCount >= minSelections && selectedCount <= maxSelections;
  if (choice.presentationKey === "unique_cleanup") {
    const card = choice.options[0]?.card;
    if (!view || !card?.known) throw Error("unique_choice_context_missing");
    const title = requirePublicCardTitle(
      card.definitionId,
      cardPresentationsById,
      normalizeActionPresentationLocale(locale),
    );
    return {
      title: `${title} · Unique`,
      prompt: actionPresentationText(locale, "choiceUniqueFormat", {
        format: RULES_FORMAT_PRESENTATION[view.rulesFormatId].name,
      }),
      counterLabel: `${selectedCount}/${maxSelections}`,
      canSubmit,
      canClear: selectedCount > 0,
      submitLabel: actionPresentationText(locale, "choiceUniqueConfirm"),
      clearLabel: actionPresentationText(locale, "choiceClearSelection"),
    };
  }
  const install = runnerProgramInstallTrashChoiceInfo(
    choice,
    view,
    selectedOptionIds,
    locale,
    cardPresentationsById,
  );
  if (install)
    return {
      title: install.title,
      prompt: install.effectHint,
      counterLabel: install.question,
      canSubmit: canSubmit && install.canSubmit,
      canClear: selectedCount > 0,
      submitLabel: install.submitLabel,
      clearLabel: actionPresentationText(locale, "choiceClearSelection"),
    };
  return {
    title: actionPresentationText(
      locale,
      choice.presentationKey === "turn_start_order"
        ? "choiceTurnStartOrderTitle"
        : maxSelections === 1
          ? "choiceSelectFieldCard"
          : "choiceSelectFieldCards",
    ),
    prompt: choicePromptPresentationLabel(
      choice,
      locale,
      cardPresentationsById,
    ),
    counterLabel: exactSelection
      ? `${selectedCount}/${maxSelections}`
      : `${selectedCount}/${minSelections}-${maxSelections}`,
    canSubmit,
    canClear: selectedCount > 0,
    submitLabel:
      choice.presentationKey === "turn_start_order"
        ? actionPresentationText(locale, "choiceTriggerNextEffect")
        : selectedCount === 0 && minSelections === 0
          ? actionPresentationText(locale, "choiceApplyWithoutSelection")
          : actionPresentationText(locale, "choiceApplySelection"),
    clearLabel: actionPresentationText(locale, "choiceClearSelection"),
  };
}

function visibleFieldCards(view: PlayerView): VisibleCard[] {
  return [
    ...(view.own.rig ?? []),
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(visibleServerCards),
    ...(view.run?.approachedIce ? [view.run.approachedIce] : []),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
  ];
}

export function runnerProgramInstallTrashChoiceInfo(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  view: PlayerView | undefined,
  selectedOptionIds: SelectionId[],
  locale: string = "de",
  presentations?: PublicCardPresentationsById,
): RunnerProgramInstallTrashChoiceInfo | null {
  if (!isChoiceSourceOf(choice.source, "runner_program_trash_before_install"))
    return null;
  if (!choice.programInstallMemory)
    throw Error("program_install_memory_missing");
  const selected = selectedOptionIds.map((id) => {
    const card = choice.options.find((option) => option.id === id)?.value;
    if (typeof card !== "string") throw Error("program_install_option_missing");
    return card;
  });
  const { requiredMemoryToFree, selectedMemoryFreed, hostOnCardId } =
    programInstallMemoryForSelection(choice.programInstallMemory, selected);
  const program = requirePublicCardTitle(
    choice.sourceCardDefinitionId,
    presentations,
    normalizeActionPresentationLocale(locale),
  );
  const required = requiredMemoryToFree > 0 || !!hostOnCardId;
  const empty = selectedOptionIds.length === 0;
  const missing = Math.max(0, requiredMemoryToFree - selectedMemoryFreed);
  if (hostOnCardId && !view) throw Error("program_install_host_view_missing");
  const target =
    hostOnCardId && view
      ? rigHostLabel(
          view,
          hostOnCardId,
          presentations,
          normalizeActionPresentationLocale(locale),
        )
      : undefined;
  const choosingTarget =
    !target &&
    !!choice.programInstallMemory.daemonTargets &&
    !selectedMemoryFreed;
  const memoryHint = choosingTarget
    ? "choiceSelectMemoryTarget"
    : required
      ? "choiceRigMemory"
      : "choiceInstallInMemory";
  return {
    title: actionPresentationText(locale, "choiceInstallProgram", { program }),
    question: required
      ? actionPresentationText(
          locale,
          choosingTarget
            ? "choiceOneMemoryTarget"
            : missing
              ? "choiceNeedMemory"
              : "choiceMemoryProgress",
          {
            selected: selectedMemoryFreed,
            required: requiredMemoryToFree,
            missing,
          },
        )
      : actionPresentationText(
          locale,
          empty ? "choiceInstallWithoutTrash" : "choiceApplySelection",
        ),
    effectHint: target
      ? actionPresentationText(locale, "choiceHostMemory", { target })
      : actionPresentationText(locale, memoryHint),
    submitLabel: actionPresentationText(
      locale,
      empty
        ? required
          ? "choiceDoNotInstall"
          : "choiceInstallWithoutTrash"
        : required
          ? "choiceConfirmMemory"
          : "choiceApplySelection",
    ),
    canSubmit: empty || missing === 0,
    requiredMemoryToFree,
    selectedMemoryFreed,
  };
}
