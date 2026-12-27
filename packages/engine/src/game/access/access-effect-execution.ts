import { accessRigOrigin, captureRigTrash, recordAccessRigTrash } from "./rig-trash-receipt";
import { accessSourceActive } from "./access-source-activation";
import { suspendDamageCaller } from "../../mechanics/suspend-damage-caller";
import { isCapturingDamageForQuote } from "../action-quote-projection";
import { faceupRunnerControlledProgramIds } from "../../mechanics/runner-program-targets";
import { executeCreditLoss } from "../../ability-engine/credit-loss";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { accessDamagePackageOptions } from "./access-damage-package-options";
import { isRunnerAccessTrashCounterTarget } from "./access-trash-counter-target";
import { mutatePublicIcebreakerCounter } from "../../mechanics/encounter-icebreaker-counter";
import { visibleRunnerIcebreaker } from "../../ability-engine/public-runner-icebreaker-counters";
import {
  isRemoteServerId,
  isChoiceSourceOf,
  bindChoiceSource,
} from "@netgrid/shared";
import { placeAccessedFortRunDestinationLock } from "../run/run-destination-lock";
import { prohibitServerRunsUntilTurnEnd } from "../run/server-run-start-restrictions";
import type {
  CardDefinition,
  CardInstanceId,
  ChoiceRequest,
  DamageType,
  LegalAction,
  PendingAddTagContinuation,
  ResolvedGameEffect,
} from "@netgrid/shared";
import type {
  CardAccessEffectImplementation,
  CardAccessEffectStepImplementation,
  CardAccessZone,
  CardTraceSuccessEffectImplementation,
} from "../../ability-engine/definition-types";
import {
  requireLegalAction,
  sanitizeId,
  type AccessEffectHandlerHost,
} from "./access-effect-context";

export function cardHasImplementationAccessEffects(
  host: AccessEffectHandlerHost,
  definition: CardDefinition,
): boolean {
  return host.cards.accessEffectsForDefinition(definition.id).length > 0;
}

export function cardImplementationAccessZone(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
): CardAccessZone {
  const legalAction = requireLegalAction(host);
  const instance = host.cards.mustInstance(cardId);
  // The fort identifies the access destination, not the source card's zone.
  // An upgrade in a central root is installed just like a remote-root card.
  if (instance.zone.side === "corp" && instance.zone.zone === "serverRoot")
    return "installed";
  const serverId = String(legalAction.payload?.serverId ?? "");
  if (serverId === "hq" || serverId === "rd" || serverId === "archives")
    return serverId;
  if (instance.zone.side === "corp") {
    if (instance.zone.zone === "hq") return "hq";
    if (instance.zone.zone === "rd") return "rd";
    if (instance.zone.zone === "archives") return "archives";
  }
  if (host.state.corp.hq.includes(cardId)) return "hq";
  if (host.state.corp.rd.includes(cardId)) return "rd";
  if (host.state.corp.archives.includes(cardId)) return "archives";
  return "installed";
}

export function accessConditionMet(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  condition: CardAccessEffectImplementation["condition"],
): boolean {
  if (!condition) return true;
  switch (condition.kind) {
    case "runner_has_installed_cards":
      return (
        runnerInstalledTrashCandidatesForAccessEffect(host, condition.target)
          .length > 0
      );
    case "runner_is_tagged":
      return host.state.runner.tags > 0;
    case "runner_tags_at_least":
      return host.state.runner.tags >= condition.amount;
    case "source_has_advancement_counters":
      return (
        host.cards.mustInstance(cardId).advancementCounters >= condition.minimum
      );
    case "source_has_hosted_credits":
      return host.counters.cardCounter(cardId, "bit") > 0;
    case "runner_attempted_run_last_turn":
      return (
        Math.max(
          0,
          Math.floor(host.state.runnerTurnFlags?.runAttemptsLastTurn ?? 0),
        ) >= condition.minimumRuns
      );
    default: {
      const unknown = condition as { kind?: string };
      throw new Error(
        `Unsupported CardImplementation access condition: ${
          unknown.kind ?? "unknown"
        }`,
      );
    }
  }
}

export function accessEffectApplies(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  effect: CardAccessEffectImplementation,
  accessZone: CardAccessZone,
): boolean {
  return (
    effect.sourceZones.includes(accessZone) &&
    !(effect.ignoreIfAccessedFrom ?? []).includes(accessZone) &&
    installedAccessActivationMet(host, cardId, effect, accessZone) &&
    accessConditionMet(host, cardId, effect.condition)
  );
}

export function installedAccessActivationMet(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  effect: CardAccessEffectImplementation,
  accessZone: CardAccessZone,
): boolean {
  return accessSourceActive(
    host.cards.mustInstance(cardId),
    host.cards.definitionFor(cardId),
    effect,
    accessZone,
  );
}

export function accessIcebreakerCounterAmount(
  step: Extract<
    CardAccessEffectStepImplementation,
    { kind: "choose_installed_icebreaker_counter" }
  >,
  sourceAdvancementCounters: number,
): number {
  return step.scaleBy === "source_advancement_counters"
    ? Math.max(0, Math.floor(sourceAdvancementCounters)) * step.amount
    : step.amount;
}

export function accessEffectHiddenZoneAction(
  definition: CardDefinition,
  effect: CardAccessEffectImplementation,
): string {
  if (
    effect.effects.some(
      (step) =>
        step.kind === "add_runner_counter" && step.counterType === "crying",
    )
  )
    return "v1918_crybaby_access_counter";
  if (
    effect.effects.some(
      (step) =>
        step.kind === "add_runner_counter" &&
        step.counterType === "doppelganger",
    )
  )
    return "proteus_doppelganger_counter_access";
  if (
    effect.effects.some(
      (step) =>
        step.kind === "add_counter_to_all_installed_runner_icebreakers" &&
        step.counterType !== "rip",
    )
  )
    return "proteus_breaker_strength_penalty_access_counters";
  if (
    effect.effects.some((step) => step.kind === "shuffle_source_into_corp_rd")
  )
    return "proteus_antibody_shuffle_into_rd";
  if (
    effect.effects.some(
      (step) => step.kind === "return_installed_runner_programs_to_grip",
    )
  )
    return "proteus_return_installed_runner_programs_to_grip";
  if (
    effect.effects.some((step) => step.kind === "trash_installed_runner_cards")
  )
    return "v1919_access_ambush_trash_installed";
  if (
    effect.effects.some(
      (step) => step.kind === "trash_installed_runner_hardware_and_programs",
    )
  )
    return "classic_shock_treatment_access_trash";
  if (
    effect.effects.some(
      (step) =>
        step.kind ===
        "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
    )
  )
    return "classic_self_destruct_access";
  if (
    effect.effects.some(
      (step) => step.kind === "damage_from_source_advancement_counters",
    )
  )
    return "v1919_access_ambush_damage";
  if (
    effect.installedSourceActivation === "unrezzed_only" &&
    effect.effects.some((step) => step.kind === "damage")
  )
    return "v1919_access_ambush_damage";
  if (definition.type === "upgrade") return "v1918_upgrade_access_ambush";
  if (effect.sourceZones.some((zone) => zone === "hq" || zone === "rd"))
    return "v1917_access_ambush";
  return "card_implementation_access_effect";
}

