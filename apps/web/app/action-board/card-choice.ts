import {
  type PlayerView,
  optionPresentation,
  type SelectionId,
} from "../../lib/presented-player-view";
import { DISCARD_PRICE_HQ_VIEW, isChoiceSourceOf } from "@netgrid/shared";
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
  if (choice.kind !== "select_cards" || isProgramInstallSourceChoice(choice))
    return undefined;
  if (
    choice.presentationKey === "corp_paid_rd_maintenance_search" ||
    choice.presentationKey === "corp_upgrade_exchange"
  )
    return "rd";
  if (choice.cardSearchPresentation)
    return choice.cardSearchPresentation.sourceZone;
  if (choice.stackSearchResolution || isStackSearchSource(choice.source))
    return "stack";
  return undefined;
}

export function shouldUseCardChoicePanel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  if (cardSearchZone(choice)) return true;
  if (choice.kind !== "select_cards" || isHandDiscardChoice(choice))
    return false;
  if (isProgramInstallSourceChoice(choice)) return true;
  if (cardChoiceIsReadonlyPrivateLook(choice)) return true;
  if (
    isChoiceSourceOf(choice.source, "v1922.corp_archives_to_hq") ||
    isChoiceSourceOf(choice.source, "corp.installed_archives_recovery")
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
    isChoiceSourceOf(
      choice.source,
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez",
    )
  );
}

export function isDataFortReclamationRezChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return (
    choice.kind === "select_cards" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez",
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
  return isChoiceSourceOf(
    choice.source,
    "p3_38.revealed_stack_program_install_corp_review",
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
      isChoiceSourceOf(choice.source, "p3_33.private_look") ||
      isRevealedStackProgramReview(choice) ||
      isChoiceSourceOf(
        choice.source,
        "card_implementation.agenda_purge_runner_review",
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

/** Slot that the ICE selected at this position moves to, e.g. "HQ ICE 1". */
export function newBloodReorderTargetLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  selectionIndex: number,
  locale: string = "de",
): string | null {
  if (choice.kind !== "select_cards" || !isNewBloodReorderChoice(choice))
    return null;
  const target = choice.options[selectionIndex];
  if (!target) return null;
  const label =
    target.publicLabel?.trim() ||
    /\(([^()]+)\)\s*$/.exec(target.label)?.[1]?.trim();
  if (!label) throw Error("new_blood_target_slot_missing");
  return locale === "de" ? normalizeVisibleTerms(label) : label;
}

export function newBloodReorderTargets(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  locale: string = "de",
): string {
  return choice.options
    .map((_, index) => newBloodReorderTargetLabel(choice, index, locale))
    .join(" → ");
}

/** New Blood: every installed ICE, across all forts. */
export function isNewBloodReorderChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return isChoiceSourceOf(
    choice.source,
    "hidden_zone.conceal_and_reorder_installed_ice",
  );
}

/** Herman Revista and Fortress Respecification: the ICE of a single fort. */
export function isFortIceReorderChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return isChoiceSourceOf(
    choice.source,
    "corp.start_of_run_redirect.herman_reorder",
    "hidden_zone.successful_run_fort_ice_reorder",
  );
}

/** Sneak Preview: stack or heap, before the search itself opens. */
export function isProgramInstallSourceChoice(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): boolean {
  return isChoiceSourceOf(
    choice.source,
    "p3_38.stack_or_trash_program_install_source",
  );
}

function isStackSearchSource(source: string): boolean {
  return isChoiceSourceOf(
    source,
    "v098.search_stack",
    "v1911.search_stack",
    "v1911.search_stack_card",
    "v1912.search_stack",
    "p3_37.search_stack_to_grip",
    "p3_38.search_stack_install",
  );
}

function isHiddenZoneReadableCardChoiceSource(source: string): boolean {
  return (
    isChoiceSourceOf(source, "v098.arrange_stack_top2") ||
    isChoiceSourceOf(source, "v1911.arrange_stack_top2") ||
    isChoiceSourceOf(source, "v1911.corp_rd_arrange_top2") ||
    isChoiceSourceOf(source, "v1922.corp_rd_arrange_top5") ||
    isChoiceSourceOf(source, "corp.start_of_run_redirect.herman_reorder") ||
    isChoiceSourceOf(
      source,
      "v1922.runner_stack_top5_choose_one_arrange_rest",
    ) ||
    isChoiceSourceOf(source, "p3_37.runner_stack_top5_choose_one_arrange_rest")
  );
}

function isHiddenZoneOrderedCardChoiceSource(source: string): boolean {
  return (
    isHiddenZoneReadableCardChoiceSource(source) ||
    isChoiceSourceOf(
      source,
      "hidden_zone.conceal_and_reorder_installed_ice",
      "hidden_zone.successful_run_fort_ice_reorder",
    )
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
