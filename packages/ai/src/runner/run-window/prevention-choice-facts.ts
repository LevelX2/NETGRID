import type {
  AiDecisionInput,
  RunnerPreventionOptionQuote,
  VisibleCard,
  VisibleChoiceOption,
} from "@netgrid/shared";
import { sanitizeRunnerPreventionOptionQuote } from "../../actions/runner-prevention-option-quote";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

export type RunnerPreventionFact = {
  option: VisibleChoiceOption;
  card: VisibleCard | undefined;
  index: number | undefined;
  credits: number;
  poolCreditCost: number;
  amount: number;
  entersMaintenance: boolean;
  drawAmount: number;
  targetValue: number;
  quote: Extract<RunnerPreventionOptionQuote, { complete: true }>;
};

export function runnerPreventionChoiceFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice!;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      owner: "window_resolution",
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: input.legalActions
        .filter((a) => a.type === "resolve_choice")
        .map((a) => a.actionId),
      removalCondition:
        "Restore the exact current prevention Choice action and stateVersion before binding its Run route.",
    });
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind every current prevention alternative, including pass, to its complete Engine source-payment, draw and remaining-packet facts.",
    );
  };
  if (
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    return fail();
  const options = choice.options
    .filter((o) => o.selectable !== false)
    .map((option): RunnerPreventionFact => {
      const q = sanitizeRunnerPreventionOptionQuote(
        option.runnerPreventionQuote,
        {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          choice,
          optionId: option.id,
        },
        (c) => c,
      );
      if (!q?.complete) return fail();
      const card =
        q.sourceCardInstanceId === null
          ? undefined
          : input.playerView.own.rig?.find(
              (c) => c.instanceId === q.sourceCardInstanceId,
            );
      const entersMaintenance =
        q.sourceBeforePayment?.maintenance !== true &&
        q.runnerRig.find((c) => c.instanceId === q.sourceCardInstanceId)
          ?.maintenance === true;
      if (
        q.creditsAfterSourcePayment !==
          input.playerView.own.credits - q.poolCreditCost ||
        (q.sourceCardInstanceId !== null &&
          (!card?.known ||
            card.definitionId !== q.sourceDefinitionId ||
            card.controller !== "runner")) ||
        (card &&
          JSON.stringify(card) !== JSON.stringify(q.sourceBeforePayment)) ||
        (option.metadata?.sourceCardInstanceId !== undefined &&
          option.metadata.sourceCardInstanceId !== q.sourceCardInstanceId) ||
        (option.metadata?.preventionSourceIndex !== undefined &&
          option.metadata.preventionSourceIndex !== q.sourceIndex) ||
        (entersMaintenance &&
          q.eventType === "damage" &&
          option.metadata?.preventionSourceIndex !== q.sourceIndex) ||
        (option.metadata?.creditCost !== undefined &&
          option.metadata.creditCost !== q.creditCost) ||
        (option.metadata?.amount !== undefined &&
          option.metadata.amount !== q.preventedAmount) ||
        option.metadata?.maintenanceSourceCardId !==
          (entersMaintenance ? q.sourceCardInstanceId : undefined) ||
        (q.endsRunOnUse !== option.metadata?.tagAvoidanceEndsRun) ||
        (q.endsRunOnUse && !input.playerView.run) ||
        (q.baseDrawCount > 0 &&
          option.metadata?.tagAvoidanceDrawAmount !== q.baseDrawCount) ||
        (q.currentEncounterIce &&
          q.currentEncounterIce.instanceId !==
            input.playerView.run?.encounteredIce?.instanceId)
      )
        return fail();
      return {
        option,
        card,
        index: q.sourceIndex ?? undefined,
        credits: q.creditCost,
        poolCreditCost: q.poolCreditCost,
        amount: q.preventedAmount,
        entersMaintenance,
        drawAmount: q.baseDrawCount,
        targetValue: 0,
        quote: q,
      };
    });
  if (!options.some((o) => o.option.id === "pass") || !options.length)
    return fail();
  const packet = options.find((o) => o.option.id === "pass")!.quote;
  if (
    options.some(
      (o) =>
        o.quote.packetAmount !== packet.packetAmount ||
        o.quote.eventType !== packet.eventType ||
        o.quote.damageType !== packet.damageType,
    )
  )
    return fail();
  return { action, choice, options };
}