export function setAccessEffectBasePayload(
  legalAction: LegalAction,
  definition: CardDefinition,
  accessZone: CardAccessZone,
  effect: CardAccessEffectImplementation,
  includePublicReveal = true,
): void {
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: accessEffectHiddenZoneAction(definition, effect),
    ambushDefinitionId: definition.id,
    accessEffectSourceDefinitionId: definition.id,
    accessedFromZone: accessZone,
    ...(includePublicReveal &&
    effect.revealIfAccessedFrom?.includes(accessZone as "rd")
      ? {
          publicRevealKind: "reveal",
          publicRevealDefinitionId: definition.id,
        }
      : {}),
  };
}

export function resolveCardImplementationAccessEffects(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
): boolean {
  const legalAction = requireLegalAction(host);
  const definition = host.cards.definitionFor(cardId);
  const accessEffects = host.cards.accessEffectsForDefinition(definition.id);
  const hiddenReplacementLongtail =
    host.cards.hiddenReplacementLongtailKindForDefinition(definition.id);
  if (accessEffects.length === 0 && hiddenReplacementLongtail === undefined)
    return false;
  if (
    legalAction.side !== "runner" ||
    legalAction.type !== "access_card" ||
    host.state.run?.accessedCardId !== cardId
  ) {
    throw new Error(
      "CardImplementation-Access-Effekt darf nur aus einem legalen Access-Fenster ausloesen.",
    );
  }
  const accessZone = cardImplementationAccessZone(host, cardId);
  if (
    hiddenReplacementLongtail === "delayed_agenda_access_replacement" &&
    host.state.run &&
    accessZone === "installed" &&
    host.cards.mustInstance(cardId).rezzed
  ) {
    const run = host.state.run;
    const serverId = run.breach?.serverId ?? run.attackedServerId;
    const sourceZone = host.cards.mustInstance(cardId).zone;
    if (
      sourceZone.side !== "corp" ||
      sourceZone.zone !== "serverRoot" ||
      sourceZone.serverId !== serverId ||
      !isRemoteServerId(serverId)
    )
      throw new Error(
        "Der verzögerte Agenda-Access-Effekt stammt nicht aus dem angegriffenen Remote.",
      );
    const existing = run.runDurationEffects ?? [];
    if (
      !existing.some(
        (effect) =>
          effect.kind === "delayed_agenda_access_replacement" &&
          effect.sourceCardInstanceId === cardId,
      )
    ) {
      run.runDurationEffects = [
        ...existing,
        {
          kind: "delayed_agenda_access_replacement",
          sourceCardInstanceId: cardId,
          sourceDefinitionId: definition.id,
          serverId,
          replacementWindow: "agenda_access",
          delayUntil: "runner_next_turn_start",
        },
      ];
    }
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      delayedAgendaAccessReplacementActive: true,
    };
  }
  for (const [effectIndex, effect] of accessEffects.entries()) {
    if ((effect.ignoreIfAccessedFrom ?? []).includes(accessZone)) {
      setAccessEffectBasePayload(legalAction, definition, accessZone, effect);
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ambushSkippedReason: accessZone,
      };
      continue;
    }
    if (!effect.sourceZones.includes(accessZone)) continue;
    if (!installedAccessActivationMet(host, cardId, effect, accessZone))
      continue;
    setAccessEffectBasePayload(legalAction, definition, accessZone, effect);
    if (!accessConditionMet(host, cardId, effect.condition)) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...(effect.condition?.kind === "runner_is_tagged"
          ? {
              tagConditionMet: false,
              damageSkippedReason: "runner_not_tagged",
            }
          : effect.condition?.kind === "runner_tags_at_least"
            ? {
                tagConditionMet: false,
                requiredTags: effect.condition.amount,
                runnerTagsBefore: host.state.runner.tags,
                damageSkippedReason: "runner_tags_below_threshold",
              }
            : { accessEffectConditionMet: false }),
      };
      continue;
    }
    if (
      effect.cost?.kind === "corp_may_pay_credits" ||
      effect.cost?.kind === "remove_all_source_advancement" ||
      ((effect.cost?.kind === "tap_source" ||
        effect.cost?.kind === "trash_source") &&
        effect.optional === true)
    ) {
      startCardImplementationAccessPaymentChoice(
        host,
        cardId,
        effectIndex,
        accessZone,
        effect,
      );
      return true;
    }
    if (effect.cost?.kind === "tap_source") {
      const source = host.cards.mustInstance(cardId);
      if (source.tapped) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          accessEffectSkippedReason: "source_tapped",
        };
        continue;
      }
      source.tapped = true;
    }
    if (effect.cost?.kind === "trash_source") {
      const source = host.cards.mustInstance(cardId);
      const sourceServerId =
        source.zone.side === "corp" &&
        (source.zone.zone === "serverRoot" || source.zone.zone === "serverIce")
          ? source.zone.serverId
          : undefined;
      host.trash.trashCorpInstalledCardToArchives(cardId);
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        accessEffectSourceTrashed: true,
        ...(sourceServerId
          ? { accessEffectSourceServerId: sourceServerId }
          : {}),
      };
    }
    if (
      executeCardImplementationAccessEffectSteps(
        host,
        cardId,
        definition,
        effect,
        effectIndex,
      )
    )
      return true;
  }
  return false;
}

