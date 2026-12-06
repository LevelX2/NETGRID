import type { CardVirusCounterImplementation } from "./definition-domain-contracts";

/** Shared canonical trigger semantics; success is the caller's explicit horizon. */
export function successfulRunVirusTriggerMatches(
  trigger: CardVirusCounterImplementation["addOnSuccessfulRun"],
  facts: {
    targetKind: "hq" | "rd" | "archives" | "remote";
    hasPassedIce: boolean;
  },
): boolean {
  if (!trigger || (trigger.requiresPassedIce && !facts.hasPassedIce))
    return false;
  if (trigger.server === "any") return true;
  if (trigger.server === "central") return facts.targetKind !== "remote";
  if (trigger.server === "subsidiary_data_fort")
    return facts.targetKind === "remote";
  return trigger.server === facts.targetKind;
}

/** A zero credit price still consumes complete groups on the real rez. */
export function isCorpVirusRezCostRule(
  value: unknown,
): value is NonNullable<CardVirusCounterImplementation["iceRezCost"]> {
  if (!value || typeof value !== "object") return false;
  const cost = value as Record<string, unknown>;
  return (
    cost.kind === "pay_per_counter_group_then_remove_groups" &&
    cost.counterSource === "corp_purgeable_runner_virus_counter" &&
    typeof cost.perCounters === "number" &&
    Number.isSafeInteger(cost.perCounters) &&
    cost.perCounters > 0 &&
    typeof cost.creditsPerGroup === "number" &&
    Number.isSafeInteger(cost.creditsPerGroup) &&
    cost.creditsPerGroup >= 0 &&
    cost.visibility === "public"
  );
}
