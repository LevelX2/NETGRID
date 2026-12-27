import { suspendDamageCaller } from "../../mechanics/suspend-damage-caller";
import {
  isChoiceSourceOf,
  readChoiceBindings,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { mutatePublicMurphyCounter } from "../../mechanics/murphy-program-markers";
import { faceupRunnerControlledProgramIds } from "../../mechanics/runner-program-targets";
import { accessDamagePackageOptions } from "./access-damage-package-options";
import { mutatePublicIcebreakerCounter } from "../../mechanics/encounter-icebreaker-counter";
import { visibleRunnerIcebreaker } from "../../ability-engine/public-runner-icebreaker-counters";
import type { AccessDamageFrame, CardInstanceId, LegalAction } from "@netgrid/shared";
import {
  accessDamageReceipt,
  cardImplementationAccessZone,
  executeCardImplementationAccessEffectSteps,
  accessEffectApplies,
  accessEffectId,
  accessIcebreakerCounterAmount,
  maxRunnerProgramReturnCount,
  runnerInstalledTrashCandidatesForAccessEffect,
  resolveCardImplementationAccessEffects,
  runnerInstalledProgramReturnCandidates,
  selectedCardIdsFromChoice,
  setAccessEffectBasePayload,
  trashInstalledRunnerHardwareAndProgramsForAccessEffect,
} from "./access-effect-execution";
import {
  requireLegalAction,
  type AccessPayload,
  type AccessEffectHandlerHost,
  type AccessEffectHandlerResult,
  type AccessPaymentChoiceResult,
} from "./access-effect-context";

export function handleAccessEffectsForCard(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
): AccessEffectHandlerResult {
  const beforePayload = host.legalAction?.payload;
  const suspended = resolveCardImplementationAccessEffects(host, cardId);
  if (suspended) return accessEffectHandlerResult(host, cardId, beforePayload);
  return accessEffectHandlerResult(host, cardId, beforePayload);
}

export function accessEffectHandlerResult(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  beforePayload: LegalAction["payload"] | undefined,
): AccessEffectHandlerResult {
  const definition = host.cards.definitionFor(cardId);
  const payload = host.legalAction?.payload;
  const accessedCardId = host.state.run?.accessedCardId as
    | CardInstanceId
    | undefined;
  const result: AccessEffectHandlerResult = {
    handled: payload !== beforePayload,
    sourceCardId: cardId,
    sourceDefinitionId: definition.id,
    stateChanged: payload !== beforePayload,
    ...(accessedCardId ? { accessedCardId } : {}),
    ...(host.legalAction
      ? { accessZone: cardImplementationAccessZone(host, cardId) }
      : {}),
    ...(payload ? { resolvedPayload: payload as AccessPayload } : {}),
    ...(host.legalAction?.resolvedEffects
      ? { resolvedEffects: host.legalAction.resolvedEffects }
      : {}),
  };
  if (
    payload?.damageType === "net" ||
    payload?.damageType === "meat" ||
    payload?.damageType === "core"
  )
    result.damageType = payload.damageType;
  if (typeof payload?.damageAmount === "number")
    result.damageAmount = Number(payload.damageAmount);
  if (payload?.traceStarted === true) result.traceStarted = true;
  return result;
}

export function resolveAccessPaymentChoice(
  host: AccessEffectHandlerHost,
  selectedOptionId: string,
): AccessPaymentChoiceResult {
  const legalAction = requireLegalAction(host);
  const choice = host.state.pendingChoice;
  if (
    !choice ||
    !isChoiceSourceOf(
      choice.source,
      "p3_35.access_payment",
      "p3_35.access_activation",
    )
  )
    throw new Error(
      "Es ist keine CardImplementation-Access-Payment-Choice offen.",
    );
  const {
    sourceCardId,
    effectIndex,
    accessZone: boundAccessZone,
  } = readChoiceBindings(
    choice.source,
    "p3_35.access_payment",
    "p3_35.access_activation",
  ) ?? {};
  if (
    !sourceCardId ||
    !host.state.cardInstances[sourceCardId] ||
    host.state.run?.accessedCardId !== sourceCardId ||
    effectIndex === undefined
  )
    throw new Error("Die Access-Payment-Choice ist nicht mehr gueltig.");
  const sourceId = sourceCardId;
  const definition = host.cards.definitionFor(sourceId);
  const effect = host.cards.accessEffectsForDefinition(definition.id)[
    effectIndex
  ];
  if (!effect?.cost)
    throw new Error("Die Access-Payment-Choice passt nicht zur Karte.");
  const accessZone = cardImplementationAccessZone(host, sourceId);
  if (
    accessZone !== boundAccessZone ||
    !accessEffectApplies(host, sourceId, effect, accessZone)
  )
    throw new Error("Der Access-Payment-Kontext ist nicht mehr gueltig.");
  const priced =
    effect.cost.kind === "corp_may_pay_credits" ? effect.cost : undefined;
  const advancementCost = effect.cost.kind === "remove_all_source_advancement";
  const useOption = priced || advancementCost ? "pay" : "use";
  const scaled = priced?.repeat === "per_damage_increment";
  const packageOption = scaled
    ? accessDamagePackageOptions(effect, host.state.corp.credits).find(
        (option) => option.id === selectedOptionId,
      )
    : undefined;
  if (
    selectedOptionId !== "decline" &&
    (scaled ? !packageOption : selectedOptionId !== useOption)
  )
    throw new Error("Die Access-Payment-Auswahl ist ungueltig.");
  if (scaled && packageOption) {
    const quoted = choice.options.find(
      (option) => option.id === packageOption.id && option.selectable !== false,
    );
    if (
      quoted?.metadata?.creditCost !== packageOption.metadata.creditCost ||
      quoted?.metadata?.amount !== packageOption.metadata.amount ||
      quoted?.value !== packageOption.value ||
      choice.stateVersion !== host.state.stateVersion ||
      legalAction.expiresAtStateVersion !== host.state.stateVersion
    )
      throw Error("access_damage_package_quote_stale");
  }
  const paidAmount = packageOption?.metadata.creditCost ?? priced?.amount ?? 0;
  setAccessEffectBasePayload(legalAction, definition, accessZone, effect);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...(advancementCost
      ? { accessAdvancementCost: host.cards.mustInstance(sourceId).advancementCounters }
      : {}),
    ...(priced || advancementCost
      ? { ambushPaymentAmount: priced?.amount ?? 0 }
      : {}),
  };
  if (selectedOptionId === "decline") {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ambushPaymentDeclined: true,
      ambushPaidCost: 0,
      corpCreditsAfter: host.state.corp.credits,
    };
    delete host.state.pendingChoice;
    return {
      handled: true,
      sourceCardId: sourceId,
      sourceDefinitionId: definition.id,
      accessZone,
      paidCredits: 0,
      deletePendingChoice: true,
      resolvedPayload: legalAction.payload as AccessPayload,
    };
  }
  if (effect.cost.kind === "corp_may_pay_credits") {
    if (host.state.corp.credits < paidAmount)
      throw new Error("Die Korp kann die Access-Ambush-Kosten nicht bezahlen.");
    host.payment.spendCorpCredits(paidAmount);
  } else {
    const source = host.cards.mustInstance(sourceId);
    if (effect.cost.kind === "tap_source" && source.tapped)
      throw new Error("Die Access-Ambush-Quelle ist bereits getappt.");
    if (effect.cost.kind === "tap_source") source.tapped = true;
    const sourceServerId =
      source.zone.side === "corp" &&
      (source.zone.zone === "serverRoot" || source.zone.zone === "serverIce")
        ? source.zone.serverId
        : undefined;
    if (effect.cost.kind === "trash_source")
      host.trash.trashCorpInstalledCardToArchives(sourceId);
    if (sourceServerId) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        accessEffectSourceServerId: sourceServerId,
      };
    }
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...(priced || advancementCost
      ? {
          ambushPaidCost: paidAmount,
          ...(packageOption
            ? { ambushPaidDamage: packageOption.metadata.amount }
            : {}),
        }
      : effect.cost.kind === "tap_source"
        ? { accessEffectSourceTapped: true }
        : { accessEffectSourceTrashed: true }),
    corpCreditsAfter: host.state.corp.credits,
  };
  delete host.state.pendingChoice;
  executeCardImplementationAccessEffectSteps(
    host,
    sourceId,
    definition,
    packageOption
      ? {
          ...effect,
          effects: effect.effects.map((step) =>
            step.kind === "damage"
              ? { ...step, amount: packageOption.metadata.amount }
              : step,
          ),
        }
      : effect,
    effectIndex,
  );
  return {
    handled: true,
    sourceCardId: sourceId,
    sourceDefinitionId: definition.id,
    accessZone,
    paidCredits: paidAmount,
    deletePendingChoice: true,
    resolvedPayload: legalAction.payload as AccessPayload,
    ...(host.legalAction?.resolvedEffects
      ? { resolvedEffects: host.legalAction.resolvedEffects }
      : {}),
  };
}

