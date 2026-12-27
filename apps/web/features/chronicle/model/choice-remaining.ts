import type { EventFacts, EventDraft } from "./event-facts";
import { phrase } from "./wording";

export function describeRemainingChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const { subject, mergedCardResolverEffect } = facts;
  if (mergedCardResolverEffect && mergedCardResolverEffect.suffix) {
    item.category = "card";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? mergedCardResolverEffect.sourceTitle ?? "eine Karte"} genutzt und ${mergedCardResolverEffect.suffix}`,
    );
    item.chips.push(...mergedCardResolverEffect.chips);
    return true;
  }
  item.category = "system";
  item.visibility = "system";
  item.title = phrase(subject, "eine Entscheidung beantwortet");
  item.chips.push("Choice");
  return false;
}
