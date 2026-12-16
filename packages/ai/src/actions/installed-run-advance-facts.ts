import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";

/** Verify the Engine quote using only known installed hardware and its public definition rules. */
export function visibleInstalledRunnerCreditAdvance(input: AiDecisionInput) {
  const view = input.playerView;
  const quote = view.own.runnerRunAdvanceQuote;
  if (
    view.side !== "runner" ||
    view.run ||
    !quote ||
    quote.stateVersion !== view.stateVersion ||
    !Number.isSafeInteger(quote.runNumber) ||
    quote.runNumber < 1
  )
    return;
  const sourceIds: number[] = [];
  let due = 0;
  let meatDamage = 0;
  for (const card of view.own.rig ?? []) {
    if (
      card.known !== true ||
      card.type !== "hardware" ||
      card.controller !== "runner" ||
      card.maintenance ||
      card.definitionId === undefined
    )
      continue;
    const rule = planningCardByDefinitionId(card.definitionId)?.engine
      .runnerRunCreditAdvance;
    if (rule?.kind !== "advance_and_repay_at_run_end") continue;
    sourceIds.push(card.definitionId);
    due += rule.credits;
    if (quote.runNumber > 1) meatDamage += rule.meatDamageAfterFirstRun;
  }
  const actualSources = sourceIds.sort((a, b) => a - b);
  const quotedSources = Array.from(quote.sourceDefinitionIds).sort(
    (a, b) => a - b,
  );
  if (
    !actualSources.length ||
    actualSources.length !== quotedSources.length ||
    actualSources.some((value, index) => value !== quotedSources[index]) ||
    due <= 0 ||
    quote.advance !== due ||
    quote.due !== due ||
    quote.meatDamage !== meatDamage
  )
    return;
  return { advance: due, due, meatDamage };
}
