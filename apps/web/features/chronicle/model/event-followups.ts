import type { PublicGameEvent } from "@netgrid/shared";
import { accessRigItem } from "./access-rig-trash";
import { deckDepartureItems } from "./chronicle-deck-host";
import { fortSequenceOutcome } from "./fort-sequence";
import { runEndBonusOffer } from "./reserved-run-start";
import { lossAfterRepayment, repaymentItems } from "./run-credit-repayment";
import { traceHardwareOpening } from "./trace-hardware";
import { runEndCoreDamageItem } from "./run-temporary-credits";
import { runSpendLimitSettlement } from "./run-spend-limit";
import type { ChronicleContext, ChronicleTranslate } from "./types";

// One ordering for the timeline and live notices. A follow-up never owns
// the underlying action, its sound or the decision shown in the access modal.
const followups = [
  ["deck_host_departure", deckDepartureItems],
  ["fort_sequence_result", fortSequenceOutcome],
  ["run_end_core_damage", runEndCoreDamageItem],
  ["run_spend_limit_settlement", runSpendLimitSettlement],
  ["run_credit_repayment", repaymentItems],
  ["run_start_loss_after_repayment", lossAfterRepayment],
  ["bonus_run_offer", runEndBonusOffer],
  ["trace_hardware", traceHardwareOpening],
] as const;

// These primary results already occupy the timeline's action row. Live
// notices also need them when the action itself belongs to the access modal.
const liveNotices = [["access_rig_trash", accessRigItem, true], ...followups] as const;

/** Independent installed-ICE counter effect cues already own a timeline row. */
export const INSTALLED_ICE_VIRUS_FOLLOWUP = "successful_run_ice_counter_result";

export const TURN_END_TAG_FOLLOWUP = "turn_end_tag_result";
export const TURN_START_TAG_ROLL_FOLLOWUP = "turn_start_tag_roll_result";

export function isEventFollowup(actionType: string) {
  return actionType === TURN_START_TAG_ROLL_FOLLOWUP || actionType === TURN_END_TAG_FOLLOWUP || actionType === INSTALLED_ICE_VIRUS_FOLLOWUP || liveNotices.some(([type]) => type === actionType);
}

export function eventFollowups(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  translate?: ChronicleTranslate,
  groupServerId?: string | null,
  next?: PublicGameEvent,
  surface: "timeline" | "live" = "timeline",
) {
  const presenters = surface === "live" ? liveNotices : followups;
  return presenters.flatMap(([actionType, present, primary = false]) => {
    const result = present(event, cards, translate, groupServerId, next);
    const items = !result ? [] : Array.isArray(result) ? result : [result];
    return items.map(item => ({ actionType, item, primary }));
  });
}