export function startCardImplementationAccessPaymentChoice(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  effectIndex: number,
  accessZone: CardAccessZone,
  effect: CardAccessEffectImplementation,
): void {
  const legalAction = requireLegalAction(host);
  const cost = effect.cost;
  if (!cost) return;
  if (
    cost.kind === "corp_may_pay_credits" &&
    host.state.corp.credits < cost.amount
  ) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ambushPaymentAvailable: false,
      ...(cost.repeat ? { ambushPaymentScaled: true } : {}),
      ambushPaymentAmount: cost.amount,
      ambushPaidCost: 0,
      corpCreditsAfter: host.state.corp.credits,
    };
    return;
  }
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const definition = host.cards.definitionFor(cardId);
  const advancementCost = cost.kind === "remove_all_source_advancement";
  const markerCost = advancementCost
    ? { accessAdvancementCost: host.cards.mustInstance(cardId).advancementCounters }
    : {};
  const paymentChoice = advancementCost || cost.kind === "corp_may_pay_credits";
  host.state.pendingChoice = {
    choiceId: `p3_35_${paymentChoice ? "access_payment" : "access_activation"}_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource(
      paymentChoice ? "p3_35.access_payment" : "p3_35.access_activation",
      {
        sourceCardId: cardId,
        effectIndex,
        accessZone,
        stateVersion: host.state.stateVersion + 1,
      },
    ),
    ...(paymentChoice
      ? { sourceCardInstanceId: cardId, sourceCardDefinitionId: definition.id }
      : {}),
    prompt: cardImplementationAccessPaymentPrompt(
      definition.title,
      accessZone,
      cost.kind === "corp_may_pay_credits" ? cost.amount : undefined,
      effect,
    ),
    presentationKey: "access_ability",
    kind: "select_option",
    options: [
      ...(cost.kind === "corp_may_pay_credits" && cost.repeat
        ? accessDamagePackageOptions(effect, host.state.corp.credits)
        : [
            {
              id: paymentChoice ? "pay" : "use",
              label:
                advancementCost
                  ? "Alle Entwicklungsmarker entfernen"
                  : cost.kind === "corp_may_pay_credits"
                    ? `${cost.amount} Credits zahlen`
                  : cost.kind === "trash_source"
                    ? "Fähigkeit nutzen und Quelle trashen"
                    : "Fähigkeit nutzen und Quelle tappen",
              publicLabel: "Access-Ambush nutzen",
              value: paymentChoice ? "pay" : "use",
              metadata:
                advancementCost
                  ? { ...markerCost, creditCost: 0, optionKind: "pay_credits", accessPaymentNoOpCertified: host.state.runner.credits === 0 }
                  : cost.kind === "corp_may_pay_credits"
                    ? {
                      creditCost: cost.amount,
                      optionKind: "pay_credits",
                      accessPaymentNoOpCertified:
                        effect.effects.length > 0 &&
                        effect.effects.every(
                          (step) =>
                            step.kind ===
                            "add_counter_to_all_installed_runner_icebreakers",
                        ) &&
                        !host.state.runner.rig.programs.some((id) =>
                          host.cards.cardHasSubtype(
                            host.cards.definitionFor(id),
                            "icebreaker",
                          ),
                        ),
                    }
                  : { optionKind: cost.kind },
            },
          ]),
      {
        id: "decline",
        label: "Nicht zahlen",
        publicLabel: "Access-Ambush nicht bezahlen",
        value: "decline",
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  } satisfies ChoiceRequest;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ambushPaymentAvailable: true,
    ambushPaymentChoiceOpened: true,
    ...markerCost,
    ...(cost.kind === "corp_may_pay_credits" && cost.repeat
      ? { ambushPaymentScaled: true }
      : {}),
    ...(paymentChoice
      ? { ambushPaymentAmount: advancementCost ? 0 : cost.amount }
      : {
          ...(cost.kind === "tap_source"
            ? { accessEffectTapChoiceOpened: true }
            : { accessEffectTrashChoiceOpened: true }),
        }),
  };
}

function cardImplementationAccessPaymentPrompt(
  cardTitle: string,
  accessZone: CardAccessZone,
  creditCost: number | undefined,
  effect: CardAccessEffectImplementation,
): string {
  const costText =
    creditCost === undefined
      ? effect.cost?.kind === "remove_all_source_advancement"
        ? "Alle Entwicklungsmarker entfernen"
        : effect.cost?.kind === "trash_source"
          ? "Die Quelle trashen"
        : "Die Quelle tappen"
      : `${creditCost} Credits bezahlen`;
  return `${cardTitle} wurde aus ${accessZoneLabel(accessZone)} accessed. ${costText}, um ${cardImplementationAccessPaymentEffectText(effect)}?`;
}

function cardImplementationAccessPaymentEffectText(
  effect: CardAccessEffectImplementation,
): string {
  if (effect.cost?.kind === "remove_all_source_advancement")
    return "dem Runner Credits zu entziehen";
  const runnerCounter = effect.effects.find(
    (step) => step.kind === "add_runner_counter",
  );
  if (runnerCounter) {
    return `dem Runner ${runnerCounter.amount} Counter zu geben`;
  }
  return "den Access-Effekt auszulösen";
}

function accessZoneLabel(accessZone: CardAccessZone): string {
  switch (accessZone) {
    case "hq":
      return "HQ";
    case "rd":
      return "R&D";
    case "archives":
      return "Archives";
    case "installed":
      return "dem angegriffenen Server";
  }
}

export function executeCardImplementationAccessEffectSteps(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  effect: CardAccessEffectImplementation,
  effectIndex: number,
  startStepIndex = 0,
): boolean {
  const legalAction = requireLegalAction(host);
  const resolvedEffects: ResolvedGameEffect[] = [];
  for (const [index, step] of effect.effects.entries()) {
    if (index < startStepIndex) continue;
    const result = executeCardImplementationAccessEffectStep(
      host,
      cardId,
      definition,
      effect,
      step,
      index,
      effectIndex,
      resolvedEffects,
    );
    if (
      host.state.winner ||
      isChoiceSourceOf(host.state.pendingChoice?.source, "rip.access_mark") ||
      isChoiceSourceOf(
        host.state.pendingChoice?.source,
        "murphy.access_mark",
      ) ||
      host.state.pendingAddTagContinuation ||
      result === "suspended"
    ) {
      if (resolvedEffects.length > 0) {
        legalAction.resolvedEffects = [
          ...(legalAction.resolvedEffects ?? []),
          ...resolvedEffects,
        ];
      }
      return true;
    }
  }
  if (resolvedEffects.length > 0) {
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      ...resolvedEffects,
    ];
  }
  return false;
}

export function accessEffectId(
  definition: CardDefinition,
  cardId: CardInstanceId,
  index: number,
  kind: string,
): string {
  return `${definition.id}.${sanitizeId(cardId)}.access_effect.${index}.${kind}`;
}

export function accessDamageReceipt(
  action: LegalAction,
  definition: CardDefinition,
  cardId: CardInstanceId,
  index: number,
  step: Extract<CardAccessEffectStepImplementation, {
    kind: "damage" | "damage_with_runner_prevention_surcharge" | "damage_from_source_advancement_counters"
  }>,
): ResolvedGameEffect {
  const { damageAmount, cardsTrashed, damageType } = action.payload ?? {};
  if (
    typeof damageAmount !== "number" ||
    !Number.isSafeInteger(damageAmount) ||
    damageAmount < 0 ||
    typeof cardsTrashed !== "number" ||
    !Number.isSafeInteger(cardsTrashed) ||
    cardsTrashed < 0 ||
    damageType !== step.damageType
  )
    throw Error("access_damage_result_invalid");
  return {
    effectId: accessEffectId(definition, cardId, index, step.kind),
    kind: "damage",
    visibility: step.visibility,
    side: "runner",
    amount: damageAmount,
    damageType: step.damageType,
    cardsTrashed,
    reason: "access_effect",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
  };
}

export function executeCardImplementationAccessEffectStep(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  effect: CardAccessEffectImplementation,
  step: CardAccessEffectStepImplementation,
  index: number,
  effectIndex: number,
  resolvedEffects: ResolvedGameEffect[],
): void | "suspended" {
  const legalAction = requireLegalAction(host);
  switch (step.kind) {
    case "allow_agenda_decline_for_credits":
      // Setting up the access publishes only the required reveal. The
      // currently accessed agenda pays when the disposition is resolved.
      return;
    case "lose_runner_credits_per_removed_source_advancement": {
      const source = host.cards.mustInstance(cardId);
      const removed = source.advancementCounters;
      if (
        effect.cost?.kind !== "remove_all_source_advancement" ||
        !Number.isSafeInteger(removed) || removed < 1 ||
        !Number.isSafeInteger(step.creditsPerCounter) || step.creditsPerCounter < 1
      )
        throw Error("access_advancement_credit_loss_unbound");
      source.advancementCounters = 0;
      const loss = executeCreditLoss(host.state, "runner", removed * step.creditsPerCounter, {
        kind: "card_effect",
        controller: "corp",
        sourceDefinitionId: definition.id,
        sourceCardId: cardId,
      }, undefined);
      resolvedEffects.push(
        ...loss.resolvedEffects,
        {
          effectId: accessEffectId(definition, cardId, index, "counter_change"),
          kind: "counter_change",
          visibility: "public",
          side: "corp",
          counterType: "advancement",
          removedCounterAmount: removed,
          remainingCounters: 0,
          sourceDefinitionId: definition.id,
          sourceCardInstanceId: cardId,
          reason: "access_effect",
        },
        {
          effectId: accessEffectId(definition, cardId, index, "lose_credits"),
          kind: "lose_credits",
          visibility: step.visibility,
          side: "runner",
          amount: loss.amount,
          reason: "access_effect",
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
        },
      );
      return;
    }
    case "clear_corp_bad_publicity": {
      const amount = host.state.corp.badPublicity;
      host.state.corp.badPublicity = 0;
      resolvedEffects.push({
        effectId: accessEffectId(definition, cardId, index, step.kind),
        kind: "remove_bad_publicity",
        visibility: step.visibility,
        side: "corp",
        amount,
        corpBadPublicityAfter: 0,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      });
      return;
    }
    case "lock_runs_to_accessed_fort_until_success": {
      if (!("capabilityKey" in effect) || typeof effect.capabilityKey !== "string")
        throw Error("run_destination_lock_access_capability_missing");
      const result = placeAccessedFortRunDestinationLock(
        host.state,
        cardId,
        definition.id,
        effect.capabilityKey,
        step.counterType,
        `${definition.id}.access_effect.${effectIndex}.${index}.${step.kind}`,
      );
      if (result) resolvedEffects.push(result);
      return;
    }
    case "prohibit_accessed_fort_runs_until_turn_end": {
      const run = host.state.run;
      const breach = run?.breach;
      if (!breach || run?.accessedCardId !== cardId)
        throw Object.assign(new Error("The access fort binding is missing."), {
          code: "access_fort_binding_missing",
          owner: "executeCardImplementationAccessEffectStep",
        });
      const accessFort = breach.queue[breach.currentIndex]?.serverId ?? breach.serverId;
      prohibitServerRunsUntilTurnEnd(host.state, {
        serverId: accessFort,
        sourceCardInstanceId: cardId,
        sourceDefinitionId: definition.id,
        sourceAbilityId: `access_effect.${effectIndex}`,
      });
      resolvedEffects.push({
        effectId: accessEffectId(definition, cardId, index, step.kind),
        kind: "prohibit_server_run",
        visibility: "public",
        side: "runner",
        serverId: accessFort,
        reason: "until_turn_end",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      });
      return;
    }
    case "damage_from_source_advancement_counters":
    case "damage_with_runner_prevention_surcharge":
    case "damage": {
      let amount;
      if (step.kind === "damage_from_source_advancement_counters") {
        const advancementCounterCount = Math.max(
          0,
          Math.floor(host.cards.mustInstance(cardId).advancementCounters),
        );
        amount = advancementCounterCount > 0
          ? advancementCounterCount * step.amountPerCounter
          : step.minimumAmount;
        legalAction.payload = {
          ...legalAction.payload,
          advancementCounterCount,
          damageAmount: amount,
        };
        if (amount <= 0) return;
      } else {
        amount = step.amount;
      }
      const suspended = host.damage.resolveDamageOperation(
        step.damageType,
        amount,
        definition.id,
        step.kind === "damage_with_runner_prevention_surcharge"
          ? step.preventionSurcharge
          : undefined,
      );
      const resolved = legalAction.payload?.damageResolved === true;
      if (resolved) {
        resolvedEffects.push(
          accessDamageReceipt(legalAction, definition, cardId, index, step),
        );
      }
      if (!suspended || host.state.winner) return;
      if (isCapturingDamageForQuote(host.state)) return "suspended";
      // After an immediate result, only a later effect needs this caller.
      if (resolved && index + 1 === effect.effects.length) return "suspended";
      const damageId = resolved
        ? host.state.pendingFirstDamageRewards?.damageId
        : host.state.imminentEvent?.payload.damageId;
      if (typeof damageId !== "string" || !damageId)
        throw Error("access_damage_event_missing");
      const run = host.state.run;
      if (!run || run.accessedCardId !== cardId)
        throw Error("access_damage_run_missing");
      const paidCredits = effect.cost?.kind === "corp_may_pay_credits"
        ? legalAction.payload?.ambushPaidCost
        : 0;
      if (typeof paidCredits !== "number" || !Number.isSafeInteger(paidCredits) || paidCredits < 0)
        throw Error("access_damage_payment_missing");
      if (effect.cost?.kind === "corp_may_pay_credits" &&
          effect.cost.repeat === "per_damage_increment") {
        // Prevention will change the amount of this event. Keep the actual
        // paid packet size for the whole window, including subsequent offers.
        const event = host.state.imminentEvent;
        if (event?.eventType !== "damage" || legalAction.payload?.ambushPaidDamage !== amount)
          throw Error("access_damage_package_missing");
        event.payload.ambushPaidDamage = amount;
      }
      suspendDamageCaller(host.state, {
        kind: "access_damage",
        step: resolved ? "continue_effects" : "finish_damage",
        damageId,
        sourceDefinitionId: definition.id,
        sourceCardId: cardId,
        runId: run.runId,
        effectIndex,
        damageStepIndex: index,
        nextStepIndex: index + 1,
        accessZone: cardImplementationAccessZone(host, cardId),
        paidCredits,
      });
      return "suspended";
    }
    case "trace": {
      const accessTraceStep = step as {
        kind: "trace";
        traceLimit: number;
        onSuccess: readonly CardTraceSuccessEffectImplementation[];
        limit: "once_per_run_on_this_fort_per_source";
      };
      const run = host.state.run;
      if (!run || run.accessedCardId !== cardId)
        throw new Error("Access-Trace braucht einen aktiven Access-Kontext.");
      const serverId = run.attackedServerId;
      const consumed = run.turbeauAccessTraceConsumedByServer?.[serverId] ?? [];
      if (
        accessTraceStep.limit === "once_per_run_on_this_fort_per_source" &&
        consumed.includes(cardId)
      ) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          hiddenZoneBarrier: true,
          hiddenZoneAction: "v1918_upgrade_access_trace",
          ambushDefinitionId: definition.id,
          oncePerRunConsumed: true,
          serverId,
        };
        return;
      }
      run.turbeauAccessTraceConsumedByServer = {
        ...(run.turbeauAccessTraceConsumedByServer ?? {}),
        [serverId]: [...consumed, cardId],
      };
      legalAction.payload = { ...(legalAction.payload ?? {}), cardId };
      host.trace.startTraceFromOperation(
        definition.id,
        accessTraceStep.traceLimit,
        host.trace.traceSuccessEffectForCardImplementation(
          accessTraceStep.onSuccess,
        ),
      );
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "v1918_upgrade_access_trace",
        ambushDefinitionId: definition.id,
        oncePerRunConsumed: true,
        traceLimit: accessTraceStep.traceLimit,
        serverId,
      };
      return;
    }
    case "add_tags": {
      const pending: Extract<PendingAddTagContinuation, { kind: "access_effect" }> = {
        kind: "access_effect",
        sourceCardId: cardId,
        sourceDefinitionId: definition.id,
        effectIndex,
        tagStepIndex: index,
        nextStepIndex: index + 1,
        accessZone: cardImplementationAccessZone(host, cardId),
      };
      // The tag owner records receipt before any later removal or reaction.
      host.state.pendingAddTagContinuation = pending;
      if (host.tags.addRunnerTagsWithPrevention(step.amount, definition.id)) return;
      delete host.state.pendingAddTagContinuation;
      const tagsAdded = pending.receivedTags;
      if (tagsAdded === undefined) throw Error("access_tag_receipt_missing");
      resolvedEffects.push({
        effectId: accessEffectId(definition, cardId, index, "add_tags"),
        kind: "add_tags",
        visibility: step.visibility,
        side: "runner",
        amount: tagsAdded,
        reason: "access_effect",
        runnerTagsAfter: host.state.runner.tags,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      });
      return;
    }
    case "add_runner_counter": {
      host.counters.addCardCounter(
        host.state.runner.identity,
        step.counterType,
        step.amount,
      );
      const remainingCounters = host.counters.cardCounter(
        host.state.runner.identity,
        step.counterType,
      );
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        counterType: step.counterType,
        addedCounterAmount: step.amount,
        remainingCounters,
        ...(step.counterType === "crying"
          ? {
              cryingCountersAfter: remainingCounters,
              linkModifierAmount: -2 * remainingCounters,
            }
          : {}),
        ...(step.counterType === "doppelganger"
          ? {
              doppelgangerCountersAfter: remainingCounters,
            }
          : {}),
      };
      resolvedEffects.push({
        effectId: accessEffectId(
          definition,
          cardId,
          index,
          "add_runner_counter",
        ),
        kind: "counter_change",
        visibility: step.visibility,
        side: "runner",
        counterType: step.counterType,
        addedCounterAmount: step.amount,
        remainingCounters,
        ...(step.counterType === "obsolescence"
          ? {
              counterMutation: publicCounterMutation({
                operation: "add",
                counterType: step.counterType,
                scope: { kind: "side", side: "runner" },
                before: remainingCounters - step.amount,
                after: remainingCounters,
              }),
            }
          : {}),
        reason: "access_effect",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      });
      return;
    }
    case "choose_installed_runner_program_murphy_counter": {
      const targets = faceupRunnerControlledProgramIds(host.state);
      if (!targets.length) return;
      if (host.state.pendingChoice)
        throw Error("murphy_program_counter_choice_already_open");
      const version = host.state.stateVersion + 1;
      host.state.pendingChoice = {
        choiceId: `murphy_access_mark_${version}`,
        side: "corp",
        source: bindChoiceSource("murphy.access_mark", {
          sourceCardId: cardId,
          effectIndex,
          stepIndex: index,
          stateVersion: version,
        }),
        sourceCardInstanceId: cardId,
        sourceCardDefinitionId: definition.id,
        presentationKey: "murphy_program_counter_target",
        prompt: "Wähle ein installiertes Programm für einen Murphy-Marker.",
        kind: "select_cards",
        minSelections: 1,
        maxSelections: 1,
        stateVersion: version,
        visibility: "public",
        options: targets.map((id) => ({
          id: `card_${id}`,
          value: id,
          label: host.cards.definitionFor(id).title,
        })),
      };
      return;
    }
    case "choose_installed_icebreaker_counter": {
      if (
        step.chooser !== "corp" ||
        step.counterType !== "rip" ||
        step.amount !== 1
      )
        throw Error("access_icebreaker_counter_parameters_invalid");
      const amount = accessIcebreakerCounterAmount(
        step,
        host.cards.mustInstance(cardId).advancementCounters,
      );
      if (amount === 0) return;
      const targets = host.state.runner.rig.programs
        .filter((id) => visibleRunnerIcebreaker(host.state, id))
        .sort();
      const effectId = accessEffectId(definition, cardId, index, "rip_choice");
      if (targets.length > 0) {
        if (host.state.pendingChoice)
          throw Error("access_icebreaker_counter_choice_already_open");
        const version = host.state.stateVersion + 1;
        host.state.pendingChoice = {
          choiceId: `rip_access_mark_${version}`,
          side: "corp",
          source: bindChoiceSource("rip.access_mark", {
            sourceCardId: cardId,
            effectIndex,
            stepIndex: index,
            stateVersion: version,
            amount: step.scaleBy ? amount : undefined,
          }),
          sourceCardInstanceId: cardId,
          sourceCardDefinitionId: definition.id,
          prompt: `${definition.title}: Icebreaker für ${amount} RIP-Marker wählen`,
          kind: "select_cards",
          minSelections: 1,
          maxSelections: 1,
          stateVersion: version,
          visibility: "public",
          options: targets.map((id) => ({
            id: `card_${id}`,
            value: id,
            label: host.cards.definitionFor(id).title,
          })),
        };
      }
      resolvedEffects.push({
        effectId,
        kind: "counter_change",
        visibility: "public",
        side: "runner",
        counterType: "rip",
        amount: targets.length ? amount : 0,
        addedCounterAmount: 0,
        reason: targets.length
          ? "rip_access_choice_opened"
          : "rip_access_no_targets",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      });
      return;
    }
    case "add_counter_to_all_installed_runner_icebreakers": {
      if (step.counterType === "rip") {
        if (!Number.isSafeInteger(step.amount) || step.amount < 1)
          throw Error("rip_access_counter_amount_invalid");
        const targets = host.state.runner.rig.programs
          .filter((id) => visibleRunnerIcebreaker(host.state, id))
          .sort();
        for (const target of targets) {
          resolvedEffects.push(
            mutatePublicIcebreakerCounter(
              host.state,
              target,
              "rip",
              step.amount,
              definition.id,
              accessEffectId(definition, cardId, index, "rip") + ":" + target,
              "rip_access_icebreaker_counter",
            ),
          );
        }
        if (!targets.length)
          resolvedEffects.push({
            effectId: accessEffectId(
              definition,
              cardId,
              index,
              "rip_no_targets",
            ),
            kind: "counter_change",
            visibility: "public",
            side: "runner",
            counterType: "rip",
            amount: 0,
            addedCounterAmount: 0,
            remainingCounters: 0,
            reason: "rip_access_no_targets",
            sourceDefinitionId: definition.id,
            sourceTitle: definition.title,
          });
        return;
      }
      const result = host.counters.addCounterToAllInstalledRunnerIcebreakers(
        step.counterType,
        step.amount,
      );
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...result.publicPayload,
      };
      resolvedEffects.push({
        effectId: accessEffectId(
          definition,
          cardId,
          index,
          "add_counter_to_all_installed_runner_icebreakers",
        ),
        kind: "counter_change",
        visibility: step.visibility,
        side: "runner",
        amount: result.amount,
        counterType: result.counterType,
        addedCounterAmount: result.amount,
        remainingCounters: result.countersAfter,
        reason: "access_effect",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      });
      return;
    }
    case "shuffle_source_into_corp_rd": {
      const result = host.corpCards.shuffleCorpCardIntoRd(
        cardId,
        definition.id,
      );
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...result.publicPayload,
      };
      return;
    }
    case "return_installed_runner_programs_to_grip": {
      startInstalledRunnerProgramReturnChoice(
        host,
        cardId,
        definition,
        effect,
        step,
        index,
      );
      return;
    }
    case "trash_installed_runner_cards": {
      const amount =
        typeof step.amount === "number"
          ? step.amount
          : Math.max(
              0,
              Math.floor(host.cards.mustInstance(cardId).advancementCounters),
            );
      trashRunnerInstalledTargetsForAccessEffect(
        host,
        definition,
        step.target,
        amount,
        resolvedEffects,
        index,
        step.chooser ?? "corp",
        typeof step.amount !== "number",
        step.requiredTargetCounter,
      );
      return;
    }
    case "trash_installed_runner_hardware_and_programs": {
      const programCandidates = runnerInstalledTrashCandidatesForAccessEffect(
        host,
        "program",
      );
      if (
        step.chooser === "corp" &&
        programCandidates.length > step.programAmount
      ) {
        startInstalledRunnerHardwareAndProgramTrashChoice(
          host,
          cardId,
          definition,
          effect,
          step,
          effectIndex,
          programCandidates,
        );
        return;
      }
      trashInstalledRunnerHardwareAndProgramsForAccessEffect(
        host,
        cardId,
        definition,
        step.hardwareAmount,
        step.programAmount,
        resolvedEffects,
        index,
        programCandidates,
      );
      return;
    }
    case "trash_other_corp_installed_cards_in_source_server_and_damage_runner": {
      trashOtherCorpInstalledCardsInSourceServerAndDamageRunner(
        host,
        cardId,
        definition,
        step.damageType,
        step.amountPerTrashed,
        resolvedEffects,
        index,
      );
      return;
    }
    case "reduce_current_access_queue": {
      const run = host.state.run;
      const breach = run?.breach;
      if (
        !run ||
        !breach ||
        run.accessedCardId !== cardId ||
        step.target !== "remaining_stored_cards_in_this_fort" ||
        step.amount !== 1
      )
        throw new Error("Access-Queue-Reduktion braucht den aktuellen Access.");
      const serverId = run.accessServerOverride ?? run.attackedServerId;
      const targetIndex = breach.queue.findIndex((entry, entryIndex) => {
        if (entryIndex <= breach.currentIndex || entry.status !== "pending")
          return false;
        if (serverId !== "hq" && serverId !== "rd") return false;
        return entry.zone === serverId;
      });
      if (targetIndex >= 0) {
        breach.queue = breach.queue.map((entry, entryIndex) =>
          entryIndex === targetIndex ? { ...entry, status: "skipped" } : entry,
        );
      }
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: step.visibility === "hidden_info_barrier",
        hiddenZoneAction: "reduce_current_access_queue",
        sourceDefinitionId: definition.id,
        reducedAccessCount: targetIndex >= 0 ? 1 : 0,
      };
      return;
    }
    default: {
      const unsupported = step as { kind?: string };
      throw new Error(
        `Unsupported CardImplementation access effect step: ${
          unsupported.kind ?? "unknown"
        }`,
      );
    }
  }
}

export function runnerInstalledProgramReturnCandidates(
  host: AccessEffectHandlerHost,
): CardInstanceId[] {
  return host.state.runner.rig.programs
    .filter((cardId) => host.cards.definitionFor(cardId).type === "program")
    .slice()
    .sort((left, right) => {
      const leftDefinition = host.cards.definitionFor(left);
      const rightDefinition = host.cards.definitionFor(right);
      return (
        leftDefinition.title.localeCompare(rightDefinition.title) ||
        left.localeCompare(right)
      );
    });
}

export function maxRunnerProgramReturnCount(
  host: AccessEffectHandlerHost,
  sourceCardId: CardInstanceId,
  step: Extract<
    CardAccessEffectStepImplementation,
    { kind: "return_installed_runner_programs_to_grip" }
  >,
): number {
  const counters = Math.max(
    0,
    Math.floor(host.cards.mustInstance(sourceCardId).advancementCounters),
  );
  return Math.max(0, counters * step.amount.multiplier);
}

export function startInstalledRunnerProgramReturnChoice(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  effect: CardAccessEffectImplementation,
  step: Extract<
    CardAccessEffectStepImplementation,
    { kind: "return_installed_runner_programs_to_grip" }
  >,
  effectIndex: number,
): void {
  const legalAction = requireLegalAction(host);
  if (step.chooser !== "corp")
    throw new Error(
      "return_installed_runner_programs_to_grip supports only Corp choice.",
    );
  const accessZone = cardImplementationAccessZone(host, cardId);
  const maxSelections = Math.min(
    maxRunnerProgramReturnCount(host, cardId, step),
    runnerInstalledProgramReturnCandidates(host).length,
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    advancementCounterCount:
      host.cards.mustInstance(cardId).advancementCounters,
    maxReturnedProgramCount: maxSelections,
  };
  if (maxSelections <= 0) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      returnProgramChoiceSkipped: true,
      returnedProgramCount: 0,
      eligibleProgramCount: runnerInstalledProgramReturnCandidates(host).length,
    };
    return;
  }
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Access-Choice offen.");
  const candidates = runnerInstalledProgramReturnCandidates(host);
  host.state.pendingChoice = {
    choiceId: `proteus_return_runner_programs_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("proteus.return_runner_programs", {
      sourceCardId: cardId,
      effectIndex,
      accessZone,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: `${definition.title}: Runner-Programme zurueckgeben`,
    kind: "select_cards",
    minSelections: 0,
    maxSelections,
    stateVersion: host.state.stateVersion + 1,
    visibility: effect.visibility,
    options: candidates.map((candidateId) => {
      const candidateDefinition = host.cards.definitionFor(candidateId);
      return {
        id: `card_${candidateId}`,
        label: candidateDefinition.title,
        publicLabel: candidateDefinition.title,
        value: candidateId,
      };
    }),
  };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    returnProgramChoiceOpened: true,
    eligibleProgramCount: candidates.length,
  };
}

