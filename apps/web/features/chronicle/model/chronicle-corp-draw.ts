import { isCardDefinitionId, type PublicEventPayload } from "@netgrid/shared";

export function mandatoryDrawReturned(p: PublicEventPayload): boolean {
  const count = p.strategicPlanningGroupDrawnCardCount;
  const base = p.corpMandatoryTotalBaseDrawCount;
  return p.corpMandatoryDrawCompleted === true && p.strategicPlanningGroupChoiceResolved === true &&
    base !== undefined && count !== undefined && count >= base &&
    p.strategicPlanningGroupBaseDrawCount === base &&
    p.strategicPlanningGroupAdditionalDrawCount === count - base &&
    p.bottomedCardCount === 1 && p.destinationZone === "rd_bottom" &&
    p.strategicPlanningGroupNetDrawCount === count - 1 &&
    p.corpHqCountBefore !== undefined && p.corpHqCountAfter === p.corpHqCountBefore + count - 1;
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
