import {
  choiceSourceKind,
  type ChoiceSourceKind,
  isChoiceSourceOf,
} from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import type { ActionContext } from "./board-types";

type Choice = NonNullable<PlayerView["pendingChoice"]>;

export function resourceTrashOption(choice: Choice, id: string) {
  if (
    choice.kind !== "select_option" ||
    choice.presentationKey !== "resource_trash_for_credits" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    return;
  const options = choice.options.filter(
    (option) => option.selectable !== false && option.value === id,
  );
  return options.length === 1 ? options[0] : undefined;
}

export function isGripTrashChoice(choice: Choice) {
  return (
    choice.presentationKey === "card_effect_discard_from_grip" ||
    isChoiceSourceOf(choice.source, "v1922.runner_grip_trash_gain_credits") ||
    isChoiceSourceOf(choice.source, "p3_47.runner_grip_trash_for_credits")
  );
}

// Only choices that select the cards to lose. Protection, replacement,
// recovery and rez-or-trash decisions have different targets.
const trashSources = new Set<ChoiceSourceKind>([
  "runner_program_trash_before_install",
  "runner.program_install_memory",
  "runner.checkpoint_memory_cleanup",
  "v1922.runner_installed_trash_gain_credits",
  "p3_47.runner_installed_trash_for_credits",
  "p3_56.pass_ice_program_trash",
  "classic.shock_treatment_programs",
  "trace_success.hardware_wrecker",
  "card_implementation.runner_installed_multi_trash",
  "card_implementation.runner_installed_connection_trash_bad_publicity",
  "card_implementation.active_ice_program_trash",
  "card_implementation.pay_rez_cost_trash_rezzed_ice",
  "card_implementation.trash_unrezzed_ice",
  "card_implementation.fort_capacity_cleanup",
  "card_implementation.current_access_free_trash",
]);

function isTrashSource(source: string): boolean {
  const kind = choiceSourceKind(source);
  return kind !== undefined && trashSources.has(kind);
}

export function isTrashChoice(choice: Choice) {
  return (
    isGripTrashChoice(choice) ||
    choice.presentationKey === "trash_installed_program" ||
    choice.presentationKey === "trash_installed_hardware" ||
    choice.presentationKey === "trash_own_installed_cards" ||
    choice.presentationKey === "trash_rip_marked_programs" ||
    choice.presentationKey === "resource_trash_for_credits" ||
    !!choice.programInstallMemory ||
    isTrashSource(choice.source)
  );
}

function targetsCard(action: LegalAction, id: string) {
  const p = action.payload;
  if (action.source === id) return false;
  if (action.costs.some((cost) => cost.trashInstalledCardId === id))
    return true;
  if (p?.cardImplementationEffectKind === "prepare_next_turn_reserve_trade")
    return p.secondTargetCardId === id;
  return (
    p?.targetCardId === id &&
    (p.runnerPublicZoneMode === "trash_resource" ||
      p.runnerDiscardForRootTrash === true ||
      p.cardImplementationAbilityKey ===
        "corp_main_trash_rezzed_ice_for_credits")
  );
}

export function boardTrashActionProps(
  view: PlayerView,
  context: ActionContext | null,
  id: string,
): { trashAction?: LegalAction } {
  if (view.pendingChoice) return {};
  const variants = view.legalActions.filter((action) => {
    if (action.side !== view.side) return false;
    if (context?.kind === "card")
      return action.source === context.id && targetsCard(action, id);
    if (context || view.side !== "corp" || action.payload?.cardId !== id)
      return false;
    return (
      action.type === "trash_resource" ||
      (action.type === "trigger_ability" &&
        action.payload.abilityKind === "corp_trash_installed_runner_resource")
    );
  });
  // A second target or payment variant still needs the full menu.
  return variants.length === 1 && variants[0]
    ? { trashAction: variants[0] }
    : {};
}
