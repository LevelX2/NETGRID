import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  CORP_FORT_RUN_REZ_SUPPORT_KIND,
  AUTOMATIC_TAG_AVOIDANCE_CHOICE,
  DECK_HOST_SWITCH_CHOICE,
  readCorpSuccessfulRunInterventionSource,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { isNonEmptyString } from "./values";

import type {
  ChoiceContext,
  ChoiceOption,
  OptionMetadata,
} from "./choice-context";

export function sanitizeEventMetadata(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    ownRig,
    ownGrip,
  }: Pick<
    ChoiceContext,
    | "choice"
    | "playerViewSide"
    | "playerViewStateVersion"
    | "ownRig"
    | "ownGrip"
  >,
  option: ChoiceOption,
  metadata: OptionMetadata,
) {
  const optionKind = option.metadata?.optionKind;
  if (choice.source === DECK_HOST_SWITCH_CHOICE) {
    const m = option.metadata;
    const ref = m?.targetCardInstanceId;
    if (playerViewSide !== "runner" || choice.side !== "runner" || choice.stateVersion !== playerViewStateVersion ||
      !m || !ref || option.card?.instanceId !== ref || !option.card.known || option.card.definitionId !== m.targetDefinitionId ||
      ![m.creditCost, m.deckHostNewMemoryBonus].every((n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0) ||
      option.id !== `${optionKind === "restore_parked_deck" ? "restore" : "install"}:${ref}` ||
      (optionKind !== "restore_parked_deck" && optionKind !== "install_new_hosted_deck")) throw Error("invalid_bound_deck_host_option");
    return { ...metadata, optionKind, creditCost: m.creditCost!, deckHostNewMemoryBonus: m.deckHostNewMemoryBonus!,
      deckHostInstallAgendaPointCost: m.deckHostInstallAgendaPointCost ?? 0,
      targetCardInstanceId: ref, targetDefinitionId: m.targetDefinitionId!,
    };
  }
  if (choice.source === AUTOMATIC_TAG_AVOIDANCE_CHOICE) {
    const amount = option.metadata?.amount,
      price = option.metadata?.creditCost;
    if (
      playerViewSide !== "corp" ||
      choice.side !== "corp" ||
      choice.stateVersion !== playerViewStateVersion ||
      optionKind !== "buy_through_tag_avoidance" ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      typeof price !== "number" ||
      !Number.isSafeInteger(price) ||
      price < amount ||
      (amount === 0 && price !== 0) ||
      option.id !== `buy_through_${amount}`
    )
      throw Error("invalid_automatic_tag_avoidance_buythrough");
    return { ...metadata, optionKind, amount, creditCost: price };
  }
  if (
    choice.source === "v120.event_modification.prevent" &&
    optionKind === "allow_meat_damage"
  ) {
    const amount = option.metadata?.amount,
      price = option.metadata?.creditCost;
    if (
      playerViewSide !== "corp" ||
      choice.side !== "corp" ||
      choice.stateVersion !== playerViewStateVersion ||
      choice.kind !== "select_option" ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1 ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      typeof price !== "number" ||
      !Number.isSafeInteger(price) ||
      price < amount ||
      (amount === 0 && price !== 0) ||
      option.value !== amount ||
      option.id !== `damage_prevention_bypass_pay_${amount}`
    )
      throw Error("invalid_corp_meat_damage_buythrough");
    return { ...metadata, optionKind, amount, creditCost: price };
  }
  const recallTargets = option.metadata?.runnerRecallProtectTargetIds;
  if (
    recallTargets !== undefined &&
    playerViewSide === "runner" &&
    choice.side === "runner"
  ) {
    const targetStage = isChoiceSourceOf(
      choice.source,
      "v120.event_modification.trash_targets",
    );
    if (
      (!targetStage && choice.source !== "v120.event_modification.prevent") ||
      choice.stateVersion !== playerViewStateVersion ||
      !Array.isArray(recallTargets) ||
      !recallTargets.length ||
      new Set(recallTargets).size !== recallTargets.length ||
      recallTargets.some(
        (id) => !ownRig.some((card) => card.known && card.instanceId === id),
      ) ||
      (targetStage &&
        (recallTargets.length !== 1 || recallTargets[0] !== option.id))
    )
      throw Error("invalid_stack_recall_prevention_targets");
    metadata = {
      ...metadata,
      runnerRecallProtectTargetIds: recallTargets.slice(),
    };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    ([
      "v120.event_modification.prevent",
      "v120.event_modification.avoid",
    ].includes(choice.source) ||
      isChoiceSourceOf(
        choice.source,
        "v120.event_modification.trash_targets",
      )) &&
    option.metadata?.preventionSourceIndex !== undefined
  ) {
    const m = option.metadata;
    if (
      !Number.isSafeInteger(m.preventionSourceIndex) ||
      m.preventionSourceIndex! < 0 ||
      typeof m.sourceCardInstanceId !== "string" ||
      !ownRig.some((c) => c.instanceId === m.sourceCardInstanceId && c.known) ||
      !Number.isSafeInteger(m.creditCost) ||
      m.creditCost! < 0 ||
      !Number.isSafeInteger(m.amount) ||
      m.amount! <= 0 ||
      (m.maintenanceSourceCardId !== undefined &&
        m.maintenanceSourceCardId !== m.sourceCardInstanceId) ||
      (m.tagAvoidanceEndsRun !== undefined &&
        (m.tagAvoidanceEndsRun !== true || choice.source !== "v120.event_modification.avoid")) ||
      (m.tagAvoidanceDrawAmount !== undefined &&
        (!Number.isSafeInteger(m.tagAvoidanceDrawAmount) ||
          m.tagAvoidanceDrawAmount <= 0))
    )
      throw Error("invalid_current_maintenance_prevention_option");
    metadata = {
      ...metadata,
      sourceCardInstanceId: m.sourceCardInstanceId,
      preventionSourceIndex: m.preventionSourceIndex!,
      ...(m.optionKind === "select_protected_cards" ||
      m.optionKind === "protect_installed_card"
        ? { optionKind: m.optionKind }
        : {}),
      ...(m.optionKind === "protect_installed_card" &&
      typeof m.targetCardInstanceId === "string" &&
      ownRig.some((c) => c.known && c.instanceId === m.targetCardInstanceId)
        ? { targetCardInstanceId: m.targetCardInstanceId }
        : {}),
      creditCost: m.creditCost!,
      ...(m.preventionPoolCreditCost !== undefined &&
      Number.isSafeInteger(m.preventionPoolCreditCost) &&
      m.preventionPoolCreditCost >= 0 &&
      m.preventionPoolCreditCost <= m.creditCost!
        ? { preventionPoolCreditCost: m.preventionPoolCreditCost }
        : {}),
      amount: m.amount!,
      ...(m.maintenanceSourceCardId
        ? { maintenanceSourceCardId: m.maintenanceSourceCardId }
        : {}),
      ...(m.tagAvoidanceEndsRun === true ? { tagAvoidanceEndsRun: true as const } : {}),
      ...(m.tagAvoidanceDrawAmount !== undefined
        ? { tagAvoidanceDrawAmount: m.tagAvoidanceDrawAmount }
        : {}),
    };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.stateVersion === playerViewStateVersion &&
    choice.source === "v120.event_modification.avoid" &&
    optionKind === "prevent_tag" &&
    option.metadata?.tagAvoidanceSpendsMeatProtectionWhileTagged === true
  ) {
    metadata = {
      ...metadata,
      tagAvoidanceSpendsMeatProtectionWhileTagged: true,
    };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "v120.event_modification.prevent" &&
    optionKind === "prevent_damage"
  ) {
    const amount = option.metadata?.amount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw new Error("invalid_runner_damage_prevention_amount");
    const surcharge = option.metadata?.damagePreventionSurcharge;
    const total = option.metadata?.creditCost;
    if (
      surcharge !== undefined &&
      (choice.stateVersion !== playerViewStateVersion ||
        !Number.isSafeInteger(surcharge) ||
        surcharge <= 0 ||
        typeof total !== "number" ||
        !Number.isSafeInteger(total) ||
        total < surcharge)
    )
      throw Error("invalid_bound_damage_prevention_surcharge");
    const compound = option.metadata?.damagePreventionTapsSource === true;
    const target = option.metadata?.targetCardInstanceId;
    const source = option.metadata?.sourceCardInstanceId;
    if (
      compound &&
      (choice.stateVersion !== playerViewStateVersion ||
        !target ||
        !source ||
        target === source ||
        !ownRig.some((c) => c.known && c.instanceId === source) ||
        !ownRig.some((c) => c.known && c.instanceId === target))
    )
      throw Error("invalid_bound_connection_damage_prevention");
    metadata = {
      ...metadata,
      optionKind,
      amount,
      ...(compound && source && target
        ? {
            damagePreventionTapsSource: true as const,
            targetCardInstanceId: target,
            sourceCardInstanceId: source,
          }
        : {}),
      ...(surcharge !== undefined
        ? { damagePreventionSurcharge: surcharge, creditCost: total! }
        : {}),
    };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "v120.event_modification.interrupt" &&
    (optionKind === "backup_trashed_programs" || optionKind === "allow_trash")
  ) {
    if (
      optionKind === "backup_trashed_programs" &&
      (!metadata?.sourceCardInstanceId ||
        !Number.isSafeInteger(option.metadata?.amount) ||
        Number(option.metadata?.amount) <= 0)
    )
      throw new Error("invalid_runner_program_backup_source_binding");
    metadata = { ...metadata, optionKind };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    isChoiceSourceOf(choice.source, "v120.event_modification.trash_targets") &&
    optionKind === "backup_program_target"
  ) {
    const target = option.metadata?.targetCardInstanceId;
    if (
      !target ||
      !ownRig.some(
        (card) =>
          card.known && card.type === "program" && card.instanceId === target,
      )
    )
      throw new Error("invalid_runner_program_backup_target_binding");
    metadata = { ...metadata, optionKind, targetCardInstanceId: target };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "v121.replacement.damage" &&
    (option.metadata?.optionKind === "flatline_replacement_from_grip" ||
      option.metadata?.optionKind === "flatline_replacement_installed" ||
      option.metadata?.optionKind === "play_identity_donor" ||
      option.metadata?.optionKind === "do_not_replace")
  ) {
    metadata = {
      ...metadata,
      optionKind: option.metadata.optionKind,
      ...(Number.isSafeInteger(option.metadata.amount) &&
      Number(option.metadata.amount) > 0
        ? { amount: Number(option.metadata.amount) }
        : {}),
    };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "v121.replacement.damage" &&
    option.metadata?.sourceCardInstanceId !== undefined
  ) {
    const sourceId = option.metadata.sourceCardInstanceId;
    if (
      !isNonEmptyString(sourceId) ||
      ![...ownGrip, ...ownRig].some(
        (card) => card.known && card.instanceId === sourceId,
      )
    ) {
      throw new Error("invalid_runner_damage_replacement_source_binding");
    }
    metadata = { ...metadata, sourceCardInstanceId: sourceId };
  }
  if (
    metadata &&
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
      CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND &&
    option.metadata
  ) {
    const kinds = option.metadata.temporaryEncounterSubroutineTypes;
    const additional = option.metadata.temporaryEncounterHasAdditionalMechanics;
    if (
      Array.isArray(kinds) &&
      kinds.every((kind) => typeof kind === "string") &&
      typeof additional === "boolean"
    ) {
      metadata.temporaryEncounterSubroutineTypes = [...kinds];
      metadata.temporaryEncounterHasAdditionalMechanics = additional;
    }
    if (typeof option.metadata.temporaryEncounterBreakQuoteJson === "string") {
      metadata.temporaryEncounterBreakQuoteJson =
        option.metadata.temporaryEncounterBreakQuoteJson;
    }
  }
  if (
    metadata &&
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
      CORP_FORT_RUN_REZ_SUPPORT_KIND &&
    typeof option.metadata?.permanentEncounterInstallQuoteJson === "string"
  ) {
    metadata.permanentEncounterInstallQuoteJson =
      option.metadata.permanentEncounterInstallQuoteJson;
  }
  if (
    metadata &&
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isChoiceSourceOf(choice.source, "p3_35.access_payment") &&
    typeof option.metadata?.accessPaymentNoOpCertified === "boolean"
  ) {
    metadata.accessPaymentNoOpCertified =
      option.metadata.accessPaymentNoOpCertified;
  }
  return metadata;
}
