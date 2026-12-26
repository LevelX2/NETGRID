import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { sanitizeCorpStartIncomeQuote } from "../../actions/corp-start-income-quote";

/** Economy reads the complete generated semantic family, never a card ID. */
export function corpStartIncomeProfile(
  input: AiDecisionInput,
  card: VisibleCard,
  currentStart: boolean,
) {
  const fail = (reason: string): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition: reason,
    });
  };
  const effects = card.definitionId
    ? (buildActionCardSemanticProfilesByDefinitionId()[card.definitionId]
        ?.functionalEffects ?? [])
    : [];
  const fortBank = effects.find(
    (e) => e.target === "economy.corp_fort_income_bank",
  );
  if (fortBank) {
    if (
      fortBank.kind !== "counter_economy" ||
      fortBank.scope !== "corp" ||
      fortBank.timing !== "start_of_turn" ||
      fortBank.resource !== "credits" ||
      !Number.isSafeInteger(fortBank.amount) ||
      Number(fortBank.amount) < 1 ||
      !effects.some(
        (e) =>
          e.kind === "counter_economy" &&
          e.scope === "corp" &&
          e.timing === "successful_run" &&
          e.target === "economy.clear_corp_fort_income_bank" &&
          e.amountKind === "all_available",
      )
    )
      return fail(
        "Restore the complete generated Runner-start bank and successful-run clear profile.",
      );
    // Unlike the historical eligibility quote, current payout is exactly the
    // visible bit balance. Future turns project at most the funded increment.
    const hosted = card.counters?.bit ?? 0;
    if (!Number.isSafeInteger(hosted) || hosted < 0)
      return fail(
        "Require the visible exact hosted-credit balance before pricing payout.",
      );
    return {
      credits: fortBank.amount!,
      condition: "bank_cleared_on_success" as const,
      ...(currentStart ? { currentStartPayoutCredits: hosted } : {}),
    };
  }
  const terms = effects.filter(
    (e) =>
      e.kind === "start_of_turn_economy" ||
      e.kind === "conditional_start_of_turn_economy",
  );
  const conditional = terms.some(
    (e) => e.kind === "conditional_start_of_turn_economy",
  );
  if (!conditional) return;
  if (
    terms.some(
      (e) =>
        e.scope !== "corp" ||
        e.timing !== "start_of_turn" ||
        !Number.isSafeInteger(e.amount) ||
        Number(e.amount) <= 0 ||
        (e.kind === "conditional_start_of_turn_economy" &&
          e.incomeCondition?.kind !==
            "source_fort_no_successful_run_last_runner_turn"),
    )
  )
    return fail(
      "Restore the complete generated conditional start-income profile before Economy builds its investment.",
    );
  const credits = terms.reduce((n, e) => n + e.amount!, 0);
  const q = sanitizeCorpStartIncomeQuote(card);
  const fort = input.playerView.servers.find((s) =>
    s.root.some((c) => c.instanceId === card.instanceId),
  );
  if (
    (currentStart || fort !== undefined) &&
    (!q ||
      q.stateVersion !== input.playerView.stateVersion ||
      q.sourceServerId !== fort?.id ||
      q.baseCreditsDue > credits)
  )
    return fail(
      "Bind current conditional-income eligibility to its source, fort and stateVersion.",
    );
  return {
    credits,
    condition: "no_success_last_runner_turn" as const,
    conditionalCredits: terms.reduce(
      (n, e) =>
        n + (e.kind === "conditional_start_of_turn_economy" ? e.amount! : 0),
      0,
    ),
    ...(currentStart ? { currentStartPayoutCredits: q!.baseCreditsDue } : {}),
  };
}