export function selectedCardIdsFromChoice(
  choice: ChoiceRequest,
  selectedOptionIds: readonly string[],
): CardInstanceId[] {
  if (
    selectedOptionIds.length < choice.minSelections ||
    selectedOptionIds.length > choice.maxSelections
  )
    throw new Error("Die Anzahl der gewaehlten Karten ist ungueltig.");
  const optionIds = new Set(choice.options.map((option) => option.id));
  if (selectedOptionIds.some((optionId) => !optionIds.has(optionId)))
    throw new Error("Die gewaehlte Kartenoption ist ungueltig.");
  if (new Set(selectedOptionIds).size !== selectedOptionIds.length)
    throw new Error("Kartenoptionen duerfen nicht doppelt gewaehlt werden.");
  return selectedOptionIds.map((optionId) => {
    const option = choice.options.find(
      (candidate) => candidate.id === optionId,
    );
    if (typeof option?.value !== "string")
      throw new Error("Die gewaehlte Kartenoption ist ungueltig.");
    return option.value as CardInstanceId;
  });
}

export function runnerInstalledTrashCandidatesForAccessEffect(
  host: AccessEffectHandlerHost,
  target: "program" | "hardware" | "daemon",
): CardInstanceId[] {
  const candidates =
    target === "hardware"
      ? host.state.runner.rig.hardware
      : host.state.runner.rig.programs;
  return candidates
    .filter((candidateId) => {
      const candidateDefinition = host.cards.definitionFor(candidateId);
      if (target === "hardware") return candidateDefinition.type === "hardware";
      if (candidateDefinition.type !== "program") return false;
      return (
        target === "program" ||
        host.cards.cardHasSubtype(candidateDefinition, "daemon")
      );
    })
    .slice()
    .sort();
}

