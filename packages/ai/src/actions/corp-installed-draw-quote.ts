import type {
  AiDecisionInput,
  CorpInstalledDrawQuote,
  CorpDrawCountFacts,
  VisibleCard,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

export function validCorpInstalledDrawQuote(
  q: CorpInstalledDrawQuote,
  version: number,
): boolean {
  return (
    typeof q.sourceCardInstanceId === "string" &&
    q.sourceCardInstanceId.length > 0 &&
    Number.isSafeInteger(q.sourceDefinitionId) &&
    q.sourceDefinitionId > 0 &&
    typeof q.capabilityKey === "string" &&
    q.capabilityKey.length > 0 &&
    q.stateVersion === version &&
    q.assumption === "source_operational" &&
    q.baseDrawCount > 0 &&
    validCorpDrawCountFacts(q)
  );
}

export function validCorpDrawCountFacts(q: CorpDrawCountFacts): boolean {
  return (
    [
      q.nextMandatoryBaseDrawCount,
      q.nextMandatoryGrossDrawCount,
      q.requiredRdCount,
    ].every((n) => Number.isSafeInteger(n) && n > 0) &&
    [q.baseDrawCount, q.grossDrawCount].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    (q.baseDrawCount !== 0 || q.grossDrawCount === 0) &&
    Number.isSafeInteger(q.netRdConsumption) &&
    q.netRdConsumption >= 0 &&
    Number.isSafeInteger(q.rdCardsReturnedAfterDrawCount) &&
    q.rdCardsReturnedAfterDrawCount >= 0 &&
    q.grossDrawCount >= q.baseDrawCount &&
    q.rdCardsReturnedAfterDrawCount <= q.grossDrawCount &&
    q.netRdConsumption === q.grossDrawCount - q.rdCardsReturnedAfterDrawCount &&
    q.nextMandatoryGrossDrawCount >= q.nextMandatoryBaseDrawCount &&
    q.requiredRdCount ===
      Math.max(
        q.grossDrawCount,
        q.netRdConsumption + q.nextMandatoryGrossDrawCount,
      )
  );
}

export function copyCorpDrawCountFacts(
  q: CorpDrawCountFacts,
): CorpDrawCountFacts {
  return {
    baseDrawCount: q.baseDrawCount,
    grossDrawCount: q.grossDrawCount,
    rdCardsReturnedAfterDrawCount: q.rdCardsReturnedAfterDrawCount,
    netRdConsumption: q.netRdConsumption,
    nextMandatoryBaseDrawCount: q.nextMandatoryBaseDrawCount,
    nextMandatoryGrossDrawCount: q.nextMandatoryGrossDrawCount,
    requiredRdCount: q.requiredRdCount,
  };
}

export function currentCorpInstalledDrawQuote(
  input: AiDecisionInput,
  card: VisibleCard,
  key: string,
  drawCount: number,
) {
  const quotes = input.playerView.corpInstalledDrawQuotes?.filter(
    (q) =>
      q.sourceCardInstanceId === card.instanceId && q.capabilityKey === key,
  );
  const q = quotes?.[0];
  if (
    quotes?.length !== 1 ||
    !q ||
    !validCorpInstalledDrawQuote(q, input.playerView.stateVersion) ||
    q.sourceDefinitionId !== card.definitionId ||
    q.baseDrawCount !== drawCount ||
    q.nextMandatoryBaseDrawCount !==
      input.playerView.corpMandatoryBaseDrawQuote?.baseCount
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition:
        "Supply the exact source/capability-bound Engine draw consumption and next mandatory draw horizon.",
    });
  return q;
}
