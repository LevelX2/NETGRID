import {
  readCorpRestrictedInstallGrant,
  readCorpRestrictedInstallStop,
} from "../actions/restricted-install-window";
import { readPaidFortIceStrengthOffer } from "../corp/defense/paid-fort-ice-strength";
import { isCardDefinitionId } from "@netgrid/shared";
import { boundAgendaReview } from "../corp/defense/agenda-review-binding";
import { sanitizeRootCard } from "./servers";
import { validateEncounterStrengthPreparationQuote } from "../corp/defense/encounter-strength-preparation-quote";
import { validateRunnerTrashCostReductionQuote } from "../actions/runner-trash-cost-reduction-facts";
import {
  corpRunnerWindowProjectionIsBound,
  freeScoreOutcomes,
} from "../corp/defense/corp-action-risk-projection";
import { validateIceCounterRepairQuote } from "../corp/defense/ice-counter-repair-quote";
import {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  CORP_AGENDA_INSTALL_REVIEW_VERSION,
  type CorpAgendaInstallReview,
  CORP_ACTION_RISK_VERSION,
  type CorpAgendaInstallRiskProjection,
  type CorpActionRiskProjection,
  type CorpRunnerWindowRiskProjection,
  type LegalAction,
  type PlayerView,
} from "@netgrid/shared";
import { parseCanonicalCapabilityId } from "@netgrid/cards/planning";
import { LEGAL_ACTION_PAYLOAD_KEYS } from "./action-fields";
import { runnerDelayedActionDamage } from "../actions/runner-delayed-action-damage";
import {
  isNonEmptyString,
  isNonNegativeSafeInteger,
  sanitizeAllowedPrimitiveRecord,
} from "./values";

type ProjectedView = Omit<PlayerView, "legalActions" | "publicEvents">;
export type ProjectedViewSanitizer = (view: ProjectedView) => ProjectedView;

function sanitizeCorpRunnerWindowRisk(
  quote: CorpRunnerWindowRiskProjection,
  before: ProjectedView,
  sanitizeProjectedView: ProjectedViewSanitizer,
): CorpRunnerWindowRiskProjection {
  if (!quote || typeof quote.complete !== "boolean")
    throw new Error("Missing Corp native Runner-window risk quote.");
  if (!quote.complete) {
    if (!corpRunnerWindowProjectionIsBound(quote, before.stateVersion, before))
      throw new Error("Invalid Corp Runner-window risk boundary.");
    return quote.publicReserveTrade
      ? sanitizePublicReserveTradeWindow(quote, before.stateVersion, sanitizeProjectedView, before)
      : { complete: false, reason: quote.reason };
  }
  if (!corpRunnerWindowProjectionIsBound(quote, before.stateVersion, before))
    throw new Error("Invalid Corp native Runner-window risk binding.");
  const projectedView = sanitizeProjectedView(quote.projectedView);
  if ("plannedDiscardCount" in quote) throw Error("private_forecast_in_legal_action");
  if (quote.additionalActions === 2)
    return {
      complete: true,
      additionalActions: 2,
      projectedView,
      equivalentNonAgendaDiscards: [...quote.equivalentNonAgendaDiscards],
    };
  return {
    complete: true,
    additionalActions: quote.additionalActions,
    projectedView,
  };
}

function sanitizePublicReserveTradeWindow(
  quote: Extract<CorpRunnerWindowRiskProjection, { complete: false }>,
  baseVersion: number,
  sanitizeProjectedView: ProjectedViewSanitizer,
  before?: ProjectedView,
): import("@netgrid/shared").CorpPublicReserveTradeWindow {
  if (
    !quote.publicReserveTrade ||
    !corpRunnerWindowProjectionIsBound(quote, baseVersion, before)
  ) throw Error("Invalid Corp public reserve-trade risk binding.");
  const r = quote.publicReserveTrade;
  const clean: import("@netgrid/shared").CorpPublicReserveTradeWindow = {
    complete: false,
    reason: "pending_resolution",
    publicReserveTrade: {
      additionalActions: 2,
      choiceStateVersion: r.choiceStateVersion,
      turnSerial: r.turnSerial,
      sourceId: r.sourceId,
      sourceDefinitionId: r.sourceDefinitionId,
      targetId: r.targetId,
      targetDefinitionId: r.targetDefinitionId,
      installedTargetId: r.installedTargetId,
      preparedTurnSerial: r.preparedTurnSerial,
      alternatives: [
        { kind: "keep", projectedView: sanitizeProjectedView(r.alternatives[0].projectedView) },
        { kind: "install", projectedView: sanitizeProjectedView(r.alternatives[1].projectedView) },
      ],
    },
  };
  if (!corpRunnerWindowProjectionIsBound(clean, baseVersion, before))
    throw Error("Invalid sanitized Corp public reserve-trade risk binding.");
  return clean;
}