export function resumeAccessEffectAfterTagPrevention(
  host: AccessEffectHandlerHost,
): void {
  const legalAction = requireLegalAction(host);
  const continuation = host.state.pendingAddTagContinuation;
  if (!continuation || continuation.kind !== "access_effect")
    throw new Error("Es ist keine Access-Tag-Fortsetzung offen.");
  if (
    host.state.pendingChoice ||
    host.state.eventModificationWindow ||
    host.state.run?.accessedCardId !== continuation.sourceCardId
  )
    throw new Error("Der Access-Tag-Kontext ist nicht mehr gueltig.");
  const definition = host.cards.definitionFor(continuation.sourceCardId);
  const effect = host.cards.accessEffectsForDefinition(definition.id)[
    continuation.effectIndex
  ];
  const accessZone = cardImplementationAccessZone(
    host,
    continuation.sourceCardId,
  );
  if (
    !effect ||
    accessZone !== continuation.accessZone ||
    !effect.sourceZones.includes(accessZone) ||
    (effect.ignoreIfAccessedFrom ?? []).includes(accessZone)
  )
    throw new Error("Die Access-Tag-Fortsetzung ist veraltet.");
  const tagStep = effect.effects[continuation.tagStepIndex];
  if (!tagStep || tagStep.kind !== "add_tags")
    throw new Error("Die Access-Tag-Fortsetzung passt nicht zur Karte.");

  delete host.state.pendingAddTagContinuation;
  setAccessEffectBasePayload(
    legalAction,
    definition,
    accessZone,
    effect,
    false,
  );
  const tagsAdded = continuation.receivedTags;
  if (definition.id !== continuation.sourceDefinitionId ||
      tagsAdded === undefined || !Number.isSafeInteger(tagsAdded) ||
      tagsAdded < 0 || tagsAdded > tagStep.amount)
    throw Error("access_tag_receipt_missing");
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    {
      effectId: accessEffectId(
        definition,
        continuation.sourceCardId,
        continuation.tagStepIndex,
        "add_tags",
      ),
      kind: "add_tags",
      visibility: tagStep.visibility,
      side: "runner",
      amount: tagsAdded,
      reason: "access_effect",
      runnerTagsAfter: host.state.runner.tags,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
    },
  ];
  if (host.state.winner) return;
  executeCardImplementationAccessEffectSteps(
    host,
    continuation.sourceCardId,
    definition,
    effect,
    continuation.effectIndex,
    continuation.nextStepIndex,
  );
}

