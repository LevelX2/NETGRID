import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import { quoteInstalledFixedTagAvoidance } from "../../run-analysis/installed-tag-avoidance-quote";
import { sanitizeRunnerRunPaymentQuote } from "../../actions/runner-run-payment-quote";

/** The existing run owner compares the current toll with installed avoidance. */
export function successfulRunTagTollSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const choice = input.playerView.pendingChoice,
    run = input.playerView.run;
  const rules =
    typeof choice?.sourceCardDefinitionId === "number"
      ? planningCardByDefinitionId(
          choice.sourceCardDefinitionId,
        )?.engine.successfulRunFollowups?.filter(
          (r) => r.kind === "runner_pay_or_take_tags",
        )
      : undefined;
  const rule = rules?.[0];
  if (
    !choice ||
    choice.source !== "successful_run.tag_toll" ||
    !run?.successful ||
    run.phase !== "access" ||
    choice.side !== "runner" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.sourceCardInstanceId ||
    rules?.length !== 1 ||
    rule?.kind !== "runner_pay_or_take_tags" ||
    choice.choiceId !==
      `successful_run.tag_toll:${run.runId}:${choice.sourceCardInstanceId}` ||
    !choice.options.some((o) => o.id === "take_tag") ||
    choice.options.some(
      (o) =>
        !["pay", "take_tag"].includes(o.id) ||
        o.value !== o.id ||
        o.metadata?.creditCost !== rule.creditCost ||
        o.metadata.amount !== rule.tags ||
        typeof o.metadata.targetServerId !== "string",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "The run owner requires the exact successful-run toll source, amounts and current Engine options.",
    );
  const payment = choice.options.find((o) => o.id === "pay");
  if (!payment) return ["take_tag"]; // Mandatory remaining effect, explicitly offered by the Engine.
  const quote = sanitizeRunnerRunPaymentQuote(payment.runnerRunPaymentQuote, {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    choiceId: choice.choiceId,
    optionId: payment.id,
    amount: rule.creditCost,
  });
  if (!quote || quote.runId !== run.runId)
    throw unresolvedChoiceFailure(
      input,
      action,
      "The toll owner requires the actual current run-payment quote before comparing alternatives.",
    );
  const avoidance = quoteInstalledFixedTagAvoidance(
    input.playerView.own.rig ?? [],
    rule.tags,
    input.playerView.own.credits,
    new Set(),
  );
  // Funding support is a real response boundary. Do not book a speculative
  // payment split: use an already priced shield, otherwise enter the offered
  // support window under the existing run/funding continuation owners.
  if (!quote.complete) return [avoidance ? "take_tag" : "pay"];
  if (
    quote.after.own.credits !==
    input.playerView.own.credits - quote.payment.normalCreditsSpent
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "The toll payment must bind the current normal-credit balance.",
    );
  // A standalone disposable tag shield has a replacement value; other sources
  // are excluded by the canonical avoidance quote. Unknown tag payoffs never
  // justify voluntarily taking an unprotected tag instead of the funded toll.
  const avoidanceCost = avoidance
    ? avoidance.cost + avoidance.trashedSourceIds.length
    : Infinity;
  const persistentPaymentCost =
    quote.payment.normalCreditsSpent +
    quote.payment.hostedCreditsSpent -
    quote.payment.recurringCreditsSpent;
  return [avoidanceCost < persistentPaymentCost ? "take_tag" : "pay"];
}
