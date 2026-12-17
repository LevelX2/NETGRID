import { currentVariableAccessDamageOption } from "./variable-access-damage-choice";
import { installedCardMaterialValue } from "../../run-analysis/installed-card-material-value";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentCorpAccessDamagePaymentQuote } from "../../actions/corp-access-damage-payment-facts";

import {
  accessStrengthTargetsExpireBeforeNextEncounter,
  currentPaidAccessEffect,
} from "./access-target-expiry";

const ACCESS_PAYMENT_SOURCE = "p3_35.access_payment";
const LOST_RUNNER_CARD_VALUE = 2;

export function corpAccessPaymentChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpAmbushSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (!choice || !choice.source.startsWith(ACCESS_PAYMENT_SOURCE + ":"))
    return undefined;
  const selectableOptions = choice.options.filter(
    (option) => option.selectable !== false,
  );
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "access.resolve_card" ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.choiceId !==
      `p3_35_access_payment_${input.playerView.stateVersion}` ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== input.playerView.stateVersion
  ) {
    return undefined;
  }

  if (selectableOptions.some((option) => /^pay_[1-9]\d*$/.test(option.id))) {
    const action = input.legalActions.find((a) =>
      candidates.some(
        (candidate) =>
          candidate.actionId === a.actionId &&
          candidate.semanticActionType === "choice.resolve",
      ),
    );
    if (!action) return undefined;
    const plan = currentVariableAccessDamageOption(input, action, choice);
    if (
      !plan ||
      !choice.sourceCardDefinitionId ||
      !choice.sourceCardInstanceId ||
      !input.playerView.run
    )
      return undefined;
    return {
      commitmentVersion: "corp_ambush_commitment_v1",
      ambushId: `access-payment:${choice.choiceId}`,
      sourceDefinitionId: choice.sourceCardDefinitionId,
      sourceInstanceId: choice.sourceCardInstanceId,
      actionIds: [action.actionId],
      serverId: input.playerView.run.attackedServerId,
      phase: "trigger",
      purposeCode:
        plan.id === "decline"
          ? "decline_paid_access_damage"
          : "activate_current_paid_access_effect",
      assignedDomainPlanIds: ["corp.ambush_bluff"],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      plannedAtStateVersion: input.playerView.stateVersion,
      plannedAdvancementTarget: 0,
      value: 1_000,
      evidenceCode:
        plan.id === "decline"
          ? "corp_access_packages_keep_credits"
          : "corp_access_packages_pay_exact_visible_value",
      accessPaymentChoiceBinding: {
        actionId: action.actionId,
        choiceId: choice.choiceId,
        choiceSource: choice.source,
        observedAtStateVersion: input.playerView.stateVersion,
        selectedOptionIds: [plan.id],
        creditCost: plan.cost,
        noOpCertified: false,
        variableDamage: true,
        ...(plan.quote ? { damageQuote: plan.quote } : {}),
      },
    };
  }
  const pay = selectableOptions.find(
    (option) => option.id === "pay" && option.value === "pay",
  );
  const decline = selectableOptions.find(
    (option) => option.id === "decline" && option.value === "decline",
  );
  const creditCost = pay?.metadata?.creditCost;
  const noOpCertified = pay?.metadata?.accessPaymentNoOpCertified;
  const sourceDefinitionId = choice.sourceCardDefinitionId;
  const sourceInstanceId = choice.sourceCardInstanceId;
  if (
    selectableOptions.length !== 2 ||
    !pay ||
    !decline ||
    !Number.isInteger(creditCost) ||
    creditCost === undefined ||
    creditCost < 0 ||
    creditCost > input.playerView.own.credits ||
    typeof noOpCertified !== "boolean" ||
    !sourceDefinitionId ||
    !sourceInstanceId
  ) {
    return undefined;
  }
  const effect = currentPaidAccessEffect(choice, creditCost);
  if (!effect) return undefined;
  const originEvent = input.eventTail.at(-1);
  if (
    !originEvent ||
    originEvent.stateVersionAfter !== input.playerView.stateVersion ||
    originEvent.publicPayload.actionType !== "access_card" ||
    originEvent.publicPayload.ambushPaymentChoiceOpened !== true ||
    originEvent.publicPayload.ambushPaymentAmount !== creditCost
  ) {
    return undefined;
  }
  const run = input.playerView.run;
  const resolveCandidates = candidates.filter(
    (candidate) =>
      candidate.semanticActionType === "choice.resolve" &&
      candidate.actionType === "resolve_choice",
  );
  if (resolveCandidates.length !== 1) return undefined;
  const action = input.legalActions.find(
    (action) => action.actionId === resolveCandidates[0]!.actionId,
  );
  const requirement = action?.choiceRequirements?.[0];
  if (
    !run ||
    action?.side !== "corp" ||
    action.type !== "resolve_choice" ||
    action.source !== "game_rule" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.timingPoint !== input.playerView.timingPoint ||
    action.choiceRequirements?.length !== 1 ||
    requirement?.choiceId !== choice.choiceId ||
    requirement.minSelections !== 1 ||
    requirement.maxSelections !== 1 ||
    requirement.optionIds.length !== 2 ||
    !selectableOptions.every((option) =>
      requirement.optionIds.includes(option.id),
    )
  )
    return undefined;
  const targetExpiry = noOpCertified
    ? undefined
    : accessStrengthTargetsExpireBeforeNextEncounter(input, effect);
  const singleDamage =
    effect.effects.length === 1 && effect.effects[0]?.kind === "damage";
  const damageQuote = singleDamage
    ? currentCorpAccessDamagePaymentQuote(input, action, choice, creditCost)
    : undefined;
  if (singleDamage && !damageQuote) return undefined;
  const damagePaymentWorthwhile =
    damageQuote?.complete === true &&
    damageQuote.outcomes.every(
      (outcome) =>
        outcome.visibleFlatline ||
        outcome.runnerCreditsSpent +
          LOST_RUNNER_CARD_VALUE *
            (outcome.runnerGripCardsLost + outcome.runnerInstalledCardsLost) >
          damageQuote.durableCorpCreditsSpent,
    );
  const trash =
    effect.effects.length === 1 &&
    effect.effects[0]?.kind === "trash_installed_runner_cards" &&
    effect.effects[0].chooser === "runner"
      ? effect.effects[0]
      : undefined;
  const materialValues = trash
    ? (input.playerView.opponent.rig ?? [])
        .filter(
          (c) =>
            !c.known ||
            (trash.target === "daemon"
              ? c.type === "program" && c.subtypes?.includes("daemon")
              : c.type === trash.target),
        )
        .map(installedCardMaterialValue)
    : [];
  const materialKnown = materialValues.every((value) => value !== undefined);
  const values = materialValues
    .filter((value): value is number => value !== undefined)
    .sort((a, b) => (trash?.chooser === "runner" ? a - b : b - a));
  const sourceCard = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === sourceInstanceId);
  const trashAmount =
    typeof trash?.amount === "number"
      ? trash.amount
      : sourceCard?.advancementCounters;
  const trashWorthwhile =
    trash &&
    materialKnown &&
    typeof trashAmount === "number" &&
    Number.isSafeInteger(trashAmount) &&
    trashAmount > 0 &&
    values.slice(0, trashAmount).reduce((sum, value) => sum + value, 0) >
      creditCost;
  const declinePayment =
    (trash !== undefined && !trashWorthwhile) ||
    noOpCertified ||
    targetExpiry !== undefined ||
    (damageQuote !== undefined && !damagePaymentWorthwhile);
  const damageEvidence =
    damageQuote?.complete === true
      ? damagePaymentWorthwhile
        ? "corp_access_payment_damage_outweighs_cost"
        : "corp_access_payment_damage_does_not_outweigh_cost"
      : "corp_access_payment_damage_outcome_unknown";
  return {
    commitmentVersion: "corp_ambush_commitment_v1",
    ambushId: `access-payment:${choice.choiceId}`,
    sourceDefinitionId,
    sourceInstanceId,
    actionIds: [action.actionId],
    serverId: run.attackedServerId,
    phase: "trigger",
    purposeCode: noOpCertified
      ? "decline_engine_certified_empty_access_effect"
      : targetExpiry
        ? "decline_strength_effect_expiring_before_next_encounter"
        : damageQuote && !damagePaymentWorthwhile
          ? "decline_paid_access_damage"
          : "activate_current_paid_access_effect",
    assignedDomainPlanIds: ["corp.ambush_bluff"],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    plannedAtStateVersion: input.playerView.stateVersion,
    plannedAdvancementTarget: 0,
    value: 1_000,
    evidenceCode: noOpCertified
      ? "corp_access_payment_declines_certified_no_op"
      : targetExpiry
        ? "corp_access_payment_declines_bound_run_end_target_expiry"
        : damageQuote
          ? damageEvidence
          : trash
            ? !materialKnown
              ? "corp_access_payment_material_unknown"
              : trashWorthwhile
                ? "corp_access_payment_material_outweighs_cost"
                : "corp_access_payment_material_does_not_outweigh_cost"
            : "corp_access_payment_current_activation",
    accessPaymentChoiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      choiceSource: choice.source,
      observedAtStateVersion: input.playerView.stateVersion,
      selectedOptionIds: [declinePayment ? decline.id : pay.id],
      creditCost,
      noOpCertified,
      ...(targetExpiry ? { targetExpiry } : {}),
      ...(damageQuote ? { damageQuote } : {}),
    },
  };
}
