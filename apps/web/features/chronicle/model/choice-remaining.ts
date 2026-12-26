import type { EventFacts, EventDraft } from "./event-facts";
import { corpDrawPublicProgress } from "./chronicle-corp-draw";
import { cardCountText, phrase } from "./wording";

export function describeRemainingChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const { payload, titleForDefinitionId, subject, mergedCardResolverEffect } =
    facts;
  const progress = corpDrawPublicProgress(payload);
  if (progress) {
    const source = titleForDefinitionId(progress.sourceDefinitionId);
    if (!source) throw Error("chronicle_corp_draw_source_missing");
    item.category = "card";
    item.visibility = "public";
    item.title = `${source}: ${subject} — ${cardCountText(progress.drawnCount)} gezogen; die anschließende Auswahl ist noch offen.`;
    return true;
  }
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
