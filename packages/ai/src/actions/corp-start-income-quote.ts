import type { CorpStartIncomeQuote, VisibleCard } from "@netgrid/shared";

const fields: Record<keyof CorpStartIncomeQuote, true> = {
  schemaVersion: true,
  scope: true,
  stateVersion: true,
  sourceCardInstanceId: true,
  sourceDefinitionId: true,
  sourceServerId: true,
  baseCreditsDue: true,
};

export function sanitizeCorpStartIncomeQuote(
  card: VisibleCard,
): CorpStartIncomeQuote | undefined {
  const q = card.corpStartIncomeQuote;
  if (!q) return;
  if (
    card.known !== true ||
    card.controller !== "corp" ||
    q.schemaVersion !== 1 ||
    q.scope !== "previous_completed_runner_turn_before_gain_modifiers" ||
    q.sourceCardInstanceId !== card.instanceId ||
    q.sourceDefinitionId !== card.definitionId ||
    !Number.isSafeInteger(q.stateVersion) ||
    q.stateVersion < 0 ||
    !Number.isSafeInteger(q.baseCreditsDue) ||
    q.baseCreditsDue < 0 ||
    typeof q.sourceServerId !== "string" ||
    !q.sourceServerId ||
    Object.keys(q).some((k) => !Object.prototype.hasOwnProperty.call(fields, k))
  )
    throw Error("corp_start_income_quote_unbound");
  return { ...q };
}
