import { isCorpArchivesRootContinuation } from "../runtime/corp-archives-root-input";
import {
  isCardDefinitionId,
  isCanonicalCapabilityId,
  type Side,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { isNonEmptyString, isNonNegativeSafeInteger } from "./values";

export function sanitizeChoiceContinuation(
  value: VisibleChoiceRequest["continuation"],
  stateVersion: number,
  playerViewSide: Side,
  choiceSide: Side,
  sourceCardInstanceId: string | undefined,
  sourceCardDefinitionId: number | undefined,
): VisibleChoiceRequest["continuation"] | undefined {
  if (playerViewSide !== choiceSide || !value) return undefined;
  if (
    typeof value.originActionId !== "string" ||
    value.originActionId.length === 0 ||
    value.createdAtStateVersion !== stateVersion
  ) {
    return undefined;
  }
  if (
    value.family === "corp_fort_capacity_cleanup" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    /^r[1-9][0-9]*$/.test(value.serverId) &&
    value.candidateCardInstanceIds.length > 1 &&
    value.candidateCardInstanceIds.every(isNonEmptyString) &&
    new Set(value.candidateCardInstanceIds).size ===
      value.candidateCardInstanceIds.length
  ) {
    const paid = value.paidActivatedAbility;
    if (
      paid !== undefined &&
      (paid?.kind !== "card_effect_activated" ||
        !isNonEmptyString(paid.sourceCardId) ||
        !isCardDefinitionId(paid.sourceDefinitionId) ||
        !isCanonicalCapabilityId(paid.sourceAbilityId) ||
        paid.sourceServerId !== value.serverId ||
        paid.nextEffectIndex !== 0 ||
        paid.creditGainOrdinal !== 0 ||
        paid.originalActionPayload?.targetDefinitionId !==
          value.sourceCardDefinitionId ||
        paid.originalActionPayload.targetServerId !== value.serverId ||
        paid.originalActionPayload.cardImplementationAbilityId !==
          paid.sourceAbilityId ||
        paid.originalActionPayload.cardId !== paid.sourceCardId)
    )
      return undefined;
    return {
      family: value.family,
      ...(paid
        ? {
            paidActivatedAbility: {
              kind: paid.kind,
              sourceCardId: paid.sourceCardId,
              sourceDefinitionId: paid.sourceDefinitionId,
              sourceAbilityId: paid.sourceAbilityId,
              sourceServerId: value.serverId,
              nextEffectIndex: paid.nextEffectIndex,
              creditGainOrdinal: paid.creditGainOrdinal,
              originalActionPayload: {
                cardId: paid.sourceCardId,
                cardImplementationAbilityId: paid.sourceAbilityId,
                targetDefinitionId: value.sourceCardDefinitionId,
                targetServerId: value.serverId,
              },
            },
          }
        : {}),
      originActionId: value.originActionId,
      createdAtStateVersion: stateVersion,
      sourceCardDefinitionId: value.sourceCardDefinitionId,
      serverId: value.serverId,
      candidateCardInstanceIds: [...value.candidateCardInstanceIds],
    };
  }
  if (
    value.family === "optional_trace" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    Number.isSafeInteger(value.traceLimit) &&
    value.traceLimit >= 0 &&
    value.successEffect.type === "add_tag" &&
    Number.isSafeInteger(value.successEffect.amount) &&
    value.successEffect.amount > 0
  ) {
    return {
      ...value,
      successEffect: { type: "add_tag", amount: value.successEffect.amount },
    };
  }
  if (
    value.family === "corp_advancement_counter" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    ["place", "move", "reward"].includes(value.mode) &&
    (value.sourceCapabilityId === undefined ||
      (value.mode === "place" &&
        Number.isSafeInteger(value.sourceCapabilityId) &&
        value.sourceCapabilityId > 0))
  )
    return {
      family: value.family,
      mode: value.mode,
      originActionId: value.originActionId,
      createdAtStateVersion: stateVersion,
      ...(value.sourceCapabilityId !== undefined
        ? { sourceCapabilityId: value.sourceCapabilityId }
        : {}),
      ...(value.sourceServerId ? { sourceServerId: value.sourceServerId } : {}),
    };
  if (
    value.family === "corp_start_turn_tag_roll" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    isNonEmptyString(sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    Number.isSafeInteger(value.runAttempts) &&
    value.runAttempts > 0 &&
    value.dieFaces === 6 &&
    Number.isSafeInteger(value.tagOn) &&
    value.tagOn >= 1 &&
    value.tagOn <= value.dieFaces
  )
    return {
      family: value.family,
      originActionId: value.originActionId,
      createdAtStateVersion: stateVersion,
      sourceCardInstanceId,
      sourceCardDefinitionId: value.sourceCardDefinitionId,
      runAttempts: value.runAttempts,
      dieFaces: value.dieFaces,
      tagOn: value.tagOn,
    };
  if (
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    isCorpArchivesRootContinuation(
      value,
      sourceCardInstanceId,
      sourceCardDefinitionId,
    )
  )
    return { ...value };
  if (
    value.family === "corp_scored_agenda_hq_shuffle" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    typeof value.agendaInstanceId === "string" &&
    value.agendaInstanceId.length > 0 &&
    Number.isSafeInteger(value.creditPerAgendaPoint) &&
    value.creditPerAgendaPoint > 0
  ) {
    return { ...value };
  }
  if (
    value.family === "card_effect_discard_from_grip" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId
  )
    return { ...value };
  if (
    value.family === "runner_hidden_draw_keep_or_top_replacement" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    value.drawnCardInstanceIds.length > 0 &&
    value.drawnCardInstanceIds.every(isNonEmptyString) &&
    new Set(value.drawnCardInstanceIds).size ===
      value.drawnCardInstanceIds.length
  ) {
    return {
      ...value,
      drawnCardInstanceIds: [...value.drawnCardInstanceIds],
    };
  }
  if (
    value.family === "runner_grip_install_with_temporary_credits" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    typeof value.sourceCardInstanceId === "string" &&
    value.sourceCardInstanceId.length > 0 &&
    typeof value.sourceCardDefinitionId === "number" &&
    value.sourceCardDefinitionId > 0 &&
    typeof value.sourceCapabilityKey === "string" &&
    value.sourceCapabilityKey.length > 0 &&
    Number.isSafeInteger(value.temporaryCredits) &&
    value.temporaryCredits > 0 &&
    value.allowedTypes.length > 0 &&
    value.allowedTypes.length <= 2 &&
    new Set(value.allowedTypes).size === value.allowedTypes.length &&
    value.allowedTypes.every(
      (cardType) => cardType === "program" || cardType === "hardware",
    )
  ) {
    return { ...value, allowedTypes: [...value.allowedTypes] };
  }
  if (
    value.family === "runner_post_break_stealth_loss" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.breakerInstanceId) &&
    Number.isSafeInteger(value.requiredLoss) &&
    value.requiredLoss > 0 &&
    (value.sourceMode === "single_stealth_card" ||
      value.sourceMode === "any_stealth_cards")
  ) {
    return { ...value };
  }
  if (
    value.family === "runner_program_trash_before_install" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    (value.hostOnCardId === undefined ||
      isNonEmptyString(value.hostOnCardId)) &&
    (value.selectedCardId === undefined ||
      isNonEmptyString(value.selectedCardId)) &&
    (value.selectedSubtype === undefined ||
      isNonEmptyString(value.selectedSubtype))
  ) {
    if (value.programReserve) {
      const reserve = value.programReserve;
      if (
        !isNonEmptyString(reserve.sourceCardId) ||
        !isCardDefinitionId(reserve.sourceDefinitionId) ||
        !isNonNegativeSafeInteger(reserve.preparedTurnSerial) ||
        !isNonNegativeSafeInteger(reserve.installDiscount)
      )
        throw Error("invalid_program_reserve_install_continuation");
      return {
        ...value,
        programReserve: {
          sourceCardId: reserve.sourceCardId,
          sourceDefinitionId: reserve.sourceDefinitionId,
          preparedTurnSerial: reserve.preparedTurnSerial,
          installDiscount: reserve.installDiscount,
        },
      };
    }
    return { ...value };
  }
  return undefined;
}
