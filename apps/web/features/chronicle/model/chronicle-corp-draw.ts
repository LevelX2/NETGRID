import { isCardDefinitionId, isPublicResolvedGameEffectId, type PublicEventPayload } from "@netgrid/shared";

export function corpDrawResultEffect(p: PublicEventPayload) {
  const id = p.corpDrawResultEffectId;
  if (id === undefined) return;
  const effect = p.resolvedEffects?.find(e => e.effectId === id);
  const drawn = p.strategicPlanningGroupChoiceResolved ? p.strategicPlanningGroupDrawnCardCount :
    p.corpDiscardSelectionStarted ? p.corpDiscardDrawnCount :
    p.orderedHqOnRdStatus === "offered" ? p.orderedHqOnRdDrawnCount : p.drawnCards;
  const hasMove = p.corpDiscardSelectionStarted || p.orderedHqOnRdStatus === "offered" ||
    p.hiddenZoneAction === "classic_corporate_shuffle_hq_to_rd" || p.hiddenZoneAction === "corp_draw_rd_exhausted";
  if (!isPublicResolvedGameEffectId(id) || effect?.kind !== "draw_cards" || effect.visibility !== "public" ||
      effect.side !== "corp" || effect.reason !== "card_resolver" || !isCardDefinitionId(effect.sourceDefinitionId) ||
      effect.awaitingCorpDrawChoice || drawn === undefined || effect.amount !== drawn ||
      (hasMove ? effect.sourceDefinitionId !== p.sourceDefinitionId : !p.strategicPlanningGroupChoiceResolved))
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
      (p.upgradeBuildStatus === undefined || (p.upgradeBuildStatus === "complete" && p.upgradeBuildDrawCount === net)) &&
      (!p.corpDiscardSelectionStarted || p.corpDiscardDrawnCount === net) &&
      (p.orderedHqOnRdStatus !== "offered" || p.orderedHqOnRdDrawnCount === count) &&
      (!p.corpMandatoryDraw || (p.corpMandatoryDrawCompleted === true && p.sourceDefinitionId === id &&
        p.corpMandatoryTotalBaseDrawCount === base && p.corpHqCountBefore !== undefined &&
        p.corpHqCountAfter === p.corpHqCountBefore + net)))
    return { id, base, extra, count, net };
}

export function confirmedCorpDrawReplacement(action: string, p: PublicEventPayload) {
  if (p.strategicPlanningGroupChoiceResolved !== true) return;
  const result = corpDrawReplacement(p);
  if (!result || action !== "resolve_choice")
    throw Error(p.corpMandatoryDraw ? "chronicle_mandatory_draw_result_unbound" : "chronicle_draw_replacement_result_missing");
  return { ...result, effect: corpDrawResultEffect(p) };
}