export function resumeAccessEffectAfterDamage(
  host: AccessEffectHandlerHost,
  continuation: AccessDamageFrame,
): void {
  const legalAction = requireLegalAction(host);
  // Lethal damage has already ended the run when the prevention choice closes.
  const flatlineEndedRun =
    host.state.gameEndReason === "flatline" &&
    host.state.run === undefined &&
    legalAction.payload?.damageResolved === true &&
    legalAction.payload.flatline === true;
  if (
    (host.state.pendingChoice && continuation.step !== "finish_damage") ||
    host.state.replacementWindow ||
    host.state.eventModificationWindow ||
    (!flatlineEndedRun &&
      (host.state.run?.accessedCardId !== continuation.sourceCardId ||
        host.state.run.runId !== continuation.runId))
  )
    throw new Error("Der Access-Damage-Kontext ist nicht mehr gültig.");
  const definition = host.cards.definitionFor(continuation.sourceCardId);
  const effect = host.cards.accessEffectsForDefinition(definition.id)[
    continuation.effectIndex
  ];
  const accessZone = cardImplementationAccessZone(
    host,
    continuation.sourceCardId,
  );
  const damageStep = effect?.effects[continuation.damageStepIndex];
  if (
    !effect ||
    definition.id !== continuation.sourceDefinitionId ||
    continuation.nextStepIndex !== continuation.damageStepIndex + 1 ||
    accessZone !== continuation.accessZone ||
    !effect.sourceZones.includes(accessZone) ||
    (effect.ignoreIfAccessedFrom ?? []).includes(accessZone) ||
    (damageStep?.kind !== "damage" &&
      damageStep?.kind !== "damage_with_runner_prevention_surcharge" &&
      damageStep?.kind !== "damage_from_source_advancement_counters")
  )
    throw new Error("Die Access-Damage-Fortsetzung ist veraltet.");

  setAccessEffectBasePayload(legalAction, definition, accessZone, effect, false);
  if (continuation.step === "finish_damage") {
    if (legalAction.payload?.damageResolved === true) {
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        accessDamageReceipt(
          legalAction,
          definition,
          continuation.sourceCardId,
          continuation.damageStepIndex,
          damageStep,
        ),
      ];
    } else if (
      legalAction.payload?.originalEventType !== "damage" ||
      legalAction.payload.replacementOutcome !== "replaced"
    )
      throw Error("access_damage_completion_missing");
  }
  if (host.state.winner || continuation.nextStepIndex === effect.effects.length)
    return;
  if (host.state.pendingFirstDamageRewards) {
    if (host.state.pendingFirstDamageRewards.damageId !== continuation.damageId)
      throw Error("access_damage_reaction_mismatch");
    suspendDamageCaller(host.state, { ...continuation, step: "continue_effects" });
    return;
  }
  executeCardImplementationAccessEffectSteps(
    host,
    continuation.sourceCardId,
    definition,
    effect,
    continuation.effectIndex,
    continuation.nextStepIndex,
  );
}

