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
import { semanticChronicleSubject } from "./wording";
import {
  chronicleEffectVisibility,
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
): ChronicleItem {
  const actor = sideValue(effect.side);
  const amount = numberValue(effect.amount) ?? 0;
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  const knownSourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    stringValue(effect.sourceTitle);
  const sourceTitle = knownSourceTitle ?? translate("card.unknown");
  const isAi = Boolean(
    stringValue(event.publicPayload.aiExplanation) ||
    stringValue(event.publicPayload.aiReasonCode),
  );
  const subject = semanticChronicleSubject(actor, side, isAi, translate);
  const kind = stringValue(effect.kind) ?? "effect";
  const subroutineType = stringValue(effect.subroutineType);
  const subroutineIndex = numberValue(effect.subroutineIndex);
  const subroutineNumber =
    subroutineIndex !== undefined ? subroutineIndex + 1 : undefined;
  const endRunWithDelayedTrash =
    kind === "resolve_subroutine" &&
    subroutineType === "end_the_run_and_trash_source_at_end_of_turn";
  const runnerCounterStop =
    kind === "resolve_subroutine" &&
    subroutineType === "end_the_run_if_runner_icebreaker_counter";
  const endRunSubroutine =
    kind === "resolve_subroutine" &&
    (subroutineType === "end_the_run" ||
      endRunWithDelayedTrash ||
      (runnerCounterStop && effect.endedRun === true));
  const payOrEndRun =
    kind === "resolve_subroutine" &&
    subroutineType === "end_the_run_unless_runner_pays";
  const programTrashSubroutine =
    kind === "resolve_subroutine" &&
    (subroutineType === "trash_installed_program" ||
      subroutineType === "trash_installed_program_unless_runner_pays");
  const runLockSubroutine =
    kind === "resolve_subroutine" &&
    subroutineType === "set_runner_run_lock_actions";
  const paidCredits = numberValue(effect.paidCredits) ?? 0;
  const sourcePubliclyNamedByAccess =
    stringValue(event.publicPayload.actionType) === "access_card" &&
    sourceDefinitionId !== undefined &&
    sourceDefinitionId ===
      cardDefinitionIdValue(event.publicPayload.cardDefinitionId) &&
    stringValue(event.publicPayload.title) !== undefined;
  const sourceExplicitlyRevealed =
    event.publicPayload.publicRevealKind === "reveal" &&
    sourceDefinitionId !== undefined &&
    [
      cardDefinitionIdValue(event.publicPayload.publicRevealDefinitionId),
      cardDefinitionIdValue(event.publicPayload.cardDefinitionId),
      cardDefinitionIdValue(event.publicPayload.ambushDefinitionId),
    ].includes(sourceDefinitionId);
  const publiclyRevealedDamage =
    kind === "damage" &&
    event.publicPayload.damageResolved === true &&
    (sourceExplicitlyRevealed || sourcePubliclyNamedByAccess);
  const publiclyRevealedAccessTags =
    kind === "add_tags" &&
    effect.reason === "access_effect" &&
    numberValue(event.publicPayload.tagsAdded) !== undefined &&
    (sourceExplicitlyRevealed || sourcePubliclyNamedByAccess);
  const visibility =
    publiclyRevealedDamage || publiclyRevealedAccessTags
      ? "public"
      : chronicleEffectVisibility(effect, side);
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
  const removedShellCounters = positiveIntegerValue(
    effect.removedCounterAmount,
  );
  if (
    visibility !== "redacted" &&
    kind === "counter_change" &&
    effect.counterType === "shell" &&
    removedShellCounters !== undefined
  ) {
    const cardDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
    const cardTitle =
      publicCardTitle(cardDefinitionId, cardPresentationsById) ??
      stringValue(effect.cardTitle) ??
      translate("card.unknown");
    const remainingCounters = numberValue(effect.remainingCounters);
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "card",
      importance: "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: translate("effect.shellCountersRemoved", {
        source: sourceTitle,
        amount: removedShellCounters,
        card: cardTitle,
      }),
      chips: [
        sourceTitle,
        ...(remainingCounters !== undefined
          ? [
              translate("effect.shellCountersRemaining", {
                amount: remainingCounters,
              }),
            ]
          : []),
      ],
      ...(cardDefinitionId ? { cardDefinitionId } : {}),
      cardTitle,
      cardDetailLines: [],
      groupLabel: translate("group.card"),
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
    kind === "trash_card";
  const targetDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
  const targetTitle =
    hasCardTarget && visibility !== "redacted"
      ? (publicCardTitle(targetDefinitionId, cardPresentationsById) ??
        stringValue(effect.cardTitle))
      : undefined;
  const displayedDefinitionId = targetTitle
    ? targetDefinitionId
    : sourceDefinitionId;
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
            : kind === "draw_cards" ||
                kind === "trash_card" ||
                kind === "rez_card"
              ? "card"
              : "system";
  if (runLockSubroutine && visibility !== "redacted") {
    const actions = positiveIntegerValue(effect.amount);
    const subroutine =
      subroutineNumber !== undefined
        ? translate("effect.numberedSubroutineChip", {
            number: subroutineNumber,
          })
        : translate("effect.subroutineChip");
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
              subroutine,
              amount: actions,
            })
          : translate("effect.subroutineRunLockAmountMissing", {
              source: sourceTitle,
              subroutine,
            }),
      chips: [sourceTitle, subroutine],
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: sourceTitle,
      cardDetailLines: [],
      groupLabel: translate("group.run", { server: runServer }),
    };
  }
  if (programTrashSubroutine && visibility !== "redacted") {
    const cardsTrashed = numberValue(effect.cardsTrashed);
    const targetDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
    const targetTitle =
      publicCardTitle(targetDefinitionId, cardPresentationsById) ??
      stringValue(effect.cardTitle);
    const subroutineLabel =
      subroutineNumber !== undefined
        ? translate("effect.numberedSubroutineChip", {
            number: subroutineNumber,
          })
        : translate("effect.subroutineChip");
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
      }),
      chips: [sourceTitle, subroutineLabel],
      ...(displayedDefinitionId
        ? { cardDefinitionId: displayedDefinitionId }
        : {}),
      ...(displayedTitle ? { cardTitle: displayedTitle } : {}),
      cardDetailLines: [],
      groupLabel: translate("group.run", { server: runServer }),
    };
  }
  let key =
    visibility === "redacted"
      ? "effect.redacted"
      : endRunSubroutine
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
                  ? "effect.cardsDrawn"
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
      : endRunSubroutine || (payOrEndRun && paidCredits === 0)
        ? "important"
        : category === "danger"
          ? "important"
          : "normal",
    visibility,
    ...(actor ? { actor } : {}),
    title:
      translate(key, {
        subject,
        amount: payOrEndRun ? paidCredits : amount,
        count: amount,
        source:
          endRunSubroutine &&
          visibility !== "redacted" &&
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
      }) +
      (endRunWithDelayedTrash && visibility !== "redacted"
        ? ` ${translate("effect.sourceTrashScheduledAtTurnEnd", { source: sourceTitle })}`
        : ""),
    chips: [
      ...(actor ? [translate(`side.${actor}`)] : []),
      ...(endRunSubroutine && visibility !== "redacted"
        ? [
            sourceTitle,
            subroutineNumber !== undefined
              ? translate("effect.numberedSubroutineChip", {
                  number: subroutineNumber,
                })
              : translate("effect.subroutineChip"),
            translate("effect.runEndedChip"),
            ...(endRunWithDelayedTrash
              ? [translate("effect.trashAtTurnEndChip")]
              : []),
          ]
        : payOrEndRun
          ? [
              sourceTitle,
              paidCredits > 0
                ? translate("effect.creditsPaidChip", { amount: paidCredits })
                : translate("effect.notPaidChip"),
            ]
          : [translate("effect.automatic")]),
      ...(kind === "damage" ? [`${amount} ${damageType}`] : []),
      ...(flatline ? [translate("effect.flatline")] : []),
    ],
    ...(visibility !== "redacted" && displayedDefinitionId
      ? { cardDefinitionId: displayedDefinitionId }
      : {}),
    ...(visibility !== "redacted"
      ? { cardTitle: targetTitle ?? sourceTitle }
      : {}),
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
