import { countedCreditEffect } from "@netgrid/cards/planning";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { previousNormalAdvanceExecutor } from "../normal-advance-choice";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  normalAdvanceChoiceFacts,
  normalAdvanceChoiceCandidate,
  bindNormalAdvanceChoice,
} from "../normal-advance-choice";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { corpGeneralCredits, currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { corpCardRoutePreservesScoreReserve } from "../defense/defense-discovery-support";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpEconomyNormalAdvanceSignal } from "./economy-types";
import { bankAlternativeIncomePerAction } from "../../plans/credit-bank-investment";

export function economyNormalAdvanceChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  previous?: ResidentPlanPortfolio,
): CorpEconomyNormalAdvanceSignal[] {
  const f = normalAdvanceChoiceFacts(input);
  if (
    !f ||
    f.target.type === "agenda" ||
    f.canonical.engine.accessEffects?.length ||
    f.canonical.engine.abilities?.some((a) =>
      a.effects.some((e) => e.kind === "move_advancement_counters"),
    )
  )
    return [];
  const candidate = normalAdvanceChoiceCandidate(f, candidates);
  const counters = f.target.advancementCounters!;
  const income = bankAlternativeIncomePerAction(candidates);
  let value = 0,
    activationCredits = 0;
  for (const ability of f.canonical.engine.abilities ?? []) {
    if (
      ability.kind !== "activated" ||
      ability.timing !== "corp_main" ||
      (ability.condition &&
        ability.condition.kind !== "source_has_advancement_counters")
    )
      continue;
    const counterCost = ability.costs.find(
      (c) => c.kind === "advancement_counter" && c.source === "source",
    );
    const credits = ability.costs.reduce(
      (n, c) => n + (c.kind === "credit" ? c.amount : 0),
      0,
    );
    for (const e of ability.effects) {
      const counted = countedCreditEffect(e, "source_advancement_counters");
      if (counted) {
        value = Math.max(value, f.reward.amount * counted.amount);
        activationCredits = Math.max(activationCredits, credits);
      }
      if (
        e.kind === "gain_actions" &&
        counterCost?.kind === "advancement_counter"
      ) {
        const uses =
          Math.floor((counters + f.reward.amount) / counterCost.amount) -
          Math.floor(counters / counterCost.amount);
        value = Math.max(value, uses * e.amount * income);
        activationCredits = Math.max(activationCredits, credits);
      }
    }
  }
  const rez = f.target.rezzed ? 0 : f.pay.metadata?.targetRezCredits;
  const after =
    corpGeneralCredits(input.playerView.own) -
    f.reward.creditCost;
  const reserve = Math.max(
    currentCorpCreditObligation(input) ?? 0,
    corpFundedCentralProtectionReserve(input),
  );
  const preservesScore = corpCardRoutePreservesScoreReserve(
    input,
    candidate,
    f.server.id,
    scoreProjects,
    "P3",
  ).preservesReserve;
  const pay =
    f.pay.selectable !== false &&
    !f.target.maintenance &&
    value > 0 &&
    value >= f.reward.creditCost &&
    typeof rez === "number" &&
    after >= reserve + rez + activationCredits &&
    preservesScore;
  const prior = previousNormalAdvanceExecutor(
    input,
    f,
    previous,
    "corp.economy",
  );
  const binding = bindNormalAdvanceChoice(
    input,
    f,
    pay ? "pay" : "decline",
    prior,
  );
  return [
    {
      kind: "resolve_normal_advance_reward",
      needId: prior ? prior.dedupeKey : `normal-advance:${f.target.instanceId}`,
      urgentForScore: false,
      evidenceCode: pay
        ? "corp_current_normal_advance_bonus"
        : "corp_current_normal_advance_decline_preserves_budget_or_has_no_marginal_value",
      actionIds: [f.action.actionId],
      normalAdvanceChoice: binding,
    },
  ];
}
