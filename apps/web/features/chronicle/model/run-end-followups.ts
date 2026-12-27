import type { PublicGameEvent } from "@netgrid/shared";
import { fortSequenceOutcome } from "./fort-sequence";
import { runEndBonusOffer } from "./reserved-run-start";
import { runSpendLimitSettlement } from "./run-spend-limit";
import type { ChronicleContext, ChronicleTranslate } from "./types";

// One ordering for the timeline and live notices. A follow-up never owns
// the underlying action, its sound or the decision shown in the access modal.
const followups = [
  ["fort_sequence_result", "fort-sequence-result", fortSequenceOutcome],
  ["run_spend_limit_settlement", "run-spend-limit", runSpendLimitSettlement],
  ["bonus_run_offer", "bonus-offer", runEndBonusOffer],
] as const;

export function isRunEndFollowup(actionType: string) {
  return followups.some(([type]) => type === actionType);
}

export function runEndFollowups(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  translate?: ChronicleTranslate,
  groupServerId?: string | null,
) {
  return followups.flatMap(([actionType, key, present]) => {
    const item = present(event, cards, translate, groupServerId);
    return item ? [{ actionType, key, item }] : [];
  });
}
