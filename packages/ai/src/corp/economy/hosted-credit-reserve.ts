import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { reserveWithdrawalFacts } from "../hosted-credit-withdrawal-choice";
import type {
  CorpEconomyDevelopmentSignal,
  CorpEconomyNeedSignal,
} from "./economy-types";
import {
  reserveLoadFacts,
  reservePreparationFacts,
} from "./hosted-credit-reserve-facts";

/** Economy owns a conditional three-start payback, never immediate funding.
 * Every new decision requotes the native load. Neither future Runner losses nor
 * an invariant defensive path after paying setup are assumed. */
export function corpHostedReserveSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpEconomyNeedSignal[] {
  const f = reserveWithdrawalFacts(input);
  if (f) {
    // Both closed profiles have no fee or reserve bonus. A depleted finite
    // source has no remaining income or independent function to preserve;
    // the reloadable profile also benefits from keeping its pool groups liquid.
    const option = f.choice.options.at(-1)!;
    return [
      {
        kind: "resolve_reserve_withdrawal",
        needId: `reserve-withdrawal:${f.choice.choiceId}`,
        urgentForScore: false,
        evidenceCode: "corp_reserve_free_liquidity_dominates_storage",
        actionIds: [f.action.actionId],
        reserveWithdrawal: {
          actionId: f.action.actionId,
          choiceId: f.choice.choiceId,
          stateVersion: input.playerView.stateVersion,
          sourceCardId: f.source.instanceId,
          sourceDefinitionId: f.source.definitionId!,
          optionIds: f.choice.options.map((o) => o.id),
          selectedOptionId: option.id,
          amount: option.value as number,
        },
      },
    ];
  }
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.run
  )
    return [];
  return candidates.flatMap((candidate) => {
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      !candidate.sourceDefinitionId ||
      !candidate.sourceCardInstanceId
    )
      return [];
    const load = reserveLoadFacts(input, candidate);
    const prep = reservePreparationFacts(input, action);
    if (!load && !prep) return [];
    const phase = load ? "load" : prep!.phase;
    const amount = load?.amount ?? prep!.load;
    const stored = load?.stored ?? prep!.stored;
    const cap = load?.profile.payoutMaximum ?? prep!.profile.payoutMaximum;
    const setupCredits = prep?.cost ?? 0;
    const setupActions = phase === "install" ? 1 : 0;
    // At most the next three withdrawals; money beyond that horizon has no
    // present investment value. Future loads remain conditional and revalidated.
    const capacity = Math.max(0, cap * 3 - stored);
    if (amount <= 1 || capacity <= 1) return [];
    const loads = phase === "load" ? 1 : Math.ceil(capacity / amount);
    if (input.playerView.own.clicks - setupActions < 1) return [];
    const projected = Math.min(capacity, amount * loads);
    const net = projected - setupCredits - setupActions - loads;
    if (net <= 0) return [];
    const signal: CorpEconomyDevelopmentSignal = {
      kind: "develop_campaign",
      needId: `hosted-start-reserve:${action.source}:${phase}`,
      sourceInstanceId: action.source,
      sourceDefinitionId: candidate.sourceDefinitionId,
      phase,
      actionIds: [action.actionId],
      urgentForScore: false,
      evidenceCode: "corp_reserve_conditional_three_start_payback",
      cadence: { kind: "hosted_start_reserve", maximumSetupExecutions: 1 },
      payback: {
        projectedCredits: projected,
        setupCreditCost: setupCredits,
        projectedNetCredits: net,
        horizonTurns: 3,
        projectedOpportunityCostCredits: setupActions + loads,
      },
      completion: {
        kind: "source_phase_reached",
        expectedState:
          phase === "install"
            ? "installed_unrezzed"
            : phase === "rez"
              ? "installed_rezzed"
              : "hosted_credits_added",
      },
    };
    return [signal];
  });
}
