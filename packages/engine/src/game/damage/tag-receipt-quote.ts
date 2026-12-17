import type { GameState, LegalAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { addRunnerTagsWithPrevention } from "./damage-core";
import {
  withDeferredTagDamageQuote,
  tagDamageReactionEvent,
} from "./tag-damage-reactions";
import { quoteDamagePacketSequence } from "./damage-packet-quote";

/** Actual conditional receipt before random discards; shared by Trace defense
 * and successful-run credit exchanges. New responses are explicit boundaries. */
export function quoteRunnerTagReceipt(
  state: GameState,
  action: LegalAction,
  amount: number,
  source: string,
  credits = state.runner.credits,
  issuer: "corp" | "runner" = "corp",
) {
  const prefix = cloneGameStateForAction(state);
  delete prefix.pendingChoice;
  prefix.runner.credits = credits;
  const tagsBefore = prefix.runner.tags;
  withDeferredTagDamageQuote(prefix, () =>
    addRunnerTagsWithPrevention(
      prefix,
      structuredClone(action),
      amount,
      source,
      issuer,
    ),
  );
  if (
    prefix.pendingChoice ||
    prefix.eventModificationWindow ||
    prefix.replacementWindow
  )
    return {
      complete: false as const,
      reason: "tag_response_required" as const,
    };
  const damage = quoteDamagePacketSequence(
    prefix,
    prefix.pendingTagDamageReactions?.remaining.map((r) =>
      tagDamageReactionEvent(prefix, r),
    ) ?? [],
    "runner",
  );
  return damage.complete
    ? { ...damage, receivedTags: prefix.runner.tags - tagsBefore }
    : damage;
}