export function resolveAccessInstalledRunnerProgramReturnChoice(
  host: AccessEffectHandlerHost,
  selectedOptionIds: readonly string[],
): AccessEffectHandlerResult {
  const legalAction = requireLegalAction(host);
  const choice = host.state.pendingChoice;
  if (isChoiceSourceOf(choice?.source, "murphy.access_mark")) {
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "murphy.access_mark",
    );
    if (!bindings) throw Error("murphy_program_counter_choice_unbound");
    const {
      sourceCardId: source,
      effectIndex,
      stepIndex,
      stateVersion,
    } = bindings;
    const definition = host.cards.definitionFor(source);
    const effect = host.cards.accessEffectsForDefinition(definition.id)[
      effectIndex
    ];
    const step = effect?.effects[stepIndex];
    const accessZone = cardImplementationAccessZone(host, source);
    if (
      legalAction.side !== "corp" || choice.side !== "corp" ||
      choice.sourceCardInstanceId !== source ||
      choice.sourceCardDefinitionId !== definition.id ||
      host.state.run?.accessedCardId !== source ||
      stateVersion !== host.state.stateVersion ||
      !effect ||
      !accessEffectApplies(host, source, effect, accessZone) ||
      step?.kind !== "choose_installed_runner_program_murphy_counter"
    )
      throw Error("murphy_program_counter_choice_unbound");
    const targets = selectedCardIdsFromChoice(choice, selectedOptionIds);
    const target = targets[0];
    if (targets.length !== 1 || !target ||
        !faceupRunnerControlledProgramIds(host.state).includes(target))
      throw Error("murphy_program_counter_target_invalid");
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      mutatePublicMurphyCounter(host.state, target, step.amount, definition, legalAction),
    ];
    delete host.state.pendingChoice;
    executeCardImplementationAccessEffectSteps(
      host, source, definition, effect, effectIndex, stepIndex + 1,
    );
    return {
      handled: true,
      sourceCardId: source,
      sourceDefinitionId: definition.id,
      accessZone,
      deletePendingChoice: true,
      stateChanged: true,
      resolvedEffects: legalAction.resolvedEffects,
    };
  }
  if (isChoiceSourceOf(choice?.source, "rip.access_mark")) {
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "rip.access_mark",
    );
    if (!bindings) throw Error("access_icebreaker_counter_choice_unbound");
    const {
      sourceCardId: sourceId,
      effectIndex,
      stepIndex,
      stateVersion,
      amount: boundAmount,
    } = bindings;
    const definition = host.cards.definitionFor(sourceId);
    const effect = host.cards.accessEffectsForDefinition(definition.id)[
      effectIndex
    ];
    const step = effect?.effects[stepIndex];
    const accessZone = cardImplementationAccessZone(host, sourceId);
    if (
      legalAction.side !== "corp" ||
      choice.sourceCardInstanceId !== sourceId ||
      choice.sourceCardDefinitionId !== definition.id ||
      host.state.run?.accessedCardId !== sourceId ||
      stateVersion !== host.state.stateVersion ||
      !effect ||
      !accessEffectApplies(host, sourceId, effect, accessZone) ||
      step?.kind !== "choose_installed_icebreaker_counter"
    )
      throw Error("access_icebreaker_counter_choice_unbound");
    const amount = accessIcebreakerCounterAmount(
      step,
      host.cards.mustInstance(sourceId).advancementCounters,
    );
    if (amount <= 0 || boundAmount !== (step.scaleBy ? amount : undefined))
      throw Error("access_icebreaker_counter_choice_amount_invalid");
    const targets = selectedCardIdsFromChoice(choice, selectedOptionIds);
    const target = targets[0];
    if (
      targets.length !== 1 ||
      !target ||
      !visibleRunnerIcebreaker(host.state, target)
    )
      throw Error("access_icebreaker_counter_choice_target_invalid");
    const mutation = mutatePublicIcebreakerCounter(
      host.state,
      target,
      step.counterType,
      amount,
      definition.id,
      accessEffectId(definition, sourceId, stepIndex, "rip_choice_resolved"),
      "rip_access_icebreaker_counter",
    );
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      mutation,
    ];
    delete host.state.pendingChoice;
    executeCardImplementationAccessEffectSteps(
      host,
      sourceId,
      definition,
      effect,
      effectIndex,
      stepIndex + 1,
    );
    return {
      handled: true,
      sourceCardId: sourceId,
      sourceDefinitionId: definition.id,
      accessZone,
      deletePendingChoice: true,
      stateChanged: true,
      resolvedEffects: legalAction.resolvedEffects,
    };
  }
  if (isChoiceSourceOf(choice?.source, "classic.shock_treatment_programs"))
    return resolveShockTreatmentProgramChoice(host, selectedOptionIds);
  if (
    !choice ||
    !isChoiceSourceOf(choice.source, "proteus.return_runner_programs")
  )
    throw new Error("Es ist keine Runner-Program-Return-Choice offen.");
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf diese Access-Choice resolven.");
  const {
    sourceCardId,
    effectIndex,
    accessZone: boundAccessZone,
  } = readChoiceBindings(choice.source, "proteus.return_runner_programs") ?? {};
  if (
    !sourceCardId ||
    host.state.run?.accessedCardId !== sourceCardId ||
    effectIndex === undefined
  )
    throw new Error("Die Runner-Program-Return-Choice ist nicht mehr gueltig.");
  const sourceId = sourceCardId;
  const definition = host.cards.definitionFor(sourceId);
  const effect = host.cards.accessEffectsForDefinition(definition.id)[
    effectIndex
  ];
  const accessZone = cardImplementationAccessZone(host, sourceId);
  if (
    accessZone !== boundAccessZone ||
    !effect ||
    !accessEffectApplies(host, sourceId, effect, accessZone)
  )
    throw new Error("Der Access-Return-Kontext ist nicht mehr gueltig.");
  const returnStep = effect.effects.find(
    (step) => step.kind === "return_installed_runner_programs_to_grip",
  );
  if (!returnStep)
    throw new Error("Die Access-Choice passt nicht zur Kartenimplementierung.");
  const selectedIds = selectedCardIdsFromChoice(choice, selectedOptionIds);
  const maxSelections = maxRunnerProgramReturnCount(host, sourceId, returnStep);
  if (selectedIds.length > maxSelections)
    throw new Error("Zu viele Runner-Programme gewaehlt.");
  for (const selectedId of selectedIds) {
    if (!runnerInstalledProgramReturnCandidates(host).includes(selectedId))
      throw new Error(
        "Das gewaehlte Runner-Programm ist nicht mehr installiert.",
      );
  }
  const result = host.runnerCards.returnInstalledProgramsToGrip(selectedIds);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "proteus_return_installed_runner_programs_to_grip",
    accessEffectSourceDefinitionId: definition.id,
    ambushDefinitionId: definition.id,
    accessedFromZone: accessZone,
    advancementCounterCount:
      host.cards.mustInstance(sourceId).advancementCounters,
    maxReturnedProgramCount: maxSelections,
    ...result.publicPayload,
  };
  delete host.state.pendingChoice;
  return {
    handled: true,
    sourceCardId: sourceId,
    sourceDefinitionId: definition.id,
    accessZone,
    deletePendingChoice: true,
    resolvedPayload: legalAction.payload as AccessPayload,
    stateChanged: true,
  };
}

