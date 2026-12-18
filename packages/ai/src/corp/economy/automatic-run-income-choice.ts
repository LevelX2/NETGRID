import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { CorpEconomyNeedSignal, EconomyState } from "./economy-types";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { corpHandArchiveFunction } from "../../actions/corp-hand-archive-facts";

export type AutomaticRunIncomeBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  optionsFingerprint: string;
  selectedOptionId: string;
  poolGain: number;
};

/** The public receipt owns automatic income after a run, completed hand
 * discard or resolved conditional subroutine. None promised liquid funding
 * before the conditional gain. */
export function automaticRunIncomeFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.resolutionKind !== "corp_credit_gain_allocation"
  )
    return;
  const event = input.playerView.publicEvents.at(-1);
  const opened = event?.publicPayload.creditGainReplacement?.opened;
  const fromRun = opened?.reason === "unsuccessful_run";
  const discardMode = event?.publicPayload.hiddenZoneAction;
  const fromDiscard =
    (discardMode === "draw_discard" || discardMode === "discard_gain_draw") &&
    event?.publicPayload.corpDiscardCreditGainPending === true;
  const innerIceEffect = event?.publicPayload.resolvedEffects?.find(
    (effect) =>
      effect.kind === "resolve_subroutine" &&
      effect.subroutineType === "gain_credits_and_bypass_inner_ice",
  );
  if (!opened || (!fromRun && !fromDiscard && !innerIceEffect)) return;
  const encounter = input.playerView.run?.encounteredIce;
  const discardEffect =
    fromDiscard && opened.sourceDefinitionId
      ? corpHandArchiveFunction(opened.sourceDefinitionId)?.effects[0]
      : undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    event?.stateVersionAfter !== input.playerView.stateVersion ||
    opened.choiceId !== choice.choiceId ||
    !opened.sourceCardInstanceId ||
    !opened.sourceDefinitionId ||
    (fromRun && !opened.serverId) ||
    (innerIceEffect &&
      (event?.type !== "continue_run" ||
        input.playerView.run?.phase !== "encounter_ice" ||
        encounter?.instanceId !== opened.sourceCardInstanceId ||
        encounter?.definitionId !== opened.sourceDefinitionId ||
        innerIceEffect.sourceDefinitionId !== opened.sourceDefinitionId ||
        innerIceEffect.bypassScheduled !== true ||
        !Number.isSafeInteger(innerIceEffect.subroutineIndex) ||
        innerIceEffect.subroutineIndex! < 0 ||
        encounter.effectiveRunQuote?.subroutines[
          innerIceEffect.subroutineIndex!
        ]?.type !== "gain_credits_and_bypass_inner_ice")) ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !Number.isSafeInteger(opened.requestedCredits) ||
    opened.requestedCredits <= 0 ||
    (fromRun &&
      !buildActionCardSemanticProfilesByDefinitionId()[
        opened.sourceDefinitionId
      ]?.functionalEffects?.some(
        (e) => e.kind === "unsuccessful_run_economy",
      )) ||
    (fromDiscard &&
      (event?.type !== "resolve_choice" ||
        event.publicPayload.actor !== "corp" ||
        event.publicPayload.sourceDefinitionId !== opened.sourceDefinitionId ||
        !Number.isSafeInteger(event.publicPayload.movedCount) ||
        Number(event.publicPayload.movedCount) <= 0 ||
        event.publicPayload.corpDiscardCreditsGained !== 0 ||
        (discardMode === "draw_discard"
          ? discardEffect?.kind !== "corp_draw_then_discard" ||
            discardEffect.iceDiscardCreditBonus !== opened.requestedCredits
          : event.publicPayload.movedCount !== 1 ||
            discardEffect?.kind !== "corp_discard_then_gain_draw" ||
            discardEffect.gainCredits !== opened.requestedCredits))) ||
    choice.options.some(
      (o) =>
        o.selectable === false ||
        !Number.isSafeInteger(o.metadata?.amount) ||
        o.metadata!.amount! < 0 ||
        o.metadata!.amount! > opened.requestedCredits,
    )
  )
    throw Error("automatic_run_income_receipt_invalid");
  return {
    choice,
    action,
    opened,
    optionsFingerprint: JSON.stringify(choice.options),
  };
}

/** Existing Economy owner prioritizes usable current income. Redirect only the
 * portion that would otherwise be intercepted, preserving every liquid credit.
 * No speculative future bank payout is booked as current funding. */
export function automaticRunIncomeSignals(
  input: AiDecisionInput,
): CorpEconomyNeedSignal[] {
  const f = automaticRunIncomeFacts(input);
  if (!f) return [];
  const alternatives = f.choice.options
    .map((option) => ({
      option,
      redirected: option.metadata!.amount!,
      poolGain: settleCorpCreditGainDebt(
        f.opened.requestedCredits - option.metadata!.amount!,
        input.playerView.own.corpCreditGainDebt ?? 0,
      ).poolGain,
    }))
    .sort(
      (a, b) =>
        b.poolGain - a.poolGain ||
        b.redirected - a.redirected ||
        a.option.id.localeCompare(b.option.id),
    );
  const selected = alternatives[0];
  if (!selected) throw Error("automatic_run_income_options_missing");
  return [
    {
      kind: "resolve_automatic_run_income",
      needId: `automatic-run-income:${f.choice.choiceId}`,
      actionIds: [f.action.actionId],
      urgentForScore: false,
      evidenceCode:
        "corp_automatic_run_income_preserves_liquidity_and_avoids_forfeiture",
      automaticIncome: {
        actionId: f.action.actionId,
        choiceId: f.choice.choiceId,
        stateVersion: input.playerView.stateVersion,
        sourceCardInstanceId: f.opened.sourceCardInstanceId!,
        sourceDefinitionId: f.opened.sourceDefinitionId!,
        optionsFingerprint: f.optionsFingerprint,
        selectedOptionId: selected.option.id,
        poolGain: selected.poolGain,
      },
    },
  ];
}

export function selectedAutomaticRunIncome(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
) {
  const f = automaticRunIncomeFacts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as EconomyState | undefined;
  const binding =
    state?.signal.kind === "resolve_automatic_run_income"
      ? state.signal.automaticIncome
      : undefined;
  if (
    !f ||
    executor?.moduleId !== "corp.economy" ||
    !binding ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.sourceCardInstanceId !== f.opened.sourceCardInstanceId ||
    binding.sourceDefinitionId !== f.opened.sourceDefinitionId ||
    binding.optionsFingerprint !== f.optionsFingerprint ||
    !f.choice.options.some((o) => o.id === binding.selectedOptionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind automatic income to Economy's current receipt and resource decision.",
    );
  return [binding.selectedOptionId];
}
