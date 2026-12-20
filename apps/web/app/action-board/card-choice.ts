import {
  type PlayerView,
  optionPresentation,
  type SelectionId,
} from "../../lib/presented-player-view";
import { DISCARD_PRICE_HQ_VIEW } from "@netgrid/shared";
import { normalizeVisibleTerms } from "./terminology";

export function isHandDiscardChoice(
  choice: PlayerView["pendingChoice"] | null | undefined,
): boolean {
  return (
    choice?.kind === "select_cards" &&
    (choice.source === "discard_phase" ||
      choice.presentationKey === "corp_hand_archive_discard")
  );
}

export function cardSearchZone(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): "stack" | "heap" | "rd" | undefined {
  // Recall selects one definition per title, not a particular stack copy.
  if (choice.presentationKey === "runner_stack_recall") return "stack";
  if (choice.kind !== "select_cards") return undefined;
  if (
    choice.presentationKey === "corp_paid_rd_maintenance_search" ||
    choice.presentationKey === "corp_upgrade_exchange"
  )
    return "rd";
  if (choice.cardSearchPresentation)
    return choice.cardSearchPresentation.sourceZone;
  if (choice.stackSearchResolution || choice.source.includes("search_stack"))
    return "stack";
  return undefined;
}

export function shouldUseCardChoicePanel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (cardSearchZone(choice)) return true;
  if (choice.kind !== "select_cards" || isHandDiscardChoice(choice))
    return false;
  if (cardChoiceIsReadonlyPrivateLook(choice)) return true;
  if (
    choice.source.startsWith("v1922.corp_archives_to_hq") ||
    choice.source.startsWith("corp.installed_archives_recovery:")
  )
    return true;
  if (isHiddenZoneReadableCardChoiceSource(choice.source)) return true;
  if (choice.options.some((option) => option.card)) return true;
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  return minSelections !== 1 || maxSelections !== 1;
}

export function isDataFortReclamationHqChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return (
    choice.kind === "select_cards" &&
    choice.source.startsWith(
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:",
    )
  );
}

export function isDataFortReclamationRezChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return (
    choice.kind === "select_cards" &&
    choice.source.startsWith(
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:",
    )
  );
}

export function cardChoiceUsesReadableCards(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (cardSearchZone(choice)) return true;
  return (
    choice.kind === "select_cards" &&
    Boolean(
      cardChoiceIsReadonlyPrivateLook(choice) ||
      isHiddenZoneReadableCardChoiceSource(choice.source) ||
      choice.options.some((option) => option.card),
    )
  );
}

export function isRevealedStackProgramReview(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return choice.source.startsWith(
    "p3_38.revealed_stack_program_install_corp_review:",
  );
}

export function cardChoiceIsReadonlyPrivateLook(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (
    choice.kind !== "select_cards" ||
    !(
      choice.source === DISCARD_PRICE_HQ_VIEW ||
      choice.source === "runner_start.private_inspection_view" ||
      choice.source === "runner_start.private_inspection_stack_view" ||
      choice.source === "runner_start.private_inspection_rd_view" ||
      choice.source.startsWith("p3_33.private_look:") ||
      isRevealedStackProgramReview(choice) ||
      choice.source.startsWith(
        "card_implementation.agenda_purge_runner_review:",
      )
    )
  )
    return false;
  const doneOptions = choice.options.filter(
    (option) =>
      optionPresentation(option) === "done" && option.selectable !== false,
  );
  const cardOptions = choice.options.filter(
    (option) => optionPresentation(option) !== "done",
  );
  return (
    doneOptions.length === 1 &&
    cardOptions.length > 0 &&
    cardOptions.every(
      (option) => option.selectable === false && Boolean(option.card),
    )
  );
}

export function cardChoiceReadonlyConfirmationOptionId(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): SelectionId | null {
  if (!cardChoiceIsReadonlyPrivateLook(choice)) return null;
  return (
    choice.options.find(
      (option) =>
        optionPresentation(option) === "done" && option.selectable !== false,
    )?.id ?? null
  );
}

export function cardChoiceUsesOrderedSelection(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (choice.kind !== "select_cards") return false;
  // A single marked target has no order for the player to arrange.
  if (
    choice.presentationKey === "trash_rip_marked_programs" &&
    choice.maxSelections === 1
  )
    return false;
  if (choice.selectionOrdering) return choice.selectionOrdering === "ordered";
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  return (
    choice.kind === "select_cards" &&
    ((isDataFortReclamationHqChoice(choice) &&
      minSelections === 0 &&
      maxSelections > 0) ||
      (minSelections === maxSelections &&
        maxSelections > 1 &&
        isHiddenZoneOrderedCardChoiceSource(choice.source)))
  );
}

export function newBloodReorderTargetLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  selectionIndex: number,
): string | null {
  if (
    choice.kind !== "select_cards" ||
    !choice.source.startsWith("p3_58.new_blood_reorder")
  )
    return null;
  if (!Number.isInteger(selectionIndex) || selectionIndex < 0) return null;
  const targetOption = choice.options[selectionIndex];
  if (!targetOption) return null;
  const publicLabel =
    typeof targetOption.publicLabel === "string"
      ? targetOption.publicLabel.trim()
      : "";
  if (publicLabel) return normalizeVisibleTerms(publicLabel);
  const label = targetOption.label.trim();
  const parenthetical = /\(([^()]+)\)\s*$/.exec(label)?.[1]?.trim();
  if (parenthetical) return normalizeVisibleTerms(parenthetical);
  return `Zielslot ${selectionIndex + 1}`;
}

export function newBloodReorderTargetSequenceHint(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): string | null {
  if (
    choice.kind !== "select_cards" ||
    !choice.source.startsWith("p3_58.new_blood_reorder")
  )
    return null;
  const labels = choice.options
    .map((_, index) => newBloodReorderTargetLabel(choice, index))
    .filter((label): label is string => Boolean(label));
  if (labels.length === 0) return null;
  return `Wähle die ICE in Zielslot-Reihenfolge: ${labels.join(" -> ")}.`;
}

function isHiddenZoneReadableCardChoiceSource(source: string): boolean {
  return (
    source.startsWith("v098.arrange_stack_top2") ||
    source.startsWith("v1911.arrange_stack_top2") ||
    source.startsWith("v1911.corp_rd_arrange_top2") ||
    source.startsWith("v1922.corp_rd_arrange_top5") ||
    source.startsWith("corp.start_of_run_redirect.herman_reorder") ||
    source.startsWith("v1922.runner_stack_top5_choose_one_arrange_rest") ||
    source.startsWith("p3_37.runner_stack_top5_choose_one_arrange_rest")
  );
}

function isHiddenZoneOrderedCardChoiceSource(source: string): boolean {
  return (
    isHiddenZoneReadableCardChoiceSource(source) ||
    source.startsWith("p3_58.fortress_respecification") ||
    source.startsWith("p3_58.new_blood_reorder")
  );
}

export function isHqBottomCardChoice(
  choice: PlayerView["pendingChoice"] | null | undefined,
): choice is NonNullable<PlayerView["pendingChoice"]> & {
  presentationKey: "corp_hand_archive_hq";
} {
  return (
    choice?.kind === "select_cards" &&
    choice.side === "corp" &&
    choice.presentationKey === "corp_hand_archive_hq"
  );
}

export function isImmediateHqBottomCardChoice(
  choice: PlayerView["pendingChoice"] | null | undefined,
): boolean {
  return (
    isHqBottomCardChoice(choice) &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1
  );
}