export function resolveShockTreatmentProgramChoice(
  host: AccessEffectHandlerHost,
  selectedOptionIds: readonly string[],
): AccessEffectHandlerResult {
  const legalAction = requireLegalAction(host);
  const choice = host.state.pendingChoice;
  if (
    !choice ||
    !isChoiceSourceOf(choice.source, "classic.shock_treatment_programs")
  )
    throw new Error("Es ist keine Shock-Treatment-Programm-Choice offen.");
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf Shock-Treatment-Ziele wählen.");
  const {
    sourceCardId,
    effectIndex,
    accessZone: boundAccessZone,
  } = readChoiceBindings(choice.source, "classic.shock_treatment_programs") ??
  {};
  if (
    !sourceCardId ||
    host.state.run?.accessedCardId !== sourceCardId ||
    effectIndex === undefined
  )
    throw new Error("Die Shock-Treatment-Choice ist nicht mehr gültig.");
  const sourceId = sourceCardId;
  const definition = host.cards.definitionFor(sourceId);
  const effect = host.cards.accessEffectsForDefinition(definition.id)[
    effectIndex
  ];
  const accessZone = cardImplementationAccessZone(host, sourceId);
  if (
    accessZone !== boundAccessZone ||
    !effect ||
    !accessEffectApplies(host, sourceId, effect, accessZone)
  )
    throw new Error(
      "Der Shock-Treatment-Access-Kontext ist nicht mehr gültig.",
    );
  const step = effect.effects.find(
    (candidate) =>
      candidate.kind === "trash_installed_runner_hardware_and_programs",
  );
  if (!step || step.chooser !== "corp")
    throw new Error("Die Shock-Treatment-Choice passt nicht zur Karte.");
  const selectedIds = selectedCardIdsFromChoice(choice, selectedOptionIds);
  const candidates = runnerInstalledTrashCandidatesForAccessEffect(
    host,
    "program",
  );
  if (selectedIds.length !== Math.min(step.programAmount, candidates.length))
    throw new Error("Die falsche Anzahl Runner-Programme wurde gewählt.");
  for (const selectedId of selectedIds) {
    if (!candidates.includes(selectedId))
      throw new Error(
        "Das gewählte Runner-Programm ist nicht mehr installiert.",
      );
  }
  delete host.state.pendingChoice;
  trashInstalledRunnerHardwareAndProgramsForAccessEffect(
    host,
    sourceId,
    definition,
    step.hardwareAmount,
    step.programAmount,
    legalAction.resolvedEffects ?? (legalAction.resolvedEffects = []),
    effectIndex,
    selectedIds,
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    shockTreatmentProgramChoiceResolved: true,
    selectedProgramCount: selectedIds.length,
  };
  return {
    handled: true,
    sourceCardId: sourceId,
    sourceDefinitionId: definition.id,
    accessZone,
    deletePendingChoice: true,
    resolvedPayload: legalAction.payload as AccessPayload,
    stateChanged: true,
  };
}

export type {
  AccessEffectHandlerHost,
  AccessEffectHandlerResult,
  AccessPaymentChoiceResult,
} from "./access-effect-context";
