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
  return currentStart
    ? { credits, currentStartPayoutCredits: q!.baseCreditsDue }
    : { credits };
}
