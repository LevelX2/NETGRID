import { subroutinePaymentFunding, type RunPaymentScope } from "./run-credit-payment";
import { isTurnStartTagRollEffect, readTurnStartTagRollResult } from "./chronicle-turn-start-order";
import { readOneShotTagAvoidance } from "./chronicle-tag-shield";
import { assertFortVirusCounterEffectKind, delayedInstallCounterOutcomeTitle, fortVirusCounterOutcomeTitle, isFortVirusCounterEffect } from "./event-details/counters";
import type {
  PublicGameEvent,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import type {
  ChronicleTranslate,
  ChronicleItem,
  ChronicleCategory,
  ChronicleViewer,
} from "./types";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../../cards/public-card-presentation";
import {
  sideValue,
  numberValue,
  stringValue,
  positiveIntegerValue,
} from "./payload";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { counterTitle } from "./counter-detail";
import { computerSourceForActor, semanticChronicleSubject } from "./wording";
import {
  chronicleEffectVisibility,
  scorePayoutText,
  revealedEffectSource,
  isSelfStrengthChange,
} from "./effect-outcomes";
import { chronicleServerLabel as semanticServerLabel } from "./chronicle-public-location";

export function formatSemanticChronicleEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  side: ChronicleViewer,
  translate: ChronicleTranslate,
  cardPresentationsById?: PublicCardPresentationsById,
  runGroupServerId?: string | null,
  runPayments?: RunPaymentScope,
): ChronicleItem {
  if (isFortVirusCounterEffect(effect)) assertFortVirusCounterEffectKind(effect);
  if (isTurnStartTagRollEffect(effect)) {
    const result = readTurnStartTagRollResult(event, effect);
    const source = result && publicCardTitle(result.binding.sourceDefinitionId, cardPresentationsById);
    if (!result || !source?.trim()) throw Error("chronicle_turn_start_tag_roll_unbound");
    const { binding, rolls, tags } = result;
    return {
      id: `${event.eventId}:effect:${effect.effectId}`, visibility: "public", actor: "runner", turnStartSide: "corp",
      title: translate("details.turnStartTagRollResult", { source, count: binding.runAttempts, rolls: rolls.join(", "), tags }),
      category: tags ? "danger" : "card", importance: "important",
      cardDefinitionId: binding.sourceDefinitionId, cardTitle: source, chips: [], cardDetailLines: [],
      groupLabel: translate(tags ? "group.danger" : "group.card"),
    };
  }
  const actor = sideValue(effect.side);
  const isAi = computerSourceForActor(event.publicPayload, actor);
  const subject = semanticChronicleSubject(actor, side, isAi, translate);
  const kind = stringValue(effect.kind) ?? "effect";
  const publiclyRevealedDamage =
    kind === "damage" && event.publicPayload.damageResolved === true &&
    revealedEffectSource(event, effect);
  const publiclyRevealedAccessTags =
    kind === "add_tags" && effect.reason === "access_effect" &&
    numberValue(event.publicPayload.tagsAdded) !== undefined &&
    revealedEffectSource(event, effect);
  const visibility =
    effect.visibility !== "private_to_side" && (publiclyRevealedDamage || publiclyRevealedAccessTags)
      ? "public"
      : chronicleEffectVisibility(effect, side);
  if (visibility === "redacted") {
    const damage = kind === "damage";
    const category = damage ? "danger" : "hidden";
    let title = translate("effect.redacted");
    if (kind === "trash_card")
      title = translate(effect.redactedKind === "region_replacement"
        ? "details.hiddenRegionReplaced" : "details.hiddenTrash", { side: actor ?? "" });
    if ((damage || kind === "draw_cards") && effect.visibility === "hidden_info_barrier" &&
        effect.amount !== undefined)
      title = translate(damage ? "details.hiddenDamage" : "details.hiddenDraw", { subject, amount: effect.amount });
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category, visibility, ...(actor ? { actor } : {}),
      importance: damage ? "critical" : kind === "trash_card" ? "important" : "normal",
      title, chips: [], cardDetailLines: [], groupLabel: translate(`group.${category}`),
    };
  }
  const amount = numberValue(effect.amount) ?? 0;
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  const knownSourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    stringValue(effect.sourceTitle);
  const sourceTitle = knownSourceTitle ?? translate("card.unknown");
  if ((kind === "add_tags" || kind === "tag_prevention") && effect.reason === "end_of_turn" && visibility === "public" &&
      !publicCardTitle(sourceDefinitionId, cardPresentationsById))
    throw Error("chronicle_turn_end_tag_unbound");
  if (isFortVirusCounterEffect(effect)) {
    const title = fortVirusCounterOutcomeTitle(effect, knownSourceTitle, translate, cardPresentationsById);
    return {
      id: `${event.eventId}:effect:${effect.effectId}`, category: "run", importance: "important",
      visibility, ...(actor ? { actor } : {}), title, chips: [],
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId, cardTitle: sourceTitle } : {}),
      cardDetailLines: [], groupLabel: translate("group.run", { server: semanticServerLabel(effect.serverId, translate) }),
    };
  }
  const subroutineType = kind === "resolve_subroutine"
    ? stringValue(effect.subroutineType) : undefined;
  const subroutineIndex = numberValue(effect.subroutineIndex);
  const subroutineNumber = subroutineIndex !== undefined ? subroutineIndex + 1 : undefined;
  const subroutine = () => subroutineNumber !== undefined
    ? translate("effect.numberedSubroutineChip", { number: subroutineNumber })
    : translate("effect.subroutineChip");
  const endRunWithDelayedTrash = subroutineType === "end_the_run_and_trash_source_at_end_of_turn";
  const runnerCounterStop = subroutineType === "end_the_run_if_runner_icebreaker_counter";
  const endRunSubroutine =
    subroutineType === "end_the_run" ||
    subroutineType === "end_the_run_and_runner_forgoes_next_action" ||
    endRunWithDelayedTrash ||
    (runnerCounterStop && effect.endedRun === true);
  const payOrEndRun = subroutineType === "end_the_run_unless_runner_pays";
  const programTrashSubroutine = subroutineType === "trash_installed_program" ||
    subroutineType === "trash_installed_program_unless_runner_pays";
  const runLockSubroutine = subroutineType === "set_runner_run_lock_actions";
  const paidCredits = numberValue(effect.paidCredits) ?? 0;
  const funding = paidCredits > 0 &&
    (payOrEndRun || subroutineType === "trash_installed_program_unless_runner_pays")
    ? subroutinePaymentFunding(event, sourceDefinitionId, subroutineIndex,
        id => publicCardTitle(id, cardPresentationsById), translate, runPayments)
    : "";
  if (payOrEndRun && !paidCredits && !positiveIntegerValue(effect.amount))
    throw Error("chronicle_unpaid_subroutine_cost_missing");
  if (kind === "tag_prevention") {
    const oneShot = readOneShotTagAvoidance(event, effect);
    if (oneShot) {
      const protection = publicCardTitle(oneShot.sourceDefinitionId, cardPresentationsById);
      const cause = oneShot.kind === "one_shot_consumed" && oneShot.causeDefinitionId !== undefined
        ? publicCardTitle(oneShot.causeDefinitionId, cardPresentationsById)
        : undefined;
      if (!protection || (oneShot.kind === "one_shot_consumed" &&
          oneShot.causeDefinitionId !== undefined && !cause))
        throw Error("chronicle_tag_avoidance_unbound");
      const title = translate(oneShot.kind === "one_shot_granted"
        ? "details.tagAvoidanceGranted" : "details.tagAvoidanceConsumed",
        { source: protection, remaining: oneShot.remaining });
      return {
        id: `${event.eventId}:effect:${effect.effectId}`, visibility,
        title: cause ? `${cause} · ${title}` : title, actor: "runner",
        category: "danger", importance: "important", groupLabel: translate("group.danger"),
        cardDefinitionId: oneShot.sourceDefinitionId, cardTitle: protection, chips: [], cardDetailLines: [],
      };
    }
    const next = effect.tagPrevention;
    if (!sourceDefinitionId || !knownSourceTitle || !next || !positiveIntegerValue(amount))
      throw Error("chronicle_tag_prevention_unbound");
    let title: string;
    if (next.kind === "runner_choice") {
      title = translate("details.tagPreventionOpened", { source: sourceTitle, amount });
    } else if (next.kind === "corp_choice" || next.kind === "automatic") {
      const source = publicCardTitle(next.shieldDefinitionId, cardPresentationsById);
      if (!source || (next.kind === "corp_choice" && !positiveIntegerValue(next.price)))
        throw Error("chronicle_tag_shield_unbound");
      const shield = next.kind === "corp_choice"
        ? translate("details.tagShieldOpened", { source, incoming: amount, price: next.price })
        : translate("details.tagShieldResolved", { source, paid: 0, passed: 0, avoided: amount });
      title = `${sourceTitle} · ${shield}`;
    } else throw Error("chronicle_tag_prevention_unbound");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`, visibility,
      title, category: "danger", importance: "important", groupLabel: translate("group.danger"),
      cardDefinitionId: sourceDefinitionId, cardTitle: sourceTitle, chips: [], cardDetailLines: [],
    };
  }
  if (visibility === "public" && kind === "gain_credits" && effect.reason === "field_reporter_end_turn_payout") {
    const count = positiveIntegerValue(effect.rezzedIcePayout?.iceCount);
    const copies = positiveIntegerValue(effect.rezzedIcePayout?.sourceCount);
    if (!count || !copies || !sourceDefinitionId || !knownSourceTitle || !positiveIntegerValue(amount))
      throw Error("chronicle_rezzed_ice_payout_unbound");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "economy", importance: "important", visibility, actor: "runner",
      title: translate("details.endTurnPayout", {
        source: copies > 1 ? `${sourceTitle} (×${copies})` : sourceTitle, amount, count,
      }),
      chips: [translate("details.endTurn"), translate("effect.creditsAddedChip", { amount }), sourceTitle],
      cardDefinitionId: sourceDefinitionId, cardTitle: sourceTitle, cardDetailLines: [],
      groupLabel: translate("group.economy"),
    };
  }
  if (visibility === "public" && effect.reason === "central_run_credit_bank_filled") {
    const fort = semanticServerLabel(effect.serverId, translate);
    return {
      id: event.eventId + ":effect:" + effect.effectId,
      category: "economy",
      importance: "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: translate("details.centralRunBankFilled", { source: sourceTitle, fort, amount }),
      chips: [],
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: sourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.card"),
    };
  }
  if (visibility === "public" && effect.reason === "runner_run_history_end_turn_income") {
    const runCount = positiveIntegerValue(effect.runCount);
    if (
      !knownSourceTitle ||
      !runCount ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw Error("chronicle_runner_run_history_income_receipt_invalid");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "economy",
      importance: "normal",
      visibility,
      title: translate("details.runnerRunHistoryIncome", {
        source: knownSourceTitle,
        amount,
        runCount,
      }),
      chips: [],
      cardDetailLines: [],
      groupLabel: translate("group.card"),
    };
  }
  if (
    visibility === "public" &&
    (effect.reason === "run_destination_lock_placed" ||
      effect.reason === "run_destination_lock_released")
  ) {
    if (
      sourceDefinitionId === undefined ||
      !knownSourceTitle ||
      !effect.serverId ||
      effect.counterType !== "jar"
    )
      throw Error("chronicle_run_destination_lock_receipt_invalid");
    const server = semanticServerLabel(effect.serverId, translate);
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "important",
      visibility,
      title: translate(
        effect.reason === "run_destination_lock_placed"
          ? "effect.fortRunDestinationLocked"
          : "effect.fortRunDestinationReleased",
        { source: knownSourceTitle, server },
      ),
      chips: [],
      cardDefinitionId: sourceDefinitionId,
      cardTitle: knownSourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.run", { server }),
    };
  }
  if (visibility === "public" && kind === "prohibit_server_run") {
    if (
      sourceDefinitionId === undefined ||
      !knownSourceTitle ||
      !effect.serverId ||
      effect.reason !== "until_turn_end"
    )
      throw new Error("chronicle_server_run_prohibition_incomplete");
    const server = semanticServerLabel(effect.serverId, translate);
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "important",
      visibility,
      title: translate("effect.serverRunProhibitedUntilTurnEnd", {
        source: knownSourceTitle,
        server,
      }),
      chips: [],
      cardDefinitionId: sourceDefinitionId,
      cardTitle: knownSourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.run", { server }),
    };
  }
  if (visibility === "public" && kind === "required_install_run_pending") {
    if (!knownSourceTitle || sourceDefinitionId === undefined)
      throw Error("chronicle_required_install_run_source_missing");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: translate("event.requiredInstallRunPending", {
        subject,
        card: knownSourceTitle,
      }),
      chips: [],
      cardDefinitionId: sourceDefinitionId,
      cardTitle: knownSourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.card"),
    };
  }
  if (visibility === "public" && kind === "start_run") {
    const server = semanticServerLabel(
      stringValue(effect.serverLabel) ?? stringValue(effect.serverId),
      translate,
    );
    const payload = event.publicPayload;
    const baseAccessCount = numberValue(payload.baseAccessCount);
    const storedCount = numberValue(payload.serverCardsTotal);
    // When the server choice starts and immediately completes an unopposed
    // run, the run entry replaces the generic choice in the chronicle.
    const showAccessCount =
      payload.actionType === "resolve_choice" &&
      payload.runBecameSuccessful === true &&
      typeof effect.serverId === "string" &&
      payload.serverId === effect.serverId &&
      baseAccessCount !== undefined &&
      baseAccessCount > 1 &&
      storedCount !== undefined;
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: translate(
        effect.serverId && effect.serverId === runGroupServerId
          ? "event.groupedRunStarted" : "event.runStarted",
        { subject, server },
      ),
      ...(showAccessCount
        ? {
            description: translate("details.storedAccessCount", {
              amount: storedCount,
            }),
          }
        : {}),
      chips: [translate("effect.automatic")],
      cardDetailLines: [],
      groupLabel: translate("group.run", { server }),
    };
  }
  if (visibility === "public" && kind === "icebreaker_strength_change" &&
      effect.reason === "run_start_random_strength_bonus") {
    const roll = positiveIntegerValue(effect.dieRoll);
    if (!sourceDefinitionId || !knownSourceTitle || !roll || !positiveIntegerValue(amount) || !effect.serverId)
      throw Error("chronicle_run_strength_roll_missing");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run", importance: "important", visibility, actor: "runner",
      title: translate("details.runStrengthRoll", { source: sourceTitle, roll, strength: amount }),
      chips: [sourceTitle, translate("details.dieResult", { roll })],
      cardDefinitionId: sourceDefinitionId, cardTitle: sourceTitle, cardDetailLines: [],
      groupLabel: translate("group.run", { server: semanticServerLabel(effect.serverId, translate) }),
    };
  }
  if (visibility === "public" && kind === "icebreaker_strength_change") {
    const targetDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
    const targetTitle =
      publicCardTitle(targetDefinitionId, cardPresentationsById) ??
      stringValue(effect.cardTitle);
    if (
      !knownSourceTitle ||
      !targetTitle ||
      !Number.isSafeInteger(amount) ||
      !amount
    )
      throw new Error("chronicle_icebreaker_strength_change_incomplete");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: isSelfStrengthChange(effect)
        ? translate(
            amount > 0
              ? "effect.icebreakerSelfStrengthAdded"
              : "effect.icebreakerSelfStrengthEnded",
            { card: targetTitle, amount: Math.abs(amount) },
          )
        : translate(
            amount > 0
              ? "effect.icebreakerStrengthAdded"
              : "effect.icebreakerStrengthEnded",
            {
              source: sourceTitle,
              card: targetTitle,
              amount: Math.abs(amount),
            },
          ),
      chips: [],
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: sourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.card"),
    };
  }
  if (
    visibility === "public" &&
    ((runnerCounterStop && effect.endedRun !== true) ||
      (kind === "counter_change" &&
        effect.counterType === "rip" &&
        effect.reason !== "installed_breaker_counter_choice" &&
        effect.reason !== "installed_breaker_counter_result"))
  ) {
    const targetId = cardDefinitionIdValue(effect.cardDefinitionId);
    const target =
      publicCardTitle(targetId, cardPresentationsById) ??
      stringValue(effect.cardTitle);
    const removed = positiveIntegerValue(effect.removedCounterAmount);
    const noRipTargets = effect.reason === "rip_access_no_targets";
    const ripChoiceOpened = effect.reason === "rip_access_choice_opened";
    if (!runnerCounterStop && !noRipTargets && !ripChoiceOpened && !target)
      throw Error("chronicle_rip_target_unbound");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "normal",
      visibility,
      title: translate(
        runnerCounterStop
          ? "effect.ripConditionalNoStop"
          : noRipTargets
            ? "details.ripAccessNoTargets"
            : ripChoiceOpened
              ? "details.ripAccessChooseTarget"
              : removed
                ? "effect.ripMarkerRemoved"
                : "effect.ripMarkerAdded",
        {
          source: sourceTitle,
          card: target ?? sourceTitle,
          counter: counterTitle("rip", translate, amount),
          amount: ripChoiceOpened ? amount || 1 : amount,
          remaining: numberValue(effect.remainingCounters) ?? 0,
        },
      ),
      chips: [],
      cardDetailLines: [],
      groupLabel: translate("group.card"),
    };
  }
  if (kind === "counter_change" && effect.counterType === "shell" && effect.reason === "start_of_turn") {
    const cardDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
    const cardTitle = publicCardTitle(cardDefinitionId, cardPresentationsById) ?? stringValue(effect.cardTitle);
    if (!sourceDefinitionId || !knownSourceTitle || !cardDefinitionId || !cardTitle)
      throw Error("chronicle_delayed_install_effect_target_unbound");
    const title = delayedInstallCounterOutcomeTitle(translate, {
      source: knownSourceTitle, card: cardTitle,
      removed: effect.removedCounterAmount, remaining: effect.remainingCounters,
      opened: effect.delayedInstallChoiceOpened, installed: effect.delayedInstallInstalledTarget,
      removedFromGame: effect.delayedInstallRemovedFromGame, waived: effect.delayedInstallNormalCreditCostWaived,
      agendaPaid: effect.agendaPointCostPaid, agendaCost: effect.installAgendaPointCost,
    });
    return {
      id: `${event.eventId}:effect:${effect.effectId}`, category: "card", importance: "important", visibility,
      ...(actor ? { actor } : {}), title,
      chips: [sourceTitle, cardTitle], cardDefinitionId, cardTitle,
      cardDetailLines: [], groupLabel: translate("group.card"),
    };
  }
  const flatline =
    effect.reason === "runner_counter_run_start_damage" ||
    effect.reason === "first_runner_tag_damage"
      ? effect.flatline === true
      : publiclyRevealedDamage && event.publicPayload.flatline === true;
  const damageType = semanticDamageTypeLabel(
    stringValue(effect.damageType) ??
      stringValue(event.publicPayload.damageType),
    translate,
  );
  const runServer = semanticServerLabel(
    stringValue(event.publicPayload.serverLabel) ??
      stringValue(event.publicPayload.selectedServerLabel) ??
      stringValue(event.publicPayload.serverId) ??
      stringValue(event.publicPayload.selectedServerId),
    translate,
  );
  const hasCardTarget =
    kind === "rez_card" ||
    kind === "score_agenda" ||
    kind === "steal_agenda" ||
    kind === "trash_card" ||
    kind === "discard_cards";
  const targetDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
  const targetTitle =
    hasCardTarget && !effect.redactedKind
      ? (publicCardTitle(targetDefinitionId, cardPresentationsById) ??
        stringValue(effect.cardTitle))
      : undefined;
  const displayedDefinitionId = targetTitle ? targetDefinitionId : sourceDefinitionId;
  if (kind === "trash_card" && effect.reason === "region_limit") {
    const hidden = effect.redactedKind === "installed_card";
    if (!knownSourceTitle || !sourceDefinitionId || (!hidden && !targetTitle))
      throw Error("chronicle_region_replacement_unbound");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "card", visibility, importance: "important", ...(actor ? { actor } : {}),
      title: translate(hidden ? "details.hiddenRegionArchived" : "details.regionArchived", {
        source: knownSourceTitle, card: targetTitle ?? "",
      }),
      chips: [translate("details.regionChip"), knownSourceTitle],
      ...(displayedDefinitionId ? { cardDefinitionId: displayedDefinitionId } : {}),
      cardTitle: targetTitle ?? knownSourceTitle, cardDetailLines: [], groupLabel: translate("group.card"),
    };
  }
  const category: ChronicleCategory =
    endRunSubroutine ||
    payOrEndRun ||
    programTrashSubroutine ||
    runLockSubroutine
      ? "run"
      : kind === "gain_credits" ||
          kind === "take_hosted_credits" ||
          kind === "lose_credits"
        ? "economy"
        : kind === "damage" || kind === "add_tags" || kind === "remove_tags"
          ? "danger"
          : kind === "score_agenda" || kind === "steal_agenda"
            ? "agenda"
            : kind === "draw_cards" || kind === "trash_card" || kind === "discard_cards" || kind === "rez_card" ||
                kind === "trash_source" || kind === "counter_change" || kind === "purge_counters"
              ? "card"
              : "system";
  if (runLockSubroutine) {
    const actions = positiveIntegerValue(effect.amount);
    const label = subroutine();
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category,
      importance: "important",
      visibility,
      ...(actor ? { actor } : {}),
      title:
        actions !== undefined
          ? translate("effect.subroutineRunLock", {
              source: sourceTitle,
              subroutine: label,
              amount: actions,
            })
          : translate("effect.subroutineRunLockAmountMissing", {
              source: sourceTitle,
              subroutine: label,
            }),
      chips: [sourceTitle, label],
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: sourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.run", { server: runServer }),
    };
  }
  if (programTrashSubroutine) {
    const cardsTrashed = numberValue(effect.cardsTrashed);
    const targetDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
    const targetTitle =
      publicCardTitle(targetDefinitionId, cardPresentationsById) ??
      stringValue(effect.cardTitle);
    const subroutineLabel = subroutine();
    const key =
      cardsTrashed !== undefined && cardsTrashed > 0
        ? targetTitle
          ? "effect.subroutineProgramTrashed"
          : "effect.subroutineProgramTrashTargetMissing"
        : paidCredits > 0
          ? "effect.subroutineProgramTrashPaid"
          : cardsTrashed === 0
            ? "effect.subroutineNoProgramTrashed"
            : "effect.subroutineProgramTrashSelection";
    const targetTrashed = cardsTrashed !== undefined && cardsTrashed > 0;
    const displayedDefinitionId = targetTrashed
      ? targetDefinitionId
      : sourceDefinitionId;
    const displayedTitle = targetTrashed ? targetTitle : sourceTitle;
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category,
      importance: targetTrashed ? "important" : "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: translate(key, {
        source: sourceTitle,
        subroutine: subroutineLabel,
        card: targetTitle ?? "",
        subject,
        amount: paidCredits,
      }) + funding,
      chips: [sourceTitle, subroutineLabel],
      ...(displayedDefinitionId
        ? { cardDefinitionId: displayedDefinitionId }
        : {}),
      ...(displayedTitle ? { cardTitle: displayedTitle } : {}),
      cardDetailLines: [],
      groupLabel: translate("group.run", { server: runServer }),
    };
  }
  const basicDraw = kind === "draw_cards" && effect.reason === "basic_draw";
  let key = endRunSubroutine
      ? subroutineNumber !== undefined
        ? "effect.numberedEndRunSubroutine"
        : "effect.endRunSubroutine"
      : payOrEndRun
        ? paidCredits > 0
          ? "effect.runnerPaidToPassIce"
          : "effect.runnerDidNotPayToPassIce"
        : kind === "gain_credits"
          ? "effect.creditsGained"
          : kind === "take_hosted_credits"
            ? "effect.hostedCreditsTaken"
            : kind === "lose_credits"
              ? "effect.creditsLost"
              : kind === "draw_cards"
                ? basicDraw ? "event.cardsDrawn" : "effect.cardsDrawn"
                : kind === "trash_card"
                  ? "effect.cardTrashed"
                  : kind === "damage"
                    ? flatline
                      ? "effect.damageFlatline"
                      : "effect.damageTyped"
                    : kind === "add_tags"
                      ? "effect.tagsGained"
                      : kind === "remove_tags"
                        ? "effect.tagsRemoved"
                        : "effect.resolved";
  const payout = scorePayoutText(effect, translate);
  if (payout && (!knownSourceTitle || !sourceDefinitionId || !actor))
    throw Error("chronicle_score_payout_source_missing");
  if (kind === "discard_cards") {
    if (amount !== 1 || !actor || !targetTitle ||
        !publicCardTitle(sourceDefinitionId, cardPresentationsById) ||
        !publicCardTitle(targetDefinitionId, cardPresentationsById))
      throw Error("chronicle_named_discard_result_missing");
    key = "effect.namedCardDiscardedBySource";
  }
  if (kind === "trash_card" && targetTitle)
    key =
      knownSourceTitle && knownSourceTitle !== targetTitle
        ? "effect.namedCardTrashedBySource"
        : "event.cardTrashed";
  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category,
    importance: flatline
      ? "critical"
      : endRunSubroutine || (payOrEndRun && paidCredits === 0) ||
          (visibility === "public" && effect.reason === "successful_run_end_credit_resource")
        ? "important"
        : category === "danger"
          ? "important"
          : "normal",
    visibility,
    ...(actor ? { actor } : {}),
    title: payout
      ? translate("details.abilityWithOutcomes", { subject, source: sourceTitle, outcomes: payout })
      : translate(key, {
        subject,
        amount: payOrEndRun && paidCredits > 0 ? paidCredits : amount,
        ...(payOrEndRun && { subroutine: subroutine() }),
        count: amount,
        source:
          endRunSubroutine &&
          targetDefinitionId !== undefined &&
          targetDefinitionId !== sourceDefinitionId
            ? translate("details.subroutineExternalSource", {
                target: sourceTitle,
                source:
                  publicCardTitle(targetDefinitionId, cardPresentationsById) ??
                  stringValue(effect.cardTitle) ??
                  translate("card.unknown"),
              })
            : sourceTitle,
        card: targetTitle ?? "",
        damageType,
        number: subroutineNumber ?? 1,
      }) + funding +
      (endRunWithDelayedTrash
        ? ` ${translate("effect.sourceTrashScheduledAtTurnEnd", { source: sourceTitle })}`
        : ""),
    chips: [
      ...(actor ? [translate(`side.${actor}`)] : []),
      ...(endRunSubroutine
        ? [
            sourceTitle,
            subroutine(),
            translate("effect.runEndedChip"),
            ...(endRunWithDelayedTrash
              ? [translate("effect.trashAtTurnEndChip")]
              : []),
          ]
        : payOrEndRun
          ? [
              sourceTitle, subroutine(),
              ...(paidCredits > 0 ? [] : [translate("effect.notPaidChip")]),
            ]
          : [translate("effect.automatic")]),
      ...(kind === "gain_credits" && visibility === "public"
        ? [translate("effect.creditsAddedChip", { amount })] : []),
      ...(kind === "add_tags" && visibility === "public" && effect.runnerTagsAfter !== undefined
        ? [translate("effect.tagsCurrentChip", { amount: effect.runnerTagsAfter })] : []),
      ...(kind === "damage" ? [`${amount} ${damageType}`] : []),
      ...(flatline ? [translate("effect.flatline")] : []),
    ],
    ...(displayedDefinitionId ? { cardDefinitionId: displayedDefinitionId } : {}),
    ...(!basicDraw && { cardTitle: targetTitle ?? sourceTitle }),
    cardDetailLines: [],
    groupLabel:
      category === "run"
        ? translate("group.run", { server: runServer })
        : translate(`group.${category}`),
  };
}

export function semanticDamageTypeLabel(
  damageType: string | undefined,
  translate: ChronicleTranslate,
): string {
  if (damageType === "net" || damageType === "meat" || damageType === "core")
    return translate(`damageType.${damageType}`);
  return translate("damageType.unknown");
}