// Native projections have not crossed a serialization boundary. Apply the
// very same binding and visibility checks as for a stored input, then encode
// only the sanitized quote in its canonical position in the payload.
function agendaInstallRiskJson(
  action: LegalAction,
  sanitizeProjectedView: ProjectedViewSanitizer,
  native?: CorpAgendaInstallReview,
): string | undefined {
  const raw = action.payload?.corpAgendaInstallRiskProjectionJson;
  if (native === undefined && raw === undefined) return;
  if (
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    (native !== undefined && raw !== undefined)
  )
    throw new Error("Invalid Corp agenda-install risk quote surface.");
  // Only the native review path can introduce the smaller contract.
  // Stored/legal payloads below continue to require two complete boards.
  if (native?.schemaVersion === CORP_AGENDA_INSTALL_REVIEW_VERSION) {
    if (!boundAgendaReview(native, action))
      throw Error("Invalid Corp agenda review binding.");
    const { stateVersion, agenda, hqIds, own } = native.installation;
    const clean: CorpAgendaInstallReview = {
      schemaVersion: native.schemaVersion,
      actionId: action.actionId,
      stateVersion: action.expiresAtStateVersion,
      agendaCardId: action.source,
      targetServerId: native.targetServerId,
      projectedServerId: native.projectedServerId,
      complete: true,
      installation: {
        stateVersion,
        agenda: sanitizeRootCard(agenda, native.projectedServerId, "corp", stateVersion, 0),
        hqIds,
        own: { credits: own.credits, clicks: own.clicks },
      },
      runnerWindow: {
        complete: true,
        additionalActions: 1,
        projectedView: sanitizeProjectedView(native.runnerWindow.projectedView),
      },
    };
    return JSON.stringify(clean);
  }
  let quote: CorpAgendaInstallRiskProjection;
  if (native !== undefined) quote = native;
  else if (typeof raw === "string") quote = JSON.parse(raw);
  else throw new Error("Invalid Corp agenda-install risk quote surface.");
  if (
    quote?.schemaVersion !== CORP_AGENDA_INSTALL_RISK_VERSION ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== action.expiresAtStateVersion ||
    quote.agendaCardId !== action.source ||
    quote.targetServerId !== action.payload.serverId ||
    typeof quote.complete !== "boolean"
  )
    throw new Error("Invalid Corp agenda-install risk quote binding.");
  const binding = {
    schemaVersion: quote.schemaVersion,
    stateVersion: quote.stateVersion,
    actionId: quote.actionId,
    agendaCardId: quote.agendaCardId,
    targetServerId: quote.targetServerId,
  };
  if (quote.complete) {
    if (
      quote.projectedView?.side !== "corp" ||
      quote.projectedView.stateVersion !== quote.stateVersion + 1
    )
      throw new Error("Invalid Corp agenda-install risk quote projection.");
    const projectedView = sanitizeProjectedView(quote.projectedView);
    return JSON.stringify({
      ...binding,
      complete: true,
      projectedServerId: quote.projectedServerId,
      projectedView,
      runnerWindow: sanitizeCorpRunnerWindowRisk(
        quote.runnerWindow,
        projectedView,
        sanitizeProjectedView,
      ),
    });
  } else {
    if (typeof quote.reason !== "string")
      throw new Error("Missing Corp agenda-install risk boundary.");
    return JSON.stringify({
      ...binding,
      complete: false,
      reason: quote.reason,
    });
  }
}

