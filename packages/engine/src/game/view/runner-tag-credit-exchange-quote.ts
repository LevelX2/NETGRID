import { quoteRunnerTagReceipt } from "../damage/tag-receipt-quote";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type {
  GameState,
  LegalAction,
  RunnerTagCreditExchangeQuote,
  RunnerTagCreditExchangeBudget,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionTransitionForQuote,
} from "../action-quote-projection";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";
import {
  gainTagReceiptCredits,
  SUCCESS_TAG_CREDIT_SOURCE,
} from "../run/successful-run-tag-credits";

/** Installation and the current successful-run choice share the real receipt,
 * first-tag damage and credit-gain owners. No run or future action is invented. */
export function visibleRunnerTagCreditExchangeQuote(
  state: GameState,
  action: LegalAction,
  installedSourceId?: string,
): RunnerTagCreditExchangeQuote | undefined {
  if (action.side !== "runner") return;
  const choice = state.pendingChoice;
  const live =
    action.type === "resolve_choice" &&
    choice?.source === SUCCESS_TAG_CREDIT_SOURCE;
  const runHead =
    action.type === "start_run" && installedSourceId !== undefined;
  if (
    !live &&
    !runHead &&
    !(
      action.type === "install_card" &&
      state.timingPoint === "runner_action.main"
    )
  )
    return;
  const id = live
    ? choice.sourceCardInstanceId
    : runHead
      ? installedSourceId
      : action.source;
  const source = id ? state.cardInstances[id] : undefined;
  if (
    !source ||
    (runHead &&
      (!source.faceup ||
        source.maintenance ||
        source.zone.zone !== "rig" ||
        source.controller !== "runner"))
  )
    return;
  const rules =
    cardImplementationForDefinitionId(
      source.definitionId,
    )?.successfulRunFollowups?.filter(
      (r) => r.kind === "optional_tags_for_credits",
    ) ?? [];
  if (!rules.length) return;
  if (rules.length !== 1) throw Error("tag_credit_exchange_ambiguous_source");
  const rule = rules[0]!;
  if (rule.kind !== "optional_tags_for_credits")
    throw Error("tag_credit_exchange_rule_missing");
  const binding = {
    schemaVersion: 1 as const,
    visibility: "runner_private" as const,
    context: live
      ? ("current_successful_run_exchange" as const)
      : runHead
        ? ("before_current_run_first_success" as const)
        : ("after_install_before_first_success" as const),
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    capabilityId: canonicalCapabilityId(
      source.definitionId,
      rule.capabilityKey,
    ),
    tagAmount: rule.tagAmount,
    creditAmount: rule.creditAmount,
    eligible: live || requireRunnerTurnRunHistory(state).current?.length === 0,
    ...(live
      ? { choice: { choiceId: choice.choiceId, optionId: "take_tags" } }
      : {}),
  };
  const paid =
    live || runHead
      ? cloneGameStateForAction(state)
      : projectLegalActionTransitionForQuote(state, action).state;
  if (
    (!live &&
      !runHead &&
      (paid.pendingChoice ||
        installationQuotePrivateBoundaryCrossed(
          state,
          paid,
          source.instanceId,
        ))) ||
    paid.runnerCostPenaltySupportWindow ||
    paid.replacementWindow
  )
    return { ...binding, complete: false, reason: "source_response_required" };
  const after = visibleRunnerRunContinuationBoard({
    ...paid,
    stateVersion: state.stateVersion,
  });
  const amounts = live
    ? [paid.runner.credits]
    : [
        ...new Set([
          paid.runner.credits,
          ...Array.from(
            { length: Math.min(32, paid.runner.credits) + 1 },
            (_, n) => paid.runner.credits - n,
          ),
        ]),
      ];
  const budgets: RunnerTagCreditExchangeBudget[] = binding.eligible
    ? amounts.map((creditsBefore) => {
        const damage = quoteRunnerTagReceipt(
          paid,
          action,
          rule.tagAmount,
          `tag_credit_quote:${source.instanceId}`,
          creditsBefore,
          "runner",
        );
        if (!damage.complete) return { creditsBefore, ...damage };
        const received = damage.receivedTags;
        return {
          creditsBefore,
          complete: true as const,
          outcomes: damage.outcomes.map((outcome) => {
            const grant = outcome.flatline
              ? undefined
              : gainTagReceiptCredits(
                  outcome.state,
                  {
                    sourceCardId: source.instanceId,
                    sourceDefinitionId: source.definitionId,
                    tagAmount: rule.tagAmount,
                    creditAmount: rule.creditAmount,
                  },
                  received,
                );
            return {
              receivedTags: received,
              gainedCredits: grant?.creditedAmount ?? 0,
              creditsAfter: outcome.state.runner.credits,
              tagsAfter: outcome.state.runner.tags,
              handAfter: outcome.handCount,
              damage:
                outcome.damage.net + outcome.damage.meat + outcome.damage.core,
              flatline: outcome.flatline,
            };
          }),
        };
      })
    : [];
  return {
    ...binding,
    complete: true,
    after,
    handCountAfterSourceCosts: paid.runner.grip.length,
    budgets,
  };
}
