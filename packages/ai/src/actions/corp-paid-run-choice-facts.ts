import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";

export const CORP_PAID_RUN_CHOICE = "printed_subroutine.corp_paid_run";
export const RANDOM_FORT_OR_JACK_OUT_CHOICE =
  "printed_subroutine.random_fort_or_jack_out";

/** Only facts from this state version and its actual public source count. */
export function corpPaidRunChoiceFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const { playerView: view } = input;
  const choice = view.pendingChoice;
  const run = view.run;
  const source = run?.encounteredIce;
  const runId = run?.runId;
  const pay = choice?.options.find(
    (o) => o.id === "pay" && o.selectable !== false,
  );
  const claims = pay?.metadata;
  const index = claims?.amount;
  const price = claims?.creditCost;
  const effect = claims?.optionKind;
  const alternative = claims?.corpPaidRunDeclineOutcome;
  const routine =
    index === undefined
      ? undefined
      : source?.effectiveRunQuote?.subroutines[index];
  if (
    input.side !== "corp" ||
    choice?.source !== CORP_PAID_RUN_CHOICE ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !choice.options.some((o) => o.id === "decline" && o.selectable !== false) ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !run ||
    typeof runId !== "number" ||
    !Number.isSafeInteger(runId) ||
    runId <= 0 ||
    run.phase !== "encounter_ice" ||
    !source?.known ||
    !source.definitionId ||
    source.instanceId !== choice.sourceCardInstanceId ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    !Number.isSafeInteger(index) ||
    index! < 0 ||
    !Number.isSafeInteger(price) ||
    price! <= 0 ||
    (effect !== "corp_pay_to_end_run" &&
      effect !== "corp_pay_to_redirect_or_jack_out") ||
    routine?.type !== effect ||
    routine.amount !== price ||
    (alternative !== "free_stop" &&
      alternative !== "cheaper_paid_stop" &&
      alternative !== "no_certified_stop")
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the current Engine-bound paid run subroutine, price, alternative and source.",
    );
  return {
    choice,
    run,
    runId,
    sourceDefinitionId: source.definitionId,
    sourceIceInstanceId: source.instanceId,
    index: index!,
    price: price!,
    effect,
    alternative,
  };
}