export function startInstalledRunnerHardwareAndProgramTrashChoice(
  host: AccessEffectHandlerHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  effect: CardAccessEffectImplementation,
  step: Extract<
    CardAccessEffectStepImplementation,
    { kind: "trash_installed_runner_hardware_and_programs" }
  >,
  effectIndex: number,
  programCandidates: readonly CardInstanceId[],
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Access-Choice offen.");
  const accessZone = cardImplementationAccessZone(host, cardId);
  const selections = Math.min(step.programAmount, programCandidates.length);
  host.state.pendingChoice = {
    choiceId: `classic_shock_treatment_programs_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("classic.shock_treatment_programs", {
      sourceCardId: cardId,
      effectIndex,
      accessZone,
      stateVersion: host.state.stateVersion + 1,
    }),
    runnerProgramTrashProjection: true,
    prompt: `${definition.title}: Zwei Runner-Programme zum Trashen wählen`,
    kind: "select_cards",
    minSelections: selections,
    maxSelections: selections,
    stateVersion: host.state.stateVersion + 1,
    visibility: effect.visibility,
    options: programCandidates.map((candidateId) => ({
      id: `card_${candidateId}`,
      label: host.cards.definitionFor(candidateId).title,
      publicLabel: "Runner-Programm",
      value: candidateId,
    })),
  } satisfies ChoiceRequest;
  const legalAction = requireLegalAction(host);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    shockTreatmentProgramChoiceOpened: true,
    eligibleProgramCount: programCandidates.length,
  };
  recordAccessRigTrash(host.state, {
    ...accessRigOrigin(host.state, cardId), step: "choosePrograms", count: selections,
    hardwareCount: runnerInstalledTrashCandidatesForAccessEffect(host, "hardware").length,
  });
}

export function trashInstalledRunnerHardwareAndProgramsForAccessEffect(
  host: AccessEffectHandlerHost,
  sourceId: CardInstanceId,
  sourceDefinition: CardDefinition,
  hardwareAmount: "all",
  programAmount: number,
  resolvedEffects: ResolvedGameEffect[],
  effectIndex: number,
  selectedProgramIds?: readonly CardInstanceId[],
): void {
  const legalAction = requireLegalAction(host);
  const hardwareTargets =
    hardwareAmount === "all"
      ? runnerInstalledTrashCandidatesForAccessEffect(host, "hardware")
      : [];
  const programTargets = (selectedProgramIds ??
    runnerInstalledTrashCandidatesForAccessEffect(host, "program").slice(
      0,
      Math.max(0, Math.floor(programAmount)),
    )) as readonly CardInstanceId[];
  const selectedTargetIds = [...hardwareTargets, ...programTargets];
  const origin = accessRigOrigin(host.state, sourceId);
  if (selectedTargetIds.length === 0) {
    recordAccessRigTrash(host.state, { ...origin, step: "resolved", lost: [] });
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneAction: "v1919_access_ambush_no_target",
      trashedCount: 0,
      hardwareTrashCount: 0,
      programTrashCount: 0,
      accessEffectNoTarget: true,
    };
    return;
  }
  recordAccessRigTrash(host.state, { ...origin, step: "protection" });
  if (
    host.trash.openRunnerInstalledTrashPreventionWindow(
      selectedTargetIds,
      sourceDefinition.id,
    )
  )
    return;
  const recordLosses = captureRigTrash(host.state, origin, selectedTargetIds);
  for (const targetId of selectedTargetIds) {
    host.trash.trashRunnerInstalledCardToHeap(targetId);
  }
  recordLosses();
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    targetTrashCount: selectedTargetIds.length,
    trashedCount: selectedTargetIds.length,
    hardwareTrashCount: hardwareTargets.length,
    programTrashCount: programTargets.length,
  };
  resolvedEffects.push({
    effectId: `${sourceDefinition.id}.access_effect.${effectIndex}.trash_installed_runner_hardware_and_programs`,
    kind: "trash_card",
    visibility: "hidden_info_barrier",
    side: "runner",
    amount: selectedTargetIds.length,
    reason: "access_effect",
    sourceDefinitionId: sourceDefinition.id,
    sourceTitle: sourceDefinition.title,
  });
}

export function trashOtherCorpInstalledCardsInSourceServerAndDamageRunner(
  host: AccessEffectHandlerHost,
  sourceCardId: CardInstanceId,
  sourceDefinition: CardDefinition,
  damageType: Extract<DamageType, "net">,
  amountPerTrashed: 1,
  resolvedEffects: ResolvedGameEffect[],
  effectIndex: number,
): void {
  const legalAction = requireLegalAction(host);
  const sourceInstance = host.cards.mustInstance(sourceCardId);
  const serverId =
    typeof legalAction.payload?.accessEffectSourceServerId === "string"
      ? legalAction.payload.accessEffectSourceServerId
      : sourceInstance.zone.side === "corp" &&
          (sourceInstance.zone.zone === "serverRoot" ||
            sourceInstance.zone.zone === "serverIce")
        ? sourceInstance.zone.serverId
        : undefined;
  if (!serverId) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      selfDestructSkippedReason: "source_not_installed_in_server",
    };
    return;
  }
  const server = host.state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) throw new Error("Self-Destruct-Server fehlt.");
  const targetIds = [...server.root, ...server.ice]
    .filter((targetId) => targetId !== sourceCardId)
    .sort();
  if (targetIds.length === 0) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      selfDestructSourceTrashed: true,
      selfDestructTrashedCount: 0,
      damageAmount: 0,
    };
    return;
  }
  let trashedCount = 0;
  for (const targetId of targetIds) {
    const before = host.state.corp.archives.length;
    host.trash.trashCorpInstalledCardToArchives(targetId);
    if (host.state.corp.archives.length > before) trashedCount += 1;
  }
  const damageAmount = trashedCount * amountPerTrashed;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    selfDestructSourceTrashed: true,
    selfDestructTrashedCount: trashedCount,
    damageType,
    damageAmount,
  };
  if (damageAmount > 0) {
    host.damage.resolveDamageOperation(
      damageType,
      damageAmount,
      sourceDefinition.id,
    );
  }
  resolvedEffects.push({
    effectId: `${sourceDefinition.id}.access_effect.${effectIndex}.trash_other_corp_installed_cards_in_source_server_and_damage_runner`,
    kind: "trash_card",
    visibility: "hidden_info_barrier",
    side: "corp",
    amount: trashedCount,
    reason: "access_effect",
    sourceDefinitionId: sourceDefinition.id,
    sourceTitle: sourceDefinition.title,
  });
  if (legalAction.payload?.damageResolved === true) {
    resolvedEffects.push({
      effectId: accessEffectId(
        sourceDefinition,
        sourceCardId,
        effectIndex,
        "self_destruct_damage",
      ),
      kind: "damage",
      visibility: "hidden_info_barrier",
      side: "runner",
      amount: Number(legalAction.payload.damageAmount ?? damageAmount),
      damageType,
      cardsTrashed: Number(legalAction.payload.cardsTrashed ?? 0),
      reason: "access_effect",
      sourceDefinitionId: sourceDefinition.id,
      sourceTitle: sourceDefinition.title,
    });
  }
}

export function trashRunnerInstalledTargetsForAccessEffect(
  host: AccessEffectHandlerHost,
  sourceDefinition: CardDefinition,
  target: "program" | "hardware" | "daemon",
  amount: number,
  resolvedEffects: ResolvedGameEffect[],
  effectIndex: number,
  chooser: "corp" | "runner" = "corp",
  usesAdvancement = true,
  requiredCounter?: { counterType: "rip"; minimum: number },
): void {
  const legalAction = requireLegalAction(host);
  const eligibleTargetIds = runnerInstalledTrashCandidatesForAccessEffect(
    host,
    target,
  ).filter(
    (id) =>
      !requiredCounter ||
      isRunnerAccessTrashCounterTarget(host.state, id, requiredCounter),
  );
  if (requiredCounter)
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessTrashRequiresRipCounter: true,
    };
  const targetCount = Math.min(amount, eligibleTargetIds.length);
  if (targetCount === 0) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneAction: "v1919_access_ambush_no_target",
      targetTrashCount: amount,
      trashedCount: 0,
      trashedCardType: target,
      accessEffectNoTarget: true,
    };
    return;
  }
  if (
    requiredCounter ||
    chooser === "runner" ||
    eligibleTargetIds.length > targetCount ||
    targetCount > 1
  ) {
    const sourceCardId = host.state.run?.accessedCardId;
    if (
      !sourceCardId ||
      host.cards.definitionFor(sourceCardId).id !== sourceDefinition.id
    )
      throw new Error("Der Hardware-Trash-Access-Quelle fehlt.");
    host.trash.startRunnerInstalledMultiTrashChoice(
      sourceCardId,
      {
        effectKind:
          target === "hardware"
            ? "access_hardware_trash_by_advancement"
            : target === "daemon"
              ? "access_daemon_trash"
              : "access_program_trash_by_advancement",
        targetCardType: target,
        chooser,
        usesAdvancement,
        ...(requiredCounter
          ? { accessTargetCounter: { effectIndex, ...requiredCounter } }
          : {}),
        minimumTargets: targetCount,
        maximumTargets: targetCount,
        selectionOrdering: "ordered",
      },
      eligibleTargetIds,
    );
    return;
  }
  const selectedTargetIds = eligibleTargetIds.slice(0, targetCount);
  const targetDefinitionIds = selectedTargetIds.map(
    (targetId) => host.cards.definitionFor(targetId).id,
  );
  if (
    host.trash.openRunnerInstalledTrashPreventionWindow(
      selectedTargetIds,
      sourceDefinition.id,
    )
  )
    return;
  for (const targetId of selectedTargetIds) {
    host.trash.trashRunnerInstalledCardToHeap(targetId);
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...(usesAdvancement ? { advancementCounterCount: amount } : {}),
    targetTrashCount: amount,
    trashedCount: selectedTargetIds.length,
    trashedCardDefinitionId: targetDefinitionIds[0] ?? "",
    trashedCardDefinitionIds: targetDefinitionIds.join(","),
    trashedCardType: target,
  };
  resolvedEffects.push({
    effectId: `${sourceDefinition.id}.access_effect.${effectIndex}.trash_installed_runner_cards`,
    kind: "trash_card",
    visibility: "hidden_info_barrier",
    side: "runner",
    amount: selectedTargetIds.length,
    reason: "access_effect",
    sourceDefinitionId: sourceDefinition.id,
    sourceTitle: sourceDefinition.title,
    ...(targetDefinitionIds[0]
      ? { cardDefinitionId: targetDefinitionIds[0] }
      : {}),
  });
}