export function sanitizeLegalActionPayload(
  action: LegalAction,
  sanitizeProjectedView: ProjectedViewSanitizer,
  nativeInstall?: CorpAgendaInstallReview,
): NonNullable<LegalAction["payload"]> {
  const payload = action.payload as Record<string, unknown> | undefined;
  if (!payload && action.abilityRef && "sourceAbilityId" in action.abilityRef)
    throw new Error(
      "Canonical CardSpec capability Action requires an exact payload binding.",
    );
  if (!payload) return {};
  for (const key of [
    "corpIceCounterRepairQuoteJson",
    "corpIceCounterRepairSecondQuoteJson",
  ]) {
    if (payload[key] === undefined) continue;
    if (typeof payload[key] !== "string")
      throw Error("Invalid ICE counter repair payload.");
    validateIceCounterRepairQuote(JSON.parse(payload[key]));
  }
  if (payload.corpEncounterStrengthPreparationQuoteJson !== undefined) {
    if (typeof payload.corpEncounterStrengthPreparationQuoteJson !== "string")
      throw new Error("Invalid encounter strength preparation payload.");
    validateEncounterStrengthPreparationQuote(
      JSON.parse(payload.corpEncounterStrengthPreparationQuoteJson),
    );
  }
  if (
    payload.damageRecipient !== undefined &&
    payload.damageRecipient !== "runner" &&
    payload.damageRecipient !== "corp"
  )
    throw new Error("Invalid Engine damage recipient.");
  const install = agendaInstallRiskJson(action, sanitizeProjectedView, nativeInstall);
  const result: NonNullable<LegalAction["payload"]> = {
    ...sanitizeAllowedPrimitiveRecord(
      install === undefined
        ? payload
        : { ...payload, corpAgendaInstallRiskProjectionJson: install },
      LEGAL_ACTION_PAYLOAD_KEYS,
    ),
  };
  // Keep the internal grant origin available only to the current Corp
  // installation/forfeiture owner; unrelated Runner grant DTOs stay unchanged.
  const restrictedInstallGrant =
    action.type === "install_card" || action.type === "purge_virus_counters"
      ? readCorpRestrictedInstallGrant(action)
      : readCorpRestrictedInstallStop(action);
  if (restrictedInstallGrant) {
    result.restrictedActionGrantSourceInstanceId =
      restrictedInstallGrant.sourceCardId;
    result.restrictedActionGrantSourceDefinitionId =
      restrictedInstallGrant.sourceDefinitionId;
    if (
      action.type === "purge_virus_counters" &&
      payload.actionCapacityConversionRequiredActions ===
        restrictedInstallGrant.remainingActions
    )
      result.actionCapacityConversionRequiredActions =
        restrictedInstallGrant.remainingActions;
  }
  Object.assign(result, readPaidFortIceStrengthOffer(action));
  const delayedDamage = runnerDelayedActionDamage(action);
  if (delayedDamage) Object.assign(result, delayedDamage);
  if (payload.randomTagThresholdDamage === true) {
    const { tagDamageHitFaces, tagDamageDieFaces, potentialDamageAmount } =
      payload;
    if (
      action.side !== "corp" ||
      action.type !== "gain_credit" ||
      payload.cardId !== action.source ||
      payload.gainCreditsAmount !== 0 ||
      payload.damageRecipient !== "runner" ||
      payload.damageType !== "meat" ||
      payload.damageAmount !== undefined ||
      !isNonNegativeSafeInteger(tagDamageHitFaces) ||
      !isNonNegativeSafeInteger(tagDamageDieFaces) ||
      tagDamageDieFaces === 0 ||
      tagDamageHitFaces > tagDamageDieFaces ||
      !isNonNegativeSafeInteger(potentialDamageAmount) ||
      potentialDamageAmount === 0
    )
      throw new Error("Invalid conditional tag damage offer.");
    Object.assign(result, {
      randomTagThresholdDamage: true,
      tagDamageHitFaces,
      tagDamageDieFaces,
      potentialDamageAmount,
    });
  }
  if (payload.corpOperationOrigin !== undefined) {
    if (action.side !== "corp" || action.type !== "play_operation" ||
        payload.corpOperationOrigin !== "scored_agenda_hosted" ||
        typeof payload.corpOperationHostId !== "string" ||
        !isCardDefinitionId(payload.corpOperationHostDefinitionId) ||
        action.source !== payload.cardId)
      throw Error("invalid_hosted_operation_action_origin");
    result.corpOperationOrigin = payload.corpOperationOrigin;
    result.corpOperationHostId = payload.corpOperationHostId;
    result.corpOperationHostDefinitionId = payload.corpOperationHostDefinitionId;
  }
  if (payload.scoreHostedOperationAllowance !== undefined) {
    if (action.type !== "score_agenda" || action.side !== "corp" ||
        !isNonNegativeSafeInteger(payload.scoreHostedOperationAllowance))
      throw Error("invalid_hosted_operation_score_allowance");
    result.scoreHostedOperationAllowance = payload.scoreHostedOperationAllowance;
  }
  if (
    payload.cardImplementationEffectKind ===
    "temporarily_derez_rezzed_ice_by_title"
  ) {
    const {
      namedIceDerezAdditionalCredits,
      namedIceDerezMatchingCount,
      targetIcePosition,
    } = payload;
    if (
      action.side !== "runner" ||
      action.type !== "play_event" ||
      !isNonNegativeSafeInteger(namedIceDerezAdditionalCredits) ||
      !isNonNegativeSafeInteger(namedIceDerezMatchingCount) ||
      namedIceDerezMatchingCount === 0 ||
      !isNonNegativeSafeInteger(targetIcePosition) ||
      action.costs[1]?.credits !== namedIceDerezAdditionalCredits
    )
      throw Error("Invalid Engine temporary named ICE derez quote.");
    Object.assign(result, {
      namedIceDerezAdditionalCredits,
      namedIceDerezMatchingCount,
      targetIcePosition,
    });
  }
  const trashReduction = validateRunnerTrashCostReductionQuote(action);
  if (trashReduction)
    result.runnerTrashCostReductionQuoteJson = JSON.stringify(trashReduction);
  if (payload.corpActionRiskProjectionJson !== undefined) {
    if (
      action.side !== "corp" ||
      action.timingPoint !== "corp_action.main" ||
      typeof payload.corpActionRiskProjectionJson !== "string"
    )
      throw new Error("Invalid Corp current-action risk quote surface.");
    const quote = JSON.parse(
      payload.corpActionRiskProjectionJson,
    ) as CorpActionRiskProjection;
    if (
      quote?.schemaVersion !== CORP_ACTION_RISK_VERSION ||
      quote.actionId !== action.actionId ||
      quote.stateVersion !== action.expiresAtStateVersion ||
      typeof quote.complete !== "boolean"
    )
      throw new Error("Invalid Corp current-action risk quote binding.");
    const binding = {
      schemaVersion: quote.schemaVersion,
      stateVersion: quote.stateVersion,
      actionId: quote.actionId,
    };
    if (quote.complete) {
      if (
        quote.projectedView?.side !== "corp" ||
        quote.projectedView.stateVersion !== quote.stateVersion + 1
      )
        throw new Error("Invalid Corp current-action risk quote projection.");
      const projectedView = sanitizeProjectedView(quote.projectedView);
      const runnerWindow = sanitizeCorpRunnerWindowRisk(
        quote.runnerWindow,
        projectedView,
        sanitizeProjectedView,
      );
      if (
        quote.purgeAndScoreAvailable !== undefined &&
        (quote.purgeAndScoreAvailable !== true ||
          action.type !== "advance_card" ||
          projectedView.own.clicks <= 0 ||
          !projectedView.servers.some((s) =>
            s.root.some(
              (c) =>
                c.instanceId === action.source &&
                c.known &&
                c.type === "agenda",
            ),
          ))
      )
        throw Error("Invalid post-advance scoring and purge offer.");
      const outcomes = freeScoreOutcomes(quote);
      const agendaInstallContinuations = quote.agendaInstallContinuations?.map(
        (continuation) => {
          if (
            typeof continuation.agendaCardId !== "string" ||
            typeof continuation.targetServerId !== "string" ||
            !Number.isSafeInteger(continuation.clickCost) ||
            continuation.clickCost < 0 ||
            !Number.isSafeInteger(continuation.creditCost) ||
            continuation.creditCost < 0 ||
            !projectedView.own.gripOrHq.some(
              (card) =>
                card.instanceId === continuation.agendaCardId &&
                card.type === "agenda",
            )
          )
            throw new Error("Invalid Corp agenda risk continuation binding.");
          const continuationBinding = {
            agendaCardId: continuation.agendaCardId,
            targetServerId: continuation.targetServerId,
            clickCost: continuation.clickCost,
            creditCost: continuation.creditCost,
          };
          if (!continuation.complete)
            return {
              ...continuationBinding,
              complete: false as const,
              reason: continuation.reason,
            };
          if (
            continuation.projectedView?.side !== "corp" ||
            continuation.projectedView.stateVersion !== quote.stateVersion + 2
          )
            throw new Error("Invalid Corp agenda risk continuation frame.");
          const nextView = sanitizeProjectedView(continuation.projectedView);
          return {
            ...continuationBinding,
            complete: true as const,
            projectedView: nextView,
            runnerWindow: sanitizeCorpRunnerWindowRisk(
              continuation.runnerWindow,
              nextView,
              sanitizeProjectedView,
            ),
          };
        },
      );
      result.corpActionRiskProjectionJson = JSON.stringify({
        ...binding,
        complete: true,
        projectedView,
        runnerWindow,
        ...(agendaInstallContinuations ? { agendaInstallContinuations } : {}),
        ...(quote.purgeAndScoreAvailable ? { purgeAndScoreAvailable: true } : {}),
        ...(outcomes ? { freeScoreOutcomes: outcomes } : {}),
      });
    } else {
      if (typeof quote.reason !== "string")
        throw new Error("Missing Corp current-action risk boundary.");
      if (quote.runnerWindow !== undefined &&
        (action.type !== "end_turn" || quote.reason !== "pending_resolution"))
        throw Error("Invalid Corp direct public reserve-trade risk surface.");
      result.corpActionRiskProjectionJson = JSON.stringify({
        ...binding,
        complete: false,
        reason: quote.reason,
        ...(quote.runnerWindow !== undefined ? {
          runnerWindow: sanitizePublicReserveTradeWindow(
            quote.runnerWindow, quote.stateVersion, sanitizeProjectedView
          ),
        } : {}),
      });
    }
  }
  if (
    action.side === "corp" &&
    action.type === "trigger_ability" &&
    action.timingPoint === "run.jack_out_window" &&
    payload.fortRunWindowAbility ===
      "move_rezzed_ice_from_other_fort_to_innermost" &&
    typeof payload.passedIceId === "string"
  )
    result.passedIceId = payload.passedIceId;
  if (action.side === "runner" && action.type === "trash_accessed_card") {
    if (payload.hiddenResourceCurrentAccessTrash === true) {
      result.hiddenResourceCurrentAccessTrash = true;
      if (isNonEmptyString(payload.hiddenResourceSourceCardId))
        result.hiddenResourceSourceCardId = payload.hiddenResourceSourceCardId;
    }
    for (const key of [
      "accessTrashBaseCost",
      "accessTrashCostModifier",
      "accessTrashTotalCost",
      "upgradeTrashRecurringCreditsAvailable",
      "poltergeistRecurringCreditsAvailable",
    ] as const) {
      const amount = payload[key];
      if (
        typeof amount === "number" &&
        Number.isSafeInteger(amount) &&
        (key === "accessTrashCostModifier" || amount >= 0)
      )
        result[key] = amount;
    }
  }
  const runSpendingCap = payload.runSpendingCap;
  if (action.type === "start_run" && isNonNegativeSafeInteger(runSpendingCap)) {
    result.runSpendingCap = runSpendingCap;
  }
  if (action.abilityRef && "sourceAbilityId" in action.abilityRef) {
    const parsed = parseCanonicalCapabilityId(
      action.abilityRef.sourceAbilityId,
    );
    const bindingKind = payload.cardImplementationCapabilityBindingKind;
    const abilityId = payload.cardImplementationAbilityId;
    const abilityKey = payload.cardImplementationAbilityKey;
    if (
      bindingKind !== "card_spec_capability_key" ||
      abilityId !== action.abilityRef.sourceAbilityId ||
      abilityKey !== parsed.capabilityKey ||
      payload.cardImplementationAbilityIndex !== undefined ||
      payload.cardImplementationLifecycleAbilityIndex !== undefined
    )
      throw new Error(
        "Canonical CardSpec capability payload conflicts with its AbilityRef.",
      );
    result.cardImplementationCapabilityBindingKind = "card_spec_capability_key";
    result.cardImplementationAbilityId = action.abilityRef.sourceAbilityId;
    result.cardImplementationAbilityKey = parsed.capabilityKey;
  }
  const selectedCardId = payload.selectedCardId;
  if (
    action.type === "install_card" &&
    typeof selectedCardId === "string" &&
    action.targetRequirements.some(
      (requirement) =>
        requirement.kind === "card" && requirement.visibility === "public",
    )
  ) {
    result.selectedCardId = selectedCardId;
  }
  return result;
}
