import { isCardDefinitionId, isPublicResolvedGameEffectId, type PublicEventPayload } from "@netgrid/shared";

export function corpDrawResultEffect(p: PublicEventPayload) {
  const id = p.corpDrawResultEffectId;
  if (id === undefined || (!p.strategicPlanningGroupChoiceResolved && !p.corpDiscardSelectionStarted)) return;
  const effect = p.resolvedEffects?.find(e => e.effectId === id);
  const drawn = p.strategicPlanningGroupChoiceResolved ? p.strategicPlanningGroupDrawnCardCount : p.corpDiscardDrawnCount;
  if (!isPublicResolvedGameEffectId(id) || effect?.kind !== "draw_cards" || effect.visibility !== "public" ||
      effect.side !== "corp" || effect.reason !== "card_resolver" || !isCardDefinitionId(effect.sourceDefinitionId) ||
      drawn === undefined || effect.amount !== drawn ||
      (p.corpDiscardSelectionStarted && effect.sourceDefinitionId !== p.sourceDefinitionId))
    throw Error("chronicle_corp_draw_effect_unbound");
  return effect;
}

export function corpDrawReplacement(p: PublicEventPayload) {
  const id = p.drawReplacementSourceDefinitionId;
  const base = p.strategicPlanningGroupBaseDrawCount, extra = p.strategicPlanningGroupAdditionalDrawCount;
  const count = p.strategicPlanningGroupDrawnCardCount, net = p.strategicPlanningGroupNetDrawCount;
  if (p.strategicPlanningGroupChoiceResolved === true && p.actor === "corp" && isCardDefinitionId(id) &&
      typeof base === "number" && Number.isSafeInteger(base) && base > 0 &&
      typeof extra === "number" && Number.isSafeInteger(extra) && extra >= 0 &&
      count === base + extra && net === count - 1 &&
      p.bottomedCardCount === 1 && p.destinationZone === "rd_bottom" &&
      (!p.corpRdReorderDrawResolved || p.corpRdReorderDrawnCount === net) &&
      (!p.corpDiscardSelectionStarted || p.corpDiscardDrawnCount === net) &&
      (p.orderedHqOnRdStatus !== "offered" || p.orderedHqOnRdDrawnCount === count) &&
      (!p.corpMandatoryDraw || (p.corpMandatoryDrawCompleted === true && p.sourceDefinitionId === id &&
        p.corpMandatoryTotalBaseDrawCount === base && p.corpHqCountBefore !== undefined &&
        p.corpHqCountAfter === p.corpHqCountBefore + net)))
    return { id, base, extra, count, net };
}

/** Shared by the result formatter and event visibility; never infer meaning from text. */
export function corpDrawPublicProgress(payload: Record<string, unknown>) {
  if (payload.corpDrawResultStatus === undefined) return;
  const sourceDefinitionId = payload.corpDrawResultSourceDefinitionId,
    drawnCount = payload.corpDrawResultCount;
  if (
    payload.corpDrawResultStatus !== "awaiting_choice" ||
    !isCardDefinitionId(sourceDefinitionId) ||
    typeof drawnCount !== "number" ||
    !Number.isSafeInteger(drawnCount) ||
    drawnCount < 0
  )
    throw Error("chronicle_corp_draw_progress_unbound");
  return { sourceDefinitionId, drawnCount };
}
