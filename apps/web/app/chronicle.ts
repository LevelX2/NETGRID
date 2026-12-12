import { isAdvancementPlacementEffect } from "./chronicle-advancement-placement";
import { corpDrawPublicProgress } from "./chronicle-corp-draw";
import { traceLinkPaymentChronicle } from "./trace-link-payment-chronicle";
import {
  hasAccessInstalledTrashResult,
  isAccessInstalledTrashPayload,
} from "./chronicle-access-trash";
import {
  cardDefinitionIdValue,
  cardDefinitionIdsFromCsv,
} from "./card-definition-id";
import {
  isCardDefinitionId,
  isPublicResolvedGameEffectId,
  isRemoteServerId,
  type CardDefinitionId,
  type MatchEventId,
  type PublicGameEvent,
  type PublicResolvedGameEffect,
  type Side,
} from "@netgrid/shared";
import {
  publicCardPresentation,
  publicCardTitle,
  type PublicCardPresentationsById,
} from "./public-card-presentation";
import {
  isDataFortReclamationInstallPayload,
  isDataFortReclamationRezPayload,
  isExposeOutermostIceEachDataFortPayload,
  isExposeServerCardPayload,
  isRunCreditLossReplacementPayload,
  isSecurityPurgePayload,
  payloadAbilityId,
  payloadRandomRoll,
} from "./action-payload";
import { lowercaseInitial } from "../i18n/format";
import { maintenancePaymentChronicle } from "./maintenance-payment-chronicle";
import { chronicleTurnNarration } from "./chronicle-narration";
import { turnStartOrderChronicleItem } from "./chronicle-turn-start-order";
import { chronicleRandomBreakOutcome } from "./chronicle-random-break";
import { chronicleChoiceProgressProjection } from "./chronicle-choice-progress";
import { chronicleServerLabel as semanticServerLabel } from "./chronicle-public-location";
import {
  chronicleEventDetail,
  chronicleEffectDetail,
  chronicleEventSupplement,
  chronicleCounterMutationResult,
} from "./chronicle-detail-presentation";

export type ChronicleCategory =
  | "turn"
  | "economy"
  | "card"
  | "run"
  | "agenda"
  | "danger"
  | "system"
  | "hidden";
export type ChronicleImportance = "normal" | "important" | "critical";
export type ChronicleVisibility = "public" | "side" | "redacted" | "system";
export type ChronicleIcon = "discard";

export type ChronicleContext = {
  side: Side;
  translate?: ChronicleTranslate;
  cardPresentationsById?: PublicCardPresentationsById;
  cardTitle?: string | null;
  cardText?: string | null;
  cardType?: string | null;
  cardDetailLines?: string[];
  agendaPoints?: number | null;
  turnNumber?: number | null;
  turnSide?: Side | null;
  omitTurnActorPrefix?: boolean;
  runServerLabel?: string | null;
  actionUse?: ChronicleActionUse | null;
  accessContext?: ChronicleAccessContext | null;
};

export type ChronicleAccessContext = {
  number: number;
  total: number;
  serverLabel?: string;
};

export type ChronicleAccessOutcomePlan = {
  suppressedAccessEventIds: ReadonlySet<MatchEventId>;
  accessContextByOutcomeEventId: Record<MatchEventId, ChronicleAccessContext>;
};

export type ChronicleTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export type ChronicleItem = {
  id: string;
  category: ChronicleCategory;
  importance: ChronicleImportance;
  visibility: ChronicleVisibility;
  icon?: ChronicleIcon;
  actor?: Side;
  actionUse?: ChronicleActionUse;
  title: string;
  description?: string;
  chips: string[];
  cardDefinitionId?: CardDefinitionId;
  cardTitle?: string;
  cardText?: string;
  cardDetailLines: string[];
  groupLabel: string;
};

export type ChronicleActionUse = {
  label: string;
  title: string;
  clicks: number;
  start: number;
  end: number;
};

export type ChronicleEventProjectionPlan = {
  suppressedEventIds: ReadonlySet<MatchEventId>;
  actionUseByEventId: Record<MatchEventId, ChronicleActionUse>;
  eventOverridesById: Record<MatchEventId, PublicGameEvent>;
};

export const CHRONICLE_CATEGORY_LABELS: Record<ChronicleCategory, string> = {
  turn: "Zug",
  economy: "Economy",
  card: "Karte",
  run: "Run",
  agenda: "Agenda",
  danger: "Gefahr",
  system: "System",
  hidden: "Verdeckt",
};

const BRAINDANCE_CAMPAIGN_ID = 523;
const SHELL_TRADERS_ID = 388;
const SKIVVISS_ID = 276;
const QUEST_FOR_CATTEKIN_ID = 384;
const VACUUM_LINK_ID = 487;
const INSIDE_JOB_ID = 306;
const SOCIAL_ENGINEERING_ID = 323;
const BALL_AND_CHAIN_ID = 434;
const VIRAL_15_ID = 488;
const PLAYFUL_AI_ID = 316;
const GYPSY_SCHEDULE_ANALYZER_ID = 42;
const EMPTY_EVENT_ID_SET: ReadonlySet<MatchEventId> = new Set();

export function chronicleAccessOutcomePlan(
  events: PublicGameEvent[],
): ChronicleAccessOutcomePlan {
  const suppressedAccessEventIds = new Set<MatchEventId>();
  const accessContextByOutcomeEventId: Record<
    MatchEventId,
    ChronicleAccessContext
  > = {};
  let pendingAccess: PublicGameEvent | undefined;

  for (const event of events) {
    const payload = event.publicPayload ?? {};
    const actionType = stringValue(payload.actionType) ?? event.type;
    if (actionType === "access_card") {
      pendingAccess = event;
      continue;
    }
    if (actionType === "decline_trash") {
      pendingAccess = undefined;
      continue;
    }
    if (actionType !== "steal_agenda" && actionType !== "trash_accessed_card")
      continue;
    if (!pendingAccess || !accessOutcomeMatches(pendingAccess, event)) continue;

    const accessPayload = pendingAccess.publicPayload ?? {};
    const accessIndex = numberValue(accessPayload.accessIndex);
    const effectiveAccessCount = positiveIntegerValue(
      accessPayload.effectiveAccessCount,
    );
    const number =
      accessIndex !== undefined && accessIndex >= 0
        ? Math.floor(accessIndex) + 1
        : 1;
    const serverLabel = stringValue(accessPayload.serverLabel);
    accessContextByOutcomeEventId[event.eventId] = {
      number,
      total: Math.max(number, effectiveAccessCount ?? number),
      ...(serverLabel ? { serverLabel } : {}),
    };
    if (!hasAccessInstalledTrashResult(accessPayload))
      suppressedAccessEventIds.add(pendingAccess.eventId);
    pendingAccess = undefined;
  }

  return { suppressedAccessEventIds, accessContextByOutcomeEventId };
}

function accessOutcomeMatches(
  accessEvent: PublicGameEvent,
  outcomeEvent: PublicGameEvent,
): boolean {
  const access = accessEvent.publicPayload ?? {};
  const outcome = outcomeEvent.publicPayload ?? {};
  const accessBreachId = stringValue(access.breachId);
  const outcomeBreachId = stringValue(outcome.breachId);
  if (
    accessBreachId !== undefined &&
    outcomeBreachId !== undefined &&
    accessBreachId !== outcomeBreachId
  )
    return false;
  const accessIndex = numberValue(access.accessIndex);
  const outcomeIndex = numberValue(outcome.accessIndex);
  if (
    accessIndex !== undefined &&
    outcomeIndex !== undefined &&
    accessIndex !== outcomeIndex
  )
    return false;
  const accessCardDefinitionId = cardDefinitionIdValue(access.cardDefinitionId);
  const outcomeCardDefinitionId = cardDefinitionIdValue(
    outcome.cardDefinitionId,
  );
  return !(
    accessCardDefinitionId !== undefined &&
    outcomeCardDefinitionId !== undefined &&
    accessCardDefinitionId !== outcomeCardDefinitionId
  );
}

export function isISpySuccessfulRunFollowupPayload(
  payload: Record<string, unknown>,
): boolean {
  return payload.runnerUtilityAbility === "i_spy_put_spy_counter";
}

type EffectSummary = {
  category?: ChronicleCategory;
  suffix?: string;
  sentence?: string;
  chips: string[];
  sourceTitle?: string;
};

function semanticChronicleCategory(actionType: string): ChronicleCategory {
  if (
    ["mandatory_draw", "end_turn", "forgo_action", "gain_actions"].includes(
      actionType,
    )
  )
    return "turn";
  if (
    [
      "gain_credit",
      "gain_credits",
      "corp_gain_credit",
      "lose_credits",
      "runner_lose_credits",
      "take_hosted_credits",
      "add_hosted_credits",
    ].includes(actionType)
  )
    return "economy";
  if (
    actionType.includes("run") ||
    [
      "rez_ice",
      "decline_rez",
      "pump_breaker",
      "break_subroutine",
      "resolve_subroutine",
      "jack_out",
      "access_card",
      "decline_trash",
    ].includes(actionType)
  )
    return "run";
  if (["score_agenda", "steal_agenda"].includes(actionType)) return "agenda";
  if (
    [
      "damage",
      "add_tags",
      "give_runner_tag",
      "remove_tag",
      "remove_tags",
      "bad_publicity",
      "time_expired",
    ].includes(actionType)
  )
    return "danger";
  if (actionType === "game_created") return "system";
  return "card";
}

function semanticChronicleTitleKey(actionType: string): string {
  if (actionType === "game_created") return "event.gameCreated";
  if (actionType === "time_expired") return "event.timeExpired";
  if (["mandatory_draw", "draw_card", "draw_cards"].includes(actionType))
    return "event.cardsDrawn";
  if (["gain_credit", "gain_credits", "corp_gain_credit"].includes(actionType))
    return "event.creditsGained";
  if (["lose_credits", "runner_lose_credits"].includes(actionType))
    return "event.creditsLost";
  if (actionType === "install_card") return "event.cardInstalled";
  if (["play_event", "play_operation"].includes(actionType))
    return "event.cardPlayed";
  if (["rez_card", "rez_ice"].includes(actionType)) return "event.cardRezzed";
  if (actionType === "advance_card") return "event.cardAdvanced";
  if (actionType === "repair_card") return "event.cardMaintained";
  if (actionType === "score_agenda") return "event.agendaScored";
  if (actionType === "steal_agenda") return "event.agendaStolen";
  if (actionType === "start_run") return "event.runStarted";
  if (actionType === "continue_run") return "event.runContinued";
  if (actionType === "jack_out") return "event.runJackedOut";
  if (actionType.includes("end_the_run")) return "event.runEnded";
  if (actionType === "access_card") return "event.cardAccessed";
  if (
    [
      "trash_card",
      "trash_accessed_card",
      "trash_resource",
      "trash_source",
      "trash_source_when_empty",
      "trash_installed_program",
    ].includes(actionType)
  )
    return "event.cardTrashed";
  if (actionType === "damage") return "event.damage";
  if (["add_tags", "give_runner_tag"].includes(actionType))
    return "event.tagsGained";
  if (["remove_tag", "remove_tags"].includes(actionType))
    return "event.tagsRemoved";
  if (actionType === "bad_publicity") return "event.badPublicity";
  if (actionType === "initiate_trace") return "event.traceStarted";
  if (actionType === "resolve_choice") return "event.choiceResolved";
  if (actionType === "break_subroutine") return "event.subroutineBroken";
  if (actionType === "resolve_subroutine") return "event.subroutineResolved";
  if (actionType === "pump_breaker") return "event.breakerPumped";
  if (
    [
      "purge_counters",
      "purge_virus_counters",
      "purge_runner_virus_counters",
    ].includes(actionType)
  )
    return "event.countersPurged";
  if (["trigger_ability", "activated_card_ability"].includes(actionType))
    return "event.abilityUsed";
  if (actionType === "end_turn") return "event.turnEnded";
  if (actionType === "forgo_action") return "event.actionForgone";
  return "event.actionResolved";
}

function semanticChronicleSubject(
  actor: Side | undefined,
  viewerSide: Side,
  isAi: boolean,
  translate: ChronicleTranslate,
): string {
  if (!actor) return translate("actor.game");
  if (actor === viewerSide) return translate("actor.you");
  if (actor === "corp") return translate(isAi ? "actor.corpAi" : "actor.corp");
  return translate(isAi ? "actor.runnerAi" : "actor.runner");
}

function actionUseFromPayload(
  payload: Record<string, unknown>,
  translate?: ChronicleTranslate,
): ChronicleActionUse | undefined {
  const clicks = positiveIntegerValue(payload.actionCostClicks);
  const start = positiveIntegerValue(payload.turnActionOrdinalStart);
  const end = positiveIntegerValue(payload.turnActionOrdinalEnd) ?? start;
  if (!clicks || !start || !end) return undefined;
  return formatActionUse(clicks, start, end, translate);
}

function formatActionUse(
  clicks: number,
  start: number,
  end: number,
  translate?: ChronicleTranslate,
): ChronicleActionUse {
  return {
    label: start === end ? String(start) : `${start}-${end}`,
    title:
      start === end
        ? (translate?.("actionUse.single", { start }) ??
          `${start}. Aktion in diesem Zug`)
        : (translate?.("actionUse.range", { start, end }) ??
          `Aktionen ${start} bis ${end} in diesem Zug`),
    clicks,
    start,
    end,
  };
}

function semanticTraceChoicePresentation(
  payload: Record<string, unknown>,
  side: Side,
  actor: Side | undefined,
  isAi: boolean,
  translate: ChronicleTranslate,
): { title: string; description?: string; chips: string[] } | undefined {
  if (
    (payload.traceRulesProfile === "classic_blind" ||
      payload.traceRulesProfile === "classic_blind_corp_ties") &&
    payload.traceBidsRevealed === false
  ) {
    const subject = semanticChronicleSubject(actor, side, isAi, translate);
    return {
      title: translate(
        actor === side ? "trace.blindBidYou" : "trace.blindBidOther",
        { subject },
      ),
      chips: [translate("trace.label"), translate("trace.blindBidChip")],
    };
  }
  if (payload.traceStep === "corp_bid") {
    const corpBid = numberValue(payload.corpBid) ?? 0;
    const traceValue = numberValue(payload.traceValue);
    const runnerLink = numberValue(payload.runnerLink);
    const subject = semanticChronicleSubject(actor, side, isAi, translate);
    return {
      title: translate(actor === side ? "trace.bidYou" : "trace.bidOther", {
        subject,
        amount: corpBid,
      }),
      ...(traceValue !== undefined
        ? {
            description: translate(
              runnerLink !== undefined
                ? "trace.bidStatusWithLink"
                : "trace.bidStatus",
              {
                traceValue,
                ...(runnerLink !== undefined ? { runnerLink } : {}),
              },
            ),
          }
        : {}),
      chips: [
        translate("trace.label"),
        translate("trace.corpBidChip", { amount: corpBid }),
        ...(traceValue !== undefined
          ? [translate("trace.valueChip", { value: traceValue })]
          : []),
        ...(runnerLink !== undefined
          ? [translate("trace.linkChip", { value: runnerLink })]
          : []),
      ],
    };
  }

  if (
    (payload.traceStep !== "runner_bid" &&
      payload.traceStep !== "post_bid_link") ||
    typeof payload.traceSuccessful !== "boolean"
  )
    return undefined;
  const corpBid = numberValue(payload.corpBid) ?? 0;
  const runnerBid = numberValue(payload.runnerBid) ?? 0;
  const traceValue = numberValue(payload.traceValue);
  const runnerStrength = numberValue(payload.runnerStrength);
  const tagsAdded = tagGainAmountFromPublicPayload(payload);
  const successful = payload.traceSuccessful === true;
  const runEnded =
    payload.runnerRunEnded === true || payload.fangRunEnded === true;
  const runLockCreditCost = numberValue(payload.runnerRunLockCreditCost);
  const corpLabel =
    side === "corp" ? translate("actor.you") : translate("side.corp");
  const runnerLabel =
    side === "runner" ? translate("actor.you") : translate("side.runner");
  const outcome = translate(
    successful ? "trace.successful" : "trace.unsuccessful",
  );
  const tagOutcome =
    tagsAdded > 0
      ? translate(side === "runner" ? "trace.tagsYou" : "trace.tagsRunner", {
          amount: tagsAdded,
        })
      : undefined;
  const bidDescription = translate("trace.payments", {
    corp: corpLabel,
    corpBid,
    runner: runnerLabel,
    runnerBid,
  });
  return {
    title: translate(tagOutcome ? "trace.resolvedWithTags" : "trace.resolved", {
      traceValue: traceValue ?? translate("trace.strengthUnknown"),
      runnerStrength: runnerStrength ?? translate("trace.strengthUnknown"),
      outcome,
      ...(tagOutcome ? { tagOutcome } : {}),
    }),
    ...(traceValue !== undefined && runnerStrength !== undefined
      ? {
          description: `${bidDescription} ${translate(
            runEnded && runLockCreditCost !== undefined
              ? "trace.resolvedStatusWithRunLock"
              : runEnded
                ? "trace.resolvedStatusRunEnded"
                : "trace.resolvedStatus",
            {
              traceValue,
              runnerStrength,
              ...(runLockCreditCost !== undefined ? { runLockCreditCost } : {}),
            },
          )}`,
        }
      : { description: bidDescription }),
    chips: [
      translate("trace.label"),
      translate("trace.corpBidChip", { amount: corpBid }),
      translate("trace.runnerBidChip", { amount: runnerBid }),
      ...(traceValue !== undefined && runnerStrength !== undefined
        ? [
            translate("trace.resultChip", {
              traceValue,
              runnerStrength,
            }),
          ]
        : []),
      outcome,
      ...(tagsAdded > 0
        ? [translate("effect.tagsAddedChip", { amount: tagsAdded })]
        : []),
      ...(runEnded ? [translate("trace.runEndedChip")] : []),
      ...(runEnded && runLockCreditCost !== undefined
        ? [translate("trace.runLockChip", { amount: runLockCreditCost })]
        : []),
    ],
  };
}

function semanticSocialEngineeringChoicePresentation(
  payload: Record<string, unknown>,
  subject: string,
  server: string,
  translate: ChronicleTranslate,
): Pick<
  ChronicleItem,
  "title" | "description" | "chips" | "category" | "visibility"
> {
  const card = "Social Engineering";
  const base = {
    chips: [card],
    category: "card" as const,
    visibility: "public" as const,
  };
  if (payloadBooleanValue(payload, "autoPassChosenIce") === true) {
    const position = payloadNumberValue(payload, "chosenIcePosition");
    if (position !== undefined && Number.isInteger(position) && position >= 0) {
      return {
        ...base,
        category: "run",
        title: translate("socialEngineering.targetChosen", {
          subject,
          server,
          number: position + 1,
        }),
        description: translate("socialEngineering.rezOpportunity"),
      };
    }
    return { ...base, title: translate("socialEngineering.resultMissing") };
  }
  const correct = payloadBooleanValue(
    payload,
    "secretSpendGuessRunGuessCorrect",
  );
  if (correct !== undefined) {
    const hidden = payloadNumberValue(payload, "secretHiddenAmountRevealed");
    const guess = payloadNumberValue(payload, "secretGuessAmount");
    if (hidden === undefined || guess === undefined) {
      return { ...base, title: translate("socialEngineering.resultMissing") };
    }
    const outcome = translate(
      correct ? "socialEngineering.correct" : "socialEngineering.incorrect",
    );
    return {
      ...base,
      title: translate("socialEngineering.result", { hidden, guess, outcome }),
      description: correct
        ? translate("socialEngineering.creditsLost", { amount: hidden })
        : translate(
            payloadBooleanValue(payload, "secretSpendGuessRunNoIceTarget") ===
              true
              ? "socialEngineering.noIceTarget"
              : "socialEngineering.chooseTarget",
          ),
      chips: [card, outcome],
    };
  }
  return {
    ...base,
    visibility: "redacted",
    title: translate("socialEngineering.hiddenChoice", { subject }),
    description: translate("socialEngineering.hiddenUntilGuess"),
  };
}

function formatSemanticChronicleEvent(
  event: PublicGameEvent,
  side: Side,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): ChronicleItem {
  const translate = context.translate;
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const abilityId = payloadAbilityId(payload);
  const actor = sideValue(payload.actor);
  const optionalBonusRunDeclined =
    actionType === "trigger_ability" &&
    abilityId === "decline_optional_bonus_run";
  const socialEngineeringChoice =
    actionType === "resolve_choice" &&
    cardDefinitionIdValue(payload.sourceDefinitionId) === SOCIAL_ENGINEERING_ID;
  const publicStackToGripReveal =
    actionType === "resolve_choice" &&
    stringValue(payload.hiddenZoneAction) === "p3_37_search_stack_to_grip" &&
    stringValue(payload.publicRevealKind) === "reveal" &&
    cardDefinitionIdValue(payload.publicRevealDefinitionId) !== undefined;
  const temporaryEncounterChosen =
    actionType === "resolve_choice" &&
    payload.hiddenZoneAction === "successful_run_temporary_encounter";
  const temporaryEncounterDeclined =
    actionType === "resolve_choice" &&
    payload.hiddenZoneAction === "successful_run_intervention_declined";
  const publicStackRevealDefinitionId = publicStackToGripReveal
    ? cardDefinitionIdValue(payload.publicRevealDefinitionId)
    : undefined;
  const publicAccessRevealDefinitionId =
    actionType === "access_card" && payload.publicRevealKind === "reveal"
      ? cardDefinitionIdValue(payload.publicRevealDefinitionId)
      : undefined;
  const hostedCreditsTaken = numberValue(payload.hostedCreditsTaken);
  const hostedCreditsAdded = positiveIntegerValue(payload.hostedCreditsAdded);
  const hostedCreditAbility =
    actionType === "trigger_ability" || actionType === "activated_card_ability";
  let category =
    actionType === "play_event" && payload.runnerEventRun === true
      ? "run"
      : semanticChronicleCategory(actionType);
  const isAi = Boolean(
    stringValue(payload.aiExplanation) || stringValue(payload.aiReasonCode),
  );
  const subject = semanticChronicleSubject(actor, side, isAi, translate);
  const amount =
    numberValue(payload.gainedCredits) ??
    numberValue(payload.gainCreditsAmount) ??
    numberValue(payload.amount) ??
    numberValue(payload.count) ??
    numberValue(payload.discardCount) ??
    1;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const cardDefinitionId =
    publicStackRevealDefinitionId ??
    publicAccessRevealDefinitionId ??
    cardDefinitionIdValue(payload.cardDefinitionId) ??
    sourceDefinitionId ??
    cardDefinitionIdValue(payload.targetCardDefinitionId);
  const mergedEffects = resolvedEffectsFromPayload(
    payload.resolvedEffects,
  ).filter((effect) => shouldMergeCardResolverEffect(event, effect));
  const resolverTitle =
    cardDefinitionId === undefined
      ? undefined
      : mergedEffects.find(
          (effect) =>
            effect.sourceDefinitionId === cardDefinitionId &&
            effect.sourceTitle,
        )?.sourceTitle;
  const cardTitle =
    (socialEngineeringChoice ? "Social Engineering" : undefined) ??
    context.cardTitle ??
    publicCardTitle(cardDefinitionId, context.cardPresentationsById) ??
    stringValue(payload.title) ??
    (cardDefinitionId === sourceDefinitionId
      ? stringValue(payload.sourceTitle)
      : undefined) ??
    resolverTitle ??
    translate("card.unknown");
  const server = semanticServerLabel(
    stringValue(payload.serverLabel) ??
      context.accessContext?.serverLabel ??
      stringValue(payload.selectedServerLabel) ??
      stringValue(payload.serverId) ??
      context.runServerLabel ??
      undefined,
    translate,
  );
  let titleKey = semanticChronicleTitleKey(actionType);
  let titleSubject = subject;
  let titleCount = amount;
  let icon: ChronicleIcon | undefined;
  let explicitTitle: string | undefined;
  let description: string | undefined;
  let detailChips: string[] = [];
  const payloadAccessIndex = numberValue(payload.accessIndex);
  const payloadAccessNumber =
    payloadAccessIndex !== undefined && payloadAccessIndex >= 0
      ? Math.floor(payloadAccessIndex) + 1
      : undefined;
  const accessNumber = context.accessContext?.number ?? payloadAccessNumber;
  const accessTotal =
    context.accessContext?.total ??
    positiveIntegerValue(payload.effectiveAccessCount);
  const numberedAccess =
    accessNumber !== undefined && accessTotal !== undefined && accessTotal > 1;
  const accessPosition = numberedAccess
    ? `${translate("access.cardPosition", {
        number: accessNumber,
        total: Math.max(accessNumber, accessTotal),
      })}: `
    : "";
  const socialEngineeringPresentation = socialEngineeringChoice
    ? semanticSocialEngineeringChoicePresentation(
        payload,
        subject,
        server,
        translate,
      )
    : undefined;
  if (socialEngineeringPresentation) {
    explicitTitle = socialEngineeringPresentation.title;
    description = socialEngineeringPresentation.description;
    detailChips = socialEngineeringPresentation.chips;
    category = socialEngineeringPresentation.category;
  } else if (temporaryEncounterChosen || temporaryEncounterDeclined) {
    const source =
      publicCardTitle(
        cardDefinitionIdValue(payload.sourceDefinitionId),
        context.cardPresentationsById,
      ) ??
      stringValue(payload.fortWindowSourceTitle) ??
      translate("card.unknown");
    if (temporaryEncounterChosen) {
      const ice =
        publicCardTitle(
          cardDefinitionIdValue(payload.publicRevealDefinitionId),
          context.cardPresentationsById,
        ) ?? translate("card.unknown");
      explicitTitle = translate("event.temporaryEncounterChosen", {
        subject,
        source,
        ice,
      });
      description = translate("event.temporaryEncounterDescription", { ice });
      detailChips = [source, ice];
    } else {
      explicitTitle = translate("event.temporaryEncounterDeclined", {
        subject,
        source,
      });
      detailChips = [source];
    }
    category = "run";
  } else if (publicStackToGripReveal) {
    const sourceDefinitionId = cardDefinitionIdValue(
      payload.sourceDefinitionId,
    );
    const sourceTitle =
      publicCardTitle(sourceDefinitionId, context.cardPresentationsById) ??
      stringValue(payload.sourceTitle) ??
      translate("card.unknown");
    explicitTitle = translate(
      actor === side
        ? "event.stackProgramRevealedYou"
        : "event.stackProgramRevealedOther",
      { subject, source: sourceTitle, program: cardTitle },
    );
    detailChips = [sourceTitle, cardTitle];
    category = "card";
  } else if (hostedCreditAbility && hostedCreditsTaken !== undefined) {
    explicitTitle = translate(
      payload.hostedCreditsAfter === 0
        ? "effect.allHostedCreditsTaken"
        : "effect.hostedCreditsTaken",
      { subject, amount: hostedCreditsTaken, source: cardTitle },
    );
    detailChips = [cardTitle, `+${hostedCreditsTaken}`];
    category = "economy";
  } else if (hostedCreditAbility && hostedCreditsAdded !== undefined) {
    explicitTitle = translate("effect.hostedCreditsAdded", {
      subject,
      amount: hostedCreditsAdded,
      source: cardTitle,
    });
    detailChips = [cardTitle];
    category = "economy";
  } else if (
    context.accessContext &&
    (actionType === "steal_agenda" || actionType === "trash_accessed_card")
  ) {
    explicitTitle = translate(
      actionType === "steal_agenda"
        ? actor === side
          ? "event.cardAccessedAndStolenYou"
          : "event.cardAccessedAndStolenOther"
        : actor === side
          ? "event.cardAccessedAndTrashedYou"
          : "event.cardAccessedAndTrashedOther",
      { position: accessPosition, subject, card: cardTitle, server },
    );
    detailChips = [
      ...(numberedAccess && accessNumber !== undefined
        ? [
            translate("access.cardPosition", {
              number: accessNumber,
              total: accessTotal,
            }),
          ]
        : []),
      cardTitle,
      server,
    ];
  } else if (
    actionType === "resolve_choice" &&
    payload.discardResolved === true
  ) {
    const discardCount = numberValue(payload.discardCount);
    const discardZone = stringValue(payload.discardZone);
    titleKey =
      discardCount === undefined ||
      (discardZone !== "archives" && discardZone !== "heap")
        ? "event.discardResultMissing"
        : discardZone === "archives"
          ? "event.cardsDiscardedToArchives"
          : "event.cardsDiscardedToHeap";
    if (discardCount !== undefined) titleCount = discardCount;
    category = "hidden";
    icon = "discard";
  } else if (
    actionType === "resolve_choice" &&
    payload.setupStep === "mulligan"
  ) {
    const setupSide = sideValue(payload.setupSide) ?? actor;
    titleSubject = semanticChronicleSubject(setupSide, side, isAi, translate);
    const setupDecision = stringValue(payload.setupDecision);
    titleKey =
      setupDecision === "keep"
        ? "event.mulliganKept"
        : setupDecision === "mulligan"
          ? "event.mulliganTaken"
          : "event.mulliganDecisionMissing";
    category = "system";
  } else if (actionType === "resolve_choice" && payload.traceStep) {
    const tracePresentation = semanticTraceChoicePresentation(
      payload,
      side,
      actor,
      isAi,
      translate,
    );
    if (tracePresentation) {
      explicitTitle = tracePresentation.title;
      description = tracePresentation.description;
      detailChips = tracePresentation.chips;
      category = "danger";
    }
  } else if (
    (actionType === "trigger_ability" || actionType === "gain_credit") &&
    abilityId === "pay_to_remove_run_lock" &&
    payload.runnerRunLockCleared === true
  ) {
    const paid = numberValue(payload.runnerRunLockCreditCost) ?? 0;
    explicitTitle = translate(
      actor === side ? "trace.runLockClearedYou" : "trace.runLockClearedOther",
      { subject, amount: paid },
    );
    detailChips = [
      translate("trace.runLockClearedChip"),
      translate("trace.creditsPaidChip", { amount: paid }),
    ];
    category = "run";
  } else if (optionalBonusRunDeclined) {
    titleKey = "event.optionalBonusRunDeclined";
    category = "run";
  } else if (actionType === "set_hosted_credit_reservation") {
    const remaining = numberValue(payload.hostedCreditsAfter);
    if (
      typeof payload.hostedCreditsReserved !== "boolean" ||
      remaining === undefined ||
      !Number.isSafeInteger(remaining) ||
      remaining < 0
    )
      throw new Error("chronicle_hosted_credit_reservation_result_missing");
    titleKey = payload.hostedCreditsReserved
      ? "event.hostedCreditsReserved"
      : "event.hostedCreditsReleased";
    titleCount = remaining;
  } else if (actionType === "repair_card") {
    description = maintenancePaymentChronicle(
      payload,
      context.cardPresentationsById,
      translate,
    );
    if (cardDefinitionId === undefined || payload.redactedKind) {
      const placement = stringValue(payload.installPlacement);
      titleKey =
        placement === "ice"
          ? "event.hiddenIceMaintained"
          : placement === "root"
            ? "event.hiddenRootMaintained"
            : "event.hiddenCardMaintained";
    }
  } else if (
    actionType === "install_card" &&
    actor === "runner" &&
    payload.hostDefinitionId !== undefined
  ) {
    const host = publicCardTitle(
      cardDefinitionIdValue(payload.hostDefinitionId),
      context.cardPresentationsById,
    );
    if (!host) throw Error("chronicle_program_install_host_missing");
    explicitTitle = translate("event.programHosted", {
      subject: titleSubject,
      card: cardTitle,
      host,
    });
  } else if (actionType === "install_card" && actor === "corp") {
    const installPlacement = stringValue(payload.installPlacement);
    if (installPlacement === "ice") titleKey = "event.corpIceInstalled";
    if (installPlacement === "root") titleKey = "event.corpRootInstalled";
  } else if (
    actionType === "install_card" &&
    actor === "runner" &&
    payload.hiddenRunnerResourceInstall === true
  ) {
    titleKey = "event.hiddenRunnerResourceInstalled";
  } else if (actionType === "advance_card" && actor === "corp") {
    const placement = stringValue(payload.installPlacement);
    const hiddenCard =
      cardDefinitionId === undefined ||
      Boolean(stringValue(payload.redactedKind)) ||
      payload.hiddenZoneBarrier === true;
    if (placement === "root")
      titleKey = hiddenCard
        ? "event.corpRootAdvanced"
        : "event.cardAdvancedInRoot";
    else if (placement === "ice")
      titleKey = hiddenCard
        ? "event.corpIceAdvanced"
        : "event.cardAdvancedBeforeServer";
    else if (stringValue(payload.serverLabel) || stringValue(payload.serverId))
      titleKey = "event.cardAdvancedAtServer";
  } else if (actionType === "pump_breaker") {
    titleKey =
      (numberValue(payload.pumpStrengthAmount) ?? 0) < 0
        ? "event.breakerStrengthReducedByAmount"
        : "event.breakerPumpedByAmount";
  } else if (actionType === "break_subroutine") {
    const rawSubroutineIndex = numberValue(payload.subroutineIndex);
    const targetIceTitle =
      publicCardTitle(
        cardDefinitionIdValue(payload.targetIceDefinitionId),
        context.cardPresentationsById,
      ) ?? stringValue(payload.targetIceTitle);
    const indexes = payload.subroutineIndexes;
    if (indexes !== undefined) {
      if (
        !Array.isArray(indexes) ||
        indexes.length === 0 ||
        !indexes.every((index) => Number.isSafeInteger(index) && index >= 0) ||
        new Set(indexes).size !== indexes.length ||
        !targetIceTitle ||
        cardTitle === translate("card.unknown")
      )
        throw new Error("chronicle_multi_break_result_binding_invalid");
      explicitTitle = translate(
        indexes.length === 1
          ? "event.numberedSubroutineBrokenWithBreaker"
          : "event.numberedSubroutinesBrokenWithBreaker",
        {
          subject,
          number: indexes[0] + 1,
          numbers: indexes.map((index) => index + 1).join(", "),
          ice: targetIceTitle,
          breaker: cardTitle,
        },
      );
    } else if (
      targetIceTitle &&
      rawSubroutineIndex !== undefined &&
      cardTitle !== translate("card.unknown")
    ) {
      explicitTitle = translate("event.numberedSubroutineBrokenWithBreaker", {
        subject,
        number: rawSubroutineIndex + 1,
        ice: targetIceTitle,
        breaker: cardTitle,
      });
    } else if (targetIceTitle && rawSubroutineIndex !== undefined) {
      titleKey = "event.numberedSubroutineBroken";
    }
    if (explicitTitle && payload.breakerCreditsPaid !== undefined) {
      const paid = numberValue(payload.breakerCreditsPaid);
      const ids = stringValue(payload.breakerCreditSourceDefinitionIds);
      const amounts = stringValue(payload.breakerCreditSourceAmounts);
      if (
        paid === undefined ||
        !Number.isSafeInteger(paid) ||
        paid < 0 ||
        typeof payload.breakerCreditSourceDefinitionIds !== "string" ||
        typeof payload.breakerCreditSourceAmounts !== "string"
      )
        throw new Error("chronicle_breaker_payment_missing");
      const sourceIds = ids ? ids.split(",").map(Number) : [];
      const sourceAmounts = amounts ? amounts.split(",").map(Number) : [];
      if (
        sourceIds.length !== sourceAmounts.length ||
        !sourceAmounts.every((n) => Number.isSafeInteger(n) && n > 0)
      )
        throw new Error("chronicle_breaker_payment_sources_invalid");
      let total = sourceAmounts.reduce((sum, n) => sum + n, 0);
      const sources = sourceIds.map((id, index) => {
        const source = publicCardTitle(
          cardDefinitionIdValue(id),
          context.cardPresentationsById,
        );
        if (!source)
          throw new Error("chronicle_breaker_payment_source_missing");
        return translate("event.breakerPaymentSource", {
          amount: sourceAmounts[index]!,
          source,
        });
      });
      for (const [field, key] of [
        ["breakerHiddenHostedCreditsPaid", "event.breakerPaymentHidden"],
        ["breakerPoolCreditsPaid", "event.breakerPaymentPool"],
        ["breakerTemporaryCreditsPaid", "event.breakerPaymentTemporary"],
        ["breakerBadPublicityCreditsPaid", "event.breakerPaymentBadPublicity"],
      ] as const) {
        const amount = numberValue(payload[field]);
        if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0)
          throw new Error("chronicle_breaker_payment_amount_missing");
        total += amount;
        if (amount > 0) sources.push(translate(key, { amount }));
      }
      if (total !== paid)
        throw new Error("chronicle_breaker_payment_total_invalid");
      explicitTitle +=
        " " +
        translate(
          paid === 0
            ? "event.breakerPaymentFree"
            : numberValue(payload.breakerPoolCreditsPaid) === paid
              ? "event.breakerPaymentPoolOnly"
              : "event.breakerPayment",
          {
            amount: paid,
            sources: sources.join(", "),
          },
        );
    }
    if (payload.breakerTrashedAsCost === true) {
      if (!explicitTitle || !cardTitle)
        throw new Error("chronicle_breaker_trash_result_missing");
      explicitTitle +=
        " " + translate("details.sourceTrashed", { source: cardTitle });
    }
    if (payload.breakerEnteredMaintenance === true) {
      if (!explicitTitle)
        throw new Error("chronicle_breaker_maintenance_result_missing");
      explicitTitle +=
        " " +
        translate("event.breakerOverloadConsequence", {
          breaker: cardTitle,
        });
    }
  } else if (
    actionType === "continue_run" &&
    payload.encounterContinue === true
  ) {
    const unbrokenSubroutineCount = numberValue(
      payload.unbrokenSubroutineCount,
    );
    if (stringValue(payload.result) === "ended") {
      const resolvedEffects = resolvedEffectsFromPayload(
        payload.resolvedEffects,
      );
      const endRunEffectIndex = resolvedEffects.findIndex((effect) => {
        if (
          stringValue(effect.kind) !== "resolve_subroutine" ||
          effect.endedRun !== true
        )
          return false;
        const subroutineType = stringValue(effect.subroutineType);
        return (
          subroutineType === "end_the_run" ||
          subroutineType === "end_the_run_and_trash_source_at_end_of_turn" ||
          subroutineType === "end_the_run_unless_runner_pays"
        );
      });
      const endRunEffect = resolvedEffects[endRunEffectIndex];
      if (endRunEffect) {
        const endRunItem = formatSemanticChronicleEffect(
          event,
          endRunEffect,
          side,
          translate,
          context.cardPresentationsById,
        );
        explicitTitle = endRunItem.title;
        detailChips = endRunItem.chips.filter(
          (chip) => !actor || chip !== translate(`side.${actor}`),
        );
      } else {
        titleKey = "event.runEnded";
      }
    } else if (unbrokenSubroutineCount === 0) {
      titleKey = "event.icePassed";
    } else {
      titleKey = "event.runContinued";
    }
  } else if (actionType === "access_card") {
    if (numberedAccess && accessNumber !== undefined) {
      explicitTitle = translate(
        actor === side
          ? "event.numberedCardAccessedInServerYou"
          : "event.numberedCardAccessedInServerOther",
        {
          subject,
          number: accessNumber,
          total: accessTotal,
          card: cardTitle,
          server,
        },
      );
    } else {
      titleKey = "event.cardAccessedInServer";
    }
  }
  if (titleKey === "event.runContinued" && !explicitTitle) {
    const destinationIcePosition = positiveIntegerValue(
      payload.runDestinationIcePosition,
    );
    if (
      payload.runDestination === "ice" &&
      destinationIcePosition !== undefined
    ) {
      explicitTitle = translate("event.runContinuedToIce", {
        subject: titleSubject,
        server,
        number: destinationIcePosition,
      });
    } else if (payload.runDestination === "root") {
      explicitTitle = translate("event.runContinuedToRoot", {
        subject: titleSubject,
        server,
      });
    }
  }
  const targetIceTitle =
    publicCardTitle(
      cardDefinitionIdValue(payload.targetIceDefinitionId),
      context.cardPresentationsById,
    ) ??
    stringValue(payload.targetIceTitle) ??
    cardTitle;
  const rawSubroutineIndex = numberValue(payload.subroutineIndex);
  const presentedPumpStrength =
    payload.aiPumpPresentation === true
      ? numberValue(payload.pumpStrengthTotal)
      : undefined;
  const publiclyIdentifiedCardResult =
    [
      "access_card",
      "steal_agenda",
      "trash_accessed_card",
      "score_agenda",
      "play_event",
      "play_operation",
      "rez_card",
      "rez_ice",
    ].includes(actionType) &&
    cardDefinitionIdValue(payload.cardDefinitionId) !== undefined;
  const publiclyRevealedTraceResult =
    actionType === "resolve_choice" &&
    payload.traceBidsRevealed === true &&
    typeof payload.traceSuccessful === "boolean";
  const visibility: ChronicleVisibility =
    actionType === "resolve_choice" && payload.setupStep === "mulligan"
      ? "system"
      : publiclyIdentifiedCardResult ||
          socialEngineeringPresentation?.visibility === "public" ||
          publiclyRevealedTraceResult ||
          publicStackToGripReveal ||
          publicAccessRevealDefinitionId !== undefined ||
          temporaryEncounterChosen ||
          temporaryEncounterDeclined
        ? "public"
        : stringValue(payload.redactedKind) ||
            payload.hiddenZoneBarrier === true
          ? "redacted"
          : "public";
  const title =
    explicitTitle ??
    translate(titleKey, {
      subject: titleSubject,
      amount,
      count: titleCount,
      card: visibility === "redacted" ? translate("card.unknown") : cardTitle,
      server,
      strength: Math.abs(
        presentedPumpStrength ?? numberValue(payload.pumpStrengthAmount) ?? 1,
      ),
      ice:
        visibility === "redacted" ? translate("card.unknown") : targetIceTitle,
      number: rawSubroutineIndex !== undefined ? rawSubroutineIndex + 1 : 1,
    });
  const actionUse =
    context.actionUse ?? actionUseFromPayload(payload, translate);
  const visibleCardDefinitionId =
    visibility === "redacted" || optionalBonusRunDeclined
      ? undefined
      : cardDefinitionId;
  const visibleCardTitle =
    visibility === "redacted" || optionalBonusRunDeclined
      ? undefined
      : cardTitle;
  const turnNumber = positiveIntegerValue(context.turnNumber);
  const groupLabel =
    category === "system"
      ? translate("group.system")
      : category === "run"
        ? translate("group.run", { server })
        : context.turnSide || actor
          ? translate("group.turn", {
              side: translate(`side.${context.turnSide ?? actor}`),
              number: turnNumber ?? "",
            })
          : translate(`group.${category}`);
  const item: ChronicleItem = {
    id: String(event.eventId),
    category,
    importance:
      category === "danger" ||
      category === "agenda" ||
      publicStackToGripReveal ||
      temporaryEncounterChosen
        ? "important"
        : "normal",
    visibility,
    ...(actor ? { actor } : {}),
    ...(actionUse ? { actionUse } : {}),
    ...(icon ? { icon } : {}),
    title:
      actionType === "repair_card" &&
      payload.normalMaintenancePayment &&
      description
        ? `${title} ${description}`
        : title,
    ...(description ? { description } : {}),
    chips: [
      ...(actor ? [translate(`side.${actor}`)] : []),
      translate(`category.${category}`),
      ...detailChips,
    ],
    ...(visibleCardDefinitionId
      ? { cardDefinitionId: visibleCardDefinitionId }
      : {}),
    ...(visibleCardTitle ? { cardTitle: visibleCardTitle } : {}),
    ...(visibility !== "redacted" && context.cardText
      ? { cardText: context.cardText }
      : {}),
    cardDetailLines:
      visibility === "redacted" ? [] : (context.cardDetailLines ?? []),
    groupLabel,
  };
  const detail = chronicleEventDetail(event, side, context, subject, server);
  const result = {
    ...item,
    ...detail,
  };
  if (result.visibility === "redacted") {
    delete result.cardDefinitionId;
    delete result.cardTitle;
    delete result.cardText;
    result.cardDetailLines = [];
  }
  const tracePayment = traceLinkPaymentChronicle(
    payload,
    context.cardPresentationsById,
    translate,
  );
  if (tracePayment) result.title = `${result.title} ${tracePayment}`;
  const supplemented = chronicleEventSupplement(
    event,
    result,
    context,
    mergedEffects,
    {
      viewerSide: side,
      actorSubject: subject,
      replaceGenericTitle:
        (titleKey === "event.abilityUsed" ||
          (titleKey === "event.choiceResolved" &&
            mergedEffects.length > 0 &&
            mergedEffects.every((e) => e.kind === "draw_cards"))) &&
        !explicitTitle &&
        !detail?.title,
    },
  );
  return chronicleTurnNarration(supplemented, side, context, translate);
}

export function formatChronicleEvent(
  event: PublicGameEvent,
  side: Side,
  context: Omit<ChronicleContext, "side"> = {},
): ChronicleItem {
  if (context.translate)
    return formatSemanticChronicleEvent(event, side, {
      ...context,
      translate: context.translate,
    });
  const titleForDefinitionId = (definitionId: CardDefinitionId | undefined) =>
    publicCardTitle(definitionId, context.cardPresentationsById);
  const targetCardTitleFromPayload = (payload: Record<string, unknown>) => {
    const explicitTitle = stringValue(payload.targetCardTitle);
    return (
      explicitTitle ??
      titleForDefinitionId(
        cardDefinitionIdValue(payload.targetCardDefinitionId),
      )
    );
  };
  const publicRevealTitleFromPayload = (payload: Record<string, unknown>) =>
    titleForDefinitionId(
      cardDefinitionIdValue(payload.publicRevealDefinitionId),
    );
  const titlesForDefinitionIds = (value: string | undefined) =>
    cardDefinitionIdsFromCsv(value)
      .map(titleForDefinitionId)
      .filter((title): title is string => Boolean(title));
  const iceTitlesForDefinitionIds = (value: string | undefined) =>
    cardDefinitionIdsFromCsv(value)
      .map((definitionId) =>
        publicCardPresentation(definitionId, context.cardPresentationsById),
      )
      .flatMap((definition) =>
        definition?.type === "ice" ? [definition.title] : [],
      );
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const actor = sideValue(payload.actor);
  const amount =
    numberValue(payload.gainedCredits) ??
    numberValue(payload.gainCreditsAmount) ??
    numberValue(payload.amount);
  const serverLabel = displayServerLabel(
    stringValue(payload.serverLabel) ??
      stringValue(payload.serverId) ??
      context.runServerLabel ??
      undefined,
  );
  const selectedServerLabel = displayServerLabel(
    stringValue(payload.selectedServerLabel),
  );
  const zoneLabel = stringValue(payload.zoneLabel);
  const result = stringValue(payload.result);
  const runPhase = stringValue(payload.runPhase);
  const encounterContinue = payload.encounterContinue === true;
  const redactedKind = stringValue(payload.redactedKind);
  const agendaPoints =
    numberValue(payload.agendaPoints) ?? context.agendaPoints;
  const turnNumber = positiveIntegerValue(context.turnNumber);
  const turnSide = context.turnSide ?? undefined;
  const turnChip = turnLabel(actor, turnNumber);
  const actionUse = context.actionUse ?? actionUseFromPayload(payload);
  const label = stringValue(payload.label);
  const explicitCardTitle = context.cardTitle ?? stringValue(payload.title);
  const labelCardTitle = extractCardTitleFromLabel(actionType, label, actor);
  let cardTitle = explicitCardTitle ?? labelCardTitle;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const sourceTitle = stringValue(payload.sourceTitle);
  let cardDefinitionId = cardDefinitionIdValue(payload.cardDefinitionId);
  let cardText = context.cardText ?? undefined;
  const isAi = Boolean(
    stringValue(payload.aiExplanation) || stringValue(payload.aiReasonCode),
  );
  const subject = subjectFor(actor, side, isAi);
  const effect = summarizeContextCardEffect(actionType, cardText);
  const mergedCardResolverEffect = mergedCardResolverEventEffect(event);
  const abilityId = payloadAbilityId(payload);
  const agendaAbility =
    payload.abilityFamily === "agenda-scoring"
      ? abilityId
      : stringValue(payload.agendaAbility);
  const hiddenZoneAction = stringValue(payload.hiddenZoneAction);
  const playfulAiDiceLoop = isPlayfulAiDiceLoopPayload(payload, abilityId);
  const searchReveal = stringValue(payload.searchReveal);
  const searchDestination = stringValue(payload.searchDestination);
  const shellTradersAbility = shellTradersAbilityFromPayload(
    payload,
    abilityId ?? undefined,
  );
  const v1919OperationAbility = abilityId;
  const shellTradersTargetTitle =
    shellTradersAbility === "set_aside_from_grip" ||
    shellTradersAbility === "remove_shell_counter" ||
    shellTradersAbility === "start_turn_remove_shell_counter" ||
    shellTradersAbility === "auto_install_after_memory_choice"
      ? (targetCardTitleFromPayload(payload) ?? cardTitle)
      : undefined;
  const v1922RunnerProgramAbility = abilityId;

  const baseChipList = baseChips(actor, isAi);
  let cardDetailLines = context.cardDetailLines ?? [];
  let category: ChronicleCategory = effect.category ?? categoryFor(actionType);
  let importance: ChronicleImportance = "normal";
  let visibility: ChronicleVisibility = "public";
  let icon: ChronicleIcon | undefined;
  let title = "";
  let description: string | undefined;
  const chips = [...baseChipList];

  const successfulRunCreditLoss = successfulRunCreditLossChronicleSummary(
    payload,
    cardTitle,
    context.cardPresentationsById,
  );
  if (successfulRunCreditLoss) {
    return {
      id: String(event.eventId),
      category: "economy",
      importance: "important",
      visibility: "public",
      ...(actor ? { actor } : {}),
      ...(actionUse ? { actionUse } : {}),
      title: ensurePeriod(phrase(subject, successfulRunCreditLoss.title)),
      description: ensurePeriod(successfulRunCreditLoss.description),
      chips: uniqueChips([...chips, ...successfulRunCreditLoss.chips]),
      cardDefinitionId: successfulRunCreditLoss.cardDefinitionId,
      cardTitle: successfulRunCreditLoss.sourceTitle,
      cardDetailLines,
      groupLabel: groupLabelFor(
        "run",
        actor,
        label,
        successfulRunCreditLoss.serverLabel,
        turnNumber,
        turnSide,
      ),
    };
  }

  switch (actionType) {
    case "time_expired":
      category = "danger";
      importance = "critical";
      title =
        label ??
        `${actor ? sideLabel(actor) : "Eine Seite"} verliert durch Zeitablauf.`;
      chips.push("Spielerzeit");
      break;
    case "game_created":
      category = "system";
      visibility = "system";
      title = "Das Spiel wurde erstellt.";
      chips.push("Spielstart");
      break;
    case "resolve_choice":
      if (
        isRunCreditLossReplacementPayload(payload) &&
        payload.choiceVisibility === "public"
      ) {
        const paid = numberValue(payload.runnerPaidAmount);
        const lost = numberValue(payload.corpLostCredits);
        const source = sourceTitle ?? titleForDefinitionId(sourceDefinitionId);
        const outcome =
          paid === undefined || lost === undefined
            ? ". Angaben zu Zahlung oder Creditverlust fehlen"
            : ` und ${creditText(paid)} gezahlt. Die Korp verlor ${creditText(lost)}`;
        category = "run";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId;
        cardTitle = source;
        title = phrase(
          subject,
          `Zugriff durch ${source ?? "eine Karte"} ersetzt${outcome}`,
        );
        break;
      }
      {
        const citySurveillanceDetails = citySurveillanceChronicleDetails(
          payload,
          side,
        );
        if (citySurveillanceDetails) {
          category =
            citySurveillanceDetails.tagsAdded > 0 ? "danger" : "economy";
          importance =
            citySurveillanceDetails.tagsAdded > 0 ? "important" : "normal";
          visibility = "public";
          cardDefinitionId = 525;
          cardTitle = "City Surveillance";
          title = phrase(
            subject,
            citySurveillanceDetails.creditsPaid > 0
              ? `${creditText(citySurveillanceDetails.creditsPaid)} für City Surveillance bezahlt`
              : `durch City Surveillance ${tagCountText(citySurveillanceDetails.tagsAdded)} erhalten`,
          );
          chips.push(...citySurveillanceDetails.chips);
          break;
        }
      }
      if (payload.strategicPlanningGroupChoiceResolved === true) {
        const source =
          stringValue(payload.drawReplacementSourceTitle) ??
          titleForDefinitionId(sourceDefinitionId) ??
          "die Draw-Fähigkeit";
        const drawnCount = Math.max(
          2,
          numberValue(payload.strategicPlanningGroupDrawnCardCount) ?? 2,
        );
        const baseDrawCount = Math.max(
          1,
          numberValue(payload.strategicPlanningGroupBaseDrawCount) ??
            drawnCount - 1,
        );
        const additionalDrawCount = Math.max(
          1,
          numberValue(payload.strategicPlanningGroupAdditionalDrawCount) ?? 1,
        );
        const netDrawCount = Math.max(
          1,
          numberValue(payload.strategicPlanningGroupNetDrawCount) ??
            drawnCount - 1,
        );
        const drawnSelectionText =
          drawnCount === 2
            ? "beiden gezogenen Karten"
            : `${drawnCount} gezogenen Karten`;
        category = "card";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `mit ${source} eine zusätzliche Karte gezogen und eine der ${drawnSelectionText} unter F&E gelegt`,
        );
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(
          source,
          `${baseDrawCount} ${baseDrawCount === 1 ? "Basiskarte" : "Basiskarten"}`,
          `+${additionalDrawCount} durch ${source}`,
          `${drawnCount} gezogen`,
          `${netDrawCount} nach HQ`,
          "1 unter F&E",
        );
        break;
      }
      if (
        (hiddenZoneAction === "expose_installed_cards_single_fort" ||
          hiddenZoneAction === "multi_expose_installed_corp_cards") &&
        stringValue(payload.publicRevealKind) === "expose"
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "eine Kartenfähigkeit";
        const exposedTitles = titlesForDefinitionIds(
          stringValue(payload.publicRevealDefinitionIds),
        );
        const exposedLocations = (
          stringValue(payload.exposedServerLabels) ?? ""
        )
          .split(",")
          .map((label) => label.trim())
          .filter((label) => label.length > 0);
        const exposedCount =
          numberValue(payload.revealedCount) ??
          Math.max(exposedTitles.length, exposedLocations.length);
        const exposedCountText =
          exposedCount === 0
            ? "keine installierten Korp-Karten"
            : exposedCount === 1
              ? "eine installierte Korp-Karte"
              : `${exposedCount} installierte Korp-Karten`;
        const exposedCards = Array.from(
          { length: Math.max(exposedTitles.length, exposedLocations.length) },
          (_, index) => {
            const card = exposedTitles[index] ?? "eine installierte Korp-Karte";
            const location = exposedLocations[index];
            return location ? `${card} (${location})` : card;
          },
        );
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId ?? cardDefinitionId;
        cardTitle = source;
        title = phrase(
          subject,
          `${source} genutzt und ${exposedCountText} exposed`,
        );
        description =
          exposedCards.length > 0
            ? `Exposed: ${exposedCards.join(", ")}.`
            : "Keine installierten Korp-Karten wurden exposed.";
        chips.push(
          source,
          "Expose",
          exposedCount === 1 ? "1 Karte" : `${exposedCount} Karten`,
          ...exposedLocations,
        );
        break;
      }
      if (isSecurityPurgePayload(payload)) {
        const summary = securityPurgeChronicleSummary(
          payload,
          cardTitle,
          context.cardPresentationsById,
        );
        category = "agenda";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(subject, summary.title);
        description = summary.description;
        chips.push(...summary.chips);
        break;
      }
      if (v1919OperationAbility === "add_advancement_counters") {
        const added = numberValue(payload.addedAdvancementCounters) ?? 2;
        const targetCount = numberValue(payload.targetCount) ?? 1;
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "eine Karte";
        const targetTitles = titlesForDefinitionIds(
          stringValue(payload.targetCardDefinitionIds),
        );
        const targetTitle = targetCardTitleFromPayload(payload);
        const hiddenTargetCount = Math.max(
          0,
          numberValue(payload.hiddenTargetCount) ??
            targetCount - targetTitles.length,
        );
        const hiddenTargetText =
          hiddenTargetCount === 1
            ? "eine verdeckte Karte"
            : hiddenTargetCount > 1
              ? `${hiddenTargetCount} verdeckte Karten`
              : undefined;
        const projectedTargets = [
          ...targetTitles,
          ...(hiddenTargetText ? [hiddenTargetText] : []),
        ];
        const targetText =
          projectedTargets.length > 0
            ? (joinChronicleParts(projectedTargets) ?? "eine Karte")
            : (targetTitle ??
              (targetCount === 1 ? "eine Karte" : `${targetCount} Karten`));
        category = "agenda";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(
          subject,
          `${added} Advancement-Counter durch ${source} auf ${targetText} gelegt`,
        );
        chips.push(
          source,
          `+${added} Advancement`,
          targetCount === 1 ? "1 Ziel" : `${targetCount} Ziele`,
          ...(hiddenTargetCount > 0 ? ["Verdecktes Ziel"] : []),
        );
        break;
      }
      if (shellTradersAbility === "auto_install_after_memory_choice") {
        category = "card";
        importance = "important";
        title = phrase(
          subject,
          `${cardTitle ?? "eine Karte"} durch The Shell Traders kostenlos installiert`,
        );
        chips.push("The Shell Traders", "Installiert", "0 Kosten");
        break;
      }
      if (payload.smithsPawnshopTriggered === true) {
        const gainedCredits =
          numberValue(payload.creditsGained) ??
          numberValue(payload.gainedCredits) ??
          0;
        const trashedTitle =
          stringValue(payload.trashedCardTitle) ??
          targetCardTitleFromPayload(payload) ??
          "eine andere installierte Karte";
        category = "economy";
        importance = "important";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(
          subject,
          `${trashedTitle} mit Smith's Pawnshop getrasht und ${creditText(gainedCredits)} erhalten`,
        );
        chips.push(
          "Smith's Pawnshop",
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          "Trashen",
        );
        break;
      }
      if (payload.smithsPawnshopTriggered === false) {
        category = "card";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(subject, "Smith's Pawnshop nicht genutzt");
        chips.push("Smith's Pawnshop", "Pass");
        break;
      }
      if (playfulAiDiceLoop) {
        const gainedCredits =
          numberValue(payload.playfulAiGainedCredits) ??
          numberValue(payload.randomDiceSplitGainedCredits) ??
          0;
        const setAsideDice =
          numberValue(payload.playfulAiSetAsideDice) ??
          numberValue(payload.randomDiceSplitSetAsideDice) ??
          0;
        const lastRoll = payloadRandomRoll(payload);
        const dieRolls = numberArrayValue(
          payload.playfulAiDieRolls ?? payload.randomDiceLoopRolls,
        );
        const queuedBeforeRolls = numberValue(
          payload.playfulAiDiceQueuedBeforeRolls ??
            payload.randomDiceLoopQueuedBeforeRolls,
        );
        const remainingDice =
          numberValue(payload.playfulAiRemainingDice) ??
          numberValue(payload.playfulAiDiceQueuedAfterRolls) ??
          numberValue(payload.randomDiceLoopRemainingDice) ??
          numberValue(payload.randomDiceLoopQueuedAfterRolls);
        const choiceOpened =
          (payload.playfulAiChoiceOpened ??
            payload.randomDiceSplitChoiceOpened) === true;
        const complete =
          (payload.playfulAiComplete ?? payload.randomDiceLoopComplete) ===
          true;
        category = gainedCredits > 0 ? "economy" : "card";
        visibility = "public";
        title = phrase(
          subject,
          `Playful AI aufgelöst: ${creditText(gainedCredits)} genommen${setAsideDice > 0 ? ` und ${setAsideDice} ${dieText(setAsideDice)} beiseitegelegt` : ""}`,
        );
        description = playfulAiResolveDescription(
          dieRolls,
          queuedBeforeRolls,
          remainingDice,
          choiceOpened,
          complete,
        );
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Playful AI",
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          ...(setAsideDice > 0 ? [`${setAsideDice} beiseite`] : []),
          ...playfulAiRollChips(dieRolls, lastRoll),
          ...(choiceOpened && remainingDice !== undefined
            ? [`${remainingDice} offen`]
            : []),
        );
        break;
      }
      if (payload.discardResolved === true) {
        category = "hidden";
        visibility = "redacted";
        icon = "discard";
        title = phrase(
          subject,
          `${cardCountText(numberValue(payload.discardCount) ?? 0)} abgeworfen`,
        );
        chips.push(
          "Discard",
          stringValue(payload.discardZone) === "archives" ? "Archiv" : "Ablage",
        );
        break;
      }
      if (payload.setupStep === "mulligan") {
        const setupSide = sideValue(payload.setupSide);
        const setupDecision = stringValue(payload.setupDecision);
        const setupDecisionKnown =
          setupDecision === "keep" || setupDecision === "mulligan";
        category = "system";
        visibility = "system";
        title = setupDecisionKnown
          ? `${sideLabel(setupSide)} hat ${setupDecision === "keep" ? "die Starthand behalten" : "einen Mulligan genommen"}`
          : `${sideLabel(setupSide)} hat die Mulligan-Entscheidung abgeschlossen`;
        chips.push(
          "Setup",
          "Starthand",
          setupDecision === "keep"
            ? "Behalten"
            : setupDecision === "mulligan"
              ? "Mulligan"
              : "Entscheidung",
        );
        break;
      }
      if (
        sourceDefinitionId === SOCIAL_ENGINEERING_ID ||
        payload.socialEngineeringRun === true ||
        payloadBooleanValue(payload, "socialEngineeringGuessCorrect") !==
          undefined ||
        payloadBooleanValue(payload, "secretSpendGuessRunGuessCorrect") !==
          undefined ||
        payloadBooleanValue(payload, "autoPassChosenIce") === true ||
        payloadBooleanValue(payload, "socialEngineeringNoIceTarget") === true ||
        payloadBooleanValue(payload, "secretSpendGuessRunNoIceTarget") === true
      ) {
        const hiddenAmount = payloadNumberValue(
          payload,
          "secretHiddenAmountRevealed",
        );
        const guessAmount = payloadNumberValue(payload, "secretGuessAmount");
        const guessCorrect =
          payloadBooleanValue(payload, "secretSpendGuessRunGuessCorrect") ??
          payloadBooleanValue(payload, "socialEngineeringGuessCorrect");
        const noIceTarget =
          payloadBooleanValue(payload, "secretSpendGuessRunNoIceTarget") ===
            true ||
          payloadBooleanValue(payload, "socialEngineeringNoIceTarget") === true;
        const autoPassChosenIce =
          payloadBooleanValue(payload, "autoPassChosenIce") === true ||
          payload.socialEngineeringRun === true;
        const runTarget =
          serverLabel ??
          selectedServerLabel ??
          displayServerLabel(stringValue(payload.serverId)) ??
          "einen Server";
        const chosenIcePosition = payloadNumberValue(
          payload,
          "chosenIcePosition",
        );
        const chosenIceLabel =
          chosenIcePosition !== undefined
            ? `ICE ${chosenIcePosition + 1}`
            : "das gewählte ICE";
        category = autoPassChosenIce
          ? "run"
          : guessCorrect === true
            ? "danger"
            : "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = SOCIAL_ENGINEERING_ID;
        cardTitle = "Social Engineering";
        cardText = undefined;
        cardDetailLines = [];
        if (autoPassChosenIce) {
          title = phrase(
            subject,
            `durch Social Engineering ${runTarget} und ${chosenIceLabel} gewählt; Run auf ${runTarget} gestartet und Auto-Pass für dieses ICE vorgemerkt`,
          );
          description =
            "Die Korp bekommt vor dem Auto-Pass die normale Rez-Gelegenheit.";
          chips.push(
            "Social Engineering",
            "Run",
            runTarget,
            chosenIceLabel,
            "Auto-Pass",
          );
          break;
        }
        if (guessCorrect === true) {
          title = socialEngineeringGuessTitle(
            side,
            isAi,
            hiddenAmount,
            guessAmount,
            true,
          );
          description = phrase(
            subjectFor("runner", side, false),
            hiddenAmount !== undefined
              ? `${creditText(hiddenAmount)} verloren`
              : "den gewählten Betrag verloren",
          );
          chips.push(
            "Social Engineering",
            "Guess richtig",
            ...(hiddenAmount !== undefined ? [`Runner ${hiddenAmount}`] : []),
            ...(guessAmount !== undefined ? [`Korp ${guessAmount}`] : []),
            ...(hiddenAmount !== undefined
              ? [`-${hiddenAmount} ${creditLabel(hiddenAmount)}`]
              : []),
          );
          break;
        }
        if (guessCorrect === false) {
          title = socialEngineeringGuessTitle(
            side,
            isAi,
            hiddenAmount,
            guessAmount,
            false,
          );
          description = noIceTarget
            ? "Es gibt kein installiertes ICE, das für den Auto-Pass gewählt werden kann."
            : "Der Runner darf danach einen Server und ein ICE für den Auto-Pass-Run wählen.";
          chips.push(
            "Social Engineering",
            "Guess falsch",
            ...(hiddenAmount !== undefined ? [`Runner ${hiddenAmount}`] : []),
            ...(guessAmount !== undefined ? [`Korp ${guessAmount}`] : []),
            noIceTarget ? "Kein ICE" : "Zielwahl",
          );
          break;
        }
        title = phrase(
          subject,
          "für Social Engineering verdeckt Credits gewählt",
        );
        description = "Der Betrag bleibt bis zum Korp-Guess verdeckt.";
        chips.push("Social Engineering", "Verdeckte Wahl");
        break;
      }
      if (abilityId === "runner_program_trash_before_install") {
        const installedDefinitionId =
          definitionIdFromRecord(
            payload.targets,
            "installedProgramDefinitionId",
          ) ?? sourceDefinitionId;
        const installedTitle =
          titleForDefinitionId(installedDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "das Programm";
        const trashedTitles = titlesForDefinitionIds(
          stringValueFromRecord(payload.targets, "trashedCardDefinitionIds"),
        );
        const trashedCount =
          payloadNumberValue(payload, "trashedCount") ?? trashedTitles.length;
        const trashedText =
          trashedTitles.length > 0
            ? joinChronicleParts(trashedTitles)
            : trashedCount > 0
              ? `${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`
              : undefined;
        const installed = payloadBooleanValue(payload, "installed") === true;
        const memoryUsedAfter = payloadNumberValue(payload, "memoryUsedAfter");
        const memoryLimitAfter = payloadNumberValue(
          payload,
          "memoryLimitAfter",
        );
        category = "card";
        importance = installed ? "important" : "normal";
        visibility = "public";
        cardDefinitionId = installedDefinitionId ?? cardDefinitionId;
        cardTitle = installedTitle;
        title = installed
          ? phrase(
              subject,
              `${installedTitle} im Rig installiert${
                trashedText
                  ? ` und dafür ${trashedText} getrasht, um MU freizumachen`
                  : ""
              }`,
            )
          : phrase(
              subject,
              `${installedTitle} nicht installiert; MU wurde nicht freigemacht`,
            );
        description =
          memoryUsedAfter !== undefined && memoryLimitAfter !== undefined
            ? `MU nach Installation: ${memoryUsedAfter}/${memoryLimitAfter}.`
            : installed
              ? undefined
              : "Die Installation wurde abgebrochen, weil nicht genug MU freigemacht wurde.";
        chips.push(
          installedTitle,
          "Programmtrash",
          installed ? "Installiert" : "Nicht installiert",
          installed ? "MU freigemacht" : "MU blockiert",
          ...(trashedCount > 0 ? [`${trashedCount} Trash`] : []),
          ...trashedTitles,
        );
        break;
      }
      if (payload.runnerMemoryCheckpointResolved === true) {
        const trashedDefinitionIds = cardDefinitionIdsFromCsv(
          stringValue(payload.trashedCardDefinitionIds),
        );
        const trashedTitles = titlesForDefinitionIds(
          stringValue(payload.trashedCardDefinitionIds),
        );
        const trashedCount =
          numberValue(payload.trashedProgramCount) ?? trashedTitles.length;
        const trashedText =
          trashedTitles.length > 0
            ? joinChronicleParts(trashedTitles)
            : `${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`;
        const memoryFreed = numberValue(payload.memoryFreed);
        const memoryUsedAfter = numberValue(payload.runnerMemoryUsedAfter);
        const memoryLimitAfter = numberValue(payload.runnerMemoryLimitAfter);
        const descriptionParts = [
          memoryUsedAfter !== undefined && memoryLimitAfter !== undefined
            ? `MU danach: ${memoryUsedAfter}/${memoryLimitAfter}`
            : undefined,
          memoryFreed !== undefined
            ? `${memoryFreed} MU freigemacht`
            : undefined,
        ].filter((part): part is string => part !== undefined);
        category = "run";
        importance = "important";
        visibility = "public";
        cardDefinitionId = trashedDefinitionIds[0] ?? cardDefinitionId;
        cardTitle = trashedTitles.length === 1 ? trashedTitles[0] : cardTitle;
        title = phrase(subject, `${trashedText} für das MU-Limit getrasht`);
        description =
          descriptionParts.length > 0
            ? `${descriptionParts.join("; ")}.`
            : undefined;
        chips.push(
          "MU-Checkpoint",
          "Programm getrasht",
          `${trashedCount} Trash`,
          ...trashedTitles,
          ...(memoryUsedAfter !== undefined && memoryLimitAfter !== undefined
            ? [`MU ${memoryUsedAfter}/${memoryLimitAfter}`]
            : []),
        );
        break;
      }
      {
        const hiddenZoneAction = stringValue(payload.hiddenZoneAction);
        const programTrashCount = numberValue(payload.programTrashCount);
        const isViral15ProgramTrash =
          hiddenZoneAction === "v1922_viral_15_program_trash" ||
          (sourceDefinitionId === VIRAL_15_ID &&
            programTrashCount !== undefined);
        if (isViral15ProgramTrash && programTrashCount !== undefined) {
          const source =
            titleForDefinitionId(sourceDefinitionId ?? VIRAL_15_ID) ??
            sourceTitle ??
            cardTitle ??
            "Viral 15";
          const trashedDefinitionId = cardDefinitionIdValue(
            payload.trashedCardDefinitionId,
          );
          const trashedTitle =
            titleForDefinitionId(trashedDefinitionId) ??
            stringValue(payload.trashedTitle) ??
            `${programTrashCount} Programm${programTrashCount === 1 ? "" : "e"}`;
          category = "danger";
          importance = "critical";
          visibility = "public";
          cardDefinitionId = sourceDefinitionId ?? VIRAL_15_ID;
          cardTitle = source;
          title = phrase(subject, `${trashedTitle} durch ${source} getrasht`);
          description =
            "Der Programmtrash wurde über eine Runner-private Auswahl aufgelöst; verdeckte Hand- oder Stack-Daten bleiben verborgen.";
          chips.push(source, "Programm getrasht", trashedTitle);
          break;
        }
      }
      {
        const ambushEffect = resolvedEffectsFromPayload(
          payload.resolvedEffects,
        ).find(
          (effect) =>
            (effect.visibility === "hidden_info_barrier" ||
              stringValue(effect.reason) === "access_effect" ||
              isPattelAccessCounterType(effect.counterType)) &&
            (cardDefinitionIdValue(effect.sourceDefinitionId) ||
              stringValue(effect.sourceTitle)),
        );
        const ambushDefinitionId =
          cardDefinitionIdValue(payload.ambushDefinitionId) ??
          cardDefinitionIdValue(payload.accessEffectSourceDefinitionId) ??
          cardDefinitionIdValue(ambushEffect?.sourceDefinitionId);
        const ambushPaidCost =
          numberValue(payload.ambushPaidCost) ??
          (isPattelAccessCounterType(ambushEffect?.counterType) &&
          payload.ambushPaymentDeclined !== true
            ? 3
            : undefined);
        if (
          ambushDefinitionId &&
          (ambushPaidCost !== undefined ||
            payload.ambushPaymentDeclined === true ||
            ambushEffect)
        ) {
          const source =
            titleForDefinitionId(ambushDefinitionId) ??
            stringValue(ambushEffect?.sourceTitle) ??
            sourceTitle ??
            cardTitle ??
            "Access-Ambush";
          category = "run";
          importance =
            ambushPaidCost === 0 || payload.ambushPaymentDeclined === true
              ? "normal"
              : "important";
          visibility = "public";
          cardDefinitionId = cardDefinitionId ?? ambushDefinitionId;
          cardTitle = cardTitle ?? source;
          title =
            ambushPaidCost && ambushPaidCost > 0
              ? phrase(
                  subject,
                  `${creditText(ambushPaidCost)} für den Access-Ambush von ${source} bezahlt`,
                )
              : payload.ambushPaymentDeclined === true
                ? phrase(
                    subject,
                    `den Access-Ambush von ${source} nicht bezahlt`,
                  )
                : phrase(subject, `den Access-Ambush von ${source} ausgelöst`);
          chips.push(
            "Access-Ambush",
            source,
            ambushPaidCost && ambushPaidCost > 0
              ? `${ambushPaidCost} ${creditLabel(ambushPaidCost)}`
              : payload.ambushPaymentDeclined === true
                ? "Nicht bezahlt"
                : "Ausgelöst",
          );
          break;
        }
      }
      if (sourceDefinitionId === 411) {
        const decision = stringValue(
          payload.employeeEmpowermentStartDrawDecision,
        );
        const drawn =
          numberValue(payload.drawnCards) ??
          numberValue(payload.drawnCount) ??
          0;
        category = "card";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = cardTitle ?? "Employee Empowerment";
        title =
          decision === "draw"
            ? phrase(
                subject,
                `${cardTitle} genutzt und ${cardCountText(drawn)} zusätzlich gezogen`,
              )
            : phrase(subject, `${cardTitle} übersprungen`);
        chips.push(
          "Employee Empowerment",
          "Start-of-turn",
          decision === "draw" ? "Zusatzkarte" : "Übersprungen",
        );
        break;
      }
      if (payload.secretSpendRevealed === true) {
        const corpSpend = numberValue(payload.secretSpendCorp) ?? 0;
        const runnerSpend = numberValue(payload.secretSpendRunner) ?? 0;
        const endRun = payload.tooManyDoorsEndRun === true;
        const corpCreditsAfter = numberValue(payload.corpCreditsAfter);
        const runnerCreditsAfter = numberValue(payload.runnerCreditsAfter);
        category = "run";
        importance = endRun ? "important" : "normal";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle =
          cardTitle ??
          titleForDefinitionId(sourceDefinitionId) ??
          "Too Many Doors";
        title = `Too Many Doors aufgedeckt: Korp ${creditText(corpSpend)}, Runner ${creditText(runnerSpend)}; ${endRun ? "Run endet" : "Run läuft weiter"}`;
        description =
          corpCreditsAfter !== undefined && runnerCreditsAfter !== undefined
            ? `Nach der Zahlung: Korp ${creditText(corpCreditsAfter)}, Runner ${creditText(runnerCreditsAfter)}.`
            : undefined;
        chips.push(
          "Too Many Doors",
          `Korp -${corpSpend}`,
          `Runner -${runnerSpend}`,
          endRun ? "Run endet" : "Weiter",
        );
        break;
      }
      if (
        (payload.traceRulesProfile === "classic_blind" ||
          payload.traceRulesProfile === "classic_blind_corp_ties") &&
        payload.traceBidsRevealed === false
      ) {
        const committedSide =
          payload.traceBidCommittedSide === "runner" ? "Runner" : "Korp";
        category = "danger";
        importance = "important";
        visibility = "public";
        title = `${committedSide} hat ein verdecktes Trace-Gebot committed`;
        description =
          "Gebot und Zahlungsquellen bleiben bis zum gemeinsamen Reveal verborgen.";
        chips.push("Trace", "Verdecktes Gebot");
        break;
      }
      if (payload.traceStep === "corp_bid") {
        const corpBid = numberValue(payload.corpBid) ?? 0;
        const hackerTrackerCountersSpent =
          numberValue(payload.hackerTrackerCountersSpent) ?? 0;
        const traceValue = numberValue(payload.traceValue);
        const runnerLink = numberValue(payload.runnerLink);
        category = "danger";
        importance = "important";
        visibility = "public";
        title = phrase(subject, `im Trace ${creditText(corpBid)} geboten`);
        description =
          traceValue !== undefined
            ? `Trace-Wert: ${traceValue}${runnerLink !== undefined ? `, Runner-Link: ${runnerLink}` : ""}${hackerTrackerCountersSpent > 0 ? `; ${hackerTrackerCountersSpent} Hacker-Tracker-Counter eingesetzt` : ""}.`
            : undefined;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Trace",
          `Korp-Gebot ${corpBid}`,
          ...(hackerTrackerCountersSpent > 0
            ? [`HTC -${hackerTrackerCountersSpent}`]
            : []),
          ...(traceValue !== undefined ? [`Trace ${traceValue}`] : []),
          ...(runnerLink !== undefined ? [`Link ${runnerLink}`] : []),
        );
        break;
      }
      if (payload.traceStep === "base_link") {
        const baseLinkUsed = payload.baseLinkUsed === true;
        const baseLinkValue = numberValue(payload.baseLinkValue) ?? 0;
        const baseLinkCost = numberValue(payload.traceBaseLinkCostPaid) ?? 0;
        const runnerLink = numberValue(payload.runnerLink);
        const baseLinkDefinitionId = cardDefinitionIdValue(
          payload.traceBaseLinkSourceDefinitionId,
        );
        const baseLinkTitle =
          titleForDefinitionId(baseLinkDefinitionId) ?? "eine Base-Link-Karte";
        category = "danger";
        importance = "important";
        visibility = "public";
        title = baseLinkUsed
          ? phrase(
              subject,
              `${baseLinkTitle} als Base Link ${baseLinkValue} genutzt`,
            )
          : phrase(subject, "keine Base-Link-Karte genutzt");
        description =
          runnerLink !== undefined
            ? `Runner-Link: ${runnerLink}${baseLinkUsed && baseLinkCost > 0 ? `; Kosten: ${creditText(baseLinkCost)}` : ""}.`
            : undefined;
        cardDefinitionId =
          cardDefinitionId ?? baseLinkDefinitionId ?? sourceDefinitionId;
        cardTitle = baseLinkUsed ? baseLinkTitle : cardTitle;
        chips.push(
          "Trace",
          "Base Link",
          baseLinkUsed ? baseLinkTitle : "Nicht genutzt",
          ...(baseLinkUsed ? [`Link ${baseLinkValue}`] : []),
          ...(baseLinkCost > 0
            ? [`-${baseLinkCost} Credit${baseLinkCost === 1 ? "" : "s"}`]
            : []),
        );
        break;
      }
      if (payload.traceStep === "runner_bid") {
        const corpBid = numberValue(payload.corpBid) ?? 0;
        const runnerBid = numberValue(payload.runnerBid) ?? 0;
        const traceValue = numberValue(payload.traceValue);
        const runnerStrength = numberValue(payload.runnerStrength);
        const tagsAdded = tagGainAmountFromPublicPayload(payload);
        const addedCounterAmount = numberValue(payload.addedCounterAmount) ?? 0;
        const addedCounterLabel =
          addedCounterAmount > 0
            ? counterLabel(payload.counterType)
            : undefined;
        const hackerTrackerCountersAdded =
          numberValue(payload.hackerTrackerCountersAdded) ?? 0;
        const runnerRunLockCreditCost =
          numberValue(payload.runnerRunLockCreditCost) ??
          numberValue(payload.fangRunLockCreditCost);
        const successful = payload.traceSuccessful === true;
        const hardwareWreckerEffect =
          successful &&
          payload.traceSuccessEffect === "hardware_trash_meat_damage_end_run";
        const trashedCount = numberValue(payload.trashedCount) ?? 0;
        const damageAmount = numberValue(payload.damageAmount) ?? 0;
        category = "danger";
        importance = "important";
        visibility = "public";
        title = `Trace entschieden: ${traceParticipantLabel("corp", side)} ${creditText(corpBid)}, ${traceParticipantLabel("runner", side)} ${creditText(runnerBid)}; ${successful ? "Trace erfolgreich" : "Trace abgewehrt"}${tagsAdded > 0 ? `; ${runnerTagGainOutcomeText(side, tagsAdded)}` : ""}`;
        description =
          traceValue !== undefined && runnerStrength !== undefined
            ? `Endstand: Trace ${traceValue} gegen Runner-Stärke ${runnerStrength}${payload.runnerRunEnded === true || payload.fangRunEnded === true ? `; Karteneffekt beendet den Run und sperrt weitere Runs bis zur Zahlung von ${creditText(runnerRunLockCreditCost ?? 2)}` : ""}${addedCounterAmount > 0 && addedCounterLabel ? `; Runner erhält ${addedCounterAmount} ${addedCounterLabel}` : ""}${hardwareWreckerEffect ? `; Karteneffekt: ${trashedCount} Hardware getrasht, ${damageAmount} Meat-Schaden${payload.damageCannotBePrevented === true ? " nicht verhinderbar" : ""}, Run endet` : ""}${hackerTrackerCountersAdded > 0 ? `; Hacker Tracker Central erhält ${hackerTrackerCountersAdded} Counter` : ""}.`
            : undefined;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Trace",
          `Korp ${corpBid}`,
          `Runner ${runnerBid}`,
          ...(traceValue !== undefined && runnerStrength !== undefined
            ? [`${traceValue}:${runnerStrength}`]
            : []),
          successful ? "Erfolg" : "Fehlschlag",
          ...(tagsAdded > 0
            ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
            : []),
          ...(addedCounterAmount > 0 && addedCounterLabel
            ? [`+${addedCounterAmount} ${addedCounterLabel}`]
            : []),
          ...(hardwareWreckerEffect
            ? [
                `Hardware -${trashedCount}`,
                `${damageAmount} Schaden`,
                "Run endet",
              ]
            : []),
          ...(payload.runnerRunEnded === true || payload.fangRunEnded === true
            ? ["Run endet", `Run-Sperre ${runnerRunLockCreditCost ?? 2}`]
            : []),
          ...(hackerTrackerCountersAdded > 0
            ? [`HTC +${hackerTrackerCountersAdded}`]
            : []),
        );
        break;
      }
      if (payload.traceStep === "post_bid_link") {
        const linkDelta = numberValue(payload.postBidTraceLinkDelta) ?? 0;
        const linkBonus = numberValue(payload.postBidTraceLinkBonus) ?? 0;
        const linkCost = numberValue(payload.postBidTraceLinkCostPaid) ?? 0;
        const linkDefinitionId = cardDefinitionIdValue(
          payload.postBidTraceLinkSourceDefinitionId,
        );
        const linkTitle =
          titleForDefinitionId(linkDefinitionId) ??
          cardTitle ??
          "eine Link-Fähigkeit";
        const runnerLink = numberValue(payload.runnerLink);
        const runnerStrength = numberValue(payload.runnerStrength);
        const traceValue = numberValue(payload.traceValue);
        const runnerBid = numberValue(payload.runnerBid) ?? 0;
        const corpBid = numberValue(payload.corpBid) ?? 0;
        const successful = payload.traceSuccessful === true;
        const resolved = typeof payload.traceSuccessful === "boolean";
        const tagsAdded = tagGainAmountFromPublicPayload(payload);
        const openedNext = payload.postBidTraceLinkChoiceOpened === true;
        const applied =
          payload.eventModificationDecision === "apply" && linkDelta > 0;
        category = "danger";
        importance = "important";
        visibility = "public";
        title = applied
          ? phrase(
              subject,
              `${linkTitle} für +${linkDelta} Link genutzt${resolved ? `; ${successful ? "Trace erfolgreich" : "Trace abgewehrt"}` : ""}`,
            )
          : resolved
            ? `Trace entschieden: ${traceParticipantLabel("corp", side)} ${creditText(corpBid)}, ${traceParticipantLabel("runner", side)} ${creditText(runnerBid)}; ${successful ? "Trace erfolgreich" : "Trace abgewehrt"}`
            : phrase(subject, "keine Post-Bid-Link-Fähigkeit genutzt");
        if (resolved && tagsAdded > 0)
          title = `${title}; ${runnerTagGainOutcomeText(side, tagsAdded)}`;
        description =
          resolved && traceValue !== undefined && runnerStrength !== undefined
            ? `Endstand: Trace ${traceValue} gegen Runner-Stärke ${runnerStrength}${linkBonus > 0 ? `; Post-Bid-Link: +${linkBonus}` : ""}.`
            : runnerLink !== undefined || runnerStrength !== undefined
              ? `Runner-Link: ${runnerLink ?? 0}${runnerStrength !== undefined ? `, Runner-Stärke: ${runnerStrength}` : ""}${openedNext ? "; weitere Link-Fähigkeiten verfügbar" : ""}.`
              : undefined;
        cardDefinitionId =
          cardDefinitionId ?? linkDefinitionId ?? sourceDefinitionId;
        cardTitle = applied ? linkTitle : cardTitle;
        chips.push(
          "Trace",
          ...(applied ? [linkTitle, `+${linkDelta} Link`] : ["Post-Bid-Link"]),
          ...(linkCost > 0
            ? [`-${linkCost} Credit${linkCost === 1 ? "" : "s"}`]
            : []),
          ...(linkBonus > 0 ? [`Gesamt +${linkBonus}`] : []),
          ...(traceValue !== undefined && runnerStrength !== undefined
            ? [`${traceValue}:${runnerStrength}`]
            : []),
          ...(resolved ? [successful ? "Erfolg" : "Fehlschlag"] : []),
          ...(tagsAdded > 0
            ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
            : []),
        );
        break;
      }
      if (abilityId === "arasaka_owns_you_flatline_replacement") {
        const preventedAmount =
          numberValue(payload.preventedAmount) ??
          numberValue(payload.originalAmount) ??
          0;
        const drawnCards = numberValue(payload.drawnCards) ?? 0;
        const removedTags = numberValue(payload.removedTags) ?? 0;
        const coreDamageRemoved = numberValue(payload.coreDamageRemoved) ?? 0;
        const debt = numberValue(payload.futureAgendaPointForfeitPending) ?? 0;
        category = "danger";
        importance = "critical";
        visibility = "public";
        title = phrase(
          subject,
          `${cardTitle ?? "Arasaka Owns You"} gespielt und ${preventedAmount} Schaden ersetzt`,
        );
        description = `${drawnCards} Karten nachgezogen, ${creditText(10)} erhalten, ${removedTags} Tag${removedTags === 1 ? "" : "s"} entfernt${coreDamageRemoved > 0 ? `, ${coreDamageRemoved} Core Damage entfernt` : ""}; die nächsten ${debt} Agenda-Punkte werden forfeitet.`;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Arasaka Owns You",
          "Flatline verhindert",
          "+10 Credits",
          "4 Aktionen Schuld",
          `${debt} Agenda-Punkte`,
        );
        break;
      }
      if (
        stringValue(payload.imminentEventType) === "add_tag" &&
        typeof payload.eventModificationDecision === "string"
      ) {
        const originalTags =
          numberValue(payload.originalAmount) ??
          numberValue(payload.tagsAdded) ??
          0;
        const finalTags =
          numberValue(payload.finalAmount) ??
          numberValue(payload.tagsAdded) ??
          Math.max(0, originalTags - (numberValue(payload.preventedTags) ?? 0));
        const preventedTags =
          numberValue(payload.preventedTags) ??
          Math.max(0, originalTags - finalTags);
        const trashedCardDefinitionId = cardDefinitionIdValue(
          payload.trashedCardDefinitionId,
        );
        const preventionSourceDefinitionId =
          payload.sourceTrashed === true && trashedCardDefinitionId
            ? trashedCardDefinitionId
            : sourceDefinitionId;
        const preventionSource =
          titleForDefinitionId(preventionSourceDefinitionId) ??
          sourceTitle ??
          cardTitle;
        const tagSourceDefinitionId =
          cardDefinitionIdValue(payload.accessEffectSourceDefinitionId) ??
          cardDefinitionIdValue(payload.ambushDefinitionId) ??
          (sourceDefinitionId !== preventionSourceDefinitionId
            ? sourceDefinitionId
            : undefined);
        const tagSource = titleForDefinitionId(tagSourceDefinitionId);
        category = "danger";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? preventionSourceDefinitionId;
        if (preventionSource) cardTitle = preventionSource;
        if (
          payload.eventModificationDecision === "apply" &&
          preventedTags > 0
        ) {
          title =
            payload.sourceTrashed === true && preventionSource
              ? phrase(
                  subject,
                  `${preventionSource} getrasht und ${tagCountText(preventedTags)}${tagSource ? ` durch ${tagSource}` : ""} verhindert`,
                )
              : phrase(
                  subject,
                  `${tagCountText(preventedTags)}${tagSource ? ` durch ${tagSource}` : ""}${preventionSource ? ` mit ${preventionSource}` : ""} verhindert`,
                );
          description =
            finalTags > 0
              ? `${tagCountText(finalTags)} bleibt übrig.`
              : undefined;
          chips.push(
            "Tag verhindert",
            `${preventedTags} verhindert`,
            ...(preventionSource ? [preventionSource] : []),
            ...(tagSource ? [tagSource] : []),
            ...(payload.sourceTrashed === true ? ["Source-Trash"] : []),
            ...(finalTags > 0 ? [`${finalTags} übrig`] : []),
          );
        } else {
          title = phrase(
            subject,
            tagSource
              ? `keine Tag-Prevention gegen ${tagSource} genutzt`
              : "keine Tag-Prevention genutzt",
          );
          description = `${sideLabel("runner")} hat ${tagCountText(finalTags)} erhalten.`;
          chips.push(
            "Tag-Prevention",
            "Nicht genutzt",
            ...(preventionSource ? [preventionSource] : []),
            ...(tagSource ? [tagSource] : []),
            ...(finalTags > 0
              ? [`+${finalTags} Tag${finalTags === 1 ? "" : "s"}`]
              : []),
          );
        }
        break;
      }
      if (
        payload.eventModificationDecision === "apply" &&
        numberValue(payload.preventedAmount) !== undefined
      ) {
        const preventedAmount = numberValue(payload.preventedAmount) ?? 0;
        const damageAmount = numberValue(payload.damageAmount);
        category = "danger";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${preventedAmount} Schaden${cardTitle ? ` mit ${cardTitle}` : ""} verhindert`,
        );
        description =
          damageAmount !== undefined
            ? `${damageAmount} Schaden bleibt übrig.`
            : undefined;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Prävention",
          `${preventedAmount} verhindert`,
          ...(damageAmount !== undefined ? [`${damageAmount} übrig`] : []),
        );
        break;
      }
      if (isDataFortReclamationInstallPayload(payload)) {
        const installedCount = numberValue(payload.installedCount) ?? 0;
        const installedIceCount = numberValue(payload.installedIceCount) ?? 0;
        const installedRootCount = numberValue(payload.installedRootCount) ?? 0;
        const temporaryCreditsProvided =
          numberValue(payload.temporaryCreditsProvided) ?? 0;
        const rezCandidateCount =
          numberValue(payload.dataFortReclamationRezCandidateCount) ?? 0;
        category = "hidden";
        importance = "important";
        visibility = "redacted";
        title = phrase(
          subject,
          `${cardCountText(installedCount)} mit Data Fort Reclamation installiert`,
        );
        description = `${installedIceCount} ICE und ${installedRootCount} Root-Karte${installedRootCount === 1 ? "" : "n"} wurden verdeckt installiert${rezCandidateCount > 0 ? "; anschließend kann daraus gerezzt werden" : ""}.`;
        chips.push(
          "Data Fort",
          `${installedCount} Install`,
          `${installedIceCount} ICE`,
          `${temporaryCreditsProvided} Temp-Credits`,
        );
        break;
      }
      if (hiddenZoneAction === "v162_priority_requisition_free_rez") {
        const targetDefinitionId = cardDefinitionIdValue(
          payload.priorityRequisitionTargetDefinitionId,
        );
        const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = targetDefinitionId ?? cardDefinitionId;
        title = phrase(
          subject,
          `${cardTitle ?? "ein ICE"} durch Priority Requisition kostenlos gerezzt`,
        );
        description = `Priority Requisition hat die Rez-Kosten auf ${creditText(rezCostPaid)} gesetzt.`;
        chips.push(
          "Priority Requisition",
          "Rez",
          `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
        );
        break;
      }
      if (isDataFortReclamationRezPayload(payload)) {
        const rezzedCount = numberValue(payload.rezzedCount) ?? 0;
        const rezzedIceCount = numberValue(payload.rezzedIceCount) ?? 0;
        const rezzedRootCount = numberValue(payload.rezzedRootCount) ?? 0;
        const temporaryCreditsSpent =
          numberValue(payload.temporaryCreditsSpent) ?? 0;
        const corpCreditsSpent = numberValue(payload.corpCreditsSpent) ?? 0;
        category = "card";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${cardCountText(rezzedCount)} aus Data Fort Reclamation gerezzt`,
        );
        description = `${rezzedIceCount} ICE und ${rezzedRootCount} Root-Karte${rezzedRootCount === 1 ? "" : "n"} wurden gerezzt; ${temporaryCreditsSpent} temporäre und ${corpCreditsSpent} normale Credits wurden ausgegeben.`;
        chips.push(
          "Data Fort",
          `${rezzedCount} Rez`,
          `${temporaryCreditsSpent} Temp`,
          `${corpCreditsSpent} Credits`,
        );
        break;
      }
      if (abilityId === "force_rez_or_trash_ice") {
        const targetDefinitionId = cardDefinitionIdValue(
          payload.targetCardDefinitionId,
        );
        const targetTitle = titleForDefinitionId(targetDefinitionId);
        const targetIceLabel =
          displayServerLabel(stringValue(payload.targetIcePositionLabel)) ??
          displayServerLabel(stringValue(payload.targetServerLabel)) ??
          "einem Server";
        const corpDecision = stringValue(payload.corpDecision);
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = targetDefinitionId ?? cardDefinitionId;
        if (corpDecision === "rez_ice") {
          const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
          title = phrase(
            subject,
            `entschieden, ${targetTitle ? `${targetTitle} als ${targetIceLabel}` : targetIceLabel} zu rezzen`,
          );
          description = `Rez-Kosten: ${creditText(rezCostPaid)}.`;
          chips.push(
            "Forged Activation Orders",
            "Rez",
            `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
            targetIceLabel,
          );
          break;
        }
        if (corpDecision === "trash_ice") {
          title = phrase(
            subject,
            `entschieden, ${targetTitle ? `${targetTitle} als ${targetIceLabel}` : targetIceLabel} zu trashen`,
          );
          chips.push("Forged Activation Orders", "Trashen", targetIceLabel);
          break;
        }
        title = phrase(
          subject,
          `${targetIceLabel} für Forged Activation Orders gewählt`,
        );
        chips.push("Forged Activation Orders", "Ziel", targetIceLabel);
        break;
      }
      if (hiddenZoneAction === "aardvark_rez_trash_worm") {
        category = "danger";
        importance = "important";
        visibility = "public";
        title = phrase(subject, "Aardvark gerezzt und Worm getrasht");
        cardDefinitionId =
          cardDefinitionId ??
          cardDefinitionIdValue(payload.publicRevealDefinitionId);
        chips.push("Aardvark", "Rez", "Worm Trash");
        break;
      }
      if (hiddenZoneAction === "aardvark_declined_worm_use") {
        category = "run";
        visibility = "public";
        title = phrase(subject, "Aardvark nicht gerezzt; Worm wurde genutzt");
        chips.push("Aardvark", "Kein Rez", "Worm");
        break;
      }
      if (abilityId === "successful_hq_run_pay_rez_cost_trash_rezzed_ice") {
        const targetDefinitionId = cardDefinitionIdValue(
          payload.targetCardDefinitionId,
        );
        const targetServerLabel = displayServerLabel(
          stringValue(payload.targetServerLabel),
        );
        const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
        category = "card";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${cardTitle ?? "ein gerezztes ICE"}${targetServerLabel ? ` in ${targetServerLabel}` : ""} getrasht und ${creditText(rezCostPaid)} bezahlt`,
        );
        cardDefinitionId =
          targetDefinitionId ?? cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Core Command",
          "Trashen",
          `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
          ...(targetServerLabel ? [targetServerLabel] : []),
        );
        break;
      }
      if (abilityId === "successful_hq_run_corp_pay_to_retain_hq") {
        const retainedCount = numberValue(payload.retainedCount) ?? 0;
        const discardedCount = numberValue(payload.discardedCount) ?? 0;
        const creditsPaid = retainedCount * 2;
        const isYou = subject === "Du";
        category = "hidden";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId ?? 325;
        title = `Synchronized Attack on HQ: ${subject} ${isYou ? "behältst" : "behält"} ${hqCardCountText(retainedCount)}, ${isYou ? "wirfst" : "wirft"} ${hqCardCountText(discardedCount)} verdeckt ab und ${isYou ? "bezahlst" : "bezahlt"} dafür ${creditText(creditsPaid)}.`;
        chips.push(
          "Synchronized Attack",
          `${retainedCount} behalten`,
          `${discardedCount} verdeckt abgeworfen`,
          `${creditsPaid} ${creditLabel(creditsPaid)}`,
        );
        break;
      }
      if (
        (hiddenZoneAction === "temporary_program_install" ||
          hiddenZoneAction === "p3_38_stack_or_trash_program_install") &&
        cardDefinitionIdValue(payload.installedProgramDefinitionId)
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "einer Kartenfähigkeit";
        const programDefinitionId = cardDefinitionIdValue(
          payload.installedProgramDefinitionId,
        );
        const programTitle =
          titleForDefinitionId(programDefinitionId) ?? "ein Programm";
        const sourceZone =
          searchDestination === "install_program" && searchReveal === "public"
            ? "Stack"
            : "Ablagestapel";
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = programDefinitionId;
        title = phrase(
          subject,
          `${programTitle} mit ${source} kostenlos und temporär aus dem ${sourceZone} im Rig installiert`,
        );
        description =
          payload.shuffled === true
            ? "Der Stack wurde danach gemischt; das Programm kehrt am Zugende auf die Hand zurück."
            : "Das Programm kehrt am Zugende auf die Hand zurück.";
        chips.push(
          source,
          sourceZone,
          "Kostenlos",
          "Installiert",
          "Temporär",
          ...(payload.shuffled === true ? ["Shuffle"] : []),
        );
        break;
      }
      if (hiddenZoneAction === "search_stack") {
        const installsProgram = searchDestination === "install_program";
        const destinationLabel = installsProgram ? "das Rig" : "Hand";
        const destinationPhrase = installsProgram ? "ins Rig" : "auf die Hand";
        const installFailed =
          installsProgram && payload.installSucceeded === false;
        const installPendingMemoryTrash =
          installsProgram && payload.installPendingMemoryTrash === true;
        const temporaryInstall = payload.temporaryInstall === true;
        category = searchReveal === "public" ? "card" : "hidden";
        importance = "important";
        visibility = searchReveal === "public" ? "public" : "redacted";
        title =
          searchReveal === "public"
            ? installPendingMemoryTrash
              ? phrase(
                  subject,
                  `${cardTitle ?? "ein Programm"} aus dem Stack vorgezeigt; MU muss freigemacht werden`,
                )
              : installFailed
                ? phrase(
                    subject,
                    `${cardTitle ?? "ein Programm"} aus dem Stack vorgezeigt, aber nicht installiert`,
                  )
                : phrase(
                    subject,
                    `${cardTitle ?? "ein Programm"} aus dem Stack vorgezeigt und ${installsProgram ? `im Rig installiert${temporaryInstall ? "; Rückkehr am Zugende" : ""}` : `${destinationPhrase} genommen`}`,
                  )
            : phrase(
                subject,
                `${cardCountText(numberValue(payload.selectedCount) ?? 1)} verdeckt aus dem Stack ${destinationPhrase} genommen`,
              );
        chips.push(
          "Stack",
          searchReveal === "public" ? "Vorgezeigt" : "Verdeckt",
          installPendingMemoryTrash
            ? "MU freimachen"
            : installFailed
              ? "Nicht installiert"
              : destinationLabel,
          ...(temporaryInstall ? ["Temporär"] : []),
          ...(payload.searchShuffleAfter === true || payload.shuffled === true
            ? ["Shuffle"]
            : []),
        );
        break;
      }
      if (
        hiddenZoneAction === "p3_37_search_stack_to_grip" ||
        hiddenZoneAction === "p3_37_search_trash_to_grip"
      ) {
        const searchesHeap = hiddenZoneAction === "p3_37_search_trash_to_grip";
        const revealedDefinitionId =
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionId;
        const revealedTitle =
          titleForDefinitionId(revealedDefinitionId) ?? cardTitle;
        const isPublicReveal =
          stringValue(payload.publicRevealKind) === "reveal" ||
          Boolean(cardDefinitionIdValue(payload.publicRevealDefinitionId)) ||
          Boolean(cardDefinitionId);
        const searchSource = isPublicReveal
          ? titleForDefinitionId(sourceDefinitionId)
          : undefined;
        category = isPublicReveal ? "card" : "hidden";
        importance = "important";
        visibility = isPublicReveal ? "public" : "redacted";
        title = isPublicReveal
          ? phrase(
              subject,
              searchesHeap
                ? `${searchSource ? `${searchSource} genutzt und ` : ""}${revealedTitle ?? "eine Karte"} aus der Ablage auf die Hand genommen`
                : `${searchSource ? `${searchSource} genutzt, ` : ""}${revealedTitle ?? "eine Karte"} aus dem Stack vorgezeigt und auf die Hand genommen`,
            )
          : phrase(
              subject,
              searchesHeap
                ? `${cardCountText(numberValue(payload.selectedCount) ?? 1)} aus der Ablage auf die Hand genommen`
                : `${cardCountText(numberValue(payload.selectedCount) ?? 1)} verdeckt aus dem Stack auf die Hand genommen`,
            );
        if (searchesHeap && revealedDefinitionId)
          cardDefinitionId = revealedDefinitionId;
        if (searchesHeap && revealedTitle) cardTitle = revealedTitle;
        if (searchesHeap) {
          cardText = undefined;
          cardDetailLines = [];
        }
        chips.push(
          ...(searchSource ? [searchSource] : []),
          searchesHeap ? "Ablage" : "Stack",
          ...(searchesHeap
            ? ["Hand", ...(revealedTitle ? [revealedTitle] : [])]
            : [
                isPublicReveal ? "Vorgezeigt" : "Verdeckt",
                "Hand",
                ...(payload.shufflePerformed === true ||
                payload.shuffled === true
                  ? ["Shuffle"]
                  : []),
              ]),
        );
        break;
      }
      if (hiddenZoneAction === "v1911_aujourdoui_top5") {
        const revealedTitles = titlesForDefinitionIds(
          stringValue(payload.publicRevealDefinitionIds),
        );
        const selectedCount =
          numberValue(payload.selectedCount) ?? revealedTitles.length;
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "Aujourd'Oui";
        const shuffleSuffix =
          payload.shuffled === true ? " und danach den Stack gemischt" : "";
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId =
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionId;
        title =
          selectedCount > 0
            ? phrase(
                subject,
                `${source} genutzt, ${revealedTitles.length > 0 ? revealedTitles.join(", ") : cardCountText(selectedCount)} vorgezeigt, auf die Hand genommen${shuffleSuffix}`,
              )
            : phrase(
                subject,
                `${source} genutzt, keine Programme aus den obersten 5 genommen${shuffleSuffix}`,
              );
        chips.push(
          source,
          "Top 5",
          selectedCount === 1 ? "1 Programm" : `${selectedCount} Programme`,
          ...(selectedCount > 0 ? ["Vorgezeigt", "Hand"] : ["Keine Auswahl"]),
          ...(payload.shuffled === true ? ["Shuffle"] : []),
        );
        break;
      }
      if (hiddenZoneAction === "v1911_short_circuit_search") {
        const programTitle =
          publicRevealTitleFromPayload(payload) ?? cardTitle ?? "ein Programm";
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "The Short Circuit";
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId =
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionId;
        title = phrase(
          subject,
          `${source} genutzt, ${programTitle} der Korp gezeigt und in die Hand genommen`,
        );
        description =
          payload.shuffled === true
            ? "Der Stack wurde danach gemischt."
            : undefined;
        chips.push(
          source,
          "Stack",
          "Vorgezeigt",
          "Hand",
          ...(payload.shuffled === true ? ["Shuffle"] : []),
        );
        break;
      }
      if (
        hiddenZoneAction ===
        "p3_38_look_top_stack_show_to_corp_then_install_matching"
      ) {
        const source =
          titleForDefinitionId(
            cardDefinitionIdValue(
              payload.revealedStackInstallSourceDefinitionId,
            ) ?? sourceDefinitionId,
          ) ??
          sourceTitle ??
          "Mystery Box";
        const backupId = cardDefinitionIdValue(
          payload.revealedStackInstallBackupSourceDefinitionId,
        );
        const revealCount = numberValue(payload.revealCount);
        const revealedText = mysteryBoxRevealedStackText(revealCount);
        const shuffled =
          payload.shufflePerformed === true || payload.shuffled === true;
        const selfTrashed = payload.selfTrashed === true;
        const installed =
          payload.installed === true ||
          (numberValue(payload.installedProgramCount) ?? 0) > 0 ||
          Boolean(cardDefinitionIdValue(payload.installedProgramDefinitionId));
        category = "run";
        importance = "important";
        visibility = "public";
        if (installed) {
          const programTitle =
            titleForDefinitionId(
              cardDefinitionIdValue(payload.installedProgramDefinitionId),
            ) ??
            publicRevealTitleFromPayload(payload) ??
            cardTitle ??
            "ein Programm";
          cardDefinitionId =
            cardDefinitionIdValue(payload.installedProgramDefinitionId) ??
            cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
            cardDefinitionId;
          title = phrase(
            subject,
            `${programTitle} mit ${source} gewählt und im Rig installiert`,
          );
          description = `${revealedText} der Korp gezeigt; ${source} ${backupId !== undefined ? "wurde auf Backup-Hardware gespeichert" : selfTrashed ? "wurde getrasht" : "bleibt installiert"}${shuffled ? "; der Stack wurde danach gemischt" : ""}.`;
          chips.push(
            source,
            mysteryBoxTopChip(revealCount),
            "Korp-Reveal",
            "Installiert",
            backupId !== undefined
              ? "Backup"
              : selfTrashed
                ? "Source-Trash"
                : "Bleibt installiert",
            ...(shuffled ? ["Shuffle"] : []),
          );
          break;
        }
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title =
          payload.programFound === false
            ? phrase(
                subject,
                `${source} bestätigt; kein installierbares Programm wurde gefunden`,
              )
            : phrase(
                subject,
                `${source} bestätigt; Runner-Programmauswahl geöffnet`,
              );
        description =
          payload.programFound === false
            ? `${revealedText} der Korp gezeigt; ${source} bleibt installiert${shuffled ? "; der Stack wurde danach gemischt" : ""}.`
            : `${revealedText} der Korp gezeigt; anschließend wählt der Runner ein installierbares Programm.`;
        chips.push(
          source,
          mysteryBoxTopChip(revealCount),
          "Korp-Reveal",
          payload.programFound === false
            ? "Keine Installation"
            : "Programmauswahl",
          selfTrashed ? "Source-Trash" : "Bleibt installiert",
          ...(shuffled ? ["Shuffle"] : []),
        );
        break;
      }
      if (hiddenZoneAction === "self_modifying_code_install_program") {
        const programTitle =
          publicRevealTitleFromPayload(payload) ?? cardTitle ?? "ein Programm";
        const installed =
          payload.installed === true || searchDestination === "runner_rig";
        const deferredForMemory = payload.installDeferredForMemory === true;
        const blockedReason = installBlockedReasonLabel(
          stringValue(payload.installBlockedReason),
        );
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId =
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionId;
        title = deferredForMemory
          ? phrase(
              subject,
              `${programTitle} aus dem Stack vorgezeigt; MU muss freigemacht werden`,
            )
          : installed
            ? phrase(
                subject,
                `${programTitle} aus dem Stack vorgezeigt und im Rig installiert`,
              )
            : phrase(
                subject,
                `${programTitle} aus dem Stack vorgezeigt, aber nicht installiert`,
              );
        description =
          !installed && !deferredForMemory && blockedReason
            ? `Grund: ${blockedReason}.`
            : undefined;
        chips.push(
          "Self-Modifying Code",
          "Stack",
          "Vorgezeigt",
          deferredForMemory
            ? "MU freimachen"
            : installed
              ? "Installiert"
              : "Nicht installiert",
          ...(payload.shuffled === true ? ["Shuffle"] : []),
        );
        break;
      }
      if (hiddenZoneAction === "self_modifying_code_free_mu") {
        const installedTitle =
          titleForDefinitionId(
            cardDefinitionIdValue(payload.installedProgramDefinitionId),
          ) ??
          publicRevealTitleFromPayload(payload) ??
          cardTitle ??
          "das gewählte Programm";
        const trashedTitles = titlesForDefinitionIds(
          stringValue(payload.trashedCardDefinitionIds),
        );
        const trashedCount =
          numberValue(payload.trashedCount) ?? trashedTitles.length;
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId =
          cardDefinitionIdValue(payload.installedProgramDefinitionId) ??
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionId;
        title = phrase(
          subject,
          `${installedTitle} nach MU-Auswahl im Rig installiert`,
        );
        description =
          trashedTitles.length > 0
            ? `Für MU getrasht: ${trashedTitles.join(", ")}.`
            : undefined;
        chips.push(
          "Self-Modifying Code",
          "MU freigemacht",
          "Installiert",
          ...(trashedCount > 0 ? [`${trashedCount} Trash`] : []),
        );
        break;
      }
      if (hiddenZoneAction === "sneak_preview_install_program") {
        const installPendingMemoryTrash =
          payload.installPendingMemoryTrash === true;
        const sourceLabel =
          stringValue(payload.searchSource) === "runner_heap"
            ? "Ablage"
            : "Stack";
        category = "card";
        importance = "important";
        visibility = "public";
        title = installPendingMemoryTrash
          ? phrase(
              subject,
              `${cardTitle ?? "ein Programm"} aus dem ${sourceLabel} gewählt; MU muss freigemacht werden`,
            )
          : phrase(
              subject,
              `${cardTitle ?? "ein Programm"} aus dem ${sourceLabel} kostenlos im Rig installiert; Rückkehr am Zugende`,
            );
        chips.push(
          sourceLabel,
          installPendingMemoryTrash ? "MU freimachen" : "Installiert",
          "Temporär",
        );
        break;
      }
      if (hiddenZoneAction === "sneak_preview_choose_source") {
        const sourceLabel =
          stringValue(payload.searchSource) === "runner_heap"
            ? "Ablage"
            : "Stack";
        category = "hidden";
        visibility = "redacted";
        title = phrase(
          subject,
          `${sourceLabel} als Sneak-Preview-Quelle gewählt`,
        );
        chips.push("Sneak Preview", sourceLabel);
        break;
      }
      if (
        hiddenZoneAction === "corp_hq_agenda_reveal" ||
        hiddenZoneAction ===
          "v1917_corporate_negotiating_center_hq_agenda_reveal"
      ) {
        const revealedTitles = publicRevealTitleList(
          payload.publicRevealTitles,
        );
        const revealedCount =
          numberValue(payload.revealedCount) ?? revealedTitles.length;
        const gainedCredits =
          numberValue(payload.gainedCredits) ?? revealedCount;
        const source = sourceTitle ?? "Corporate Negotiating Center";
        category = "agenda";
        importance = revealedCount > 0 ? "important" : "normal";
        visibility = "public";
        title =
          revealedCount > 0
            ? phrase(
                subject,
                `${agendaRevealCountText(revealedCount)} aus HQ durch ${source} vorgezeigt und ${creditText(gainedCredits)} erhalten`,
              )
            : phrase(subject, `keine Agenda aus HQ durch ${source} vorgezeigt`);
        description =
          revealedTitles.length > 0
            ? `Gezeigt: ${revealedTitles.join(", ")}. Timing: Start-of-turn.`
            : "Timing: Start-of-turn.";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = cardTitle ?? source;
        chips.push(
          source,
          "HQ Reveal",
          `${revealedCount} ${revealedCount === 1 ? "Agenda" : "Agenden"}`,
        );
        if (gainedCredits > 0)
          chips.push(`+${gainedCredits} ${creditLabel(gainedCredits)}`);
        chips.push("Start-of-turn");
        break;
      }
      if (hiddenZoneAction === "scored_agenda_hq_agenda_shuffle_credits") {
        const revealedTitles = publicRevealTitlesFromPayload(
          payload,
          context.cardPresentationsById,
        );
        const shownCount =
          numberValue(payload.shownCount) ?? revealedTitles.length;
        const shuffledIntoRndCount =
          numberValue(payload.shuffledIntoRndCount) ?? shownCount;
        const combinedAgendaPoints =
          numberValue(payload.combinedAgendaPoints) ?? 0;
        const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "Corporate Downsizing";
        const agendaPointsText = `${combinedAgendaPoints} Agendapunkt${combinedAgendaPoints === 1 ? "" : "e"}`;
        category = "agenda";
        importance = shownCount > 0 ? "important" : "normal";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId ?? cardDefinitionId;
        cardTitle = source;
        title =
          shownCount > 0
            ? phrase(
                subject,
                `${agendaRevealCountText(shownCount)} aus HQ mit ${source} vorgezeigt, ${cardCountText(shuffledIntoRndCount)} in F&E gemischt und ${creditText(gainedCredits)} erhalten`,
              )
            : phrase(
                subject,
                `mit ${source} keine Agenda aus HQ vorgezeigt, keine Karte in F&E gemischt und ${creditText(gainedCredits)} erhalten`,
              );
        description = [
          revealedTitles.length > 0
            ? `Gezeigt: ${joinChronicleParts(revealedTitles)}.`
            : undefined,
          `Kombinierte Agendapunkte: ${agendaPointsText}.`,
        ]
          .filter((part): part is string => Boolean(part))
          .join(" ");
        chips.push(
          source,
          "HQ Reveal",
          `${shownCount} ${shownCount === 1 ? "Agenda" : "Agenden"}`,
          agendaPointsText,
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          `${shuffledIntoRndCount} nach F&E`,
        );
        break;
      }
      if (
        hiddenZoneAction ===
        "schematics_search_engine_expose_installed_cards_finish"
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "Schematics Search Engine";
        category = "hidden";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = cardTitle ?? source;
        title = phrase(
          subject,
          `das Ansehen der durch ${source} aufgedeckten installierten Korp-Karten beendet`,
        );
        chips.push(source, "Expose", "Ansehen beendet");
        break;
      }
      if (hiddenZoneAction === "expose_installed_card_review") {
        const exposedTitle =
          publicRevealTitleFromPayload(payload) ??
          titleForDefinitionId(cardDefinitionId) ??
          cardTitle ??
          "eine installierte Korp-Karte";
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "eine Kartenfähigkeit";
        const location = exposedInstalledCardLocation(payload);
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId =
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionId;
        cardTitle = exposedTitle;
        title = phrase(
          subject,
          `mit ${source} ${exposedTitle}${location?.sentenceSuffix ?? ""} vorübergehend offengelegt`,
        );
        chips.push(source, "Expose", ...(location ? [location.chip] : []));
        break;
      }
      if (hiddenZoneAction === "p3_33_private_look") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "eine Karte";
        category = "hidden";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${source} genutzt und ${privateLookActionText(payload)}`,
        );
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(source, ...privateLookChips(payload));
        break;
      }
      if (
        hiddenZoneAction === "superior_net_barriers_reveal_walls" ||
        hiddenZoneAction === "encryption_breakthrough_reveal_code_gates"
      ) {
        const revealedCount = numberValue(payload.revealedCount) ?? 0;
        const rezzedCount = numberValue(payload.rezzedMatchingIceCount) ?? 0;
        const countedCount =
          numberValue(payload.countedMatchingIceCount) ??
          revealedCount + rezzedCount;
        const gainedCredits =
          numberValue(payload.gainedCredits) ?? countedCount;
        const source =
          hiddenZoneAction === "superior_net_barriers_reveal_walls"
            ? "Superior Net Barriers"
            : "Encryption Breakthrough";
        const subtypeLabel =
          hiddenZoneAction === "superior_net_barriers_reveal_walls"
            ? "Wall"
            : "Code Gate";
        category = "agenda";
        importance = gainedCredits > 0 ? "important" : "normal";
        visibility = "public";
        title = phrase(
          subject,
          `${source} genutzt: ${revealedCount} ${subtypeLabel}${revealedCount === 1 ? "" : "s"} aufgedeckt, ${creditText(gainedCredits)} erhalten`,
        );
        description = `${countedCount} ${subtypeLabel}${countedCount === 1 ? "" : "s"} waren aufgedeckt oder gerezzt; davon ${rezzedCount} bereits gerezzt.`;
        chips.push(
          source,
          `${revealedCount} Reveal`,
          `${rezzedCount} Rez`,
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
        );
        break;
      }
      if (
        stringValue(payload.accessReplacement) ===
        "reveal_rd_until_agenda_store_in_hq"
      ) {
        const summary = gypsyScheduleAnalyzerChronicleSummary(
          payload,
          cardTitle,
          context.cardPresentationsById,
        );
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(subject, summary.title);
        description = summary.description;
        cardDefinitionId = cardDefinitionId ?? summary.cardDefinitionId;
        cardTitle = summary.sourceTitle;
        chips.push(...summary.chips);
        break;
      }
      if (hiddenZoneAction === "classic_corporate_shuffle_hq_to_rd") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "Corporate Shuffle";
        const movedCount = numberValue(payload.movedCount) ?? 0;
        category = "hidden";
        visibility = "public";
        title = phrase(
          subject,
          movedCount > 0
            ? `mit ${source} eine verdeckte HQ-Karte in F&E gemischt`
            : `${source} ohne verschobene HQ-Karte abgeschlossen`,
        );
        description =
          "Die Identität der gewählten HQ-Karte bleibt für den Runner verborgen.";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(source, "HQ → F&E", "Verdeckt");
        break;
      }
      if (
        hiddenZoneAction === "v1922_corp_archives_to_hq" &&
        numberValue(payload.archivesRevealCount) !== undefined
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "Reclamation Project";
        const revealCount = numberValue(payload.archivesRevealCount) ?? 0;
        const revealedTitles = (stringValue(payload.archivesRevealTitles) ?? "")
          .split(",")
          .map((title) => title.trim())
          .filter(Boolean);
        category = "card";
        importance = revealCount > 0 ? "important" : "normal";
        visibility = "public";
        title = phrase(
          subject,
          revealCount > 0
            ? `mit ${source} ${revealCount === 1 ? "ein ICE" : `${revealCount} ICE`} aus Archiv gezeigt und nach HQ genommen`
            : `mit ${source} kein ICE aus Archiv gewählt`,
        );
        description =
          revealedTitles.length > 0
            ? `Gezeigt: ${joinChronicleParts(revealedTitles)}.`
            : "Es wurde keine Karte gezeigt oder nach HQ genommen.";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(
          source,
          revealCount > 0 ? `${revealCount} Reveal` : "Keine Auswahl",
          ...revealedTitles,
          "Archiv → HQ",
        );
        break;
      }
      if (hiddenZoneAction === "successful_run_temporary_encounter") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          stringValue(payload.fortWindowSourceTitle) ??
          "Dr. Dreff";
        const selectedIceTitle = titleForDefinitionId(
          cardDefinitionIdValue(payload.publicRevealDefinitionId),
        );
        const selectedIce = selectedIceTitle ?? "ein ICE aus HQ";
        const selectedIceWithOrigin = selectedIceTitle
          ? `${selectedIceTitle} aus HQ`
          : selectedIce;
        const paid = numberValue(payload.rezCostPaid) ?? 0;
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${source} genutzt und ${selectedIceWithOrigin} für eine zusätzliche Begegnung gewählt`,
        );
        description = `Der Run ist noch nicht erfolgreich. Der Runner muss ${selectedIce} passieren; danach wird das temporäre ICE getrasht.${paid > 0 ? ` Die Korp hat ${creditText(paid)} bezahlt.` : ""}`;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(
          source,
          selectedIce,
          "Temporäre Begegnung",
          ...(paid > 0 ? [creditText(paid)] : []),
        );
        break;
      }
      if (hiddenZoneAction === "successful_run_intervention_declined") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          stringValue(payload.fortWindowSourceTitle) ??
          "Dr. Dreff";
        category = "run";
        visibility = "public";
        title = phrase(subject, `auf ${source} verzichtet`);
        description =
          "Es wurde kein ICE aus HQ gewählt; der erfolgreiche Run setzt mit dem Zugriff fort.";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(source, "Verzicht", "Run läuft weiter");
        break;
      }
      const progress = corpDrawPublicProgress(payload);
      if (progress) {
        const source = titleForDefinitionId(progress.sourceDefinitionId);
        if (!source) throw Error("chronicle_corp_draw_source_missing");
        category = "card";
        visibility = "public";
        title = `${source}: ${subject} — ${cardCountText(progress.drawnCount)} gezogen; die anschließende Auswahl ist noch offen.`;
        break;
      }
      if (mergedCardResolverEffect && mergedCardResolverEffect.suffix) {
        category = "card";
        title = phrase(
          subject,
          `${cardTitle ?? mergedCardResolverEffect.sourceTitle ?? "eine Karte"} genutzt und ${mergedCardResolverEffect.suffix}`,
        );
        chips.push(...mergedCardResolverEffect.chips);
        break;
      }
      category = "system";
      visibility = "system";
      title = phrase(subject, "eine Entscheidung beantwortet");
      chips.push("Choice");
      break;
    case "mandatory_draw":
      category = "turn";
      title = phrase(subject, `${possessiveFor(subject)} Pflichtkarte gezogen`);
      chips.push("Pflichtkarte", ...(turnChip ? [turnChip] : []));
      break;
    case "activated_card_ability":
      if (hiddenZoneAction === "p3_37_search_stack_to_grip") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "eine Kartenfähigkeit";
        const searchesForProgram =
          stringValue(payload.searchFilter) === "program";
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(
          subject,
          `${source} genutzt, um den Stack nach ${searchesForProgram ? "einem Programm" : "einer passenden Karte"} zu durchsuchen`,
        );
        chips.push(
          source,
          "Stack-Suche",
          searchesForProgram ? "Programm" : "Karte",
        );
        break;
      }
      if (stringValue(payload.accessReplacement) === "archives_faceup_to_rd") {
        const movedCount = numberValue(payload.movedCount) ?? 0;
        const shuffledCount =
          numberValue(payload.shuffledFaceUpArchivesCount) ?? movedCount;
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "Record Reconstructor";
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${source} genutzt: ${openArchivesCardCountText(movedCount)} oben auf F&E gelegt`,
        );
        description = `${openArchivesCardCountText(shuffledCount)} wurden vorher gemischt; es gab keinen normalen Archiv-Zugriff.`;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(source, "Archiv", "F&E", `${movedCount} bewegt`);
        break;
      }
      if (hiddenZoneAction === "p3_33_private_look") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "eine Karte";
        const lookText = privateLookActionText(payload);
        category = "hidden";
        importance = "important";
        visibility = "public";
        title = phrase(subject, `${source} genutzt und ${lookText}`);
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(source, ...privateLookChips(payload));
        break;
      }
      if (
        hiddenZoneAction === "p3_38_move_top_trash_to_grip" ||
        (payload.returnedToGrip === true &&
          stringValue(payload.sourceZone) === "heap" &&
          stringValue(payload.destinationZone) === "grip")
      ) {
        const returnedCount =
          numberValue(payload.returnedCount) ??
          numberValue(payload.movedCardCount) ??
          1;
        const returnedDefinitionId =
          cardDefinitionIdValue(payload.returnedCardDefinitionId) ??
          cardDefinitionIdValue(payload.targetDefinitionId) ??
          cardDefinitionIdValue(payload.targetCardDefinitionId);
        const returnedTitle = titleForDefinitionId(returnedDefinitionId);
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "eine Karte";
        category = "card";
        importance = "important";
        visibility = "public";
        title = returnedTitle
          ? phrase(
              subject,
              `${source} genutzt und ${returnedTitle} aus der Ablage auf die Hand genommen`,
            )
          : phrase(
              subject,
              `${source} genutzt und ${cardCountText(returnedCount)} aus der Ablage auf die Hand genommen`,
            );
        if (returnedDefinitionId) cardDefinitionId = returnedDefinitionId;
        if (returnedTitle) cardTitle = returnedTitle;
        cardText = undefined;
        cardDetailLines = [];
        chips.push(
          source,
          "Ablage",
          "Hand",
          ...(returnedTitle ? [returnedTitle] : [`${returnedCount} bewegt`]),
        );
        break;
      }
      if (mergedCardResolverEffect) {
        const cardResolverEffect = mergedCardResolverEffect;
        category = cardResolverEffect.category ?? "card";
        title = phrase(
          subject,
          `${cardTitle ?? cardResolverEffect.sourceTitle ?? "eine Karte"} genutzt${cardResolverEffect.suffix ? ` und ${cardResolverEffect.suffix}` : ""}`,
        );
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push("Ability", ...cardResolverEffect.chips);
        break;
      }
      category = "card";
      title = phrase(subject, `${cardTitle ?? "eine Karte"} genutzt`);
      chips.push("Ability");
      break;
    case "gain_credit":
      if (abilityId === "pay_to_remove_run_lock") {
        const paid = numberValue(payload.runnerRunLockCreditCost) ?? 0;
        category = "run";
        importance = "important";
        title = phrase(
          subject,
          `die Run-Sperre für ${creditText(paid)} entfernt`,
        );
        chips.push("Run-Sperre weg", `${paid} ${creditLabel(paid)}`);
        break;
      }
      if (abilityId === "remove_runner_trace_counter") {
        const removed = numberValue(payload.removedCounterAmount) ?? 1;
        const remaining = numberValue(payload.remainingCounters) ?? 0;
        const paid = numberValue(payload.counterRemoveCreditCost);
        const counterText = counterLabel(payload.counterType);
        category = "card";
        importance = "important";
        title = phrase(subject, `${removed} ${counterText} entfernt`);
        chips.push(
          counterText,
          `-${removed}`,
          `${remaining} übrig`,
          ...(paid !== undefined ? [`${paid} ${creditLabel(paid)}`] : []),
        );
        break;
      }
      if (
        isExposeServerCardPayload(payload) ||
        payload.revealKind === "expose"
      ) {
        const sourceTitle = sourceTitleFromActionLabel(label);
        category = "card";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${cardTitle ?? "eine Korp-Karte"}${serverLabel ? ` in ${serverLabel}` : ""}${sourceTitle ? ` mit ${sourceTitle}` : ""} vorübergehend offengelegt`,
        );
        chips.push(
          "Expose",
          ...(serverLabel ? [serverLabel] : []),
          ...(sourceTitle ? [sourceTitle] : []),
        );
        break;
      }
      if (payload.traceStarted === true) {
        const traceLimit = numberValue(payload.traceLimit);
        category = "danger";
        importance = "important";
        visibility = "public";
        title = traceStartTitle(subject, cardTitle, traceLimit);
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Trace",
          ...(traceLimit !== undefined ? [`Limit ${traceLimit}`] : []),
        );
        break;
      }
      if (
        agendaAbility === "corporate_coup" ||
        agendaAbility === "political_coup"
      ) {
        const gainedCredits =
          amount ?? numberValue(payload.removePowerCounterAmount) ?? 0;
        const spentCredits =
          numberValue(payload.spentPowerCounters) ??
          numberValue(payload.removePowerCounterAmount) ??
          gainedCredits;
        const remainingCredits = numberValue(payload.remainingPowerCounters);
        category = "economy";
        importance = "important";
        title = phrase(
          subject,
          `${creditText(gainedCredits)} von ${cardTitle ?? "der Coup-Agenda"} genommen`,
        );
        chips.push(
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          `${spentCredits} ${creditLabel(spentCredits)} von Karte`,
          ...(remainingCredits !== undefined
            ? [`${remainingCredits} ${creditLabel(remainingCredits)} übrig`]
            : []),
        );
        break;
      }
      if (
        hiddenZoneAction === "superior_net_barriers_reveal_walls" ||
        hiddenZoneAction === "encryption_breakthrough_reveal_code_gates"
      ) {
        const revealedCount = numberValue(payload.revealedCount) ?? 0;
        const rezzedCount = numberValue(payload.rezzedMatchingIceCount) ?? 0;
        const countedCount =
          numberValue(payload.countedMatchingIceCount) ??
          revealedCount + rezzedCount;
        const gainedCredits =
          numberValue(payload.gainedCredits) ?? countedCount;
        const source =
          hiddenZoneAction === "superior_net_barriers_reveal_walls"
            ? "Superior Net Barriers"
            : "Encryption Breakthrough";
        const subtypeLabel =
          hiddenZoneAction === "superior_net_barriers_reveal_walls"
            ? "Wall"
            : "Code Gate";
        category = "agenda";
        importance = gainedCredits > 0 ? "important" : "normal";
        visibility = "public";
        title = phrase(
          subject,
          `${source} genutzt: ${revealedCount} ${subtypeLabel}${revealedCount === 1 ? "" : "s"} aufgedeckt, ${creditText(gainedCredits)} erhalten`,
        );
        description = `${countedCount} ${subtypeLabel}${countedCount === 1 ? "" : "s"} waren aufgedeckt oder gerezzt; davon ${rezzedCount} bereits gerezzt.`;
        chips.push(
          source,
          `${revealedCount} Reveal`,
          `${rezzedCount} Rez`,
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
        );
        break;
      }
      if (agendaAbility) {
        category =
          agendaAbility.includes("trace") ||
          agendaAbility.includes("solo") ||
          agendaAbility.includes("kali")
            ? "danger"
            : "agenda";
        importance = "important";
        title = phrase(
          subject,
          `${cardTitle ?? "eine gescorte Agenda"} genutzt`,
        );
        chips.push("Agenda-Aktion");
        break;
      }
      if (hiddenZoneAction === "v1911_short_circuit_search") {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          cardTitle ??
          "The Short Circuit";
        category = "card";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(
          subject,
          `${source} genutzt und eine Stack-Suche geöffnet`,
        );
        chips.push(source, "Stack-Suche");
        break;
      }
      if (abilityId === "deterministic_die_probe") {
        const dieRoll = payloadRandomRoll(payload);
        category = "card";
        importance = "important";
        title = phrase(
          subject,
          `${cardTitle ?? "eine Kartenfähigkeit"} aktiviert${dieRoll !== undefined ? ` und eine ${dieRoll} gewürfelt` : ""}`,
        );
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Würfel",
          ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        );
        break;
      }
      if (abilityId === "schlaghund_tag_damage") {
        const dieRoll = payloadRandomRoll(payload);
        const runnerTags = numberValue(payload.runnerTags);
        const thresholdMet = payload.tagThresholdMet === true;
        const damageAmount = numberValue(payload.damageAmount) ?? 0;
        category = thresholdMet ? "danger" : "card";
        importance = thresholdMet ? "critical" : "important";
        title = phrase(
          subject,
          `Schlaghund aktiviert${dieRoll !== undefined ? ` und eine ${dieRoll} gewürfelt` : ""}`,
        );
        description = thresholdMet
          ? `${runnerTags ?? 0} Tags reichen aus: ${damageAmount} Meat Damage und Schlaghund wird getrasht.`
          : `${runnerTags ?? 0} Tags reichen nicht aus.`;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Schlaghund",
          ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
          `${runnerTags ?? 0} Tags`,
          thresholdMet ? "Damage" : "Kein Schaden",
        );
        break;
      }
      category = "economy";
      title = phrase(subject, `${creditText(amount ?? 1)} genommen`);
      chips.push(`+${amount ?? 1} ${creditLabel(amount ?? 1)}`);
      break;
    case "draw_card":
      category = "card";
      title = phrase(subject, `${cardCountText(amount ?? 1)} gezogen`);
      chips.push(amount && amount > 1 ? `${amount} Karten` : "Karte ziehen");
      break;
    case "install_card":
      {
        if (
          abilityId === "runner_program_trash_before_install" &&
          payloadBooleanValue(payload, "installDeferredForMemory") === true
        ) {
          const pendingDefinitionId =
            definitionIdFromRecord(
              payload.targets,
              "installedProgramDefinitionId",
            ) ?? sourceDefinitionId;
          const pendingTitle =
            titleForDefinitionId(pendingDefinitionId) ??
            sourceTitle ??
            cardTitle ??
            "das Programm";
          category = "card";
          visibility = "public";
          cardDefinitionId = pendingDefinitionId ?? cardDefinitionId;
          cardTitle = pendingTitle;
          title = phrase(
            subject,
            `${pendingTitle} zur Installation ausgewählt; dafür muss zuerst MU freigemacht werden`,
          );
          description =
            "Die Installation wird erst nach der Programmtrash-Auswahl abgeschlossen.";
          chips.push(pendingTitle, "Install ausstehend", "MU freimachen");
          break;
        }
        const installEffect = mergedCardResolverEffect;
        const installSuffix = installEffect?.suffix
          ? ` und ${installEffect.suffix}`
          : "";
        const deckReplacementSuffix = runnerHardwareDeckReplacementSuffix(
          payload,
          context.cardPresentationsById,
        );
        if (actor === "runner" && selectedServerLabel) {
          category = "card";
          title = phrase(
            subject,
            `${cardTitle ?? "eine Karte"} auf ${selectedServerLabel} ausgerichtet installiert${installSuffix}${deckReplacementSuffix}`,
          );
          chips.push(
            "Install",
            "Resource",
            selectedServerLabel,
            ...(installEffect?.chips ?? []),
            ...runnerHardwareDeckReplacementChips(
              payload,
              context.cardPresentationsById,
            ),
          );
        } else if (
          actor === "runner" &&
          payload.hiddenRunnerResourceInstall === true
        ) {
          category = "hidden";
          visibility = "redacted";
          title = phrase(
            subject,
            `eine verdeckte Ressource installiert${installSuffix}`,
          );
          chips.push("Verdeckt", "Ressource", ...(installEffect?.chips ?? []));
        } else if (actor === "corp" && (redactedKind || !cardTitle)) {
          category = "hidden";
          visibility = "redacted";
          title = phrase(
            subject,
            `eine verdeckte Karte${installLocation(serverLabel, zoneLabel, label)} installiert`,
          );
          chips.push(
            "Verdeckt",
            installAreaFromPayload(serverLabel, zoneLabel, label),
          );
        } else {
          category = installEffect?.category ?? "card";
          title = phrase(
            subject,
            `${cardTitle ?? "eine Karte"}${installDestinationForTitle(actor, serverLabel, zoneLabel, label)} installiert${installSuffix}${deckReplacementSuffix}`,
          );
          chips.push(
            "Install",
            installAreaFromPayload(serverLabel, zoneLabel, label),
            ...(installEffect?.chips ?? []),
            ...runnerHardwareDeckReplacementChips(
              payload,
              context.cardPresentationsById,
            ),
          );
        }
      }
      break;
    case "play_event":
    case "play_operation":
      if (
        actionType === "play_event" &&
        abilityId === "program_install_action_bundle"
      ) {
        const gainedActions = numberValue(payload.gainedActions) ?? 0;
        const temporaryCredits =
          numberValue(payload.temporaryProgramInstallCredits) ?? 0;
        const remaining = numberValue(
          payload.valuPakProgramInstallActionsRemaining,
        );
        category = "turn";
        importance = "important";
        title = phrase(
          subject,
          `${cardTitle ?? "Valu-Pak Software Bundle"} gespielt und ${gainedActions} Programminstall-Aktionen erhalten`,
        );
        description =
          temporaryCredits > 0
            ? `${temporaryCredits} temporärer Credit ist nur für Programminstallationen verfügbar.`
            : undefined;
        chips.push(
          "Event",
          `+${gainedActions} Aktionen`,
          ...(temporaryCredits > 0
            ? [`+${temporaryCredits} Install-Credit`]
            : []),
          ...(remaining !== undefined ? [`${remaining} offen`] : []),
        );
        break;
      }
      if (
        actionType === "play_operation" &&
        abilityId === "install_action_bundle"
      ) {
        const gainedActions = numberValue(payload.gainedActions) ?? 0;
        const remaining = numberValue(
          payload.edgerunnerTempsInstallActionsRemaining,
        );
        category = "turn";
        importance = "important";
        title = phrase(
          subject,
          `${cardTitle ?? "Edgerunner, Inc., Temps"} gespielt und ${gainedActions} Installaktionen erhalten`,
        );
        chips.push(
          "Operation",
          `+${gainedActions} Installaktionen`,
          ...(remaining !== undefined ? [`${remaining} offen`] : []),
        );
        break;
      }
      if (actionType === "play_event" && playfulAiDiceLoop) {
        const dieRoll = payloadRandomRoll(payload);
        const dieRolls = numberArrayValue(
          payload.playfulAiDieRolls ?? payload.randomDiceLoopRolls,
        );
        const choiceOpened =
          (payload.playfulAiChoiceOpened ??
            payload.randomDiceSplitChoiceOpened) === true;
        const complete =
          (payload.playfulAiComplete ?? payload.randomDiceLoopComplete) ===
          true;
        category = "card";
        importance = choiceOpened ? "important" : "normal";
        title = phrase(
          subject,
          `${cardTitle ?? "Playful AI"} gespielt${dieRoll !== undefined ? ` und eine ${dieRoll} gewürfelt` : ""}`,
        );
        description = choiceOpened
          ? "Der Wurf öffnet eine Entscheidung: Credits nehmen oder Würfel beiseitelegen."
          : complete
            ? "Die Playful-AI-Schleife ist ohne weitere Entscheidung abgeschlossen."
            : undefined;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          actionType === "play_event" ? "Event" : "Operation",
          "Playful AI",
          ...playfulAiRollChips(dieRolls, dieRoll),
          choiceOpened ? "Choice" : "Fertig",
        );
        break;
      }
      if (
        actionType === "play_event" &&
        abilityId === "three_dice_gain_credits"
      ) {
        const dieRolls = numberArrayValue(payload.randomDiceLoopRolls);
        const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "Finders Keepers";
        category = "economy";
        importance = "important";
        visibility = "public";
        const rollTitlePart =
          dieRolls.length > 0 ? `Würfe ${dieRolls.join(", ")} und ` : "";
        title = phrase(
          subject,
          `${source} gespielt: ${rollTitlePart}${creditText(gainedCredits)} erhalten`,
        );
        description =
          dieRolls.length > 0
            ? `Die drei öffentlichen Würfel ergeben ${creditText(gainedCredits)}.`
            : `${creditText(gainedCredits)} durch öffentliche Würfel erhalten.`;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(
          "Event",
          source,
          dieRolls.length > 0 ? `Würfe ${dieRolls.join(", ")}` : "Würfel",
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
        );
        break;
      }
      if (payload.traceStarted === true) {
        const traceLimit = numberValue(payload.traceLimit);
        category = "danger";
        importance = "important";
        visibility = "public";
        title = traceStartTitle(subject, cardTitle, traceLimit);
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Trace",
          ...(traceLimit !== undefined ? [`Limit ${traceLimit}`] : []),
          actionType === "play_event" ? "Event" : "Operation",
        );
        break;
      }
      if (
        actionType === "play_event" &&
        stringValue(payload.accessReplacement) ===
          "reveal_rd_until_agenda_store_in_hq"
      ) {
        const summary = gypsyScheduleAnalyzerChronicleSummary(
          payload,
          cardTitle,
          context.cardPresentationsById,
        );
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(subject, summary.title);
        description = summary.description;
        cardDefinitionId = cardDefinitionId ?? summary.cardDefinitionId;
        cardTitle = summary.sourceTitle;
        chips.push(...summary.chips);
        break;
      }
      if (
        actionType === "play_event" &&
        stringValue(payload.accessReplacement) &&
        !isRunCreditLossReplacementPayload(payload)
      ) {
        const creditLoss = numberValue(payload.creditLoss) ?? 0;
        const tagsAdded = numberValue(payload.tagsAdded) ?? 0;
        const corpDrawnCount = numberValue(payload.corpDrawnCount) ?? 0;
        const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
        const effectParts = accessReplacementEffectParts(
          creditLoss,
          tagsAdded,
          corpDrawnCount,
          gainedCredits,
        );
        category =
          tagsAdded > 0 ? "danger" : creditLoss > 0 ? "economy" : "run";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${cardTitle ?? "eine Karte"} gespielt: ${effectParts.join(", ")}`,
        );
        description =
          "Der erfolgreiche Run wurde ohne Zugriff auf verdeckte Korp-Karten ersetzt.";
        chips.push(
          "Event",
          "Access ersetzt",
          ...(creditLoss > 0 ? [`Korp -${creditLoss}`] : []),
          ...(tagsAdded > 0
            ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
            : []),
          ...(corpDrawnCount > 0 ? [`Korp zieht ${corpDrawnCount}`] : []),
          ...(gainedCredits > 0 ? [`Runner +${gainedCredits}`] : []),
        );
        break;
      }
      if (
        actionType === "play_event" &&
        isExposeOutermostIceEachDataFortPayload(payload)
      ) {
        const exposedCount = numberValue(payload.revealedCount) ?? 0;
        const serverLabels = (stringValue(payload.exposedServerLabels) ?? "")
          .split(",")
          .map((label) => displayServerLabel(label.trim()))
          .filter((label): label is string => Boolean(label));
        category = "card";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${cardTitle ?? "Ice and Data's Guide to the Net"} gespielt und ${cardCountText(exposedCount)} äußerstes ICE aufgedeckt`,
        );
        description =
          serverLabels.length > 0
            ? `Betroffene Remotes: ${serverLabels.join(", ")}.`
            : undefined;
        chips.push("Event", "Expose", `${exposedCount} ICE`, ...serverLabels);
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        break;
      }
      if (
        actionType === "play_event" &&
        stringValue(payload.runnerEventAbility) ===
          "do_the_drine_unpreventable_core_damage_for_credits"
      ) {
        const damageAmount =
          numberValue(payload.damageAmount) ?? numberValue(payload.xValue) ?? 0;
        const gainedCredits = numberValue(payload.gainedCredits) ?? 0;
        const cardsTrashed = numberValue(payload.cardsTrashed) ?? damageAmount;
        const maxHandSizeAfter = numberValue(payload.runnerMaxHandSizeAfter);
        category = "danger";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        title = phrase(
          subject,
          `${cardTitle ?? "Do the 'Drine"} gespielt: ${damageAmount} Core Damage gewählt und ${creditText(gainedCredits)} erhalten`,
        );
        description = `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} von der Hand in die Ablage bewegt; der Damage konnte nicht verhindert werden${maxHandSizeAfter !== undefined ? `; Handlimit danach: ${maxHandSizeAfter}` : ""}`;
        chips.push(
          "Event",
          `${damageAmount} Core Damage`,
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          `${cardsTrashed} Ablage`,
          "Unverhinderbar",
        );
        break;
      }
      const playEffect = mergedCardResolverEffect ?? effect;
      category = playEffect.category ?? category;
      if (actionType === "play_event" && payload.runnerEventRun === true) {
        const target =
          serverLabel ?? selectedServerLabel ?? runTargetFromLabel(label);
        category = "run";
        importance = "important";
        title = phrase(
          subject,
          `${cardTitle ?? playEffect.sourceTitle ?? "eine Karte"} gespielt und einen Run auf ${target} gestartet`,
        );
        chips.push("Event", "Run", target, ...playEffect.chips);
        break;
      }
      title = phrase(
        subject,
        `${cardTitle ?? playEffect.sourceTitle ?? "eine Karte"} gespielt${playEffect.suffix ? ` und ${playEffect.suffix}` : ""}`,
      );
      if (payload.flatline === true && payload.damageResolved === true) {
        const damageAmount = numberValue(payload.damageAmount) ?? 0;
        title = phrase(
          subject,
          `${cardTitle ?? playEffect.sourceTitle ?? "eine Karte"} gespielt und den Runner mit ${damageAmount} ${damageTypeLabel(stringValue(payload.damageType))} flatlined`,
        );
        category = "danger";
        importance = "critical";
        chips.push("Flatline");
      }
      chips.push(
        actionType === "play_event" ? "Event" : "Operation",
        ...playEffect.chips,
      );
      break;
    case "repair_card": {
      category = "card";
      description = maintenancePaymentChronicle(
        payload,
        context.cardPresentationsById,
      );
      const hidden = Boolean(redactedKind) || cardDefinitionId === undefined;
      visibility = hidden ? "redacted" : "public";
      cardTitle = hidden
        ? undefined
        : (titleForDefinitionId(cardDefinitionId) ?? cardTitle);
      if (!hidden && !cardTitle)
        throw new Error("chronicle_maintenance_source_missing");
      const placement = stringValue(payload.installPlacement);
      const target = hidden
        ? placement === "ice"
          ? `einem verdeckten ICE vor ${serverLabel}`
          : placement === "root"
            ? `einer verdeckten Karte im Root von ${serverLabel}`
            : "einer verdeckten Karte"
        : cardTitle;
      title = phrase(
        subject,
        `Wartung an ${target} durchgeführt · Überlastungsmarker entfernt${description ? `. ${description}` : ""}`,
      );
      break;
    }
    case "advance_card":
      category = "hidden";
      visibility =
        actor === "corp" && (redactedKind || !cardTitle)
          ? "redacted"
          : "public";
      title = phrase(
        subject,
        advanceTitlePart(
          cardTitle,
          context.cardType,
          serverLabel,
          visibility === "redacted",
        ),
      );
      chips.push(
        "+1 Entwicklung",
        ...(serverLabel ? [serverLabel] : []),
        ...(visibility === "redacted" ? ["Verdeckt"] : []),
      );
      break;
    case "score_agenda": {
      category = "agenda";
      importance = "important";
      if (isSecurityPurgePayload(payload)) {
        const summary = securityPurgeChronicleSummary(
          payload,
          cardTitle,
          context.cardPresentationsById,
        );
        title = phrase(subject, summary.title);
        description = summary.description;
        chips.push(...summary.chips);
        break;
      }
      const points = agendaPointSuffix(agendaPoints);
      const zurichSummary = projectZurichScoreSummary(payload);
      if (zurichSummary) {
        category = "economy";
        title = phrase(
          subject,
          `${cardTitle ?? "Project Zurich"} gescored${points} und ${zurichSummary.suffix}`,
        );
        description = zurichSummary.description;
        chips.push(
          "Score",
          ...agendaPointChips(agendaPoints),
          ...zurichSummary.chips,
        );
        break;
      }
      const scoreEffect =
        scoreAgendaPayloadEffect(payload) ?? mergedCardResolverEffect;
      const selectedServerSuffix = selectedServerLabel
        ? ` und ${selectedServerLabel} gewählt`
        : "";
      category = scoreEffect?.category ?? category;
      title = phrase(
        subject,
        `${cardTitle ?? "eine Agenda"} gescored${points}${selectedServerSuffix}${scoreEffect?.suffix ? ` und ${scoreEffect.suffix}` : ""}`,
      );
      chips.push(
        "Score",
        ...agendaPointChips(agendaPoints),
        ...(selectedServerLabel ? [selectedServerLabel] : []),
        ...(scoreEffect?.chips ?? []),
      );
      break;
    }
    case "start_run": {
      category = "run";
      importance = "important";
      const target = serverLabel ?? runTargetFromLabel(label);
      const isWilsonRun =
        payload.runOnlyAction === true ||
        abilityId === "gain_run_only_action" ||
        /^Wilson-Run\b/i.test(label ?? "");
      title = phrase(
        subject,
        `einen ${isWilsonRun ? "Wilson-Run" : "Run"} auf ${target} gestartet`,
      );
      chips.push("Run", target);
      break;
    }
    case "rez_ice":
    case "rez_card":
      {
        if (hiddenZoneAction === "shuffle_source_into_corp_rd") {
          const source =
            cardTitle ??
            titleForDefinitionId(sourceDefinitionId) ??
            sourceTitle ??
            "eine Karte";
          category = "card";
          importance = "important";
          visibility = "public";
          cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
          cardTitle = source;
          title = phrase(
            subject,
            `${source} gerezzt und durch seine Fähigkeit in F&E gemischt`,
          );
          description =
            "Die Karte verlässt dadurch den angegriffenen Server; die Runfortsetzung wird anschließend regelkonform bestimmt.";
          chips.push("Rez", source, "F&E", "Gemischt");
          break;
        }
        const rezEffect = mergedCardResolverEffect ?? effect;
        const selectedSubtypes = subtypeLabelListFromPayload(
          payload.selectedSubtypesAfterRez,
        );
        category =
          rezEffect.category ??
          (context.cardType === "asset" || context.cardType === "upgrade"
            ? "card"
            : "run");
        if (payload.oliviaSalazarTemporaryDerez === true) {
          const paid = numberValue(payload.rezCostPaid) ?? 0;
          const base = numberValue(payload.oliviaSalazarRezCostBase);
          title = phrase(
            subject,
            `${cardTitle ?? "ein ICE"} mit Olivia Salazar für ${creditText(paid)} gerezzt${rezSuffix(context.cardType, rezEffect)}`,
          );
          description = `Olivia Salazar reduziert die effektiven Rez-Kosten${base !== undefined ? ` von ${creditText(base)}` : ""} auf ${creditText(paid)}; das ICE wird am Runende derezzt.`;
          chips.push(
            "Olivia Salazar",
            `${paid} ${creditLabel(paid)}`,
            "Temporär",
          );
        } else {
          const paid = numberValue(payload.rezCostPaid);
          const additionalCost = numberValue(payload.variableRezAdditionalCost);
          title = phrase(
            subject,
            `${cardTitle ?? "eine Karte"}${selectedSubtypes ? ` als ${selectedSubtypes}` : ""} gerezzt${rezSuffix(context.cardType, rezEffect)}`,
          );
          const descriptionParts = [
            paid !== undefined
              ? `Rez-Kosten: ${creditText(paid)}${additionalCost && additionalCost > 0 ? `, davon ${creditText(additionalCost)} über den Basis-Rez-Kosten` : ""}.`
              : undefined,
            selectedSubtypes
              ? `Aktiver ICE-Subtyp: ${selectedSubtypes}.`
              : undefined,
          ].filter((part): part is string => part !== undefined);
          if (descriptionParts.length > 0) {
            description = descriptionParts.join(" ");
          }
        }
        chips.push("Rez", ...rezEffect.chips);
        if (selectedSubtypes) chips.push(selectedSubtypes);
        const paid = numberValue(payload.rezCostPaid);
        if (paid !== undefined) chips.push(`${paid} ${creditLabel(paid)}`);
        if (context.cardType === "ice" || cardTitle?.includes("ICE"))
          chips.push("Begegnung");
      }
      break;
    case "decline_rez":
      if (
        hiddenZoneAction ===
        "schematics_search_engine_expose_installed_cards_review"
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "Schematics Search Engine";
        const exposeSubject =
          stringValue(payload.effectSide) === "runner"
            ? subjectFor("runner", side, false)
            : subject;
        const revealedTitles = publicRevealTitleList(
          payload.publicRevealTitles,
        );
        const revealedDefinitionCount = cardDefinitionIdsFromCsv(
          stringValue(payload.publicRevealDefinitionIds),
        ).length;
        const exposedCount =
          numberValue(payload.revealedCount) ??
          (revealedTitles.length > 0
            ? revealedTitles.length
            : revealedDefinitionCount);
        const exposedText =
          exposedCount === 1
            ? "eine installierte Korp-Karte"
            : `${exposedCount} installierte Korp-Karten`;
        category = "run";
        importance = "important";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId ?? cardDefinitionId;
        cardTitle = source;
        if (stringValue(payload.effectSide) === "runner") {
          chips.splice(0, chips.length, ...baseChips("runner", false));
        }
        title = phrase(
          exposeSubject,
          `mit ${source} ${exposedText} beim HQ-Breach aufgedeckt`,
        );
        description =
          revealedTitles.length > 0
            ? `Aufgedeckt: ${revealedTitles.join(", ")}. Die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`
            : `${source} hat ${exposedText} aufgedeckt; die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`;
        chips.push(
          source,
          "HQ-Breach",
          "Expose",
          `${exposedCount} ${exposedCount === 1 ? "Karte" : "Karten"}`,
        );
        break;
      }
      category = "run";
      title = phrase(subject, "nicht gerezzt. Der Run geht weiter");
      chips.push("Run", "Kein Rez");
      break;
    case "pump_breaker":
      category = "run";
      {
        const pumpDuration =
          payload.pumpStrengthDuration === "current_run"
            ? "bis zum Ende des Runs"
            : payload.pumpStrengthDuration === "current_turn"
              ? "bis zum Ende des Zuges"
              : "für diese Begegnung";
        const pumpCount = numberValue(payload.pumpCount);
        const pumpStrengthStart = numberValue(payload.pumpStrengthStart);
        const pumpStrengthTotal = numberValue(payload.pumpStrengthTotal);
        const pumpCreditCostTotal = numberValue(payload.pumpCreditCostTotal);
        const breakerStrengthAfter = numberValue(payload.breakerStrengthAfter);
        if (
          payload.aiPumpPresentation === true &&
          pumpCount !== undefined &&
          pumpCount > 1 &&
          pumpStrengthStart !== undefined &&
          pumpStrengthTotal !== undefined &&
          breakerStrengthAfter !== undefined
        ) {
          const pumpCountLabel = `${pumpCount}× gepumpt`;
          const totalStrengthLabel = `+${pumpStrengthTotal} Stärke`;
          const totalCostLabel =
            pumpCreditCostTotal !== undefined
              ? `${creditText(pumpCreditCostTotal)} insgesamt`
              : undefined;
          title = phrase(
            subject,
            `${cardTitle ?? "einen Icebreaker"} von Stärke ${pumpStrengthStart} auf ${breakerStrengthAfter} gepumpt (${pumpCountLabel}, ${totalStrengthLabel}${totalCostLabel ? `, ${totalCostLabel}` : ""})`,
          );
          description = `${pumpCountLabel}: ${totalStrengthLabel} ${pumpDuration}${totalCostLabel ? `; ${totalCostLabel}` : ""}.`;
          chips.push(
            "Breaker",
            pumpCountLabel,
            totalStrengthLabel,
            `Stärke ${pumpStrengthStart} → ${breakerStrengthAfter}`,
            ...(totalCostLabel ? [totalCostLabel] : []),
          );
          break;
        }
        const pumpStrengthAmount = numberValue(payload.pumpStrengthAmount) ?? 1;
        const signedStrength = `${pumpStrengthAmount >= 0 ? "+" : "−"}${Math.abs(pumpStrengthAmount)}`;
        const pumpBreakerCreditCost = numberValue(
          payload.pumpBreakerCreditCost,
        );
        description = `${pumpBreakerCreditCost !== undefined ? `${creditText(pumpBreakerCreditCost)}: ` : ""}${signedStrength} Stärke ${pumpDuration}${breakerStrengthAfter !== undefined ? `; Stärke danach ${breakerStrengthAfter}` : ""}.`;
        const pumpSummary = [
          `${signedStrength} Stärke`,
          ...(breakerStrengthAfter !== undefined
            ? [`Stärke ${breakerStrengthAfter}`]
            : []),
          ...(pumpBreakerCreditCost !== undefined
            ? [`Kosten ${creditText(pumpBreakerCreditCost)}`]
            : []),
        ].join(", ");
        chips.push(
          "Breaker",
          `${signedStrength} Stärke`,
          ...(breakerStrengthAfter !== undefined
            ? [`Stärke ${breakerStrengthAfter}`]
            : []),
          ...(pumpBreakerCreditCost !== undefined
            ? [`${pumpBreakerCreditCost} ${creditLabel(pumpBreakerCreditCost)}`]
            : []),
        );
        title = phrase(
          subject,
          `${cardTitle ?? "einen Icebreaker"} gepumpt (${pumpSummary})`,
        );
      }
      break;
    case "break_subroutine":
      category = "run";
      {
        const breakSubroutineCount =
          numberValue(payload.breakSubroutineCount) ?? 1;
        const breakSubroutineBaseCost = numberValue(
          payload.breakSubroutineBaseCost,
        );
        const breakSubroutineTotalCost =
          numberValue(payload.breakSubroutineTotalCost) ??
          breakSubroutineBaseCost;
        const breakSubroutineAdditionalCost = numberValue(
          payload.breakSubroutineAdditionalCost,
        );
        const virizzBreakCostApplied =
          abilityId === "virizz_break_cost_modifier" &&
          breakSubroutineAdditionalCost !== undefined &&
          breakSubroutineAdditionalCost > 0;
        const subroutineLabel = breakSubroutineLabel(
          payload,
          breakSubroutineCount,
        );
        const targetIceTitle = stringValue(payload.targetIceTitle);
        const targetIceSuffix = targetIceTitle ? ` auf ${targetIceTitle}` : "";
        const endsRunAfterBreak = payload.breakerEndsRunAfterBreak === true;
        const randomBreak = chronicleRandomBreakOutcome(payload);
        if (randomBreak) {
          if (!cardTitle)
            throw new Error("chronicle_random_break_source_missing");
          const { roll, success, damageAmount } = randomBreak;
          importance = success ? "important" : "critical";
          description = success
            ? `${cardTitle} würfelt eine ${roll}: ${subroutineLabel}${targetIceSuffix} wurde gebrochen.`
            : `${cardTitle} würfelt eine ${roll}: ${subroutineLabel}${targetIceSuffix} wurde nicht gebrochen; der Runner erleidet ${damageAmount} Netzwerkschaden.`;
          chips.push(
            cardTitle,
            `Wurf ${roll}`,
            success ? "Gebrochen" : "Nicht gebrochen",
            ...(success ? [] : [`${damageAmount} Netzwerkschaden`]),
            ...(targetIceTitle ? [targetIceTitle] : []),
          );
          title = success
            ? phrase(
                subject,
                `mit ${cardTitle} ${subroutineLabel}${targetIceSuffix} nach Wurf ${roll} gebrochen`,
              )
            : phrase(
                subject,
                `mit ${cardTitle} ${subroutineLabel}${targetIceSuffix} nach Wurf ${roll} nicht gebrochen; der Runner erleidet ${damageAmount} Netzwerkschaden`,
              );
          break;
        }
        description = `${breakSubroutineTotalCost !== undefined ? `${creditText(breakSubroutineTotalCost)}: ` : ""}${subroutineLabel}${targetIceSuffix} gebrochen${endsRunAfterBreak ? "; der Run endet durch diesen Break-Effekt, ohne dass das ICE als passiert gilt" : ""}.${virizzBreakCostApplied ? " Die Gesamtkosten enthalten Zusatzkosten durch Virizz." : ""}`;
        chips.push(
          "Subroutine",
          subroutineLabel,
          "Gebrochen",
          ...(endsRunAfterBreak ? ["Run endet", "ICE nicht passiert"] : []),
          ...(breakSubroutineTotalCost !== undefined
            ? [
                `${breakSubroutineTotalCost} ${creditLabel(breakSubroutineTotalCost)}`,
              ]
            : []),
          ...(virizzBreakCostApplied
            ? [
                "Virizz",
                `${breakSubroutineAdditionalCost} ${creditLabel(breakSubroutineAdditionalCost)} Zusatzkosten gesamt`,
              ]
            : []),
          ...(cardTitle ? [cardTitle] : []),
          ...(targetIceTitle ? [targetIceTitle] : []),
        );
        title = phrase(
          subject,
          `${cardTitle ? `mit ${cardTitle} ` : ""}${subroutineLabel}${targetIceSuffix} gebrochen${endsRunAfterBreak ? " und den Run beendet" : ""}`,
        );
        if (payload.breakerTrashedAsCost === true) {
          if (!cardTitle)
            throw new Error("chronicle_breaker_trash_result_missing");
          const consequence = `${cardTitle} wurde getrasht.`;
          title += ` ${consequence}`;
          description += ` ${consequence}`;
        }
        if (payload.breakerEnteredMaintenance === true) {
          if (!cardTitle)
            throw new Error("chronicle_breaker_maintenance_result_missing");
          const consequence = `${cardTitle} ist überlastet und bis zur Wartung abgeschaltet.`;
          title += ` ${consequence}`;
          description += ` ${consequence}`;
          chips.push("Überlastet");
        }
      }
      break;
    case "continue_run":
      if (
        hiddenZoneAction ===
        "schematics_search_engine_expose_installed_cards_review"
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          "Schematics Search Engine";
        const exposeSubject =
          stringValue(payload.effectSide) === "runner"
            ? subjectFor("runner", side, false)
            : subject;
        const revealedTitles = publicRevealTitleList(
          payload.publicRevealTitles,
        );
        const revealedDefinitionCount = cardDefinitionIdsFromCsv(
          stringValue(payload.publicRevealDefinitionIds),
        ).length;
        const exposedCount =
          numberValue(payload.revealedCount) ??
          (revealedTitles.length > 0
            ? revealedTitles.length
            : revealedDefinitionCount);
        const exposedText =
          exposedCount === 1
            ? "eine installierte Korp-Karte"
            : `${exposedCount} installierte Korp-Karten`;
        category = "run";
        importance = "important";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId ?? cardDefinitionId;
        cardTitle = source;
        if (stringValue(payload.effectSide) === "runner") {
          chips.splice(0, chips.length, ...baseChips("runner", false));
        }
        title = phrase(
          exposeSubject,
          `mit ${source} ${exposedText} beim HQ-Breach aufgedeckt`,
        );
        description =
          revealedTitles.length > 0
            ? `Aufgedeckt: ${revealedTitles.join(", ")}. Die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`
            : `${source} hat ${exposedText} aufgedeckt; die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`;
        chips.push(
          source,
          "HQ-Breach",
          "Expose",
          `${exposedCount} ${exposedCount === 1 ? "Karte" : "Karten"}`,
        );
        break;
      }
      if (
        payload.temporaryEncounterTrashed === true &&
        payload.successfulRunFinalizedAfterIntervention === true
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          stringValue(payload.temporaryIceSourceTitle) ??
          "Dr. Dreff";
        const temporaryIce =
          titleForDefinitionId(
            cardDefinitionIdValue(payload.temporaryIceDefinitionId),
          ) ?? "das temporäre ICE";
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${temporaryIce} passiert und nach der ${source}-Begegnung getrasht`,
        );
        description =
          "Die zusätzliche Begegnung ist abgeschlossen; der ursprüngliche Run kann jetzt erfolgreich fortgesetzt werden.";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        chips.push(
          source,
          temporaryIce,
          "ICE passiert",
          "Trashen",
          "Run läuft weiter",
        );
        break;
      }
      if (
        stringValue(payload.postPassFutureStrengthAbility) ===
        "cancel_future_ice_strength_bonus"
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "Coyote";
        const decision = stringValue(payload.decision);
        const paymentAmount =
          numberValue(payload.paidCredits) ??
          numberValue(payload.paymentAmount) ??
          0;
        const strengthBonusAmount =
          numberValue(payload.strengthBonusAmount) ?? 1;
        category = "run";
        importance = "important";
        visibility = "public";
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        cardTitle = source;
        if (decision === "pay") {
          title = phrase(
            subject,
            `${creditText(paymentAmount)} beim Passieren von ${source} bezahlt`,
          );
          description = `Der +${strengthBonusAmount}-Stärke-Bonus von ${source} für alle weiteren ICE in diesem Run wurde verhindert.`;
          chips.push(
            source,
            `${paymentAmount} ${creditLabel(paymentAmount)} bezahlt`,
            "Folge-ICE-Bonus verhindert",
          );
          break;
        }
        title = phrase(
          subject,
          `den Stärke-Bonus von ${source} für spätere ICE zugelassen`,
        );
        description = `Alle weiteren ICE werden in diesem Run mit +${strengthBonusAmount} Stärke begegnet.`;
        chips.push(source, `+${strengthBonusAmount} Stärke`, "Weitere ICE");
        break;
      }
      if (
        stringValue(payload.corpPostPassIceAbility) ===
        "return_passed_ice_to_hq"
      ) {
        const passedIceDefinitionId = cardDefinitionIdValue(
          payload.passedIceDefinitionId,
        );
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          titleForDefinitionId(passedIceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "das passierte ICE";
        const decision = stringValue(payload.decision);
        const paymentAmount =
          numberValue(payload.paymentAmount) ??
          numberValue(payload.paidCredits) ??
          0;
        const target =
          serverLabel ?? displayServerLabel(stringValue(payload.serverId));
        category = "run";
        importance = decision === "return_to_hq" ? "important" : "normal";
        visibility = "public";
        cardDefinitionId =
          cardDefinitionId ?? sourceDefinitionId ?? passedIceDefinitionId;
        cardTitle = source;
        cardText = undefined;
        cardDetailLines = [];
        if (decision === "return_to_hq") {
          title = phrase(
            subject,
            `${source} nach dem Passieren${target ? ` auf ${target}` : ""} ins HQ zurückgenommen`,
          );
          description =
            paymentAmount > 0
              ? `${source} wurde statt ${creditText(paymentAmount)} zu zahlen uninstalliert und im HQ gespeichert.`
              : `${source} wurde uninstalliert und im HQ gespeichert.`;
          chips.push(source, "Post-Pass", "HQ", ...(target ? [target] : []));
          break;
        }
        if (decision === "pay") {
          title = phrase(
            subject,
            `${creditText(paymentAmount)} für ${source} nach dem Passieren bezahlt`,
          );
          description = target
            ? `${source} bleibt auf ${target} installiert; der Run läuft weiter.`
            : `${source} bleibt installiert; der Run läuft weiter.`;
          chips.push(source, "Post-Pass", creditText(paymentAmount));
          break;
        }
        if (decision === "decline") {
          title = phrase(
            subject,
            `${source} nach dem Passieren liegen gelassen`,
          );
          description = target
            ? `${source} bleibt auf ${target} installiert; der Run läuft weiter.`
            : `${source} bleibt installiert; der Run läuft weiter.`;
          chips.push(source, "Post-Pass", "Liegen gelassen");
          break;
        }
      }
      if (
        payloadBooleanValue(payload, "socialEngineeringAutoPassedIce") ===
          true ||
        (payloadBooleanValue(payload, "autoPassChosenIce") === true &&
          (sourceDefinitionId === SOCIAL_ENGINEERING_ID ||
            payload.socialEngineeringRun === true))
      ) {
        const target =
          serverLabel ?? displayServerLabel(stringValue(payload.serverId));
        const chosenIcePosition = payloadNumberValue(
          payload,
          "chosenIcePosition",
        );
        const chosenIceLabel =
          chosenIcePosition !== undefined
            ? `ICE ${chosenIcePosition + 1}`
            : "das gewählte ICE";
        category = "run";
        importance = "important";
        visibility = "public";
        cardDefinitionId = SOCIAL_ENGINEERING_ID;
        cardTitle = "Social Engineering";
        title = phrase(
          subject,
          `${chosenIceLabel} durch Social Engineering automatisch passiert`,
        );
        description = target
          ? `Der Social-Engineering-Run auf ${target} läuft nach dem Auto-Pass weiter.`
          : "Der Social-Engineering-Run läuft nach dem Auto-Pass weiter.";
        chips.push(
          "Social Engineering",
          "Auto-Pass",
          ...(target ? [target] : []),
          chosenIceLabel,
        );
        break;
      }
      if (
        payload.passIceTrashProgramPrompt === true &&
        payload.hiddenZoneBarrier === true
      ) {
        const source =
          titleForDefinitionId(sourceDefinitionId ?? VIRAL_15_ID) ??
          sourceTitle ??
          cardTitle ??
          "Viral 15";
        const candidateCount = numberValue(
          payload.passIceTrashProgramCandidateCount,
        );
        category = "run";
        importance = "critical";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId ?? VIRAL_15_ID;
        cardTitle = source;
        title = phrase(
          subject,
          `trotz ${source} weitergemacht; Programmtrash muss gewählt werden`,
        );
        description =
          candidateCount !== undefined
            ? `${candidateCount} installierte Programme stehen in der Runner-privaten Auswahl.`
            : "Der Runner muss ein installiertes Programm über eine private Auswahl trashen.";
        chips.push(
          source,
          "Programmtrash-Choice",
          ...(candidateCount !== undefined
            ? [`${candidateCount} Kandidaten`]
            : []),
        );
        break;
      }
      if (
        stringValue(payload.accessReplacement) ===
        "reveal_rd_until_agenda_store_in_hq"
      ) {
        const summary = gypsyScheduleAnalyzerChronicleSummary(
          payload,
          cardTitle,
          context.cardPresentationsById,
        );
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(subject, summary.title);
        description = summary.description;
        cardDefinitionId = cardDefinitionId ?? summary.cardDefinitionId;
        cardTitle = summary.sourceTitle;
        chips.push(...summary.chips);
        break;
      }
      if (stringValue(payload.accessReplacement) === "archives_faceup_to_rd") {
        const movedCount = numberValue(payload.movedCount) ?? 0;
        const shuffledCount =
          numberValue(payload.shuffledFaceUpArchivesCount) ?? movedCount;
        const source =
          titleForDefinitionId(sourceDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "Record Reconstructor";
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${source} abgeschlossen: ${openArchivesCardCountText(movedCount)} oben auf F&E gelegt`,
        );
        description = `${openArchivesCardCountText(shuffledCount)} wurden vorher gemischt; es gab keinen normalen Archiv-Zugriff.`;
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(source, "Archiv", "F&E", `${movedCount} bewegt`);
        break;
      }
      if (abilityId === "rio_de_janeiro_passed_ice") {
        const dieRoll = payloadRandomRoll(payload);
        const runEnded = payload.rioRunEnded === true;
        const passedIceDefinitionId = cardDefinitionIdValue(
          payload.passedIceDefinitionId,
        );
        const passedIce =
          titleForDefinitionId(passedIceDefinitionId) ?? "ein gerezztes ICE";
        category = "run";
        importance = runEnded ? "critical" : "important";
        title = phrase(
          subject,
          `${passedIce} passiert und Rio de Janeiro City Grid würfelt${dieRoll !== undefined ? ` eine ${dieRoll}` : ""}`,
        );
        description = runEnded
          ? "Der Run endet durch Rio de Janeiro City Grid."
          : "Der Run läuft weiter.";
        cardDefinitionId =
          passedIceDefinitionId ??
          cardDefinitionId ??
          cardDefinitionIdValue(payload.sourceDefinitionId);
        cardTitle = passedIceDefinitionId ? passedIce : cardTitle;
        chips.push(
          "Rio",
          ...(serverLabel ? [serverLabel] : []),
          ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
          runEnded ? "Run endet" : "Weiter",
        );
        break;
      }
      {
        const vacuumLinkDieRoll =
          numberValue(payload.vacuumLinkDieRoll) ??
          numberValue(payload.rezzedIceRewindDieRoll);
        if (vacuumLinkDieRoll !== undefined) {
          const rewindApplied =
            payload.vacuumLinkRewindApplied === true ||
            payload.rezzedIceRewindApplied === true;
          const rewindBack =
            numberValue(payload.vacuumLinkRewindRezzedIceBack) ??
            numberValue(payload.rezzedIceRewindRezzedIceBack);
          const targetIceIndex =
            numberValue(payload.vacuumLinkTargetIceIndex) ??
            numberValue(payload.rezzedIceRewindTargetIceIndex);
          const targetIcePosition =
            targetIceIndex !== undefined ? targetIceIndex + 1 : undefined;
          category = "run";
          importance = rewindApplied ? "important" : "normal";
          visibility = "public";
          cardDefinitionId =
            cardDefinitionId ?? sourceDefinitionId ?? VACUUM_LINK_ID;
          cardTitle =
            cardTitle ??
            titleForDefinitionId(cardDefinitionId) ??
            "Vacuum Link";
          title = phrase(
            subject,
            `${cardTitle} ausgelöst und eine ${vacuumLinkDieRoll} gewürfelt${vacuumLinkTitleOutcome(vacuumLinkDieRoll, rewindApplied, rewindBack)}`,
          );
          description = vacuumLinkDescription(
            vacuumLinkDieRoll,
            rewindApplied,
            rewindBack,
            targetIcePosition,
          );
          chips.push(
            "Vacuum Link",
            `Wurf ${vacuumLinkDieRoll}`,
            rewindApplied ? "Run zurückgesetzt" : "Weiter",
            ...(rewindBack !== undefined ? [`${rewindBack} ICE zurück`] : []),
            ...(targetIcePosition !== undefined
              ? [`Ziel ICE ${targetIcePosition}`]
              : []),
          );
          break;
        }
      }
      if (payload.traceStarted === true) {
        const traceLimit = numberValue(payload.traceLimit);
        category = "danger";
        importance = "important";
        visibility = "public";
        title = traceStartTitle(subject, cardTitle, traceLimit);
        cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        chips.push(
          "Trace",
          ...(traceLimit !== undefined ? [`Limit ${traceLimit}`] : []),
        );
        break;
      }
      category = "run";
      {
        const unbrokenSubroutineCount = numberValue(
          payload.unbrokenSubroutineCount,
        );
        const trashedProgramTitle =
          stringValue(payload.trashedCardType) === "program"
            ? (titleForDefinitionId(
                cardDefinitionIdValue(payload.trashedCardDefinitionId),
              ) ?? stringValue(payload.trashedCardTitle))
            : undefined;
        const passedIceDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        const passedIcePosition = positiveIntegerValue(
          payload.passedIcePosition,
        );
        const destinationIcePosition = positiveIntegerValue(
          payload.runDestinationIcePosition,
        );
        const destination =
          payload.runDestination === "ice" &&
          destinationIcePosition !== undefined
            ? `zu ICE ${destinationIcePosition}`
            : payload.runDestination === "root"
              ? "zum Root"
              : undefined;
        const passedIceTitle =
          cardTitle ??
          sourceTitle ??
          titleForDefinitionId(passedIceDefinitionId);
        if (encounterContinue && unbrokenSubroutineCount === 0) {
          if (passedIceDefinitionId)
            cardDefinitionId = cardDefinitionId ?? passedIceDefinitionId;
          if (passedIceTitle) cardTitle = passedIceTitle;
          title = phrase(
            subject,
            passedIceTitle
              ? `das ICE ${passedIceTitle} passiert`
              : "das ICE passiert",
          );
          chips.push(
            "Run",
            "ICE passiert",
            ...(passedIceTitle ? [passedIceTitle] : []),
          );
        } else {
          if (encounterContinue && trashedProgramTitle) {
            title = phrase(
              subject,
              result === "ended"
                ? `ungebrochene Subroutinen ausgelöst, ${trashedProgramTitle} getrasht und der Run endete`
                : `ungebrochene Subroutinen ausgelöst und ${trashedProgramTitle} getrasht`,
            );
          } else {
            title = encounterContinue
              ? phrase(
                  subject,
                  result === "ended"
                    ? "ungebrochene Subroutinen ausgelöst und der Run endete"
                    : "ungebrochene Subroutinen ausgelöst",
                )
              : phrase(
                  subject,
                  result === "ended"
                    ? "den Run beendet"
                    : destination
                      ? `den Run${serverLabel ? ` auf ${serverLabel}` : ""} ${destination} fortgesetzt`
                      : passedIcePosition
                        ? `den Run nach dem Passieren von ICE ${passedIcePosition} fortgesetzt`
                        : "den Run fortgesetzt",
                );
          }
          chips.push(
            "Run",
            ...(encounterContinue
              ? ["Subroutinen"]
              : runPhase
                ? [runPhaseLabel(runPhase)]
                : []),
            ...(!encounterContinue && passedIcePosition
              ? [`ICE ${passedIcePosition} passiert`]
              : []),
            ...(trashedProgramTitle
              ? [trashedProgramTitle, "Programm getrasht"]
              : []),
          );
        }
      }
      break;
    case "jack_out": {
      const target = serverLabel ?? "dem angegriffenen Server";
      category = "run";
      if (abilityId === "viral_15_jack_out_tax") {
        const jackOutAdditionalCost = numberValue(
          payload.jackOutAdditionalCost,
        );
        const cost = jackOutAdditionalCost ?? 1;
        cardDefinitionId = sourceDefinitionId ?? VIRAL_15_ID;
        cardTitle =
          titleForDefinitionId(cardDefinitionId) ??
          sourceTitle ??
          cardTitle ??
          "Viral 15";
        title = phrase(subject, `den Run für ${creditText(cost)} abgebrochen`);
        description = `Viral 15: Jack-out bezahlt; auf ${target} wurde keine Karte zugegriffen und kein Programm getrasht.`;
        chips.push(
          "Run",
          "Jack-out",
          "Viral 15",
          creditText(cost),
          "Rig geschützt",
          ...(serverLabel ? [serverLabel] : []),
        );
        break;
      }
      title = phrase(subject, "den Run abgebrochen");
      description = `Auf ${target} wurde keine Karte zugegriffen.`;
      chips.push(
        "Run",
        "Jack-out",
        "Kein Zugriff",
        ...(serverLabel ? [serverLabel] : []),
      );
      break;
    }
    case "access_card":
      category = "run";
      importance = "important";
      {
        const highlighterAccess = highlighterAccessExplanation(payload);
        const accessOrigin = stringValue(payload.accessOrigin);
        const location = accessServerLocationSuffix(serverLabel, accessOrigin);
        const accessLocationLabel = accessChronicleLocationLabel(
          serverLabel,
          accessOrigin,
        );
        const schematicsExpose =
          hiddenZoneAction ===
          "schematics_search_engine_expose_installed_cards_review";
        const source = schematicsExpose
          ? (titleForDefinitionId(sourceDefinitionId) ??
            sourceTitle ??
            "Schematics Search Engine")
          : undefined;
        const revealedTitles = schematicsExpose
          ? publicRevealTitleList(payload.publicRevealTitles)
          : [];
        const revealedDefinitionCount = schematicsExpose
          ? cardDefinitionIdsFromCsv(
              stringValue(payload.publicRevealDefinitionIds),
            ).length
          : 0;
        const exposedCount = schematicsExpose
          ? (numberValue(payload.revealedCount) ??
            (revealedTitles.length > 0
              ? revealedTitles.length
              : revealedDefinitionCount))
          : 0;
        const exposedText =
          exposedCount === 1
            ? "eine installierte Korp-Karte"
            : `${exposedCount} installierte Korp-Karten`;
        title = phrase(
          subject,
          `auf ${cardTitle ?? "eine Karte"}${location} zugegriffen${schematicsExpose ? ` und ${exposedText} durch ${source} aufgedeckt` : ""}${highlighterAccess ? `, weil die Korp ${highlighterAccess.counterCount} Highlighter-Counter hat` : ""}`,
        );
        if (schematicsExpose) {
          description =
            revealedTitles.length > 0
              ? `Aufgedeckt: ${revealedTitles.join(", ")}. Die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`
              : `${source} hat ${exposedText} aufgedeckt; die Ansicht bleibt offen, bis der Runner das Ansehen beendet.`;
          cardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
        } else {
          description = highlighterAccess
            ? `Das ist Zugriff ${highlighterAccess.accessNumber} von ${highlighterAccess.totalAccesses}; Highlighter erlaubt diesen zusätzlichen F&E-Zugriff.`
            : undefined;
        }
        chips.push(
          "Zugriff",
          ...(accessLocationLabel ? [accessLocationLabel] : []),
          ...(schematicsExpose
            ? [
                source ?? "Schematics Search Engine",
                "Expose",
                `${exposedCount} ${exposedCount === 1 ? "Karte" : "Karten"}`,
              ]
            : []),
          ...(highlighterAccess
            ? [
                `${highlighterAccess.counterCount} Highlighter`,
                `Zugriff ${highlighterAccess.accessNumber}/${highlighterAccess.totalAccesses}`,
              ]
            : []),
        );
      }
      break;
    case "steal_agenda": {
      category = "agenda";
      importance = "critical";
      if (
        stringValue(payload.agendaAccessReplacement) ===
          "delay_score_until_runner_next_turn_start" &&
        payload.delayedAgendaAccessScoreScheduled === true
      ) {
        const delayedSourceDefinitionId = cardDefinitionIdValue(
          payload.delayedAgendaAccessSourceDefinitionId,
        );
        const delayedSourceTitle =
          titleForDefinitionId(delayedSourceDefinitionId) ??
          "Bizarre Encryption Scheme";
        title = phrase(
          subject,
          `${cardTitle ?? "die Agenda"}${accessServerSourceSuffix(serverLabel, stringValue(payload.accessOrigin))} wegen ${delayedSourceTitle} noch nicht gestohlen`,
        );
        description =
          "Die Agenda bleibt im Fort; ihre Wertung ist bis zum Beginn des nächsten Runner-Zugs verzögert.";
        chips.push(
          "Agenda",
          "Verzögert",
          ...(accessChronicleLocationLabel(
            serverLabel,
            stringValue(payload.accessOrigin),
          )
            ? [
                accessChronicleLocationLabel(
                  serverLabel,
                  stringValue(payload.accessOrigin),
                )!,
              ]
            : []),
          delayedSourceTitle,
        );
        break;
      }
      const points = agendaPointSuffix(agendaPoints);
      const payment = stealCostPaymentSuffix(payload);
      title = phrase(
        subject,
        `${cardTitle ?? "eine Agenda"}${accessServerSourceSuffix(serverLabel, stringValue(payload.accessOrigin))} gestohlen${points}${payment}`,
      );
      chips.push(
        "Steal",
        ...(accessChronicleLocationLabel(
          serverLabel,
          stringValue(payload.accessOrigin),
        )
          ? [
              accessChronicleLocationLabel(
                serverLabel,
                stringValue(payload.accessOrigin),
              )!,
            ]
          : []),
        ...agendaPointChips(agendaPoints),
        ...stealCostPaymentChips(payload),
      );
      break;
    }
    case "trash_accessed_card":
      category = "card";
      importance = "important";
      title = phrase(
        subject,
        `${cardTitle ?? "die zugegriffene Karte"}${accessServerSourceSuffix(serverLabel, stringValue(payload.accessOrigin))} getrasht`,
      );
      {
        const freeTrashSource = freeAccessTrashSourceLabel(payload);
        if (freeTrashSource) {
          description = `${freeTrashSource} erlaubt dieses kostenlose Trashen auch für Karten, die normalerweise nicht getrasht werden können.`;
          chips.push(
            "Trashen",
            ...(serverLabel ? [serverLabel] : []),
            freeTrashSource,
            "Kostenlos",
          );
        } else {
          chips.push("Trashen", ...(serverLabel ? [serverLabel] : []));
        }
      }
      break;
    case "trash_resource":
      category = "danger";
      importance = "important";
      title = phrase(subject, `${cardTitle ?? "eine Resource"} getrasht`);
      chips.push("Resource", "Trashen");
      break;
    case "decline_trash":
      category = "run";
      title = phrase(
        subject,
        `${serverLabel ? `den ${accessServerStatusLabel(serverLabel)}` : "den Zugriff"} abgeschlossen`,
      );
      chips.push("Zugriff", ...(serverLabel ? [serverLabel] : []));
      break;
    case "remove_tag":
      category = "danger";
      importance = "important";
      title = phrase(subject, "einen Tag entfernt");
      chips.push("Tag entfernt");
      break;
    case "purge_virus_counters": {
      const removed = numberValue(payload.purgedVirusCounters);
      const clicks = numberValue(payload.actionCostClicks) ?? 3;
      category = "danger";
      importance = "important";
      visibility = "public";
      title = phrase(
        subject,
        removed && removed > 0
          ? `${removed} Virus-Counter entfernt`
          : "alle Virus-Counter entfernt",
      );
      description = `Kosten: ${clicks} Aktion${clicks === 1 ? "" : "en"}; keine Credits.`;
      chips.push(
        "Purge",
        `${clicks} Aktion${clicks === 1 ? "" : "en"}`,
        ...(removed && removed > 0
          ? [`${removed} entfernt`]
          : ["Alle Virus-Counter"]),
      );
      break;
    }
    case "purge_runner_virus_counters": {
      const removed = numberValue(payload.purgedRunnerVirusCounters);
      const debt = numberValue(payload.actionDebtAdded) ?? 3;
      const summaryParts = purgeableRunnerVirusCounterSummaryParts(payload);
      const mustVerb = subject === "Du" ? "musst" : "muss";
      category = "danger";
      importance = "important";
      visibility = "public";
      title = `${phrase(
        subject,
        removed && removed > 0
          ? `${removed} Runner-Virus-Counter entfernt`
          : "Runner-Virus-Counter entfernt",
      )} und ${mustVerb} ${actionCountText(debt)} aussetzen`;
      description = `${summaryParts.length > 0 ? `Entfernt: ${joinChronicleParts(summaryParts)}. ` : ""}${subject} ${mustVerb} dafür die nächsten ${actionCountText(debt)} aussetzen.`;
      chips.push(
        "Runner-Virus-Purge",
        `${actionCountText(debt)} Schuld`,
        ...(removed && removed > 0
          ? [`${removed} entfernt`]
          : ["Runner-Virus-Counter"]),
        ...summaryParts.slice(0, 3),
      );
      break;
    }
    case "forgo_action": {
      const paid = numberValue(payload.actionDebtPaid) ?? 1;
      const debtBefore = numberValue(payload.corpActionDebtTotalBefore);
      const debtAfter = numberValue(payload.corpActionDebtTotalAfter);
      const totalDebt =
        actionUse && debtBefore !== undefined
          ? actionUse.start + debtBefore - 1
          : undefined;
      const progress =
        actionUse && totalDebt !== undefined
          ? `Aktion ${actionUse.start} von ${totalDebt}`
          : actionCountText(paid);
      category = "danger";
      visibility = "public";
      title = `${subject} setzt ${progress} aus`;
      description =
        debtAfter === undefined
          ? undefined
          : debtAfter > 0
            ? `Aktionsschuld: noch ${actionCountText(debtAfter)} offen.`
            : "Die Aktionsschuld ist vollständig abgetragen.";
      chips.push(
        "Aktionsschuld",
        "Ausgesetzt",
        ...(actionUse && totalDebt !== undefined
          ? [`${actionUse.start}/${totalDebt}`]
          : [`-${paid} Aktion${paid === 1 ? "" : "en"}`]),
        ...(debtAfter !== undefined
          ? [debtAfter > 0 ? `${debtAfter} offen` : "Schuld beglichen"]
          : []),
      );
      break;
    }
    case "move_to_set_aside":
      category = "card";
      importance = "important";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Karte"} in Set Aside bewegt`,
      );
      chips.push("Set Aside");
      break;
    case "move_to_removed_from_game":
      category = "danger";
      importance = "important";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Karte"} aus dem Spiel entfernt`,
      );
      chips.push("Removed");
      break;
    case "return_from_set_aside":
      category = "card";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Karte"} aus Set Aside zurückgeholt`,
      );
      chips.push("Set Aside");
      break;
    case "change_card_control":
      category = "card";
      importance = "important";
      title = phrase(
        subject,
        `die Kontrolle von ${cardTitle ?? "einer Karte"} geändert`,
      );
      chips.push("Kontrolle");
      break;
    case "trigger_ability": {
      const resourceAbility = abilityId;
      if (abilityId === "decline_optional_bonus_run") {
        category = "run";
        title = phrase(subject, "auf den Bonus-Run verzichtet");
        cardDefinitionId = undefined;
        cardTitle = undefined;
        break;
      }
      if (isISpySuccessfulRunFollowupPayload(payload)) {
        const targetServerLabel =
          serverLabel ??
          displayServerLabel(stringValue(payload.targetServerLabel)) ??
          "dem angegriffenen Fort";
        const countersAfter =
          numberValue(payload.spyCountersAfter) ??
          numberValue(payload.remainingCounters);
        const exposedCount = numberValue(payload.exposedCount);
        const sourceCardTitle =
          sourceTitle ??
          titleForDefinitionId(sourceDefinitionId) ??
          cardTitle ??
          "I Spy";
        category = "run";
        importance = "important";
        visibility = "public";
        cardDefinitionId = sourceDefinitionId ?? cardDefinitionId;
        cardTitle = sourceCardTitle;
        title = phrase(
          subject,
          `mit ${sourceCardTitle} einen Spy-Counter in ${targetServerLabel} platziert`,
        );
        description =
          exposedCount !== undefined
            ? `Solange der Spy-Counter dort liegt, ${exposedCount === 1 ? "bleibt 1 installierte Korp-Karte" : `bleiben ${exposedCount} installierte Korp-Karten`} in oder auf ${targetServerLabel} für den Runner sichtbar`
            : `Solange der Spy-Counter dort liegt, bleiben installierte Korp-Karten in oder auf ${targetServerLabel} für den Runner sichtbar`;
        chips.push(
          "I Spy",
          "+1 Spy",
          targetServerLabel,
          ...(countersAfter !== undefined ? [`${countersAfter} dort`] : []),
        );
        break;
      }
      if (abilityId === "pay_to_remove_run_lock") {
        const paid = numberValue(payload.runnerRunLockCreditCost) ?? 0;
        category = "run";
        importance = "important";
        title = phrase(
          subject,
          `die Run-Sperre für ${creditText(paid)} entfernt`,
        );
        chips.push("Run-Sperre weg", `${paid} ${creditLabel(paid)}`);
        break;
      }
      if (shellTradersAbility === "set_aside_from_grip") {
        const counters =
          numberValue(payload.shellCounterAmount) ??
          numberValue(payload.remainingCounters) ??
          0;
        const installed = payload.installedFromSpecialZone === true;
        category = "card";
        importance = "important";
        title = phrase(
          subject,
          `${shellTradersTargetTitle ?? "eine Karte"} mit ${counters} Shell-Counter${counters === 1 ? "" : "n"} beiseitegelegt${installed ? " und kostenlos installiert" : ""}`,
        );
        chips.push(
          "The Shell Traders",
          ...(shellTradersTargetTitle ? [shellTradersTargetTitle] : []),
          "Set Aside",
          `${counters} Shell`,
        );
        break;
      }
      if (
        shellTradersAbility === "remove_shell_counter" ||
        shellTradersAbility === "start_turn_remove_shell_counter"
      ) {
        const remaining = numberValue(payload.remainingCounters) ?? 0;
        const installed = payload.installedFromSpecialZone === true;
        const pendingMemory =
          payload.shellAutoInstallPendingMemoryTrash === true;
        category = "card";
        importance = installed || pendingMemory ? "important" : "normal";
        title = phrase(
          subject,
          `1 Shell-Counter von ${shellTradersTargetTitle ?? "einer Karte"} entfernt${installed ? "; Karte kostenlos installiert" : pendingMemory ? "; MU muss freigemacht werden" : ""}`,
        );
        chips.push(
          "The Shell Traders",
          "Shell -1",
          `${remaining} übrig`,
          ...(installed ? ["Installiert"] : []),
          ...(pendingMemory ? ["MU freimachen"] : []),
        );
        break;
      }
      if (shellTradersAbility === "auto_install_after_memory_choice") {
        category = "card";
        importance = "important";
        title = phrase(
          subject,
          `${shellTradersTargetTitle ?? "eine Karte"} durch The Shell Traders kostenlos installiert`,
        );
        chips.push("The Shell Traders", "Installiert", "0 Kosten");
        break;
      }
      if (v1922RunnerProgramAbility === "startup_immolator_trash_ice") {
        const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
        const targetDefinitionId =
          cardDefinitionIdValue(payload.targetIceDefinitionId) ??
          cardDefinitionIdValue(payload.trashedCardDefinitionId);
        category = "run";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          `${cardTitle ?? "Startup Immolator"} erschöpft, das passierte ICE getrasht und ${creditText(rezCostPaid)} bezahlt`,
        );
        description =
          "Quelle und Ziel sind öffentlich: Startup Immolator wurde erschöpft; das Ziel-ICE wurde ins Archiv bewegt.";
        cardDefinitionId =
          sourceDefinitionId ?? cardDefinitionId ?? targetDefinitionId;
        chips.push(
          "Startup Immolator",
          "ICE getrasht",
          "Archiv",
          `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
        );
        break;
      }
      if (resourceAbility === "broker_load_credits") {
        const addedCredits =
          numberValue(payload.addedCounterAmount) ??
          numberValue(payload.addCounterAmount) ??
          3;
        category = "economy";
        title = phrase(
          subject,
          `${creditText(addedCredits)} auf ${cardTitle ?? "Broker"} gelegt`,
        );
        break;
      }
      if (resourceAbility === "broker_take_credits") {
        const gainedCredits =
          numberValue(payload.gainedCredits) ??
          numberValue(payload.gainCreditsAmount) ??
          amount ??
          0;
        category = "economy";
        title = phrase(
          subject,
          `${creditText(gainedCredits)} von ${cardTitle ?? "Broker"} genommen`,
        );
        break;
      }
      if (resourceAbility === "short_term_contract_take_credits") {
        const gainedCredits =
          numberValue(payload.gainedCredits) ??
          numberValue(payload.gainCreditsAmount) ??
          amount ??
          0;
        const trashed =
          payload.shortTermContractTrashed === true
            ? ", Contract getrasht"
            : "";
        category = "economy";
        title = phrase(
          subject,
          `${creditText(gainedCredits)} von ${cardTitle ?? "Short-Term Contract"} genommen${trashed}`,
        );
        break;
      }
      category = "card";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Kartenfähigkeit"} aktiviert${abilityTextFromLabel(label, cardTitle)}`,
      );
      chips.push("Kartenaktion", ...(cardTitle ? [cardTitle] : []));
      break;
    }
    case "end_turn":
      if (hiddenZoneAction === "temporary_program_install_end_turn_return") {
        const returnedTitles = titlesForDefinitionIds(
          stringValue(payload.returnedCardDefinitionIds),
        );
        const returnedCount =
          numberValue(payload.returnedCount) ?? returnedTitles.length;
        category = "card";
        importance = "important";
        visibility = "public";
        title = phrase(
          subject,
          returnedTitles.length > 0
            ? `${returnedTitles.join(", ")} vom Rig auf die Hand zurückgenommen`
            : `${cardCountText(returnedCount)} vom Rig auf die Hand zurückgenommen`,
        );
        chips.push("Zugende", "Rig → Hand", `${returnedCount}`);
        break;
      }
      if (shellTradersAbility === "start_turn_remove_shell_counter") {
        const remaining = numberValue(payload.remainingCounters) ?? 0;
        const installed = payload.installedFromSpecialZone === true;
        const pendingMemory =
          payload.shellAutoInstallPendingMemoryTrash === true;
        category = "card";
        importance = installed || pendingMemory ? "important" : "normal";
        title = phrase(
          subject,
          `1 Shell-Counter von ${shellTradersTargetTitle ?? "einer Karte"} entfernt${installed ? "; Karte kostenlos installiert" : pendingMemory ? "; MU muss freigemacht werden" : ""}`,
        );
        chips.push(
          "The Shell Traders",
          "Shell -1",
          `${remaining} übrig`,
          ...(installed ? ["Installiert"] : []),
          ...(pendingMemory ? ["MU freimachen"] : []),
        );
        break;
      }
      category = "turn";
      title = phrase(
        subject,
        `den Zug beendet${turnChip ? ` (${turnChip})` : ""}`,
      );
      chips.push("Zugende", ...(turnChip ? [turnChip] : []));
      break;
    default:
      category = "system";
      visibility = "system";
      title = actor
        ? phrase(subject, "eine legale Aktion ausgeführt")
        : "Das Spiel hat einen Systemschritt ausgeführt.";
      chips.push("Aktion");
      if (!description && label) description = `Hinweis: ${safeLabel(label)}`;
      break;
  }

  if (
    actionType === "trigger_ability" &&
    abilityId === "remove_runner_trace_counter"
  ) {
    const removed = numberValue(payload.removedCounterAmount) ?? 1;
    const remaining = numberValue(payload.remainingCounters) ?? 0;
    const paid = numberValue(payload.counterRemoveCreditCost);
    const counterText = counterLabel(payload.counterType);
    category = "card";
    importance = "important";
    visibility = "public";
    title = phrase(subject, `${removed} ${counterText} entfernt`);
    chips.splice(
      0,
      chips.length,
      ...baseChipList,
      counterText,
      `-${removed}`,
      `${remaining} übrig`,
      ...(paid !== undefined ? [`${paid} ${creditLabel(paid)}`] : []),
    );
  }

  if (abilityId === "broken_ice_virus_counter_choice") {
    const candidateCount = numberValue(payload.pattelsVirusCandidateCount) ?? 0;
    category = "run";
    importance = "important";
    visibility = "public";
    title = phrase(
      subject,
      `Pattel's Virus-Zielwahl für ${candidateCount} ICE geöffnet`,
    );
    chips.push("Pattel's Virus", "Choice", `${candidateCount} ICE`);
  }
  if (abilityId === "broken_ice_virus_counter") {
    const remaining = numberValue(payload.remainingCounters);
    const targetDefinitionId = cardDefinitionIdValue(
      payload.targetCardDefinitionId,
    );
    category = "run";
    importance = "important";
    visibility = "public";
    cardDefinitionId = targetDefinitionId ?? cardDefinitionId;
    title = phrase(
      subject,
      `1 Virus-Counter mit Pattel's Virus auf ${cardTitle ?? "ein ICE"} gelegt`,
    );
    chips.push(
      "Pattel's Virus",
      "+1 Virus",
      ...(remaining !== undefined ? [`${remaining} auf ICE`] : []),
    );
  }
  if (abilityId === "pox_counter") {
    const countersAfter = numberValue(payload.poxCountersAfter);
    const targetServerLabel = displayServerLabel(
      stringValue(payload.targetServerLabel),
    );
    category = "run";
    importance = "important";
    visibility = "public";
    title = phrase(
      subject,
      `1 Pox-Counter auf ${targetServerLabel ?? "den angegriffenen Server"} gelegt`,
    );
    chips.push(
      "Pox",
      "+1 Virus",
      ...(targetServerLabel ? [targetServerLabel] : []),
      ...(countersAfter !== undefined ? [`${countersAfter} dort`] : []),
    );
  }
  if (actionType === "install_card") {
    const recurringCreditsLoaded = numberValue(payload.recurringCreditsLoaded);
    const installCostPaid = numberValue(payload.installCostPaid);
    const normalCreditsPaid =
      numberValue(payload.runnerInstallNormalCreditsPaid) ?? 0;
    const hostedCreditsPaid =
      numberValue(payload.runnerInstallHostedCreditsPaid) ?? 0;
    const temporaryCreditsPaid =
      numberValue(payload.runnerInstallTemporaryCreditsPaid) ?? 0;
    const paymentSourceTitles = titlesForDefinitionIds(
      stringValue(payload.runnerInstallPaymentSourceDefinitionIds),
    );
    const iceInstallAdditionalCost =
      numberValue(payload.iceInstallAdditionalCost) ?? 0;
    const iceInstallTotalCost = numberValue(payload.iceInstallTotalCost);
    const selectedTargetLabel = stringValue(payload.selectedTargetLabel);
    const selectedTargetServerLabel = displayServerLabel(
      stringValue(payload.selectedTargetServerLabel),
    );
    const selectedTargetIcePosition = numberValue(
      payload.selectedTargetIcePosition,
    );
    if (recurringCreditsLoaded !== undefined && recurringCreditsLoaded > 0) {
      description = `${recurringCreditsLoaded} Recurring Credit${recurringCreditsLoaded === 1 ? "" : "s"} wurden auf die Karte gelegt.`;
      chips.push(`${recurringCreditsLoaded} Recurring`);
    }
    if (iceInstallAdditionalCost > 0) {
      description = `Die Installation enthält ${creditText(iceInstallAdditionalCost)} Zusatzkosten${iceInstallTotalCost !== undefined ? `; Gesamtkosten: ${creditText(iceInstallTotalCost)}` : ""}.`;
      chips.push(
        `+${iceInstallAdditionalCost} Installkosten`,
        ...(iceInstallTotalCost !== undefined
          ? [`${iceInstallTotalCost} gesamt`]
          : []),
      );
    }
    if (installCostPaid !== undefined && installCostPaid > 0) {
      const paymentParts = [
        normalCreditsPaid > 0
          ? `${creditText(normalCreditsPaid)} aus dem Creditpool`
          : undefined,
        hostedCreditsPaid > 0
          ? `${creditText(hostedCreditsPaid)} aus Installationsquellen`
          : undefined,
        temporaryCreditsPaid > 0
          ? `${creditText(temporaryCreditsPaid)} temporär`
          : undefined,
      ].filter(Boolean);
      description =
        paymentParts.length > 0
          ? `Installationskosten: ${paymentParts.join(", ")}.`
          : `Installationskosten: ${creditText(installCostPaid)}.`;
      chips.push(
        `${installCostPaid} ${creditLabel(installCostPaid)} bezahlt`,
        ...(normalCreditsPaid > 0 ? [`${normalCreditsPaid} Pool`] : []),
        ...(hostedCreditsPaid > 0 ? [`${hostedCreditsPaid} Quelle`] : []),
        ...paymentSourceTitles,
      );
    }
    if (
      selectedTargetServerLabel !== undefined ||
      selectedTargetIcePosition !== undefined ||
      selectedTargetLabel !== undefined
    ) {
      const target = [
        selectedTargetLabel ?? "ICE",
        selectedTargetServerLabel,
        selectedTargetIcePosition !== undefined
          ? `ICE ${selectedTargetIcePosition}`
          : undefined,
      ]
        .filter((value): value is string => value !== undefined)
        .join(" – ");
      description = `${description ? `${description} ` : ""}Gewähltes Ziel: ${target}.`;
      chips.push(`Ziel: ${target}`);
    }
  }

  if (effect.sentence && !description) description = effect.sentence;

  const citySurveillanceDetails = citySurveillanceChronicleDetails(
    payload,
    side,
  );
  if (citySurveillanceDetails) {
    if (actionType !== "resolve_choice") {
      description = description
        ? `${description} ${citySurveillanceDetails.sentence}`
        : citySurveillanceDetails.sentence;
      chips.push(...citySurveillanceDetails.chips);
    }
    if (citySurveillanceDetails.tagsAdded > 0 && importance === "normal")
      importance = "important";
  }

  return {
    id: String(event.eventId),
    category,
    importance,
    visibility,
    ...(icon ? { icon } : {}),
    ...(actor ? { actor } : {}),
    ...(actionUse ? { actionUse } : {}),
    title: ensurePeriod(title),
    ...(description ? { description: ensurePeriod(description) } : {}),
    chips: uniqueChips(chips.filter(Boolean)),
    ...(cardDefinitionId && visibility !== "redacted"
      ? { cardDefinitionId }
      : {}),
    ...(cardTitle && visibility !== "redacted" ? { cardTitle } : {}),
    ...(cardText && visibility !== "redacted" ? { cardText } : {}),
    cardDetailLines: visibility === "redacted" ? [] : cardDetailLines,
    groupLabel: groupLabelFor(
      category,
      actor,
      label,
      serverLabel,
      turnNumber,
      turnSide,
    ),
  };
}

function formatSemanticChronicleEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  side: Side,
  translate: ChronicleTranslate,
  cardPresentationsById?: PublicCardPresentationsById,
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
  const endRunSubroutine =
    kind === "resolve_subroutine" &&
    (subroutineType === "end_the_run" || endRunWithDelayedTrash);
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
  if (visibility === "public" && kind === "start_run") {
    const server = semanticServerLabel(
      stringValue(effect.serverLabel) ?? stringValue(effect.serverId),
      translate,
    );
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "run",
      importance: "normal",
      visibility,
      ...(actor ? { actor } : {}),
      title: translate("event.runStarted", { subject, server }),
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
      title: translate(
        amount > 0
          ? "effect.icebreakerStrengthAdded"
          : "effect.icebreakerStrengthEnded",
        { source: sourceTitle, card: targetTitle, amount: Math.abs(amount) },
      ),
      chips: [],
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: sourceTitle,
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
    publiclyRevealedDamage && event.publicPayload.flatline === true;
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

function semanticDamageTypeLabel(
  damageType: string | undefined,
  translate: ChronicleTranslate,
): string {
  if (damageType === "net" || damageType === "meat" || damageType === "core")
    return translate(`damageType.${damageType}`);
  return translate("damageType.unknown");
}

export function formatChronicleEffectItems(
  event: PublicGameEvent,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
  context: Omit<ChronicleContext, "side"> = {},
): ChronicleItem[] {
  const effects = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  );
  const payload = event.publicPayload;
  const actionType = stringValue(payload.actionType) ?? event.type;
  const chosenIcePosition = payloadNumberValue(payload, "chosenIcePosition");
  const socialEngineeringStart =
    actionType === "resolve_choice" &&
    payload.sourceDefinitionId === SOCIAL_ENGINEERING_ID &&
    payloadBooleanValue(payload, "autoPassChosenIce") === true &&
    chosenIcePosition !== undefined &&
    Number.isInteger(chosenIcePosition) &&
    chosenIcePosition >= 0;
  const prepaidRunStartServer =
    typeof payload.prepaidRunActivationPaid === "boolean" &&
    payload.prepaidRunPaymentPending === false
      ? resolvedRunStartServer(event)
      : undefined;
  const shownRunStartServer =
    prepaidRunStartServer ??
    ((actionType === "play_event" && payload.runnerEventRun === true) ||
    socialEngineeringStart
      ? stringValue(payload.serverId)
      : undefined);
  const turnEndTrashItems = endTurnTrashChronicleItems(
    event,
    cardPresentationsById,
    translate,
  );
  const mergedRecurringCreditPayoutCounters =
    recurringCreditPayoutCounterEffects(effects);
  const displayedEffects = effects.filter(
    (effect) =>
      !(
        payload.eventModificationWindowOpened === true &&
        payload.imminentEventType === "damage" &&
        typeof payload.damagePreventionSourceDefinitionIds === "string" &&
        payload.damagePreventionSourceDefinitionIds.length > 0 &&
        effect.kind === "resolve_subroutine" &&
        effect.subroutineType === "do_damage" &&
        effect.sourceDefinitionId === payload.sourceDefinitionId
      ) &&
      !(
        translate &&
        hasAccessInstalledTrashResult(payload) &&
        effect.kind === "trash_card" &&
        effect.reason === "access_effect" &&
        effect.sourceDefinitionId === payload.ambushDefinitionId
      ) &&
      !(
        translate &&
        isAdvancementPlacementEffect(effect) &&
        (payload.advancementCounterChoiceResolved === true ||
          payload.normalAdvanceOutcomes !== undefined)
      ) &&
      !(
        shownRunStartServer !== undefined &&
        effect.kind === "start_run" &&
        effect.visibility === "public" &&
        effect.serverId === shownRunStartServer
      ) &&
      !mergedRecurringCreditPayoutCounters.has(effect) &&
      !(
        translate &&
        typeof payload.subroutineModeSelected === "string" &&
        effect.kind === "resolve_subroutine" &&
        effect.visibility === "public" &&
        effect.sourceDefinitionId === payload.sourceDefinitionId &&
        effect.subroutineIndex === payload.subroutineIndex
      ) &&
      !shouldMergeCardResolverEffect(event, effect) &&
      !shouldSuppressPaymentSupportCreditEffect(event, effect),
  );
  const successfulRunCreditItem = successfulRunCreditGainChronicleItem(
    event,
    side,
    cardPresentationsById,
    translate,
  );
  if (translate) {
    const turnStartOrderItem = turnStartOrderChronicleItem(
      event,
      side,
      translate,
      cardPresentationsById,
    );
    const extraItems = [
      aiBoonRunStrengthChronicleItem(event, translate),
      encounterTaxChronicleItem(event, side, cardPresentationsById, translate),
      endTurnCreditPayoutChronicleItem(
        event,
        side,
        cardPresentationsById,
        translate,
      ),
      traceHardwareWreckerChronicleItem(
        event,
        side,
        cardPresentationsById,
        translate,
      ),
      runnerForgoneActionChronicleItem(event, effects, translate),
    ].filter((item): item is ChronicleItem => item !== undefined);
    const insideJobAutoPassItem = insideJobAutoPassChronicleItem(
      event,
      side,
      cardPresentationsById,
      translate,
    );
    const effectItems = displayedEffects.map((effect) => {
      const item = formatSemanticChronicleEffect(
        event,
        effect,
        side,
        translate,
        cardPresentationsById,
      );
      return {
        ...item,
        ...chronicleEffectDetail(
          event,
          effect,
          item,
          side,
          translate,
          cardPresentationsById,
        ),
      };
    });
    const tagGainItem = tagGainChronicleItem(
      event,
      side,
      effects,
      cardPresentationsById,
      translate,
    );
    const terminalItem = terminalFlatlineChronicleItem(event, side, translate);
    return [
      ...extraItems,
      ...(insideJobAutoPassItem ? [insideJobAutoPassItem] : []),
      ...(successfulRunCreditItem ? [successfulRunCreditItem] : []),
      ...(tagGainItem ? [tagGainItem] : []),
      ...effectItems,
      ...turnEndTrashItems,
      ...(turnStartOrderItem ? [turnStartOrderItem] : []),
      ...(terminalItem ? [terminalItem] : []),
    ].map((item) => {
      const startTurnGroup = chronicleStartTurnEffectGroupFromEvent(
        event,
        context.turnNumber,
        item,
        translate,
      );
      return chronicleTurnNarration(
        item,
        side,
        {
          ...context,
          ...(cardPresentationsById ? { cardPresentationsById } : {}),
          ...(startTurnGroup ? { turnSide: startTurnGroup.kind } : {}),
        },
        translate,
      );
    });
  }
  const effectItems = displayedEffects.map((effect) =>
    formatChronicleEffect(event, effect, side, cardPresentationsById),
  );
  const payloadItem = endTurnCreditPayoutChronicleItem(
    event,
    side,
    cardPresentationsById,
  );
  const traceHardwareWreckerItem = traceHardwareWreckerChronicleItem(
    event,
    side,
    cardPresentationsById,
  );
  const tagGainItem = tagGainChronicleItem(
    event,
    side,
    effects,
    cardPresentationsById,
  );
  const aiBoonRunStrengthItem = aiBoonRunStrengthChronicleItem(event);
  const insideJobAutoPassItem = insideJobAutoPassChronicleItem(
    event,
    side,
    cardPresentationsById,
  );
  const encounterTaxItem = encounterTaxChronicleItem(
    event,
    side,
    cardPresentationsById,
  );
  const runnerForgoneActionItem = runnerForgoneActionChronicleItem(
    event,
    effects,
  );
  const terminalItem = terminalFlatlineChronicleItem(event, side);
  return [
    ...(aiBoonRunStrengthItem ? [aiBoonRunStrengthItem] : []),
    ...(insideJobAutoPassItem ? [insideJobAutoPassItem] : []),
    ...(encounterTaxItem ? [encounterTaxItem] : []),
    ...(successfulRunCreditItem ? [successfulRunCreditItem] : []),
    ...(payloadItem ? [payloadItem] : []),
    ...(traceHardwareWreckerItem ? [traceHardwareWreckerItem] : []),
    ...(tagGainItem ? [tagGainItem] : []),
    ...effectItems,
    ...turnEndTrashItems,
    ...(runnerForgoneActionItem ? [runnerForgoneActionItem] : []),
    ...(terminalItem ? [terminalItem] : []),
  ];
}

function endTurnTrashChronicleItems(
  event: PublicGameEvent,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem[] {
  const payload = event.publicPayload;
  if ((stringValue(payload.actionType) ?? event.type) !== "end_turn") return [];
  const definitionIds = cardDefinitionIdsFromCsv(
    stringValue(payload.corpInstalledCardTrashAtTurnEndDefinitionIds),
  );
  return definitionIds.map((cardDefinitionId, index) => {
    const cardTitle = publicCardTitle(cardDefinitionId, cardPresentationsById);
    const card =
      cardTitle ?? (translate ? translate("card.unknown") : "Eine Karte");
    return {
      id: `${event.eventId}:end-turn-trash:${index}`,
      category: "card",
      importance: "important",
      visibility: "public",
      icon: "discard",
      actor: "corp",
      title: translate
        ? translate("effect.cardTrashedAtTurnEnd", { card })
        : `${card} wurde am Ende des Zuges getrasht.`,
      chips: [
        translate ? translate("effect.trashAtTurnEndChip") : "Trash am Zugende",
      ],
      cardDefinitionId,
      ...(cardTitle ? { cardTitle } : {}),
      cardDetailLines: [],
      groupLabel: translate ? translate("group.card") : "Karten",
    };
  });
}

function successfulRunCreditGainChronicleItem(
  event: PublicGameEvent,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const amount = positiveIntegerValue(payload.karlSuccessfulRunCreditGain);
  const sourceDefinitionId = cardDefinitionIdsFromCsv(
    stringValue(payload.karlSuccessfulRunSourceDefinitionIds),
  )[0];
  if (!amount || !sourceDefinitionId) return undefined;

  const sourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    "Karl de Veres, Corporate Stooge";
  const isAi = Boolean(
    stringValue(payload.aiExplanation) || stringValue(payload.aiReasonCode),
  );
  const subject = translate
    ? semanticChronicleSubject("runner", side, isAi, translate)
    : subjectFor("runner", side, isAi);
  const title = translate
    ? translate("effect.creditsGained", {
        subject,
        amount,
        source: sourceTitle,
      })
    : `${sourceTitle} gibt ${side === "runner" ? "dir" : "dem Runner"} ${creditText(amount)}.`;

  return {
    id: `${event.eventId}:successful-run-credit`,
    category: "economy",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: ensurePeriod(title),
    chips: uniqueChips([
      ...(translate
        ? [translate("side.runner"), translate("category.economy")]
        : baseChips("runner", isAi)),
      sourceTitle,
      `+${creditText(amount)}`,
    ]),
    cardDefinitionId: sourceDefinitionId,
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.economy")
      : groupLabelFor("economy", "runner", undefined, undefined, undefined),
  };
}

function recurringCreditPayoutCounterEffects(
  effects: PublicResolvedGameEffect[],
): Set<PublicResolvedGameEffect> {
  const payoutReason = "installed_economy_start_of_corp_turn";
  const matchedGains = new Set<PublicResolvedGameEffect>();
  const countersToMerge = new Set<PublicResolvedGameEffect>();

  for (const counterEffect of effects) {
    const sourceCardInstanceId = stringValue(
      counterEffect.sourceCardInstanceId,
    );
    const removed = positiveIntegerValue(counterEffect.removedCounterAmount);
    if (
      counterEffect.kind !== "counter_change" ||
      counterEffect.reason !== payoutReason ||
      counterEffect.counterType !== "recurring_credit" ||
      counterEffect.visibility !== "public" ||
      !sourceCardInstanceId ||
      !removed
    )
      continue;

    const matchingGain = effects.find(
      (candidate) =>
        !matchedGains.has(candidate) &&
        candidate.kind === "gain_credits" &&
        candidate.reason === payoutReason &&
        candidate.visibility === "public" &&
        candidate.side === counterEffect.side &&
        candidate.sourceDefinitionId === counterEffect.sourceDefinitionId &&
        candidate.sourceCardInstanceId === sourceCardInstanceId &&
        numberValue(candidate.amount) === removed,
    );
    if (!matchingGain) continue;
    matchedGains.add(matchingGain);
    countersToMerge.add(counterEffect);
  }

  return countersToMerge;
}

function terminalFlatlineChronicleItem(
  event: PublicGameEvent,
  side: Side,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  if (event.publicPayload.gameEndReason !== "flatline") return undefined;
  const viewerLost = side === "runner";
  return {
    id: `${event.eventId}:game-end:flatline`,
    category: "danger",
    importance: "critical",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate(viewerLost ? "outcome.flatlineLost" : "outcome.flatlineWon")
      : viewerLost
        ? "Du hast das Spiel durch Flatline verloren."
        : "Du hast das Spiel durch Flatline des Runners gewonnen.",
    chips: ["Spielende", "Flatline"],
    cardDetailLines: [],
    groupLabel: translate ? translate("group.danger") : "Spielende",
  };
}

function runnerForgoneActionChronicleItem(
  event: PublicGameEvent,
  effects: PublicResolvedGameEffect[],
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const effect = effects.find(
    (candidate) =>
      stringValue(candidate.subroutineType) ===
        "set_runner_forgo_next_action" &&
      positiveIntegerValue(candidate.runnerForgoneActionOrdinal) !== undefined,
  );
  if (!effect) return undefined;
  const actionOrdinal = positiveIntegerValue(effect.runnerForgoneActionOrdinal);
  if (actionOrdinal === undefined) return undefined;
  const sourceTitle = stringValue(effect.sourceTitle) ?? "ICE";
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  return {
    id: `${event.eventId}:runner-forgone-action:${actionOrdinal}`,
    category: "danger",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate("details.runnerForgone", {
          number: actionOrdinal,
          source: sourceTitle,
        })
      : `Aktion ${actionOrdinal}: Der Runner überspringt diese Aktion (${sourceTitle}).`,
    chips: translate
      ? [
          sourceTitle,
          translate("details.actionNumber", { number: actionOrdinal }),
        ]
      : ["Runner", `Aktion ${actionOrdinal}`, "Übersprungen", sourceTitle],
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.danger", { server: translate("server.newRemote") })
      : groupLabelFor("danger", "runner", undefined, undefined, undefined),
  };
}

function shouldSuppressPaymentSupportCreditEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
): boolean {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  return (
    actionType === "activated_card_ability" &&
    stringValue(payload.cardImplementationAbility) === "activated" &&
    stringValue(payload.cardImplementationAbilityTiming) ===
      "runner_cost_penalty_support" &&
    effect.kind === "gain_credits" &&
    effect.reason === "card_resolver" &&
    effect.visibility === "hidden_info_barrier"
  );
}

function encounterTaxChronicleItem(
  event: PublicGameEvent,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const requiredAmount = positiveIntegerValue(payload.encounterTaxForFutureIce);
  const paidAmount = numberValue(payload.encounterTaxPaid);
  if (!requiredAmount || paidAmount === undefined) return undefined;

  const sourceDefinitionId =
    cardDefinitionIdValue(payload.encounterTaxSource) ?? BALL_AND_CHAIN_ID;
  const sourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    "Ball and Chain";
  const encounteredIceDefinitionId =
    cardDefinitionIdValue(payload.targetIceDefinitionId) ??
    cardDefinitionIdValue(payload.cardDefinitionId);
  const encounteredIceTitle =
    publicCardTitle(encounteredIceDefinitionId, cardPresentationsById) ??
    stringValue(payload.targetIceTitle) ??
    stringValue(payload.title);
  const encounteredIceSuffix =
    encounteredIceTitle && encounteredIceTitle !== sourceTitle
      ? ` mit ${encounteredIceTitle}`
      : "";
  const serverLabel = displayServerLabel(stringValue(payload.serverLabel));
  const paid = paidAmount > 0;
  const runnerSubject = side === "runner" ? "Du hast" : "Der Runner hat";
  const runnerCouldNotPay =
    side === "runner" ? "Du konntest" : "Der Runner konnte";

  return {
    id: `${event.eventId}:encounter-tax`,
    category: "run",
    importance: paid ? "important" : "critical",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate(
          paid ? "details.encounterTaxPaid" : "details.encounterTaxUnpaid",
          {
            source: sourceTitle,
            amount: paid ? paidAmount : requiredAmount,
            ice: encounteredIceTitle ?? translate("card.unknown"),
          },
        )
      : paid
        ? `${runnerSubject} wegen ${sourceTitle} ${creditText(paidAmount)} für die Begegnung${encounteredIceSuffix} bezahlt.`
        : `${runnerCouldNotPay} die von ${sourceTitle} verlangten ${creditText(requiredAmount)} nicht bezahlen; der Run endete bei der Begegnung${encounteredIceSuffix}.`,
    description: translate
      ? translate("details.encounterTaxRule", {
          source: sourceTitle,
          amount: requiredAmount,
        })
      : paid
        ? `Die ungebrochene Subroutine von ${sourceTitle} gilt für den restlichen Run; nach der Zahlung läuft der Run weiter.`
        : `Die ungebrochene Subroutine von ${sourceTitle} verlangt bei jeder weiteren ICE-Begegnung ${creditText(requiredAmount)}; ohne Zahlung endet der Run.`,
    chips: translate
      ? [
          sourceTitle,
          translate(paid ? "details.runContinues" : "details.runEnded"),
        ]
      : uniqueChips([
          ...baseChips("runner", false),
          sourceTitle,
          paid
            ? `${paidAmount} ${creditLabel(paidAmount)} bezahlt`
            : `${requiredAmount} ${creditLabel(requiredAmount)} fehlen`,
          ...(encounteredIceTitle && encounteredIceTitle !== sourceTitle
            ? [encounteredIceTitle]
            : []),
          ...(serverLabel ? [serverLabel] : []),
          paid ? "Run läuft weiter" : "Run endet",
        ]),
    cardDefinitionId: sourceDefinitionId,
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.run", {
          server: serverLabel ?? translate("server.newRemote"),
        })
      : groupLabelFor("run", "runner", undefined, serverLabel),
  };
}

function insideJobAutoPassChronicleItem(
  event: PublicGameEvent,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  if (payload.runStartBypassAutoPassedIce !== true) return undefined;
  const passedIceDefinitionId = cardDefinitionIdValue(
    payload.runStartBypassPassedIceDefinitionId,
  );
  const passedIcePosition = positiveIntegerValue(payload.passedIcePosition);
  const passedIceTitle =
    publicCardTitle(passedIceDefinitionId, cardPresentationsById) ??
    "ein gerezztes ICE";
  const serverLabel = displayServerLabel(stringValue(payload.serverLabel));
  const subject = side === "runner" ? "Du hast" : "Der Runner hat";

  return {
    id: `${event.eventId}:inside-job-auto-pass`,
    category: "run",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate("event.iceBypassedByInsideJob", {
          subject: semanticChronicleSubject("runner", side, false, translate),
          ice: passedIceTitle,
        })
      : `${subject}${passedIcePosition ? ` ICE ${passedIcePosition} (${passedIceTitle})` : ` ${passedIceTitle}`} durch Inside Job automatisch passiert.`,
    description: translate
      ? translate("event.insideJobBypassDescription")
      : "Das war das erste gerezzte ICE, dem der Runner in diesem Run begegnet ist; seine Subroutinen wurden nicht abgearbeitet.",
    chips: uniqueChips([
      ...baseChips("runner", false),
      "Inside Job",
      "Auto-Pass",
      passedIceTitle,
      ...(passedIcePosition ? [`ICE ${passedIcePosition}`] : []),
      ...(serverLabel ? [serverLabel] : []),
    ]),
    cardDefinitionId: INSIDE_JOB_ID,
    cardTitle: "Inside Job",
    cardDetailLines: [],
    groupLabel: groupLabelFor("run", "runner", undefined, serverLabel),
  };
}

function aiBoonRunStrengthChronicleItem(
  event: PublicGameEvent,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const dieRoll = payloadRandomRoll(payload);
  const runStrength = numberValue(payload.runStartRandomStrength);
  if (
    payloadAbilityId(payload) !== "run_start_random_strength_bonus" ||
    cardDefinitionIdValue(payload.sourceDefinitionId) !== 214 ||
    dieRoll === undefined ||
    runStrength === undefined
  )
    return undefined;
  const serverLabel = displayServerLabel(stringValue(payload.serverLabel));

  return {
    id: `${event.eventId}:ai-boon-run-strength`,
    category: "run",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate("details.aiBoon", { roll: dieRoll, strength: runStrength })
      : `AI Boon würfelt eine ${dieRoll} und hat für diesen Run Grundstärke ${runStrength}.`,
    chips: translate
      ? ["AI Boon", translate("details.dieResult", { roll: dieRoll })]
      : uniqueChips([
          ...baseChips("runner", false),
          "AI Boon",
          `Wurf ${dieRoll}`,
          `Grundstärke ${runStrength}`,
        ]),
    cardDefinitionId: 214,
    cardTitle: "AI Boon",
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.run", { server: translate("server.newRemote") })
      : groupLabelFor("run", "runner", undefined, serverLabel),
  };
}

function tagGainChronicleItem(
  event: PublicGameEvent,
  side: Side,
  effects: PublicResolvedGameEffect[],
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const tagsAdded = tagGainAmountFromPublicPayload(payload);
  if (tagsAdded <= 0) return undefined;
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (
    actionType === "resolve_choice" &&
    citySurveillanceChronicleDetails(payload, side)
  )
    return undefined;
  const hasSeparateResolvedTagItem = effects.some(
    (effect) =>
      effect.kind === "add_tags" &&
      !shouldMergeCardResolverEffect(event, effect) &&
      (numberValue(effect.amount) ?? 0) > 0,
  );
  if (hasSeparateResolvedTagItem) return undefined;

  const actor: Side = "runner";
  const drawTaxTagsAdded = Math.max(
    nonNegativePayloadCount(payload.drawTaxTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTags) ?? 0,
  );
  const drawTaxOnly =
    nonNegativePayloadCount(payload.tagsAdded) === undefined &&
    drawTaxTagsAdded > 0;
  const sourceDefinitionId = drawTaxOnly
    ? undefined
    : (cardDefinitionIdValue(payload.sourceDefinitionId) ??
      cardDefinitionIdValue(payload.cardDefinitionId) ??
      cardDefinitionIdValue(payload.traceAutoSuccessSourceDefinitionId));
  const primarySourceTitle = drawTaxOnly
    ? "City Surveillance"
    : (titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
      stringValue(payload.sourceTitle) ??
      stringValue(payload.title));
  const additionalSourceDefinitionId = cardDefinitionIdValue(
    payload.traceAutoSuccessSourceDefinitionId,
  );
  const additionalSourceTitle = titleForDefinitionId(
    additionalSourceDefinitionId,
    cardPresentationsById,
  );
  const sourceTitles = Array.from(
    new Set(
      [primarySourceTitle, additionalSourceTitle].filter(
        (value): value is string => Boolean(value),
      ),
    ),
  );
  const runnerTagsAfter = runnerTagsAfterTagGain(payload);
  const subject = side === "runner" ? "Du" : "Der Runner";
  const descriptionParts = translate
    ? [
        sourceTitles.length > 0
          ? translate("effect.tagGainSource", {
              sources: sourceTitles.join(" / "),
            })
          : undefined,
        runnerTagsAfter !== undefined
          ? translate(
              side === "runner"
                ? "effect.tagGainCurrentYou"
                : "effect.tagGainCurrentRunner",
              { amount: runnerTagsAfter },
            )
          : undefined,
      ].filter((value): value is string => Boolean(value))
    : [
        sourceTitles.length > 0
          ? `Auslöser: ${sourceTitles.join(" und ")}`
          : undefined,
        runnerTagsAfter !== undefined
          ? `${subject} ${subject === "Du" ? "hast" : "hat"} jetzt ${tagCountText(runnerTagsAfter)}`
          : undefined,
      ].filter((value): value is string => Boolean(value));

  return {
    id: `${event.eventId}:tag-gain`,
    category: "danger",
    importance: "important",
    visibility: "public",
    actor,
    title: translate
      ? translate(
          side === "runner"
            ? "effect.tagGainTitleYou"
            : "effect.tagGainTitleRunner",
          {
            subject: translate(
              side === "runner" ? "actor.you" : "actor.runner",
            ),
            amount: tagsAdded,
          },
        )
      : ensurePeriod(runnerTagGainOutcomeText(side, tagsAdded)),
    ...(descriptionParts.length > 0
      ? { description: ensurePeriod(descriptionParts.join(". ")) }
      : {}),
    chips: uniqueChips(
      translate
        ? [
            translate("side.runner"),
            translate("effect.tagGainedChip"),
            translate("effect.tagsAddedChip", { amount: tagsAdded }),
            ...(runnerTagsAfter !== undefined
              ? [
                  translate("effect.tagsCurrentChip", {
                    amount: runnerTagsAfter,
                  }),
                ]
              : []),
            ...sourceTitles,
          ]
        : [
            ...baseChips(actor, false),
            "Tag erhalten",
            `+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`,
            ...(runnerTagsAfter !== undefined
              ? [
                  `Jetzt ${runnerTagsAfter} Tag${runnerTagsAfter === 1 ? "" : "s"}`,
                ]
              : []),
            ...sourceTitles,
          ],
    ),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    ...(primarySourceTitle ? { cardTitle: primarySourceTitle } : {}),
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.danger")
      : groupLabelFor("danger", actor, undefined, undefined),
  };
}

function traceHardwareWreckerChronicleItem(
  event: PublicGameEvent,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  if (
    payload.traceSuccessful !== true ||
    payload.traceSuccessEffect !== "hardware_trash_meat_damage_end_run"
  )
    return undefined;
  const actor = sideValue(payload.actor);
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.title) ??
    "Karteneffekt";
  const trashedCount = numberValue(payload.trashedCount) ?? 0;
  const trashedTitle = titleForDefinitionId(
    cardDefinitionIdValue(payload.trashedCardDefinitionId),
    cardPresentationsById,
  );
  const damageAmount = numberValue(payload.damageAmount) ?? 0;
  const damageType = damageTypeLabel(stringValue(payload.damageType) ?? "meat");
  const trashText = trashedTitle
    ? `${trashedTitle} getrasht`
    : trashedCount > 0
      ? `${trashedCount} Hardware getrasht`
      : "keine Hardware getrasht";
  const damageText =
    damageAmount > 0
      ? `${damageAmount} ${damageType} verursacht`
      : `kein ${damageType} verursacht`;
  return {
    id: `${event.eventId}:trace-hardware-wrecker`,
    category: "danger",
    importance: "critical",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: translate
      ? translate("details.traceHardware", {
          source: sourceTitle,
          card: trashedTitle ?? translate("card.unknown"),
          count: trashedCount,
          amount: damageAmount,
          damage: semanticDamageTypeLabel(
            stringValue(payload.damageType),
            translate,
          ),
        })
      : ensurePeriod(`${sourceTitle}: ${trashText} und ${damageText}`),
    description: translate
      ? translate(
          payload.damageCannotBePrevented === true
            ? "details.traceHardwareUnpreventable"
            : "details.runEnded",
        )
      : ensurePeriod(
          `Der erfolgreiche Trace beendet den Run${payload.damageCannotBePrevented === true ? "; der Schaden kann nicht verhindert werden" : ""}`,
        ),
    chips: translate
      ? [sourceTitle, translate("details.runEnded")]
      : uniqueChips([
          ...baseChips(actor, false),
          sourceTitle,
          "Trace-Erfolg",
          trashedTitle ??
            (trashedCount > 0 ? `${trashedCount} Hardware` : "Keine Hardware"),
          `${damageAmount} ${damageType}`,
          ...(payload.damageCannotBePrevented === true
            ? ["Nicht verhinderbar"]
            : []),
          "Run endet",
        ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.danger", { server: translate("server.newRemote") })
      : groupLabelFor(
          "run",
          actor,
          undefined,
          displayServerLabel(stringValue(payload.serverLabel)),
          undefined,
        ),
  };
}

export function shouldSuppressChronicleEventItem(
  event: PublicGameEvent,
  projectionSuppressedEventIds: ReadonlySet<MatchEventId> = EMPTY_EVENT_ID_SET,
): boolean {
  if (projectionSuppressedEventIds.has(event.eventId)) return true;
  const payload = event.publicPayload ?? {};
  if (
    resolvedEffectsFromPayload(payload.resolvedEffects).some(
      (effect) =>
        effect.kind === "counter_change" &&
        (effect.reason === "installed_breaker_counter_choice" ||
          effect.reason === "installed_breaker_counter_result"),
    )
  )
    return true;
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (
    payload.hiddenZoneAction === "expose_installed_card_finish" ||
    payload.hiddenZoneAction === "p3_37_look_top_stack_take_matching" ||
    payload.hiddenZoneAction === "stack_inspection_remainder" ||
    payload.iceMeasurementChanges !== undefined ||
    payload.programReserveChanges !== undefined ||
    payload.iceReserveChanges !== undefined ||
    payload.strengthCounterTransferStage !== undefined ||
    payload.strengthCounterSelfTrashed === true ||
    isAccessInstalledTrashPayload(payload) ||
    payload.corpRdReorderDrawResolved === true ||
    payload.corpRdReorderDrawPending === true ||
    payload.creditAccessReplacementChoiceOpened === true ||
    payload.creditAccessReplacementDeclined === true ||
    (payload.accessReplacement === "optional_runner_gain_credits" &&
      payload.accessSkipped === true) ||
    payload.traceBoostDecision !== undefined ||
    payload.traceBoostOfferedSourceDefinitionId !== undefined ||
    payload.hostedCreditWithdrawal !== undefined ||
    payload.optionalTraceOffered === true ||
    payload.optionalTraceDecision === "trace" ||
    payload.optionalTraceDecision === "decline" ||
    (isCardDefinitionId(payload.traceLinkPaymentSourceDefinitionId) &&
      (payload.traceLinkPaymentChoiceOpened === true ||
        typeof payload.traceLinkPaymentAmount === "number")) ||
    typeof payload.traceLinkCreditPayments === "string" ||
    typeof payload.upgradeBuildStatus === "string" ||
    typeof payload.upgradeExchangeStatus === "string" ||
    typeof payload.scoreBuildStatus === "string" ||
    payload.normalAdvanceOpenedSourceDefinitionId !== undefined ||
    payload.normalAdvanceOutcomes !== undefined ||
    payload.tagCreditOpenedSourceDefinitionId !== undefined ||
    payload.tagCreditStatus !== undefined ||
    payload.normalMaintenanceDrawOpenedSourceDefinitionId !== undefined ||
    payload.normalMaintenanceDrawStatus !== undefined ||
    payload.runnerInstallationDrawOpenedSourceDefinitionId !== undefined ||
    payload.runnerInstallationDrawStatus !== undefined ||
    payload.firstDamageDrawOpenedSourceDefinitionId !== undefined ||
    payload.firstDamageDrawStatus !== undefined ||
    payload.handDiscardStatus !== undefined ||
    payload.corpDiscardSelectionStarted === true ||
    payload.hiddenZoneAction === "draw_discard" ||
    payload.tagRemovalStatus !== undefined ||
    payload.drawInstallStatus !== undefined ||
    payload.tagTollOpenedDefinitionId !== undefined ||
    payload.tagTollStatus !== undefined ||
    payload.storedAccessLimitOpenedDefinitionId !== undefined ||
    typeof payload.storedAccessLimitUsed === "boolean" ||
    payload.corpRootToHqOpenedDefinitionId !== undefined ||
    typeof payload.corpRootToHqReturned === "boolean" ||
    typeof payload.encounterAgendaSubroutineCount === "number" ||
    typeof payload.encounterInstalledCardValue === "number" ||
    payload.encounterAugmentationOpened === true ||
    typeof payload.encounterAugmentationAccepted === "boolean" ||
    payload.fortRunWindowAbility === "boost_other_fort_ice_at_run_start" ||
    payload.fortRunWindowAbility ===
      "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" ||
    payload.fortRunWindowAbility ===
      "swap_rezzed_ice_between_forts_at_run_start" ||
    payload.runStartIceSwapDecision === "offered" ||
    payload.runStartIceSwapDecision === "declined" ||
    payload.runStartStrengthDecision === "offered" ||
    payload.runStartStrengthDecision === "declined" ||
    payload.runStartIceMoveDecision === "offered" ||
    payload.runStartIceMoveDecision === "declined"
  )
    return false;
  if (
    (payload.imminentEventType === "runner_installed_trash" ||
      (payload.imminentEventType === "damage" &&
        typeof payload.damagePreventionSourceDefinitionIds === "string" &&
        payload.damagePreventionSourceDefinitionIds.length > 0)) &&
    (payload.eventModificationWindowOpened === true ||
      typeof payload.eventModificationDecision === "string")
  )
    return false;
  if (
    typeof payload.eventModificationDecision === "string" &&
    ((payload.imminentEventType === "damage" &&
      payload.damageResolved === true) ||
      payload.imminentEventType === "add_tag")
  )
    return false;
  if (actionType === "decline_rez" || actionType === "decline_trash")
    return true;
  if (actionType === "jack_out")
    return payload.runnerCostPenaltySupportWindowOpened === true;
  if (isSocialEngineeringHiddenAmountSelectionEvent(event)) return true;
  if (
    actionType === "resolve_choice" &&
    stringValue(payload.hiddenZoneAction) === "p3_33_private_look"
  )
    return payload.accessReplacement !== "private_look";
  if (actionType === "resolve_choice") {
    if (corpDrawPublicProgress(payload)) return false;
    if (
      typeof payload.traceStartLinkAmount === "number" ||
      payload.traceStartReactionPassed === true ||
      payload.traceResolvedBeforePayments === true ||
      typeof payload.subroutineModeSelected === "string" ||
      typeof payload.payOrEndRunSubroutinePayment === "number" ||
      payload.rezSubtypeChosen === true ||
      payload.rezSubtypeChoiceOpened === true ||
      typeof payload.runStartExposePaid === "boolean" ||
      typeof payload.accessRecoveryUsed === "boolean" ||
      payload.accessRecoverySelectionStarted === true ||
      payload.hiddenZoneAction === "archives_bottom" ||
      payload.runStartExposeChoice === true ||
      typeof payload.conditionalAccessBonusApplied === "boolean" ||
      payload.creditGainReplacement !== undefined ||
      payload.flatlineReplacementAbility === "installed_flatline_prevention"
    )
      return false;
    if (payload.classicIndiscriminateResponseTeam === true) return false;
    const item = formatChronicleEvent(event, "runner");
    if (item.title.includes("eine Entscheidung beantwortet")) return true;
  }
  if (actionType !== "continue_run" || payload.encounterContinue !== true)
    return false;
  if (
    payloadAbilityId(payload) === "rio_de_janeiro_passed_ice" &&
    typeof payload.rioRunEnded === "boolean"
  )
    return false;
  return resolvedEffectsFromPayload(payload.resolvedEffects).some(
    (effect) => stringValue(effect.kind) === "resolve_subroutine",
  );
}

export function isSocialEngineeringHiddenAmountSelectionEvent(
  event: PublicGameEvent,
): boolean {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (
    actionType !== "resolve_choice" ||
    cardDefinitionIdValue(payload.sourceDefinitionId) !==
      SOCIAL_ENGINEERING_ID ||
    payload.hiddenZoneBarrier !== true
  )
    return false;
  return (
    payloadNumberValue(payload, "secretHiddenAmountRevealed") === undefined &&
    payloadNumberValue(payload, "secretGuessAmount") === undefined &&
    payloadBooleanValue(payload, "secretSpendGuessRunGuessCorrect") ===
      undefined &&
    payloadBooleanValue(payload, "socialEngineeringGuessCorrect") ===
      undefined &&
    payloadBooleanValue(payload, "autoPassChosenIce") !== true &&
    payload.socialEngineeringRun !== true
  );
}

export function chronicleTurnNumberByEventId(
  events: PublicGameEvent[],
): Record<MatchEventId, number> {
  const numbers: Record<MatchEventId, number> = {};
  let activeSide: Side = "corp";
  let activeTurnNumber = 1;
  let justEndedTurn: { side: Side; turnNumber: number } | null = null;

  for (const event of events) {
    const actionType =
      stringValue(event.publicPayload.actionType) ?? event.type;
    const actor = sideValue(event.publicPayload.actor);
    if (!actor) continue;

    if (
      justEndedTurn &&
      actor === justEndedTurn.side &&
      isDiscardPhaseResolution(event)
    ) {
      numbers[event.eventId] = justEndedTurn.turnNumber;
      continue;
    }
    justEndedTurn = null;

    if (actionType === "mandatory_draw" && actor === "corp") {
      if (activeSide !== "corp") {
        activeSide = "corp";
        activeTurnNumber += 1;
      }
      numbers[event.eventId] = activeTurnNumber;
      continue;
    }

    numbers[event.eventId] = activeTurnNumber;

    if (actionType === "end_turn") {
      if (activeSide !== actor) activeSide = actor;
      justEndedTurn = { side: actor, turnNumber: activeTurnNumber };
      activeSide = actor === "corp" ? "runner" : "corp";
      activeTurnNumber += 1;
    }
  }

  return numbers;
}

export function chronicleTurnSideByEventId(
  events: PublicGameEvent[],
): Record<MatchEventId, Side> {
  const sides: Record<MatchEventId, Side> = {};
  let activeSide: Side = "corp";
  let justEndedTurn: { side: Side } | null = null;

  for (const event of events) {
    const actionType =
      stringValue(event.publicPayload.actionType) ?? event.type;
    const actor = sideValue(event.publicPayload.actor);
    if (!actor) continue;

    if (
      justEndedTurn &&
      actor === justEndedTurn.side &&
      isDiscardPhaseResolution(event)
    ) {
      sides[event.eventId] = justEndedTurn.side;
      continue;
    }
    justEndedTurn = null;

    if (actionType === "mandatory_draw" && actor === "corp") {
      activeSide = "corp";
      sides[event.eventId] = activeSide;
      continue;
    }

    if (actionType === "end_turn" && activeSide !== actor) activeSide = actor;
    sides[event.eventId] = activeSide;

    if (actionType === "end_turn") {
      justEndedTurn = { side: actor };
      activeSide = actor === "corp" ? "runner" : "corp";
    }
  }

  return sides;
}

function isDiscardPhaseResolution(event: PublicGameEvent): boolean {
  const payload = event.publicPayload ?? {};
  return (
    payload.discardResolved === true ||
    stringValue(payload.hiddenZoneAction) === "discard_phase"
  );
}

export function chronicleActionUseByEventId(
  events: PublicGameEvent[],
  translate?: ChronicleTranslate,
): Record<MatchEventId, ChronicleActionUse> {
  const spentBySide: Partial<Record<Side, number>> = {};
  const result: Record<MatchEventId, ChronicleActionUse> = {};

  for (const event of events) {
    const payload = event.publicPayload ?? {};
    const actionType = stringValue(payload.actionType) ?? event.type;
    const actor = sideValue(payload.actor);
    if (!actor) continue;

    const clicks = positiveIntegerValue(payload.actionCostClicks);
    if (clicks !== undefined) {
      const runningStart = (spentBySide[actor] ?? 0) + 1;
      const payloadStart = positiveIntegerValue(payload.turnActionOrdinalStart);
      const start = Math.max(runningStart, payloadStart ?? 0);
      const payloadEnd = positiveIntegerValue(payload.turnActionOrdinalEnd);
      const end = Math.max(start + clicks - 1, payloadEnd ?? 0);
      result[event.eventId] = formatActionUse(clicks, start, end, translate);
      spentBySide[actor] = end;
    }

    if (actionType === "end_turn") spentBySide[actor] = 0;
  }

  return result;
}

export function chronicleEventProjectionPlan(
  events: PublicGameEvent[],
  translate?: ChronicleTranslate,
): ChronicleEventProjectionPlan {
  const actionUseByEventId = chronicleActionUseByEventId(events, translate);
  const pendingSingleExposeActivations = new Map<string, PublicGameEvent[]>();
  const { eventOverridesById, supersededByEventId } =
    chronicleChoiceProgressProjection(events);
  const suppressedEventIds = new Set<MatchEventId>();

  for (const [index, event] of events.entries()) {
    const previous = events[index - 1];
    if (
      previous &&
      (supersededByEventId[previous.eventId] === event.eventId ||
        isSupersededDrawInstallProgress(previous, event))
    ) {
      suppressedEventIds.add(previous.eventId);
      const actionUse = actionUseByEventId[previous.eventId];
      if (actionUse) actionUseByEventId[event.eventId] = actionUse;
    }

    const activationKey = singleCardExposeSourceKey(
      event,
      "activated_card_ability",
      "expose_installed_card_choice",
    );
    if (activationKey) {
      const pending = pendingSingleExposeActivations.get(activationKey) ?? [];
      pending.push(event);
      pendingSingleExposeActivations.set(activationKey, pending);
      continue;
    }

    const resultKey = singleCardExposeSourceKey(
      event,
      "resolve_choice",
      "expose_installed_card_review",
    );
    if (!resultKey || event.publicPayload.publicRevealKind !== "expose") {
      continue;
    }
    const pending = pendingSingleExposeActivations.get(resultKey);
    const activation = pending?.pop();
    if (!activation) continue;
    const actionUse = actionUseByEventId[activation.eventId];
    if (!actionUse) continue;
    suppressedEventIds.add(activation.eventId);
    actionUseByEventId[event.eventId] = actionUse;
  }

  return { suppressedEventIds, actionUseByEventId, eventOverridesById };
}

function isSupersededDrawInstallProgress(
  previous: PublicGameEvent,
  result: PublicGameEvent,
): boolean {
  const progress = previous.publicPayload;
  const outcome = result.publicPayload;
  return (
    (progress.drawInstallStatus === "offered" ||
      progress.drawInstallStatus === "installing") &&
    (outcome.drawInstallStatus === "installing" ||
      outcome.drawInstallStatus === "installed" ||
      outcome.drawInstallStatus === "declined") &&
    progress.actor === "runner" &&
    outcome.actor === "runner" &&
    result.eventId === previous.eventId + 1 &&
    result.stateVersionBefore === previous.stateVersionAfter &&
    result.turnSerial === previous.turnSerial &&
    isCardDefinitionId(progress.drawInstallSourceDefinitionId) &&
    progress.drawInstallSourceDefinitionId ===
      outcome.drawInstallSourceDefinitionId &&
    typeof progress.drawInstallDrawnCount === "number" &&
    Number.isSafeInteger(progress.drawInstallDrawnCount) &&
    progress.drawInstallDrawnCount >= 0 &&
    progress.drawInstallDrawnCount === outcome.drawInstallDrawnCount &&
    progress.drawTaxDecision === undefined &&
    progress.rezCostPaid === undefined &&
    progress.crashEverettChoiceOpened !== true &&
    progress.crashEverettDisposition === undefined &&
    (progress.normalCreditsSpent === undefined ||
      progress.normalCreditsSpent === 0) &&
    (progress.resolvedEffects?.length ?? 0) === 0 &&
    (progress.creditChanges?.length ?? 0) === 0
  );
}

function singleCardExposeSourceKey(
  event: PublicGameEvent,
  expectedActionType: string,
  expectedHiddenZoneAction: string,
): string | undefined {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const actor = sideValue(payload.actor);
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  if (
    actionType !== expectedActionType ||
    actor !== "runner" ||
    payload.hiddenZoneBarrier !== true ||
    stringValue(payload.hiddenZoneAction) !== expectedHiddenZoneAction ||
    !sourceDefinitionId
  ) {
    return undefined;
  }
  return `${actor}:${sourceDefinitionId}`;
}

function formatChronicleEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem {
  let actor = sideValue(effect.side);
  let subject = subjectFor(actor, side, false);
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  const sourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    stringValue(effect.sourceTitle);
  let displayCardDefinitionId = sourceDefinitionId;
  let displayCardTitle = sourceTitle;
  const cardDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
  const cardTitle =
    publicCardTitle(cardDefinitionId, cardPresentationsById) ??
    stringValue(effect.cardTitle);
  const amount = numberValue(effect.amount) ?? 0;
  const chips = [...baseChips(actor, false)];
  let category: ChronicleCategory = "system";
  let importance: ChronicleImportance = "normal";
  let visibility: ChronicleVisibility = chronicleEffectVisibility(effect, side);
  let title = "Ein automatischer Effekt wurde aufgelöst";
  let description: string | undefined;
  let groupServerLabel = displayServerLabel(effect.serverLabel);
  const through =
    sourceTitle && sourceTitle !== cardTitle ? ` durch ${sourceTitle}` : "";

  if (visibility === "redacted") {
    const accessDamage = accessEffectDamageChronicleItem(
      event,
      effect,
      actor,
      subject,
      sourceTitle,
      sourceDefinitionId,
      amount,
      cardPresentationsById,
    );
    if (accessDamage) return accessDamage;
    const accessAmbushTrash = accessAmbushTrashInstalledChronicleItem(
      event,
      effect,
      actor,
      cardPresentationsById,
    );
    if (accessAmbushTrash) return accessAmbushTrash;
    const redactedAccessAmbushCounter =
      redactedAccessAmbushCounterChronicleItem(
        event,
        effect,
        actor,
        subject,
        cardPresentationsById,
      );
    if (redactedAccessAmbushCounter) return redactedAccessAmbushCounter;
    return redactedChronicleEffectItem(event, effect, actor, subject, amount);
  }

  const randomStartTurnOutcome = startTurnRandomEffectOutcome(effect);
  if (effect.reason === "start_of_turn" && randomStartTurnOutcome) {
    const payload = effect as Record<string, unknown>;
    const dieRoll = numberValue(payload.v1921DieRoll);
    const outcome = randomStartTurnOutcome;
    const outcomeDamageType = startTurnRandomEffectDamageType(outcome);
    const displayDamageType = damageTypeLabel(
      stringValue(effect.damageType) ?? outcomeDamageType,
    );
    category =
      outcomeDamageType !== undefined
        ? "danger"
        : outcome === "permanent_action"
          ? "turn"
          : "card";
    importance =
      outcomeDamageType !== undefined
        ? "critical"
        : outcome === "permanent_action"
          ? "important"
          : "normal";
    const source =
      sourceTitle ??
      titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
      "Die Quelle";
    const rollText =
      dieRoll !== undefined ? ` würfelt eine ${dieRoll}` : " würfelt";
    const gainsAction = subject === "Du" ? "Du erhältst" : `${subject} erhält`;
    const suffersDamage =
      subject === "Du" ? "Du erleidest" : `${subject} erleidet`;
    if (outcome === "permanent_action") {
      title = `${source}${rollText}: ${gainsAction} dauerhaft 1 zusätzliche Aktion`;
      description = `${source} wurde getrasht; die zusätzliche Aktion gilt ab diesem und den folgenden Runner-Zügen.`;
      chips.push(
        source,
        ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        "Extra-Aktion",
        "Dauerhaft",
        "Trashen",
      );
    } else if (outcomeDamageType !== undefined) {
      title = `${source}${rollText}: ${suffersDamage} ${amount || 1} ${displayDamageType}`;
      if (payload.damageCannotBePrevented === true)
        description = `Der Schaden von ${source} kann nicht verhindert werden.`;
      chips.push(
        source,
        ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        displayDamageType,
        ...(payload.damageCannotBePrevented === true
          ? ["Nicht verhinderbar"]
          : []),
      );
    } else {
      title = `${source}${rollText}: kein weiterer Effekt`;
      chips.push(
        source,
        ...(dieRoll !== undefined ? [`Wurf ${dieRoll}`] : []),
        "Kein Effekt",
      );
    }
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category,
      importance,
      visibility,
      ...(actor ? { actor } : {}),
      title: ensurePeriod(title),
      ...(description ? { description: ensurePeriod(description) } : {}),
      chips: uniqueChips(chips.filter(Boolean)),
      ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
      cardTitle: source,
      cardDetailLines: [],
      groupLabel: groupLabelFor(
        category,
        actor,
        undefined,
        displayServerLabel(effect.serverLabel),
        undefined,
      ),
    };
  }

  switch (effect.kind) {
    case "gain_credits": {
      category = "economy";
      title =
        effect.reason === "installed_economy_start_of_corp_turn" && sourceTitle
          ? `${sourceTitle} gibt ${actor === side ? "dir" : actor === "corp" ? "der Korp" : "dem Runner"} ${creditText(amount)}`
          : effect.reason === "start_of_turn" && sourceTitle
            ? `${sourceTitle} gibt ${sideLabel(actor)} ${creditText(amount)}`
            : phrase(subject, `${creditText(amount)}${through} erhalten`);
      chips.push(`+${amount} Credit${amount === 1 ? "" : "s"}`, "Automatisch");
      break;
    }
    case "lose_credits":
      category = "danger";
      title = phrase(subject, `${creditText(amount)}${through} verloren`);
      chips.push(`-${amount} ${creditLabel(amount)}`, "Automatisch");
      break;
    case "look_top_stack_take_matching":
      category = "card";
      title = phrase(
        subject,
        `die obersten ${amount} Stackkarten${through} privat angesehen`,
      );
      break;
    case "draw_cards":
      category = "card";
      if (sourceDefinitionId === SKIVVISS_ID) {
        const targetSubject = subject === "Du" ? "Du" : subject;
        title = `${sourceTitle ?? "Skivviss"}: ${targetSubject} ${
          targetSubject === "Du" ? "ziehst" : "zieht"
        } zu Beginn ${
          targetSubject === "Du" ? "deines" : "ihres"
        } Zugs ${amount} ${
          amount === 1 ? "zusätzliche Karte" : "zusätzliche Karten"
        }`;
        description = `Grund: ${amount} Skivviss-Counter auf der Korp.`;
        chips.push(
          "Skivviss",
          "Automatisch",
          "Korp-Zugstart",
          `${amount} Skivviss-Counter`,
          amount === 1 ? "1 Zusatzkarte" : `${amount} Zusatzkarten`,
        );
      } else {
        title = phrase(subject, `${cardCountText(amount)}${through} gezogen`);
        chips.push(
          amount === 1 ? "Karte ziehen" : `${amount} Karten`,
          "Automatisch",
        );
      }
      break;
    case "rez_card":
      category = "card";
      importance =
        effect.reason === "region_install" ||
        effect.reason === "install_rez" ||
        effect.reason === "on_score"
          ? "important"
          : "normal";
      title = `${cardTitle ?? sourceTitle ?? "Eine Karte"} wurde${
        effect.reason === "region_install" || effect.reason === "install_rez"
          ? " sofort"
          : ""
      } gerezzt`;
      chips.push("Rez", "Automatisch");
      break;
    case "score_agenda":
      category = "agenda";
      importance = "critical";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Agenda"}${through} gewertet`,
      );
      chips.push(
        "Agenda",
        ...(amount > 0 ? [`+${amount} Agenda`] : []),
        "Automatisch",
      );
      break;
    case "steal_agenda":
      category = "agenda";
      importance = "critical";
      title = phrase(
        subject,
        `${cardTitle ?? "eine Agenda"}${through} gestohlen`,
      );
      chips.push(
        "Agenda",
        ...(amount > 0 ? [`+${amount} Agenda`] : []),
        "Automatisch",
      );
      break;
    case "trash_card":
      category = "card";
      importance = "important";
      title =
        effect.reason === "region_limit"
          ? `${cardTitle ?? "Eine vorhandene Region"} wurde${through} ins Archiv gelegt`
          : `${cardTitle ?? "Eine Karte"} wurde${through} getrasht`;
      chips.push(
        "Trashen",
        effect.reason === "region_limit" ? "Region" : "Automatisch",
      );
      break;
    case "purge_counters":
      category = "danger";
      importance = "important";
      title = phrase(
        subject,
        `${amount} ${counterLabel(effect.counterType)} entfernt`,
      );
      chips.push("Purge", counterLabel(effect.counterType));
      break;
    case "prohibit_server_run":
      if (
        !sourceTitle ||
        !effect.serverId ||
        effect.reason !== "until_turn_end"
      )
        throw new Error("chronicle_server_run_prohibition_incomplete");
      category = "run";
      importance = "important";
      title = `${sourceTitle}: Bis Zugende keine neuen Runs auf ${displayServerLabel(effect.serverId)}; der laufende Run geht weiter`;
      break;
    case "icebreaker_strength_change":
      if (
        !sourceTitle ||
        !cardTitle ||
        !Number.isSafeInteger(amount) ||
        !amount
      )
        throw new Error("chronicle_icebreaker_strength_change_incomplete");
      category = "run";
      title =
        amount > 0
          ? `Stärkebeitrag von ${sourceTitle} für ${cardTitle}: +${amount}`
          : `Stärkebeitrag von ${sourceTitle} für ${cardTitle} endet (−${Math.abs(amount)})`;
      break;
    case "counter_change": {
      const counterText = counterLabel(effect.counterType);
      const added = numberValue(effect.addedCounterAmount) ?? 0;
      const removed = numberValue(effect.removedCounterAmount) ?? 0;
      if (effect.reason === "cockroach_successful_hq_run" && added > 0) {
        const source = sourceTitle ?? "Cockroach";
        category = "run";
        importance = "important";
        title = phrase(
          subject,
          `${added} ${counterText} durch ${source} erhalten`,
        );
        description = `Diese Cockroach-Counter zählen als Virus-Counter, weil Cockroach ein Programm-Virus ist, und werden durch Virus-Purge entfernt.`;
        chips.push(
          source,
          `+${added} ${counterText}`,
          ...(effect.remainingCounters !== undefined
            ? [`${effect.remainingCounters} gesamt`]
            : []),
          "Virus/Purge",
          "Erfolgreicher HQ-Run",
        );
        break;
      }
      const pattelAccessCounter = pattelAccessCounterChronicleText(
        event,
        effect,
        cardPresentationsById,
      );
      if (pattelAccessCounter) {
        category = "run";
        importance = "important";
        title = pattelAccessCounter.title;
        description = pattelAccessCounter.description;
        chips.push(
          "Access-Ambush",
          "Pattel Antibody",
          counterText,
          ...(pattelAccessCounter.targetChips ?? []),
        );
        break;
      }
      if (
        effect.reason === "proteus_runner_virus_successful_run" &&
        added > 0
      ) {
        const source = sourceTitle ?? "Proteus-Virus";
        const server = displayServerLabel(effect.serverLabel);
        category = "run";
        importance = "important";
        if (isSocketCounterType(effect.counterType) && server) {
          title = `${server} hat ${added} ${counterText} durch ${source} erhalten`;
        } else {
          title = phrase(
            subject,
            `${added} ${counterText} durch ${source} erhalten`,
          );
        }
        if (effect.counterType === "cascade") {
          const serverText = server ? ` auf ${server}` : "";
          description = `Nach einem erfolgreichen Run${serverText} hat die Korp ${added} ${counterText} erhalten. Je 2 Cascade-Counter zwingen die Korp zu Beginn ihres Zugs, 1 offene Karte aus F&E ins Archiv zu legen.`;
        }
        chips.push(
          source,
          `+${added} ${counterText}`,
          ...(server ? [server] : []),
          ...(effect.remainingCounters !== undefined
            ? [`${effect.remainingCounters} gesamt`]
            : []),
          "Erfolgreicher Run",
        );
        break;
      }
      const shellTradersRemoval =
        sourceDefinitionId === SHELL_TRADERS_ID &&
        effect.counterType === "shell" &&
        removed > 0;
      const counterTargetTitle = shellTradersRemoval
        ? (cardTitle ?? "einer Karte")
        : (sourceTitle ?? cardTitle ?? "einer Karte");
      category = "card";
      if (removed > 0) {
        title = phrase(
          subject,
          `${removed} ${counterText} von ${counterTargetTitle} entfernt`,
        );
        chips.push(
          counterText,
          `${removed} entfernt`,
          `${amount} übrig`,
          "Automatisch",
        );
        if (shellTradersRemoval) {
          displayCardDefinitionId = cardDefinitionId ?? sourceDefinitionId;
          displayCardTitle = cardTitle ?? sourceTitle;
          chips.push("The Shell Traders");
        }
      } else {
        title = phrase(
          subject,
          `${counterText} auf ${sourceTitle ?? cardTitle ?? "einer Karte"} aufgefrischt`,
        );
        chips.push(
          counterText,
          `${amount} bereit`,
          ...(added > 0 ? [`+${added}`] : []),
          "Automatisch",
        );
      }
      break;
    }
    case "add_hosted_credits":
      category = "economy";
      title = `${creditText(amount)} wurden auf ${sourceTitle ?? cardTitle ?? "die Karte"} gelegt`;
      chips.push(`+${amount} ${creditLabel(amount)} auf Karte`, "Automatisch");
      break;
    case "take_hosted_credits": {
      const remaining = numberValue(effect.remainingCounters) ?? 0;
      category = "economy";
      title =
        effect.reason === "start_of_turn" && sourceTitle
          ? `${sourceTitle} gibt ${sideLabel(actor)} ${creditText(amount)} von der Karte`
          : phrase(
              subject,
              `${creditText(amount)} von ${sourceTitle ?? cardTitle ?? "der Karte"} genommen`,
            );
      chips.push(
        `+${amount} ${creditLabel(amount)}`,
        `${amount} ${creditLabel(amount)} von Karte`,
        `${remaining} ${creditLabel(remaining)} übrig`,
        "Automatisch",
      );
      break;
    }
    case "trash_source_when_empty":
      category = "economy";
      title = `${sourceTitle ?? cardTitle ?? "Die Quelle"} wurde getrasht`;
      chips.push("Quelle getrasht", "Automatisch");
      break;
    case "trash_source":
      category = "card";
      title =
        effect.reason === "run_start"
          ? `${sourceTitle ?? cardTitle ?? "Die Quelle"} wurde getrasht, weil Runner einen Run startet`
          : `${sourceTitle ?? cardTitle ?? "Die Quelle"} wurde getrasht`;
      chips.push("Quelle getrasht", "Automatisch");
      break;
    case "pay_credits_or_lose_game": {
      const paid = numberValue(effect.paidCredits) ?? 0;
      category = effect.gameLost === true ? "danger" : "economy";
      importance = effect.gameLost === true ? "critical" : "important";
      title =
        effect.gameLost === true
          ? `${sourceTitle ?? cardTitle ?? "Eine Karte"} verlässt das Spiel; ${sideLabel(actor)} verliert das Spiel`
          : `${sourceTitle ?? cardTitle ?? "Eine Karte"} verlässt das Spiel; ${sideLabel(actor)} zahlt ${creditText(paid)}`;
      chips.push(
        effect.gameLost === true
          ? "Spielverlust"
          : `${paid} ${creditLabel(paid)} gezahlt`,
        "Leave play",
      );
      break;
    }
    case "lose_actions":
      category = "turn";
      title = `${sourceTitle}: ${sideLabel(actor)} verliert ${amount} Aktion${amount === 1 ? "" : "en"}`;
      chips.push(`-${amount} Aktion${amount === 1 ? "" : "en"}`);
      break;
    case "gain_actions":
      category = "turn";
      {
        const forcedAction = forcedRandomActionChronicleText(effect);
        const dieRoll = numberValue(
          (effect as Record<string, unknown>).dieRoll,
        );
        if (
          effect.reason === "start_of_turn" &&
          sourceTitle &&
          dieRoll !== undefined &&
          forcedAction
        ) {
          importance = "important";
          title = `${sourceTitle} würfelt eine ${dieRoll}: ${sideLabel(actor)} muss ${forcedAction.title}`;
          chips.push(
            `+${amount} Aktion${amount === 1 ? "" : "en"}`,
            `Wurf ${dieRoll}`,
            "Erzwungene Aktion",
            forcedAction.chip,
          );
        } else {
          title =
            effect.reason === "start_of_turn" && sourceTitle
              ? `${sourceTitle} gibt ${sideLabel(actor)} ${amount} Aktion${amount === 1 ? "" : "en"}`
              : phrase(
                  subject,
                  `${amount} zusätzliche Aktion${amount === 1 ? "" : "en"}${through} erhalten`,
                );
          chips.push(`+${amount} Aktion${amount === 1 ? "" : "en"}`);
        }
      }
      break;
    case "add_tags":
      category = "danger";
      importance = "important";
      title = phrase(
        subject,
        `${amount} Tag${amount === 1 ? "" : "s"}${through} erhalten`,
      );
      chips.push("Tag erhalten", `+${amount} Tag${amount === 1 ? "" : "s"}`);
      break;
    case "remove_tags":
      category = "danger";
      title = phrase(
        subject,
        `${amount} Tag${amount === 1 ? "" : "s"} entfernt`,
      );
      chips.push("Tag entfernt");
      break;
    case "bad_publicity":
      category = "danger";
      importance = "important";
      title = phrase(subject, `${amount} Bad Publicity${through} erhalten`);
      chips.push(`+${amount} Bad Publicity`);
      break;
    case "damage_pending":
      category = "danger";
      importance = "important";
      title = `${sourceTitle}: Dem Runner drohen ${amount} ${damageTypeLabel(stringValue(effect.damageType))}; das Schadensfenster ist offen.`;
      chips.push("Schadensfenster", ...(sourceTitle ? [sourceTitle] : []));
      break;
    case "damage":
      category = "danger";
      importance = "critical";
      {
        const damageType = damageTypeLabel(stringValue(effect.damageType));
        const cardsTrashed = numberValue(effect.cardsTrashed) ?? 0;
        title = phrase(subject, `${amount} ${damageType}${through} erlitten`);
        if (cardsTrashed > 0)
          description = `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} dadurch in die Ablage bewegt.`;
        chips.push(
          "Schaden",
          damageType,
          ...(sourceTitle ? [sourceTitle] : []),
          ...(cardsTrashed > 0 ? [`${cardsTrashed} Ablage`] : []),
          ...(effect.reason === "access_effect" ? ["Access-Effekt"] : []),
        );
      }
      break;
    case "resolve_subroutine": {
      const source = sourceTitle ?? "ICE";
      const subroutineIndex = numberValue(effect.subroutineIndex);
      const subroutineNumber =
        subroutineIndex !== undefined ? subroutineIndex + 1 : undefined;
      const subroutineChip =
        subroutineNumber !== undefined
          ? `Subroutine ${subroutineNumber}`
          : "Subroutine";
      const subroutineType = stringValue(effect.subroutineType);
      const runLockActions =
        subroutineType === "set_runner_run_lock_actions"
          ? (numberValue(effect.amount) ??
            numberValue(event.publicPayload.runLockActionsAdded) ??
            0)
          : 0;
      const dieRoll = numberValue(effect.dieRoll);
      const randomDamageApplied = effect.randomDamageApplied === true;
      const damageType = stringValue(effect.damageType);
      const cardsTrashed = numberValue(effect.cardsTrashed) ?? 0;
      const damageLabel = damageTypeLabel(damageType);
      const preventionSummary = subroutineDamagePreventionSummary(
        event.publicPayload ?? {},
        amount,
        damageType,
        source,
        cardPresentationsById,
      );
      const trashedProgramTitle =
        subroutineType === "trash_installed_program" && cardsTrashed > 0
          ? (titleForDefinitionId(cardDefinitionId, cardPresentationsById) ??
            cardTitle ??
            "ein Programm")
          : undefined;
      category =
        subroutineType === "do_damage" ||
        (subroutineType === "random_damage" && randomDamageApplied)
          ? "danger"
          : "run";
      importance =
        subroutineType === "do_damage" ||
        (subroutineType === "random_damage" && randomDamageApplied) ||
        effect.endedRun === true
          ? "critical"
          : "important";
      if (
        subroutineType === "deflect_run" &&
        event.publicPayload.classicDeflector === true
      ) {
        const decisionActor = sideValue(event.publicPayload.actor);
        if (decisionActor) {
          actor = decisionActor;
          subject = subjectFor(actor, side, false);
          chips.splice(0, chips.length, ...baseChips(actor, false));
        }
        const paidCredits =
          numberValue(effect.paidCredits) ??
          numberValue(event.publicPayload.paidCredits) ??
          0;
        const targetServerLabel =
          displayServerLabel(
            stringValue(event.publicPayload.selectedServerLabel),
          ) ??
          displayServerLabel(stringValue(event.publicPayload.selectedServerId));
        const deflectedRun = event.publicPayload.deflectedRun === true;
        const choiceResolved =
          (stringValue(event.publicPayload.actionType) ?? event.type) ===
          "resolve_choice";
        if (deflectedRun && targetServerLabel) {
          title =
            paidCredits > 0
              ? phrase(
                  subject,
                  `${creditText(paidCredits)} für ${source} bezahlt und den Run auf ${targetServerLabel} umgeleitet`,
                )
              : `${source}: ${subroutineChip} leitet den Run auf ${targetServerLabel} um`;
          description =
            event.publicPayload.redirectedToRezzedIce === true
              ? "Der Runner begegnet dort dem äußersten gerezzten ICE."
              : "Der Runner gilt dort als am letzten ICE des Data Forts vorbeigekommen.";
          groupServerLabel = targetServerLabel;
          chips.push(
            "Run umgeleitet",
            targetServerLabel,
            ...(paidCredits > 0 ? [`${creditText(paidCredits)} bezahlt`] : []),
            event.publicPayload.redirectedToRezzedIce === true
              ? "Äußerstes gerezztes ICE"
              : "Letztes ICE passiert",
          );
        } else if (choiceResolved) {
          title = phrase(
            subject,
            `nicht für ${source} bezahlt; der Run wurde nicht umgeleitet`,
          );
          description = "Die Begegnung mit Entrapment wird normal fortgesetzt.";
          chips.push("Nicht bezahlt", "Kein Redirect");
        } else if (event.publicPayload.deflectorChoiceOpened === true) {
          title = `${source}: ${subroutineChip} eröffnet der Korp eine Wahl zur Umleitung des Runs`;
          description =
            "Die Korp kann Credits bezahlen und ein legales Ziel für die Umleitung wählen.";
          chips.push("Entscheidung offen", "Redirect möglich");
        } else {
          title = `${source}: ${subroutineChip} leitet den Run nicht um`;
          chips.push("Kein Redirect");
        }
      } else {
        title =
          subroutineType === "random_damage" && dieRoll !== undefined
            ? randomDamageApplied
              ? `${source}: ${subroutineChip} würfelt eine ${dieRoll} und macht ${amount} ${damageLabel}`
              : `${source}: ${subroutineChip} würfelt eine ${dieRoll}; kein ${damageLabel}`
            : subroutineType === "do_damage" && preventionSummary
              ? `${source}: ${subroutineChip} macht ${preventionSummary.originalAmount} ${damageLabel}; ${preventionSummary.preventedAmount} durch ${preventionSummary.sourceTitle} verhindert, Ergebnis ${preventionSummary.finalAmount} ${damageLabel}`
              : subroutineType === "do_damage"
                ? `${source}: ${subroutineChip} macht ${amount} ${damageLabel}`
                : subroutineType === "set_runner_run_lock_actions"
                  ? `${source}: ${subroutineChip} verhindert Runs für die nächsten ${runLockActions} ${runLockActions === 1 ? "Aktion" : "Aktionen"}`
                  : trashedProgramTitle
                    ? `${source}: ${subroutineChip} trasht ${trashedProgramTitle}`
                    : `${source}: ${subroutineChip} ${resolvedSubroutineOutcomeText(
                        subroutineType,
                        amount,
                        effect,
                        event.publicPayload ?? {},
                      )}`;
      }
      if (
        (subroutineType === "do_damage" ||
          (subroutineType === "random_damage" && randomDamageApplied)) &&
        cardsTrashed > 0
      )
        description = `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} in die Ablage bewegt.`;
      if (
        subroutineType === "do_damage" &&
        preventionSummary &&
        preventionSummary.finalAmount === 0
      )
        description = `Kein ${damageLabel} bleibt übrig.`;
      if (trashedProgramTitle)
        description = `${trashedProgramTitle} wurde in die Ablage bewegt.`;
      if (subroutineType === "set_runner_run_lock_actions")
        description =
          runLockActions === 1
            ? "Der Runner kann während der nächsten Aktion keinen Run starten."
            : `Der Runner kann während der nächsten ${runLockActions} Aktionen keinen Run starten.`;
      chips.push(
        subroutineChip,
        ...(subroutineType === "random_damage" && dieRoll !== undefined
          ? [
              `Wurf ${dieRoll}`,
              randomDamageApplied
                ? `${amount} ${damageLabel}`
                : `Kein ${damageLabel}`,
            ]
          : []),
        ...(subroutineType === "do_damage"
          ? [
              ...(preventionSummary
                ? [
                    `${preventionSummary.originalAmount} ${damageLabel}`,
                    `${preventionSummary.preventedAmount} verhindert`,
                    `${preventionSummary.finalAmount} ${damageLabel}`,
                    preventionSummary.sourceTitle,
                  ]
                : [`${amount} ${damageLabel}`]),
              ...(cardsTrashed > 0 ? [`${cardsTrashed} Ablage`] : []),
            ]
          : []),
        ...(trashedProgramTitle
          ? [trashedProgramTitle, "Programm getrasht"]
          : []),
        ...(subroutineType === "set_runner_run_lock_actions"
          ? [
              "Run-Sperre",
              `${runLockActions} ${runLockActions === 1 ? "Aktion" : "Aktionen"}`,
            ]
          : []),
        ...(effect.endedRun === true ? ["Run endet"] : []),
        source,
      );
      break;
    }
  }

  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category,
    importance,
    visibility,
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    ...(description ? { description: ensurePeriod(description) } : {}),
    chips: uniqueChips(chips.filter(Boolean)),
    ...(displayCardDefinitionId
      ? { cardDefinitionId: displayCardDefinitionId }
      : {}),
    ...(displayCardTitle ? { cardTitle: displayCardTitle } : {}),
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      category,
      actor,
      undefined,
      groupServerLabel,
      undefined,
    ),
  };
}

function resolvedSubroutineOutcomeText(
  subroutineType: string | undefined,
  amount: number,
  effect: PublicResolvedGameEffect,
  payload: Record<string, unknown>,
): string {
  const normalizedAmount = Math.max(0, Math.floor(amount));
  const paidCredits = Math.max(
    0,
    Math.floor(numberValue(effect.paidCredits) ?? 0),
  );
  switch (subroutineType) {
    case "end_the_run":
      return "beendet den Run";
    case "end_the_run_unless_runner_pays":
      return paidCredits > 0
        ? `verlangt ${creditText(normalizedAmount)}; der Runner hat bezahlt und der Run läuft weiter`
        : `verlangt ${creditText(normalizedAmount)}; der Runner hat nicht bezahlt und der Run endet`;
    case "corp_gain_credit":
      return `gibt der Korp ${creditText(normalizedAmount || 1)}`;
    case "runner_lose_actions":
      return `lässt den Runner ${normalizedAmount} verbleibende ${normalizedAmount === 1 ? "Aktion" : "Aktionen"} verlieren; der Run läuft weiter`;
    case "runner_lose_credits":
      return `lässt den Runner bis zu ${creditText(normalizedAmount || 1)} verlieren`;
    case "give_runner_tag":
      return `gibt dem Runner ${normalizedAmount || 1} ${normalizedAmount === 1 ? "Tag" : "Tags"}`;
    case "initiate_trace": {
      const traceLimit = Math.max(
        0,
        Math.floor(numberValue(payload.traceLimit) ?? normalizedAmount),
      );
      return `startet einen Trace mit Limit ${traceLimit}`;
    }
    case "end_the_run_and_trash_source_at_end_of_turn":
      return "beendet den Run und sorgt dafür, dass das ICE am Ende des Zuges getrasht wird";
    case "trash_installed_program":
      return "versucht, ein installiertes Programm zu trashen";
    case "trash_installed_program_unless_runner_pays":
      return paidCredits > 0
        ? `verlangt ${creditText(normalizedAmount)} oder ein installiertes Programm; der Runner hat bezahlt`
        : "trasht ein installiertes Programm";
    case "set_run_encounter_tax":
      return `erhöht für den restlichen Run die Kosten jeder späteren ICE-Begegnung um ${creditText(normalizedAmount)}`;
    case "set_run_break_subroutine_cost_modifier":
      return `erhöht für den restlichen Run die Kosten zum Brechen jeder Subroutine um ${creditText(normalizedAmount)}`;
    case "set_run_future_end_the_run_subroutine":
      return "gibt für den restlichen Run jedem später begegneten ICE eine zusätzliche „Run beenden“-Subroutine";
    case "set_run_active_ice_program_trash":
      return "sorgt für den restlichen Run dafür, dass der Runner nach jedem passierten gerezzten ICE ein installiertes Programm trasht";
    case "set_run_future_strength_bonus":
      return `erhöht für den restlichen Run die Stärke jedes später begegneten ICE um ${normalizedAmount}`;
    case "set_next_encounter_unless_fully_break_damage":
      return `droht bei der nächsten ICE-Begegnung mit ${normalizedAmount} Net Damage, falls nicht alle Subroutinen gebrochen werden`;
    case "set_next_encounter_lock":
      return "verhindert bei der nächsten ICE-Begegnung das Brechen von Subroutinen und das Ausstöpseln bis nach der Begegnung";
    case "set_next_encounter_no_break_subroutines":
      return "verhindert bei der nächsten ICE-Begegnung das Brechen von Subroutinen";
    case "set_run_jack_out_lock":
      return "verhindert für den restlichen Run das Ausstöpseln";
    case "set_runner_forgo_next_action":
      return "lässt den Runner seine nächste Aktion verlieren";
    case "set_run_jack_out_additional_cost":
      return `erhöht für den restlichen Run die Kosten zum Ausstöpseln um ${creditText(normalizedAmount)}`;
    case "set_run_pass_rezzed_ice_program_trash":
      return "sorgt für den restlichen Run dafür, dass der Runner nach jedem passierten gerezzten ICE ein installiertes Programm trasht";
    case "secret_spend_compare_end_run_unless_corp_spent_at_least_runner":
      return "startet das geheime Gebot von Korp und Runner; gibt die Korp weniger aus, endet der Run";
    case "reveal_corp_rd_top":
      return "deckt die oberste Karte von F&E auf";
    case "reorder_corp_rd_top2":
      return "lässt die Korp die obersten zwei Karten von F&E neu anordnen";
    case "rewind_run_to_rezzed_ice_by_die": {
      const dieRoll = numberValue(effect.dieRoll);
      const rewindApplied = payload.rezzedIceRewindApplied === true;
      return dieRoll === undefined
        ? "würfelt für ein Zurücksetzen des Runs"
        : rewindApplied
          ? `würfelt eine ${dieRoll} und setzt den Run um ${dieRoll} gerezzte ICE zurück`
          : `würfelt eine ${dieRoll}; der Run wird nicht zurückgesetzt`;
    }
    default:
      return "wurde ausgelöst";
  }
}

function accessEffectDamageChronicleItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  subject: string,
  sourceTitle: string | undefined,
  sourceDefinitionId: CardDefinitionId | undefined,
  amount: number,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem | null {
  if (effect.kind !== "damage" || effect.reason !== "access_effect")
    return null;
  const source =
    sourceTitle ??
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    "Access-Effekt";
  const damageType = damageTypeLabel(stringValue(effect.damageType));
  const cardsTrashed = numberValue(effect.cardsTrashed) ?? 0;
  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category: "danger",
    importance: "critical",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(
      phrase(subject, `${amount} ${damageType} durch ${source} erlitten`),
    ),
    ...(cardsTrashed > 0
      ? {
          description: ensurePeriod(
            `${cardCountText(cardsTrashed)} ${cardsTrashed === 1 ? "wurde" : "wurden"} dadurch in die Ablage bewegt`,
          ),
        }
      : {}),
    chips: uniqueChips([
      ...baseChips(actor, false),
      "Access-Effekt",
      source,
      damageType,
      ...(cardsTrashed > 0 ? [`${cardsTrashed} Ablage`] : []),
    ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: source,
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      "run",
      actor,
      undefined,
      displayServerLabel(effect.serverLabel),
      undefined,
    ),
  };
}

function accessAmbushTrashInstalledChronicleItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem | null {
  if (effect.kind !== "trash_card" || effect.reason !== "access_effect")
    return null;
  const payload = event.publicPayload ?? {};
  const sourceDefinitionId =
    cardDefinitionIdValue(effect.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.ambushDefinitionId) ??
    cardDefinitionIdValue(payload.accessEffectSourceDefinitionId);
  const isAccessAmbushTrash =
    stringValue(payload.hiddenZoneAction) ===
      "v1919_access_ambush_trash_installed" || Boolean(sourceDefinitionId);
  if (!isAccessAmbushTrash) return null;
  const source =
    stringValue(effect.sourceTitle) ??
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    "Access-Ambush";
  const trashedTitles = titlesForDefinitionIds(
    stringValue(payload.trashedCardDefinitionIds) ??
      cardDefinitionIdValue(effect.cardDefinitionId),
    cardPresentationsById,
  );
  const trashedCount =
    numberValue(payload.trashedCount) ??
    (trashedTitles.length > 0
      ? trashedTitles.length
      : (numberValue(effect.amount) ?? 0));
  const counterCount =
    numberValue(payload.advancementCounterCount) ??
    numberValue(payload.targetTrashCount);
  const counterText =
    counterCount !== undefined
      ? `${counterCount} Advancement-Counter`
      : "Advancement-Counter";
  const targetText =
    trashedTitles.length > 0
      ? joinChronicleParts(trashedTitles)
      : trashedCount > 0
        ? `${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`
        : "kein Programm";
  const trashVerb = trashedCount === 1 ? "trashte" : "trashten";
  const title =
    trashedCount > 0
      ? `${source} wurde beim Zugriff ausgelöst: ${counterText} ${trashVerb} ${targetText}`
      : `${source} wurde beim Zugriff ausgelöst: ${counterText} trashte kein Programm`;
  const serverLabel = displayServerLabel(effect.serverLabel);
  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category: "run",
    importance: trashedCount > 0 ? "important" : "normal",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    chips: uniqueChips([
      ...baseChips(actor, false),
      "Access-Ambush",
      source,
      ...(counterCount !== undefined ? [counterText] : []),
      ...(trashedTitles.length > 0
        ? trashedTitles
        : trashedCount > 0
          ? [`${trashedCount} Programm${trashedCount === 1 ? "" : "e"}`]
          : ["Kein Programm"]),
    ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: source,
    cardDetailLines: [],
    groupLabel: groupLabelFor("run", actor, undefined, serverLabel, undefined),
  };
}

function pattelAccessCounterChronicleText(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  cardPresentationsById?: PublicCardPresentationsById,
): { title: string; description?: string; targetChips?: string[] } | null {
  if (
    effect.kind !== "counter_change" ||
    !isPattelAccessCounterType(effect.counterType)
  )
    return null;
  const payload = event.publicPayload ?? {};
  const isPattelAccessCounter =
    effect.reason === "access_effect" ||
    stringValue(payload.hiddenZoneAction) ===
      "proteus_breaker_strength_penalty_access_counters";
  if (!isPattelAccessCounter) return null;
  const targetTitles = titlesForDefinitionIds(
    stringValue(payload.targetCardDefinitionIds),
    cardPresentationsById,
  );
  const added = numberValue(effect.addedCounterAmount) ?? 0;
  const targetCount =
    numberValue(payload.targetCount) ??
    (targetTitles.length > 0 ? targetTitles.length : added);
  if (targetCount <= 0 || added <= 0) {
    return {
      title:
        "Es wurden keine Pattel-Counter auf Icebrecher gelegt, da keine im Spiel waren",
      targetChips: ["Keine Icebrecher"],
    };
  }
  const targetText =
    targetTitles.length > 0
      ? joinChronicleParts(targetTitles)
      : targetCount === 1
        ? "einen Icebrecher"
        : `${targetCount} Icebrecher`;
  return {
    title: `1 Pattel-Counter auf ${targetText} gelegt`,
    ...(targetCount > 1
      ? {
          description: `Jeder betroffene Icebrecher hat 1 Pattel-Counter erhalten.`,
        }
      : {}),
    targetChips: [
      targetCount === 1 ? "1 Icebrecher" : `${targetCount} Icebrecher`,
      ...targetTitles,
    ],
  };
}

function isPattelAccessCounterType(counterType: unknown): boolean {
  return (
    counterType === "breaker_strength_penalty" ||
    counterType === "pattel_antibody"
  );
}

function endTurnCreditPayoutChronicleItem(
  event: PublicGameEvent,
  side: Side,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (actionType !== "end_turn") return undefined;
  const gainedCredits =
    numberValue(payload.gainedCredits) ??
    numberValue(payload.gainCreditsAmount);
  if (gainedCredits === undefined || gainedCredits <= 0) return undefined;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.sourceTitle) ??
    stringValue(payload.title);
  const actor = sideValue(payload.actor);
  const recipient = subjectFor(actor, side, false);
  const rezzedIceCount =
    numberValue(payload.corpRezzedIceThisTurnCount) ??
    numberValueFromRecord(payload.amounts, "corpRezzedIceThisTurnCount");
  const iceClause =
    rezzedIceCount !== undefined && rezzedIceCount > 0
      ? `Die Korp hat in diesem Zug ${rezzedIceCount} ICE gerezzt. `
      : "Die Korp hat in diesem Zug ICE gerezzt. ";
  const recipientClause =
    recipient === "Du" ? "Du erhältst" : `${recipient} erhält`;
  const sourceClause = sourceTitle ? ` durch ${sourceTitle}` : "";
  return {
    id: `${event.eventId}:end-turn-credit-payout`,
    category: "economy",
    importance: "important",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: translate
      ? translate("details.endTurnPayout", {
          source: sourceTitle ?? translate("card.unknown"),
          amount: gainedCredits,
          count: rezzedIceCount ?? translate("details.unknown"),
        })
      : `${iceClause}${recipientClause}${sourceClause} ${creditText(gainedCredits)}.`,
    chips: translate
      ? [translate("details.endTurn"), ...(sourceTitle ? [sourceTitle] : [])]
      : uniqueChips([
          "Zugende",
          `+${gainedCredits} ${creditLabel(gainedCredits)}`,
          ...(rezzedIceCount !== undefined && rezzedIceCount > 0
            ? [`${rezzedIceCount} ICE gerezzt`]
            : []),
          ...(sourceTitle ? [sourceTitle] : []),
        ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    ...(sourceTitle ? { cardTitle: sourceTitle } : {}),
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.economy", { server: translate("server.newRemote") })
      : groupLabelFor("economy", actor, undefined, undefined, undefined),
  };
}

function chronicleEffectVisibility(
  effect: PublicResolvedGameEffect,
  viewerSide: Side,
): ChronicleVisibility {
  if (effect.visibility === "public") return "public";
  if (effect.visibility === "private_to_side" && effect.side === viewerSide)
    return "side";
  return "redacted";
}

function redactedAccessAmbushCounterChronicleItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  subject: string,
  cardPresentationsById?: PublicCardPresentationsById,
): ChronicleItem | null {
  if (effect.kind !== "counter_change") return null;
  const payload = event.publicPayload ?? {};
  const sourceDefinitionId =
    cardDefinitionIdValue(effect.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.ambushDefinitionId) ??
    cardDefinitionIdValue(payload.accessEffectSourceDefinitionId);
  if (!sourceDefinitionId) return null;
  const source =
    stringValue(effect.sourceTitle) ??
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    "Access-Ambush";
  const counterText = counterLabel(effect.counterType);
  const added =
    numberValue(effect.addedCounterAmount) ?? numberValue(effect.amount) ?? 0;
  if (added <= 0) return null;
  const remaining = numberValue(effect.remainingCounters);
  const title =
    subject === "Du"
      ? `Du hast ${added} ${counterText} durch ${source} erhalten`
      : `${subject} hat ${added} ${counterText} durch ${source} erhalten`;
  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category: "card",
    importance: "important",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    chips: uniqueChips([
      ...baseChips(actor, false),
      "Access-Ambush",
      source,
      `+${added} ${counterText}`,
      ...(remaining !== undefined ? [`${remaining} gesamt`] : []),
    ]),
    cardDefinitionId: sourceDefinitionId,
    cardTitle: source,
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      "card",
      actor,
      undefined,
      displayServerLabel(effect.serverLabel),
      undefined,
    ),
  };
}

function redactedChronicleEffectItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  actor: Side | undefined,
  subject: string,
  amount: number,
): ChronicleItem {
  const chips = uniqueChips([
    ...baseChips(actor, false),
    "Verdeckt",
    "Automatisch",
  ]);
  const zoneLabel =
    actor === "corp"
      ? "ins Archiv"
      : actor === "runner"
        ? "in die Ablage"
        : "abgelegt";
  let category: ChronicleCategory = "hidden";
  let importance: ChronicleImportance = "normal";
  let title = "Ein verdeckter Effekt wurde aufgelöst";

  switch (effect.kind) {
    case "draw_cards":
      category = "card";
      title = phrase(subject, `${cardCountText(amount)} verdeckt gezogen`);
      break;
    case "trash_card":
      importance = "important";
      title =
        effect.redactedKind === "region_replacement"
          ? "Ein verdecktes Region Upgrade wurde ersetzt"
          : `Eine verdeckte Karte wurde ${zoneLabel} gelegt`;
      break;
    case "damage":
      category = "danger";
      importance = "critical";
      title = phrase(subject, `${amount} Schaden erlitten`);
      break;
  }

  return {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category,
    importance,
    visibility: "redacted",
    ...(actor ? { actor } : {}),
    title: ensurePeriod(title),
    chips,
    cardDetailLines: [],
    groupLabel: groupLabelFor(
      category,
      actor,
      undefined,
      displayServerLabel(effect.serverLabel),
      undefined,
    ),
  };
}

export function chronicleGroupLabel(item: ChronicleItem): string {
  return item.groupLabel;
}

export function chronicleItemBelongsToSystemSetup(
  item: ChronicleItem,
): boolean {
  return item.visibility === "system";
}

export function chronicleStartTurnEffectGroupFromEvent(
  event: PublicGameEvent,
  eventTurnNumber: number | null | undefined,
  item: ChronicleItem,
  translate?: ChronicleTranslate,
): { label: string; kind: Side } | null {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const eventActor = sideValue(payload.actor);
  if (
    !chronicleEventCanCarryNextTurnStartEffects(event, actionType) ||
    !eventActor ||
    !item.actor ||
    item.actor === eventActor
  )
    return null;
  if (!chronicleItemIsStartTurnEffectFromEvent(event, item)) return null;
  const label = chronicleTurnGroupLabel(
    item.actor,
    eventTurnNumber ? eventTurnNumber + 1 : null,
    translate,
  );
  return { label, kind: item.actor };
}

function chronicleEventCanCarryNextTurnStartEffects(
  event: PublicGameEvent,
  actionType: string,
): boolean {
  return actionType === "end_turn" || isDiscardPhaseResolution(event);
}

function chronicleItemIsStartTurnEffectFromEvent(
  event: PublicGameEvent,
  item: ChronicleItem,
): boolean {
  if (item.id === `${event.eventId}:turn-start-order`)
    return (
      (item.actor === "corp" &&
        event.publicPayload.corpStartOrderSourceDefinitionIds !== undefined) ||
      (item.actor === "runner" &&
        event.publicPayload.runnerStartOrderOpened === true)
    );
  const effectPrefix = `${event.eventId}:effect:`;
  if (!item.id.startsWith(effectPrefix)) return false;
  return resolvedEffectsFromPayload(event.publicPayload.resolvedEffects).some(
    (effect) =>
      item.id === `${effectPrefix}${effect.effectId}` &&
      (effect.reason === "start_of_turn" ||
        effect.reason === "installed_economy_start_of_corp_turn") &&
      sideValue(effect.side) === item.actor,
  );
}

function startTurnRandomEffectOutcome(
  effect: PublicResolvedGameEffect,
): string | undefined {
  const outcome = stringValue(effect.randomEffectOutcome);
  if (
    outcome === "no_effect" ||
    outcome === "permanent_action" ||
    startTurnRandomEffectDamageType(outcome) !== undefined
  )
    return outcome;
  return undefined;
}

function startTurnRandomEffectDamageType(
  outcome: string | undefined,
): string | undefined {
  const match = outcome?.match(/^(net|meat|core)_damage$/);
  return match?.[1];
}

function categoryFor(actionType: string): ChronicleCategory {
  if (["mandatory_draw", "end_turn"].includes(actionType)) return "turn";
  if (["gain_credit"].includes(actionType)) return "economy";
  if (
    [
      "start_run",
      "rez_ice",
      "decline_rez",
      "pump_breaker",
      "break_subroutine",
      "continue_run",
      "jack_out",
      "access_card",
      "decline_trash",
    ].includes(actionType)
  )
    return "run";
  if (["score_agenda", "steal_agenda"].includes(actionType)) return "agenda";
  if (["remove_tag"].includes(actionType)) return "danger";
  if (["game_created"].includes(actionType)) return "system";
  return "card";
}

function subjectFor(
  actor: Side | undefined,
  side: Side,
  isAi: boolean,
): string {
  if (!actor) return "Das Spiel";
  if (actor === side) return "Du";
  if (actor === "corp") return isAi ? "Die Korp-KI" : "Die Korp";
  return isAi ? "Die Runner-KI" : "Der Runner";
}

function possessiveFor(subject: string): string {
  if (subject === "Du") return "deine";
  if (subject === "Die Korp" || subject.endsWith("-KI")) return "ihre";
  if (subject === "Der Runner") return "seine";
  return "die";
}

function phrase(subject: string, action: string): string {
  return `${subject} ${subject === "Du" ? "hast" : "hat"} ${action}`;
}

function baseChips(actor: Side | undefined, isAi: boolean): string[] {
  const chips: string[] = [];
  if (actor) chips.push(actor === "corp" ? "Korp" : "Runner");
  if (isAi) chips.push("KI");
  return chips;
}

function summarizeEffect(cardText: string | undefined): EffectSummary {
  if (!cardText) return { chips: [] };
  const gain = cardText.match(/Erhalte\s+(\d+)\s+Credits/i);
  if (gain)
    return {
      category: "economy",
      suffix: "Credits erhalten",
      chips: [`+${gain[1]} Credits`],
    };
  const draw = cardText.match(/Ziehe\s+(\d+)\s+Karten/i);
  if (draw)
    return {
      category: "card",
      suffix: "Karten gezogen",
      chips: [`${draw[1]} Karten`],
    };
  const lose = cardText.match(/Runner verliert\s+(\d+)\s+Credits/i);
  if (lose)
    return {
      category: "danger",
      sentence: `Der Runner verliert bis zu ${lose[1]} Credits.`,
      chips: [`-${lose[1]} Runner-Credits`],
    };
  const tag = cardText.match(/Gib dem Runner\s+(\d+)\s+Tag/i);
  if (tag)
    return {
      category: "danger",
      sentence: `Der Runner erhält ${tag[1]} Tag.`,
      chips: [`+${tag[1]} Tag`],
    };
  const coreDamage = cardText.match(/(\d+)\s+Core Damage/i);
  if (coreDamage)
    return {
      category: "danger",
      sentence: `Der Runner erleidet ${coreDamage[1]} Core Damage.`,
      chips: [`${coreDamage[1]} Core`],
    };
  if (/Run auf einen Server/i.test(cardText))
    return { category: "run", suffix: "Run-Druck aufgebaut", chips: ["Run"] };
  return { chips: [] };
}

function summarizeContextCardEffect(
  actionType: string,
  cardText: string | undefined,
): EffectSummary {
  if (!actionCanUseContextCardEffectSummary(actionType)) return { chips: [] };
  return summarizeEffect(cardText);
}

function actionCanUseContextCardEffectSummary(actionType: string): boolean {
  return (
    actionType === "play_event" ||
    actionType === "play_operation" ||
    actionType === "activated_card_ability"
  );
}

function scoreAgendaPayloadEffect(
  payload: Record<string, unknown>,
): EffectSummary | undefined {
  const gainedCredits = numberValue(payload.onScoreGainCredits);
  if (gainedCredits !== undefined && gainedCredits > 0)
    return {
      category: "economy",
      suffix: `${creditText(gainedCredits)} erhalten`,
      chips: [`+${gainedCredits} ${creditLabel(gainedCredits)}`],
    };
  if (payload.onScoreLostAllCredits === true)
    return {
      category: "danger",
      suffix: "alle Credits verloren",
      chips: ["Alle Credits verloren"],
    };
  return undefined;
}

function projectZurichScoreSummary(
  payload: Record<string, unknown>,
): { suffix: string; description: string; chips: string[] } | undefined {
  const overadvancedBy = numberValue(payload.projectZurichOveradvance);
  const recurringCredits = numberValue(payload.overadvanceRecurringCredits);
  if (overadvancedBy === undefined && recurringCredits === undefined)
    return undefined;
  const overadvance = Math.max(0, Math.floor(overadvancedBy ?? 0));
  const credits = Math.max(0, Math.floor(recurringCredits ?? 0));
  const creditPhrase = creditText(credits);
  const overadvanceText =
    overadvance === 1
      ? "1 zusätzlicher Advancement-Counter"
      : `${overadvance} zusätzliche Advancement-Counter`;
  return {
    suffix:
      credits > 0
        ? `${creditPhrase} zu Beginn jedes Korp-Zugs vorbereitet`
        : "keine wiederkehrenden Credits vorbereitet",
    description:
      credits > 0
        ? `Overadvance: ${overadvanceText}. Project Zurich gibt der Korp zu Beginn jedes ihrer Züge ${creditPhrase}.`
        : `Overadvance: ${overadvanceText}; dadurch entstehen keine wiederkehrenden Credits.`,
    chips: [
      "Project Zurich",
      `Overadvance ${overadvance}`,
      `+${credits} ${creditLabel(credits)}/Zug`,
    ],
  };
}

function mergedCardResolverEventEffect(
  event: PublicGameEvent,
): EffectSummary | undefined {
  const effects = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  );
  if (
    effects.length === 0 ||
    !effects.every((effect) => shouldMergeCardResolverEffect(event, effect))
  )
    return undefined;
  const effectSides = new Set(
    effects.map((effect) => sideValue(effect.side)).filter(Boolean),
  );
  const includeSideForGainCredits = effectSides.size > 1;
  const parts = effects
    .map((effect) =>
      cardResolverPlayEffectPart(effect, {
        includeSideForGainCredits,
      }),
    )
    .filter((part): part is EffectSummary => Boolean(part));
  if (parts.length !== effects.length) return undefined;
  const suffix = joinChronicleParts(
    parts
      .map((part) => part.suffix)
      .filter((value): value is string => Boolean(value)),
  );
  const sourceTitle = stringValue(effects[0]?.sourceTitle);
  return {
    category: parts.some((part) => part.category === "danger")
      ? "danger"
      : parts.some((part) => part.category === "economy")
        ? "economy"
        : parts.some((part) => part.category === "turn")
          ? "turn"
          : "card",
    chips: parts.flatMap((part) => part.chips),
    ...(suffix ? { suffix } : {}),
    ...(sourceTitle ? { sourceTitle } : {}),
  };
}

function cardResolverPlayEffectPart(
  effect: PublicResolvedGameEffect,
  options: {
    includeSideForGainCredits?: boolean;
  } = {},
): EffectSummary | undefined {
  if (effect.kind === "counter_change" && effect.counterMutation) {
    const suffix = chronicleCounterMutationResult(effect);
    return { category: "card", suffix, chips: [] };
  }
  const amount = numberValue(effect.amount) ?? 0;
  if (effect.kind === "draw_cards")
    return {
      category: "card",
      suffix: `${cardCountText(amount)} gezogen`,
      chips: [amount === 1 ? "Karte ziehen" : `${amount} Karten`],
    };
  if (effect.kind === "gain_credits")
    return {
      category: "economy",
      suffix: options.includeSideForGainCredits
        ? `${sideLabel(effect.side)} erhält ${creditText(amount)}`
        : `${creditText(amount)} erhalten`,
      chips: [`+${amount} ${creditLabel(amount)}`],
    };
  if (effect.kind === "gain_actions")
    return {
      category: "turn",
      suffix: `${amount} zusätzliche Aktion${amount === 1 ? "" : "en"} erhalten`,
      chips: [`+${amount} Aktion${amount === 1 ? "" : "en"}`],
    };
  if (effect.kind === "lose_credits")
    return {
      category: "danger",
      suffix: `${sideLabel(effect.side)} verliert ${creditText(amount)}`,
      chips: [`${sideLabel(effect.side)} -${amount} ${creditLabel(amount)}`],
    };
  if (effect.kind === "add_tags")
    return {
      category: "danger",
      suffix: `${sideLabel(effect.side)} erhält ${amount} Tag${amount === 1 ? "" : "s"}`,
      chips: [`+${amount} Tag${amount === 1 ? "" : "s"}`],
    };
  if (effect.kind === "damage")
    return {
      category: "danger",
      suffix: `${sideLabel(effect.side)} erleidet ${amount} ${damageTypeLabel(stringValue(effect.damageType))}`,
      chips: [`${amount} ${damageTypeLabel(stringValue(effect.damageType))}`],
    };
  if (effect.kind === "add_hosted_credits")
    return {
      category: "economy",
      suffix: `${creditText(amount)} auf die Karte gelegt`,
      chips: [`+${amount} ${creditLabel(amount)} auf Karte`],
    };
  if (effect.kind === "take_hosted_credits")
    return {
      category: "economy",
      suffix: `${creditText(amount)} von der Karte genommen`,
      chips: [
        `+${amount} ${creditLabel(amount)}`,
        `${amount} ${creditLabel(amount)} von Karte`,
        `${numberValue(effect.remainingCounters) ?? 0} ${creditLabel(numberValue(effect.remainingCounters) ?? 0)} übrig`,
      ],
    };
  if (effect.kind === "trash_source_when_empty")
    return {
      category: "economy",
      suffix: `${stringValue(effect.sourceTitle) ?? "Quelle"} getrasht`,
      chips: ["Quelle getrasht"],
    };
  if (effect.kind === "trash_source")
    return {
      category: "card",
      suffix: `${stringValue(effect.sourceTitle) ?? "Quelle"} getrasht`,
      chips: ["Quelle getrasht"],
    };
  return undefined;
}

function citySurveillanceChronicleDetails(
  payload: Record<string, unknown>,
  side: Side,
):
  | {
      sentence: string;
      chips: string[];
      creditsPaid: number;
      tagsAdded: number;
    }
  | undefined {
  const sourceCount =
    numberValue(payload.citySurveillanceSourceCount) ??
    numberValue(payload.drawTaxSourceCount) ??
    0;
  if (sourceCount <= 0) return undefined;
  const creditsPaid =
    numberValue(payload.citySurveillanceCreditsPaid) ??
    numberValue(payload.drawTaxCreditsPaid) ??
    0;
  const tagsAdded =
    numberValue(payload.citySurveillanceTagsAdded) ??
    numberValue(payload.citySurveillanceTags) ??
    numberValue(payload.drawTaxTagsAdded) ??
    numberValue(payload.drawTaxTags) ??
    0;
  if (creditsPaid <= 0 && tagsAdded <= 0) return undefined;

  const runnerSubject = side === "runner" ? "Du" : "Der Runner";
  const runnerVerb = runnerSubject === "Du" ? "hast" : "hat";
  const parts: string[] = [];
  if (creditsPaid > 0) parts.push(`${creditText(creditsPaid)} gezahlt`);
  if (tagsAdded > 0) parts.push(`${tagCountText(tagsAdded)} erhalten`);
  else if (creditsPaid > 0) parts.push("keinen Tag erhalten");

  return {
    sentence: `City Surveillance: ${runnerSubject} ${runnerVerb} ${joinChronicleParts(parts) ?? "keinen Effekt erhalten"}.`,
    chips: [
      "City Surveillance",
      ...(creditsPaid > 0
        ? [`-${creditsPaid} ${creditLabel(creditsPaid)}`]
        : []),
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : ["Kein Tag"]),
    ],
    creditsPaid,
    tagsAdded,
  };
}

function joinChronicleParts(parts: string[]): string | undefined {
  if (parts.length === 0) return undefined;
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} und ${parts[parts.length - 1]}`;
}

function actionCountText(amount: number): string {
  return `${amount} Aktion${amount === 1 ? "" : "en"}`;
}

function purgeableRunnerVirusCounterSummaryParts(
  payload: Record<string, unknown>,
): string[] {
  const summary = stringValue(payload.purgedCounterSummary);
  if (!summary) return [];
  return summary
    .split(";")
    .map((part) => part.trim())
    .flatMap((part) => {
      const match = part.match(/:([a-z_]+)=(\d+)$/);
      const counterType = match?.[1];
      const amount = Number(match?.[2]);
      if (!counterType || !Number.isInteger(amount) || amount <= 0) return [];
      return [`${amount} ${counterLabel(counterType)}`];
    });
}

function securityPurgeChronicleSummary(
  payload: Record<string, unknown>,
  fallbackTitle: string | null | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): { title: string; description?: string; chips: string[] } {
  const agendaTitle =
    fallbackTitle ??
    titleForDefinitionId(
      cardDefinitionIdValue(payload.sourceDefinitionId),
      cardPresentationsById,
    ) ??
    "Security Purge";
  const revealedCount = numberValue(payload.revealedCount) ?? 0;
  const installedIceCount = numberValue(payload.installedIceCount) ?? 0;
  const revealedIceCount =
    numberValue(payload.revealedIceCount) ?? installedIceCount;
  const trashedCount = numberValue(payload.trashedCount) ?? 0;
  const pendingTrashCount = numberValue(payload.pendingTrashCount) ?? 0;
  const runnerReviewOpened = payload.agendaPurgeRunnerReviewOpened === true;
  const runnerReviewResolved = payload.agendaPurgeRunnerReviewResolved === true;
  const revealedTitles = titlesForDefinitionIds(
    stringValue(payload.publicRevealDefinitionIds),
    cardPresentationsById,
  );
  const revealedIceTitles = iceTitlesForDefinitionIds(
    stringValue(payload.publicRevealDefinitionIds),
    cardPresentationsById,
  );
  const installedTitles = titlesForDefinitionIds(
    stringValue(payload.installedIceDefinitionIds),
    cardPresentationsById,
  );
  const installedServerLabels = (
    stringValue(payload.installedIceServerLabels) ?? ""
  )
    .split(",")
    .map((label) => displayServerLabel(label.trim()))
    .filter((label): label is string => Boolean(label));
  const trashedTitles = titlesForDefinitionIds(
    stringValue(payload.trashedDefinitionIds),
    cardPresentationsById,
  );
  const revealedDescription =
    revealedTitles.length > 0
      ? `Aufgedeckt: ${revealedTitles.join(", ")}`
      : undefined;
  const targetChoiceResolved =
    payload.securityPurgeTargetChoiceResolved === true ||
    payload.agendaPurgeTargetChoiceResolved === true;
  const targetChoiceOpened =
    payload.securityPurgeTargetChoiceOpened === true ||
    payload.agendaPurgeTargetChoiceOpened === true;
  if (
    runnerReviewResolved &&
    revealedIceCount === 0 &&
    installedIceCount === 0 &&
    trashedCount > 0
  ) {
    const trashDescription =
      trashedTitles.length > 0
        ? `Offen getrasht: ${joinChronicleParts(trashedTitles)}`
        : `${trashedCount} ${trashedCount === 1 ? "Karte wurde" : "Karten wurden"} offen getrasht`;
    return {
      title: `${revealedCount} Security-Purge-${revealedCount === 1 ? "Karte" : "Karten"} angesehen; kein ICE gefunden`,
      description: [revealedDescription, trashDescription]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Security Purge",
        revealedCount > 0 ? `Top ${revealedCount}` : "F&E Reveal",
        "Kein ICE",
        `${trashedCount} Trash`,
      ],
    };
  }
  if (targetChoiceResolved) {
    const singleInstalledTitle = installedTitles[0];
    const singleServerLabel = installedServerLabels[0];
    const installedPairs = installedTitles.map((title, index) => {
      const serverLabel = installedServerLabels[index];
      return serverLabel ? `${title} vor ${serverLabel}` : title;
    });
    const installedDescription =
      installedPairs.length > 0
        ? `Installiert und gerezzt: ${installedPairs.join("; ")}`
        : `${installedIceCount} ICE installiert und gerezzt`;
    const trashDescription =
      trashedTitles.length > 0
        ? `Getrasht: ${joinChronicleParts(trashedTitles)}`
        : trashedCount > 0
          ? `${trashedCount} übrige ${trashedCount === 1 ? "Karte" : "Karten"} getrasht`
          : undefined;
    return {
      title:
        installedIceCount === 1 && singleInstalledTitle && singleServerLabel
          ? `${singleInstalledTitle} durch ${agendaTitle} vor ${singleServerLabel} installiert und gerezzt`
          : `${agendaTitle} aufgelöst: ${installedIceCount} ICE installiert und gerezzt`,
      description: [revealedDescription, installedDescription, trashDescription]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Security Purge",
        revealedCount > 0 ? `Top ${revealedCount}` : "F&E Reveal",
        `${installedIceCount} ICE`,
        ...installedServerLabels,
        `${trashedCount} Trash`,
      ],
    };
  }
  if (runnerReviewResolved && targetChoiceOpened) {
    const iceText =
      revealedIceTitles.length > 0
        ? `ICE zur Installation: ${joinChronicleParts(revealedIceTitles)}`
        : `${revealedIceCount} ICE gefunden`;
    return {
      title: `${revealedCount} Security-Purge-${revealedCount === 1 ? "Karte" : "Karten"} angesehen`,
      description: [
        revealedDescription,
        `${iceText}; die Korp wählt jetzt die Zielserver`,
        `${pendingTrashCount} Nicht-ICE ${pendingTrashCount === 1 ? "wird" : "werden"} anschließend offen getrasht`,
      ]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Security Purge",
        "Runner bestätigt",
        `${revealedIceCount} ICE`,
        `${pendingTrashCount} Trash offen`,
      ],
    };
  }
  if (runnerReviewOpened) {
    return {
      title: `${agendaTitle} gescored und ${revealedCount} F&E-Karten aufgedeckt`,
      description: [
        revealedDescription,
        "Der Runner sieht die Karten an; erst nach seiner Bestätigung wird der Effekt fortgesetzt",
      ]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Score",
        "F&E Reveal",
        revealedCount > 0 ? `Top ${revealedCount}` : "",
        "Runner-Anzeige offen",
      ],
    };
  }
  if (targetChoiceOpened) {
    const iceText =
      revealedIceTitles.length > 0
        ? `ICE zur Installation: ${joinChronicleParts(revealedIceTitles)}`
        : `${revealedIceCount} ICE gefunden`;
    return {
      title: `${agendaTitle} gescored und ${revealedCount} F&E-Karten aufgedeckt`,
      description: [
        revealedDescription,
        `${iceText}; die Korp wählt Zielserver`,
        `${pendingTrashCount} Nicht-ICE ${pendingTrashCount === 1 ? "wird" : "werden"} anschließend getrasht`,
      ]
        .filter((part): part is string => Boolean(part))
        .join(". "),
      chips: [
        "Score",
        "F&E Reveal",
        revealedCount > 0 ? `Top ${revealedCount}` : "",
        `${revealedIceCount} ICE`,
        `${pendingTrashCount} Trash offen`,
      ],
    };
  }
  return {
    title: `${agendaTitle} gescored und ${revealedCount} F&E-Karten aufgedeckt`,
    description: [
      revealedDescription,
      installedIceCount > 0
        ? `${installedIceCount} ICE installiert und gerezzt; ${trashedCount} Nicht-ICE getrasht`
        : `Kein ICE gefunden; ${trashedCount} Nicht-ICE getrasht`,
    ]
      .filter((part): part is string => Boolean(part))
      .join(". "),
    chips: [
      "Score",
      "F&E Reveal",
      revealedCount > 0 ? `Top ${revealedCount}` : "",
      `${installedIceCount || revealedIceCount} ICE`,
      `${trashedCount} Trash`,
    ],
  };
}

function shouldMergeCardResolverEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect | undefined,
): boolean {
  if (!effect) return false;
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const activatedCardAbility =
    actionType === "activated_card_ability" &&
    stringValue(payload.cardImplementationAbility) === "activated";
  const resolvedDrawChoice =
    actionType === "resolve_choice" &&
    effect.kind === "draw_cards" &&
    cardDefinitionIdValue(effect.sourceDefinitionId) !== undefined &&
    resolvedEffectsFromPayload(payload.resolvedEffects).every(
      (e) =>
        e.kind === "draw_cards" &&
        e.visibility === "public" &&
        e.reason === "card_resolver",
    );
  if (
    actionType !== "play_event" &&
    actionType !== "play_operation" &&
    actionType !== "rez_ice" &&
    actionType !== "rez_card" &&
    actionType !== "install_card" &&
    actionType !== "score_agenda" &&
    !activatedCardAbility &&
    !resolvedDrawChoice
  )
    return false;
  if (
    (actionType === "rez_ice" || actionType === "install_card") &&
    effect.kind !== "add_hosted_credits"
  )
    return false;
  if (
    actionType === "score_agenda" &&
    !["add_hosted_credits", "gain_credits", "lose_credits"].includes(
      effect.kind,
    )
  )
    return false;
  if (effect.kind === "counter_change" && effect.counterMutation) {
    return (
      activatedCardAbility &&
      effect.visibility === "public" &&
      effect.reason === "card_resolver" &&
      cardDefinitionIdValue(effect.sourceDefinitionId) !== undefined &&
      effect.sourceDefinitionId ===
        cardDefinitionIdValue(payload.cardDefinitionId) &&
      effect.counterMutation.amount > 0
    );
  }
  if (
    ![
      "draw_cards",
      "gain_credits",
      "gain_actions",
      "lose_credits",
      "add_tags",
      "damage",
      "add_hosted_credits",
      "take_hosted_credits",
      "trash_source_when_empty",
      "trash_source",
    ].includes(effect.kind) ||
    effect.visibility !== "public"
  )
    return false;
  if (effect.reason !== "card_resolver") return false;
  const actor = sideValue(payload.actor);
  if (
    !["lose_credits", "add_tags", "damage"].includes(effect.kind) &&
    actor &&
    effect.side &&
    actor !== effect.side
  )
    return false;
  const amount = numberValue(effect.amount);
  if (amount === undefined || amount < 0) return false;
  if (effect.kind !== "lose_credits" && amount <= 0 && !resolvedDrawChoice)
    return false;
  const playedDefinitionId = cardDefinitionIdValue(payload.cardDefinitionId);
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  if (
    playedDefinitionId &&
    sourceDefinitionId &&
    playedDefinitionId !== sourceDefinitionId &&
    !resolvedDrawChoice
  )
    return false;
  const playedTitle = stringValue(payload.title);
  const sourceTitle = stringValue(effect.sourceTitle);
  if (
    !playedDefinitionId &&
    !sourceDefinitionId &&
    playedTitle &&
    sourceTitle &&
    playedTitle !== sourceTitle
  )
    return false;
  return true;
}

function highlighterAccessExplanation(payload: Record<string, unknown>): {
  counterCount: number;
  accessNumber: number;
  totalAccesses: number;
} | null {
  const highlighterCounterCount =
    numberValue(payload.highlighterCounterCount) ?? 0;
  const highlighterAccessBonus =
    numberValue(payload.highlighterAccessBonus) ??
    Math.max(0, highlighterCounterCount - 1);
  const accessIndex = numberValue(payload.accessIndex);
  const baseAccessCount = numberValue(payload.baseAccessCount) ?? 1;
  const effectiveAccessCount = numberValue(payload.effectiveAccessCount);
  if (
    highlighterCounterCount <= 1 ||
    highlighterAccessBonus <= 0 ||
    accessIndex === undefined ||
    effectiveAccessCount === undefined ||
    accessIndex < Math.max(1, baseAccessCount)
  )
    return null;
  return {
    counterCount: highlighterCounterCount,
    accessNumber: accessIndex + 1,
    totalAccesses: Math.max(accessIndex + 1, effectiveAccessCount),
  };
}

function freeAccessTrashSourceLabel(
  payload: Record<string, unknown>,
): string | null {
  if (payload.freeAccessTrash !== true) return null;
  const counterType = stringValue(
    payload.proteusRunnerVirusFreeTrashCounterType,
  );
  if (counterType === "garbage") return "Garbage In";
  if (counterType === "crumble") return "Crumble";
  return "Gratis-Trash";
}

function rezSuffix(
  cardType: string | null | undefined,
  effect: EffectSummary,
): string {
  if (effect.suffix) return ` und ${effect.suffix}`;
  if (cardType === "ice") return ". Die Begegnung beginnt";
  return "";
}

function creditText(amount: number): string {
  return `${amount} ${creditLabel(amount)}`;
}

function creditLabel(amount: number): string {
  return amount === 1 ? "Credit" : "Credits";
}

function subtypeLabelListFromPayload(value: unknown): string | undefined {
  const raw = stringValue(value);
  if (!raw) return undefined;
  const labels = raw
    .split(",")
    .map((subtype) => subtypeLabel(subtype.trim()))
    .filter(Boolean);
  return labels.length > 0 ? labels.join(" / ") : undefined;
}

function subtypeLabel(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  switch (normalized) {
    case "code_gate":
      return "Code Gate";
    case "wall":
      return "Wall";
    case "sentry":
      return "Sentry";
    default:
      return value
        .replace(/[_-]+/g, " ")
        .split(" ")
        .filter(Boolean)
        .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
        .join(" ");
  }
}

function socialEngineeringGuessTitle(
  side: Side,
  corpIsAi: boolean,
  hiddenAmount: number | undefined,
  guessAmount: number | undefined,
  correct: boolean,
): string {
  const runnerChoice =
    hiddenAmount !== undefined
      ? `für Social Engineering ${creditText(hiddenAmount)} gewählt`
      : "für Social Engineering einen Betrag gewählt";
  const corpGuess =
    guessAmount !== undefined
      ? `${creditText(guessAmount)} gewählt und ${correct ? "richtig" : "falsch"} geraten`
      : `${correct ? "richtig" : "falsch"} geraten`;
  const runnerClause = phrase(subjectFor("runner", side, false), runnerChoice);
  const corpClause = phrase(subjectFor("corp", side, corpIsAi), corpGuess);
  return `${runnerClause} und ${lowercaseInitial(corpClause, "de")}`;
}

function hqCardCountText(amount: number): string {
  if (amount === 0) return "keine HQ-Karten";
  return `${amount} HQ-Karte${amount === 1 ? "" : "n"}`;
}

function breakSubroutineLabel(
  payload: Record<string, unknown>,
  fallbackCount: number,
): string {
  if (payload.breakAllMatchingSubroutines === true) return "alle Subroutinen";
  const rawIndex = numberValue(payload.subroutineIndex);
  if (rawIndex !== undefined && Number.isInteger(rawIndex) && rawIndex >= 0)
    return `Subroutine ${rawIndex + 1}`;
  const indexes = payload.subroutineIndexes;
  if (
    Array.isArray(indexes) &&
    indexes.length > 0 &&
    [...indexes].every((value) => Number.isSafeInteger(value) && value >= 0)
  )
    return `Subroutinen ${indexes.map((index) => index + 1).join(", ")}`;
  return fallbackCount === 1
    ? "eine Subroutine"
    : `${fallbackCount} Subroutinen`;
}

function dieText(amount: number): string {
  return amount === 1 ? "Würfel" : "Würfel";
}

function isPlayfulAiDiceLoopPayload(
  payload: Record<string, unknown>,
  abilityId: string | null,
): boolean {
  if (abilityId === "playful_ai_dice_loop") return true;
  const sourceDefinitionId =
    cardDefinitionIdValue(payload.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.cardDefinitionId) ??
    definitionIdFromRecord(payload.targets, "sourceDefinitionId");
  return (
    sourceDefinitionId === PLAYFUL_AI_ID && abilityId === "random_dice_loop"
  );
}

function playfulAiRollChips(
  dieRolls: number[],
  fallbackRoll: number | undefined,
): string[] {
  if (dieRolls.length > 1) return [`Würfe ${dieRolls.join(", ")}`];
  const roll = dieRolls[0] ?? fallbackRoll;
  return roll !== undefined ? [`Wurf ${roll}`] : [];
}

function playfulAiResolveDescription(
  dieRolls: number[],
  queuedBeforeRolls: number | undefined,
  remainingDice: number | undefined,
  choiceOpened: boolean,
  complete: boolean,
): string | undefined {
  const parts: string[] = [];
  if (dieRolls.length > 0) {
    const verb = dieRolls.length === 1 ? "wurde" : "wurden";
    const diceText =
      queuedBeforeRolls && queuedBeforeRolls > dieRolls.length
        ? `${dieRolls.length} von ${queuedBeforeRolls} beiseitegelegten Würfeln`
        : dieRolls.length === 1
          ? "ein beiseitegelegter Würfel"
          : `${dieRolls.length} beiseitegelegte Würfel`;
    parts.push(`Danach ${verb} ${diceText} geworfen: ${dieRolls.join(", ")}.`);
  }
  if (choiceOpened) {
    parts.push(
      remainingDice && remainingDice > 0
        ? `Der letzte Wurf öffnet eine weitere Entscheidung; ${remainingDice === 1 ? "ein Würfel bleibt" : `${remainingDice} Würfel bleiben`} danach noch offen.`
        : "Der letzte Wurf öffnet eine weitere Entscheidung.",
    );
  } else if (complete) {
    parts.push("Die Playful-AI-Schleife ist abgeschlossen.");
  }
  return parts.join(" ") || undefined;
}

function vacuumLinkTitleOutcome(
  dieRoll: number,
  rewindApplied: boolean,
  rewindBack: number | undefined,
): string {
  if (!rewindApplied) return ": kein Zurücksetzen";
  const back = rewindBack ?? dieRoll;
  const backText = back === 1 ? "1 gerezztes ICE" : `${back} gerezzte ICE`;
  return `: ${backText} zurück, sonst zum ersten ICE; Runner darf ausstöpseln`;
}

function vacuumLinkDescription(
  dieRoll: number,
  rewindApplied: boolean,
  rewindBack: number | undefined,
  targetIcePosition: number | undefined,
): string {
  if (!rewindApplied)
    return `Wurf ${dieRoll}: Kein Zurücksetzen; der Run läuft weiter.`;
  const back = rewindBack ?? dieRoll;
  const backText = back === 1 ? "1 gerezztes ICE" : `${back} gerezzte ICE`;
  const targetText =
    targetIcePosition !== undefined
      ? ` Ziel ist ICE ${targetIcePosition}.`
      : "";
  return `Wurf ${dieRoll}: Runner wird um ${backText} zurückgesetzt oder darf ausstöpseln; wenn nicht so viele ICE vorhanden sind, geht es zum ersten ICE.${targetText}`;
}

function traceParticipantLabel(participant: Side, viewer: Side): string {
  if (participant === viewer) return "Du";
  return participant === "corp" ? "Korp" : "Runner";
}

function traceStartTitle(
  subject: string,
  cardTitle: string | undefined,
  traceLimit: number | undefined,
): string {
  return phrase(
    subject,
    `${cardTitle ? `mit ${cardTitle} ` : ""}einen Trace${traceLimit !== undefined ? ` mit Limit ${traceLimit}` : ""} ausgelöst`,
  );
}

function cardCountText(amount: number): string {
  return amount === 1 ? "eine Karte" : `${amount} Karten`;
}

function privateLookActionText(payload: Record<string, unknown>): string {
  const zone = stringValue(payload.privateLookZone);
  const count = numberValue(payload.privateLookCount) ?? 1;
  if (zone === "rd")
    return count === 1
      ? "die oberste F&E-Karte angesehen"
      : `die obersten ${count} F&E-Karten angesehen`;
  if (zone === "hq")
    return count === 1
      ? "eine HQ-Karte angesehen"
      : `${count} HQ-Karten angesehen`;
  return `${cardCountText(count)} angesehen`;
}

function privateLookChips(payload: Record<string, unknown>): string[] {
  const zone = stringValue(payload.privateLookZone);
  const count = numberValue(payload.privateLookCount) ?? 1;
  const zoneChip =
    zone === "rd" ? "F&E" : zone === "hq" ? "HQ" : "Private Look";
  return [zoneChip, `${count} angesehen`];
}

export function tagGainAmountFromPublicPayload(
  payload: Record<string, unknown>,
): number {
  const directTagsAdded = nonNegativePayloadCount(payload.tagsAdded);
  const familySpecificTagsAdded = Math.max(
    nonNegativePayloadCount(payload.drawTaxTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTags) ?? 0,
    nonNegativePayloadCount(payload.endTurnTagIfRunnerReceivedTagAdded) ?? 0,
  );
  const additionalTraceTags =
    nonNegativePayloadCount(payload.traceAutoSuccessAdditionalTagsAdded) ?? 0;
  return (directTagsAdded ?? familySpecificTagsAdded) + additionalTraceTags;
}

function runnerTagsAfterTagGain(
  payload: Record<string, unknown>,
): number | undefined {
  const runnerTagsAfter = nonNegativePayloadCount(payload.runnerTagsAfter);
  if (runnerTagsAfter !== undefined) return runnerTagsAfter;
  const afterTraceAutoSuccess = nonNegativePayloadCount(
    payload.runnerTagsAfterTraceAutoSuccess,
  );
  if (afterTraceAutoSuccess === undefined) return undefined;
  return (
    afterTraceAutoSuccess + (nonNegativePayloadCount(payload.tagsAdded) ?? 0)
  );
}

function runnerTagGainOutcomeText(side: Side, amount: number): string {
  const subject = side === "runner" ? "Du" : "Der Runner";
  return `${subject} ${subject === "Du" ? "hast" : "hat"} ${tagCountText(amount)} erhalten`;
}

function nonNegativePayloadCount(value: unknown): number | undefined {
  const number = numberValue(value);
  return number !== undefined && number >= 0 ? Math.floor(number) : undefined;
}

function tagCountText(amount: number): string {
  return `${amount} Tag${amount === 1 ? "" : "s"}`;
}

function subroutineDamagePreventionSummary(
  payload: Record<string, unknown>,
  effectAmount: number,
  damageType: string | undefined,
  subroutineSource: string,
  cardPresentationsById?: PublicCardPresentationsById,
):
  | {
      originalAmount: number;
      preventedAmount: number;
      finalAmount: number;
      sourceTitle: string;
    }
  | undefined {
  const preventedAmount = numberValue(payload.preventedAmount);
  if (preventedAmount === undefined || preventedAmount <= 0) return undefined;
  const payloadDamageType = stringValue(payload.damageType);
  if (payloadDamageType && damageType && payloadDamageType !== damageType)
    return undefined;
  const finalAmount =
    numberValue(payload.damageAmount) ??
    numberValue(payload.finalAmount) ??
    effectAmount;
  if (finalAmount !== effectAmount) return undefined;
  const originalAmount =
    numberValue(payload.originalAmount) ?? finalAmount + preventedAmount;
  if (originalAmount <= finalAmount) return undefined;
  const preventionSourceDefinitionId =
    cardDefinitionIdValue(payload.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.cardDefinitionId);
  const sourceTitle =
    titleForDefinitionId(preventionSourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.title) ??
    stringValue(payload.sourceTitle);
  if (!sourceTitle || sourceTitle === subroutineSource) return undefined;
  return {
    originalAmount,
    preventedAmount,
    finalAmount,
    sourceTitle,
  };
}

function openArchivesCardCountText(amount: number): string {
  return amount === 1
    ? "eine offene Archivkarte"
    : `${amount} offene Archivkarten`;
}

function damageTypeLabel(damageType: string | undefined): string {
  if (damageType === "net") return "Net Damage";
  if (damageType === "meat") return "Meat Damage";
  if (damageType === "core") return "Core Damage";
  return "Damage";
}

function agendaRevealCountText(amount: number): string {
  return amount === 1 ? "eine Agenda" : `${amount} Agenden`;
}

function accessReplacementEffectParts(
  creditLoss: number,
  tagsAdded: number,
  corpDrawnCount: number,
  gainedCredits = 0,
): string[] {
  const parts: string[] = [];
  if (creditLoss > 0) parts.push(`Korp verliert ${creditText(creditLoss)}`);
  if (tagsAdded > 0)
    parts.push(`Runner erhält ${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`);
  if (gainedCredits > 0)
    parts.push(`Runner erhält ${creditText(gainedCredits)}`);
  if (corpDrawnCount > 0)
    parts.push(`Korp zieht ${cardCountText(corpDrawnCount)}`);
  return parts.length > 0 ? parts : ["der Zugriff wird ersetzt"];
}

function successfulRunCreditLossChronicleSummary(
  payload: Record<string, unknown>,
  fallbackCardTitle: string | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): {
  title: string;
  description: string;
  chips: string[];
  cardDefinitionId: CardDefinitionId;
  sourceTitle: string;
  serverLabel: string;
} | null {
  if (
    stringValue(payload.accessReplacement) !== "corp_lose_credits" ||
    payload.runSuccessful !== true ||
    payload.accessSkipped !== true
  )
    return null;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  if (!sourceDefinitionId) return null;
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.sourceTitle) ??
    fallbackCardTitle ??
    "Run-Effekt";
  const serverLabel =
    displayServerLabel(stringValue(payload.serverLabel)) ??
    displayServerLabel(stringValue(payload.serverId)) ??
    "HQ";
  const creditLoss = Math.max(0, numberValue(payload.creditLoss) ?? 0);
  const tagsAdded = Math.max(0, numberValue(payload.tagsAdded) ?? 0);
  const corpDrawnCount = Math.max(0, numberValue(payload.corpDrawnCount) ?? 0);
  const gainedCredits = Math.max(0, numberValue(payload.gainedCredits) ?? 0);
  const otherEffects = [
    ...(tagsAdded > 0
      ? [`Runner erhält ${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
      : []),
    ...(gainedCredits > 0
      ? [`Runner erhält ${creditText(gainedCredits)}`]
      : []),
    ...(corpDrawnCount > 0
      ? [`Korp zieht ${cardCountText(corpDrawnCount)}`]
      : []),
  ];
  return {
    title: `mit ${sourceTitle} einen erfolgreichen ${serverLabel}-Run abgeschlossen: Korp verliert ${creditText(creditLoss)}, kein Karten-Access auf ${serverLabel}${otherEffects.length > 0 ? `, ${otherEffects.join(", ")}` : ""}`,
    description: `Der erfolgreiche Run ersetzt den normalen Zugriff auf ${serverLabel}; es werden keine verdeckten Karten aufgedeckt.`,
    chips: [
      sourceTitle,
      `Erfolgreicher ${serverLabel}-Run`,
      `Korp -${creditLoss}`,
      `Kein ${serverLabel}-Access`,
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : []),
      ...(gainedCredits > 0 ? [`Runner +${gainedCredits}`] : []),
      ...(corpDrawnCount > 0 ? [`Korp zieht ${corpDrawnCount}`] : []),
    ],
    cardDefinitionId: sourceDefinitionId,
    sourceTitle,
    serverLabel,
  };
}

function gypsyScheduleAnalyzerChronicleSummary(
  payload: Record<string, unknown>,
  fallbackCardTitle: string | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): {
  title: string;
  description: string;
  chips: string[];
  cardDefinitionId: CardDefinitionId;
  sourceTitle: string;
} {
  const sourceDefinitionId =
    cardDefinitionIdValue(payload.sourceDefinitionId) ??
    GYPSY_SCHEDULE_ANALYZER_ID;
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.sourceTitle) ??
    fallbackCardTitle ??
    "Gypsy Schedule Analyzer";
  const revealedTitles = publicRevealTitlesFromPayload(
    payload,
    cardPresentationsById,
  );
  const revealedCount =
    numberValue(payload.revealedCount) ?? revealedTitles.length;
  const hiddenZoneAction = stringValue(payload.hiddenZoneAction);
  if (hiddenZoneAction === "gypsy_schedule_analyzer_reveal_choice_opened") {
    return {
      title: `${sourceTitle}: F&E-Reveal bereit`,
      description:
        "Der erfolgreiche Run ersetzt den normalen Zugriff. Der Runner deckt F&E jetzt Karte für Karte auf.",
      chips: [sourceTitle, "F&E Reveal", "Bereit"],
      cardDefinitionId: sourceDefinitionId,
      sourceTitle,
    };
  }
  if (hiddenZoneAction === "gypsy_schedule_analyzer_reveal_next") {
    const latestTitle =
      revealedTitles.at(-1) ??
      (revealedCount > 0 ? `Karte ${revealedCount}` : "eine Karte");
    const agendaRevealed =
      cardDefinitionIdsFromCsv(stringValue(payload.revealedAgendaDefinitionIds))
        .length > 0;
    return {
      title: `${sourceTitle}: ${latestTitle} aus F&E aufgedeckt`,
      description: agendaRevealed
        ? `Aufgedeckt: ${revealedTitles.join(", ")}. Eine Agenda wurde gefunden; nach Bestätigung wird sie in HQ gespeichert.`
        : revealedCount > 0
          ? `Aufgedeckt: ${revealedTitles.join(", ")}. Noch keine Agenda gefunden.`
          : "F&E war leer.",
      chips: [
        sourceTitle,
        "F&E Reveal",
        revealedCount > 0 ? `Karte ${revealedCount}` : "F&E leer",
        agendaRevealed ? "Agenda gefunden" : "Weiter",
      ],
      cardDefinitionId: sourceDefinitionId,
      sourceTitle,
    };
  }
  const storedAgendaDefinitionId =
    cardDefinitionIdValue(payload.storedAgendaDefinitionId) ??
    cardDefinitionIdsFromCsv(
      stringValue(payload.revealedAgendaDefinitionIds),
    )[0];
  const storedAgendaTitle = titleForDefinitionId(
    storedAgendaDefinitionId,
    cardPresentationsById,
  );
  const agendaStored =
    payload.agendaStoredInHq === true || Boolean(storedAgendaDefinitionId);
  const shuffledIntoRdCount =
    numberValue(payload.shuffledIntoRdCount) ??
    Math.max(0, revealedCount - (agendaStored ? 1 : 0));
  const revealDescription =
    revealedTitles.length > 0
      ? `Aufgedeckt: ${revealedTitles.join(", ")}.`
      : revealedCount > 0
        ? `${cardCountText(revealedCount)} aus F&E wurden aufgedeckt.`
        : "F&E war leer.";
  const shuffleDescription = agendaStored
    ? `${shuffledIntoRdCount} Nicht-Agenda-${shuffledIntoRdCount === 1 ? "Karte wurde" : "Karten wurden"} in F&E gemischt; es gab keinen normalen Zugriff.`
    : `${shuffledIntoRdCount} aufgedeckte ${shuffledIntoRdCount === 1 ? "Karte wurde" : "Karten wurden"} in F&E gemischt; es gab keinen normalen Zugriff.`;

  return {
    title: agendaStored
      ? `${sourceTitle} abgeschlossen: ${storedAgendaTitle ?? "eine Agenda"} gefunden und in HQ gespeichert`
      : `${sourceTitle} abgeschlossen: keine Agenda in F&E gefunden`,
    description: `${revealDescription} ${shuffleDescription}`,
    chips: [
      sourceTitle,
      "F&E Reveal",
      revealedCount > 0 ? `Top ${revealedCount}` : "F&E leer",
      agendaStored ? "Agenda nach HQ" : "Keine Agenda",
      `${shuffledIntoRdCount} gemischt`,
    ],
    cardDefinitionId: sourceDefinitionId,
    sourceTitle,
  };
}

function publicRevealTitlesFromPayload(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string[] {
  const definitionIds = cardDefinitionIdsFromCsv(
    stringValue(payload.publicRevealDefinitionIds),
  );
  const fromIds = definitionIds
    .map((definitionId) =>
      titleForDefinitionId(definitionId, cardPresentationsById),
    )
    .filter((title): title is string => Boolean(title));
  const rawTitles = stringValue(payload.publicRevealTitles);
  if (!rawTitles || fromIds.length === definitionIds.length) return fromIds;
  const separator = rawTitles.includes("||")
    ? "||"
    : rawTitles.includes("|")
      ? "|"
      : ",";
  return rawTitles
    .split(separator)
    .map((title) => title.trim())
    .filter(Boolean);
}

function installLocation(
  serverLabel: string | undefined,
  zoneLabel: string | undefined,
  label: string | undefined,
): string {
  if (serverLabel)
    return zoneLabel === "ICE" ? ` vor ${serverLabel}` : ` in ${serverLabel}`;
  if (zoneLabel === "Rig") return " im Rig";
  if (zoneLabel === "Resource") return " als Resource";
  const area = installAreaFromLabel(label);
  if (area === "Remote") return " in einem Remote";
  if (area === "ICE") return " als ICE";
  return "";
}

function installDestinationForTitle(
  actor: Side | undefined,
  serverLabel: string | undefined,
  zoneLabel: string | undefined,
  label: string | undefined,
): string {
  if (zoneLabel === "Resource") return " als Resource";
  if (actor === "runner" || zoneLabel === "Rig") return " im Rig";
  return installLocation(serverLabel, zoneLabel, label);
}

function installAreaFromPayload(
  serverLabel: string | undefined,
  zoneLabel: string | undefined,
  label: string | undefined,
): string {
  if (zoneLabel) return zoneLabel;
  if (serverLabel) return /Remote/.test(serverLabel) ? "Remote" : serverLabel;
  return installAreaFromLabel(label);
}

function installAreaFromLabel(label: string | undefined): string {
  if (!label) return "Installation";
  if (/ice|vor/i.test(label)) return "ICE";
  if (/remote|außenserver|aussenserver|fort/i.test(label)) return "Remote";
  return "Installation";
}

function advanceTitlePart(
  cardTitle: string | undefined,
  cardType: string | null | undefined,
  serverLabel: string | undefined,
  redacted: boolean,
): string {
  if (redacted || !cardTitle)
    return `eine Installation${serverLabel ? ` in ${serverLabel}` : ""} ausgebaut`;
  if (cardType === "agenda") return `das Projekt ${cardTitle} weiterentwickelt`;
  if (cardType === "asset") return `die Anlage ${cardTitle} ausgebaut`;
  if (cardType === "upgrade") return `das Upgrade ${cardTitle} ausgebaut`;
  return `${cardTitle} weiterentwickelt`;
}

function displayServerLabel(label: string | undefined): string | undefined {
  if (!label) return undefined;
  if (label === "hq" || label === "HQ") return "HQ";
  if (/^(rd|r&d|f&e)$/i.test(label)) return "F&E";
  if (/^archiv(?:es?)?$/i.test(label)) return "Archiv";
  if (label === "new_remote") return "neuem Remote";
  if (isRemoteServerId(label)) return `Remote ${label.slice(1)}`;
  return label;
}

function forcedRandomActionChronicleText(
  effect: PublicResolvedGameEffect,
): { title: string; chip: string } | undefined {
  const restriction = effect.restrictedActionFamily;
  if (restriction === "draw_card")
    return { title: "eine Karte ziehen", chip: "Karte ziehen" };
  if (restriction === "gain_credit")
    return { title: "1 Credit nehmen", chip: "1 Credit" };
  if (restriction === "start_run" || restriction === "start_run_remote") {
    const server = displayServerLabel(effect.serverLabel ?? effect.serverId);
    return {
      title: `einen Run auf ${server ?? "eine Tochter-Datenfestung"} starten`,
      chip: server ? `Run auf ${server}` : "Run auf Tochter-Datenfestung",
    };
  }
  if (restriction === "play_or_install_card")
    return {
      title:
        "eine zufällige Karte aus der Hand offenlegen und spielen oder installieren",
      chip: "Zufällige Handkarte",
    };
  return undefined;
}

function exposedInstalledCardLocation(
  payload: Record<string, unknown>,
): { sentenceSuffix: string; chip: string } | undefined {
  const serverLabel = displayServerLabel(
    stringValue(payload.exposedServerLabel) ??
      stringValue(payload.exposedServerId),
  );
  if (!serverLabel) return undefined;
  const area = stringValue(payload.exposedArea);
  const exposedIndex = numberValue(payload.exposedIndex);
  const position =
    exposedIndex !== undefined &&
    Number.isInteger(exposedIndex) &&
    exposedIndex >= 0
      ? exposedIndex + 1
      : undefined;
  if (area === "ice") {
    const positionLabel = position ? `ICE ${position}` : "ICE";
    return {
      sentenceSuffix: ` als ${positionLabel} vor ${serverLabel}`,
      chip: `${serverLabel} · ${positionLabel}`,
    };
  }
  if (area === "root") {
    const positionLabel = position ? `Root ${position}` : "Root";
    return {
      sentenceSuffix: ` in ${serverLabel} · ${positionLabel}`,
      chip: `${serverLabel} · ${positionLabel}`,
    };
  }
  return {
    sentenceSuffix: ` in ${serverLabel}`,
    chip: serverLabel,
  };
}

function accessServerLocationSuffix(
  serverLabel: string | undefined,
  accessOrigin?: string,
): string {
  if (!serverLabel) return "";
  if (accessOrigin === "central_root") return ` im ${serverLabel}-Root`;
  if (accessOrigin === "hq") return " in HQ";
  if (accessOrigin === "rd") return " in F&E";
  if (accessOrigin === "archives") return " im Archiv";
  if (serverLabel === "Archiv") return " im Archiv";
  return ` in ${serverLabel}`;
}

function accessServerSourceSuffix(
  serverLabel: string | undefined,
  accessOrigin?: string,
): string {
  if (!serverLabel) return "";
  if (accessOrigin === "central_root") return ` aus dem ${serverLabel}-Root`;
  if (accessOrigin === "hq") return " aus HQ";
  if (accessOrigin === "rd") return " aus F&E";
  if (accessOrigin === "archives") return " aus dem Archiv";
  if (serverLabel === "Archiv") return " aus dem Archiv";
  return ` aus ${serverLabel}`;
}

function accessChronicleLocationLabel(
  serverLabel: string | undefined,
  accessOrigin?: string,
): string | null {
  if (!serverLabel) return null;
  return accessOrigin === "central_root" ? `${serverLabel}-Root` : serverLabel;
}

function accessServerStatusLabel(serverLabel: string): string {
  return `${serverLabel}-Zugriff`;
}

function runTargetFromLabel(label: string | undefined): string {
  const match = label?.match(/Run auf (.+)$/i);
  return match?.[1]?.trim() || "einen Server";
}

function extractCardTitleFromLabel(
  actionType: string,
  label: string | undefined,
  actor: Side | undefined,
): string | undefined {
  if (
    !label ||
    (actor === "corp" && ["install_card", "advance_card"].includes(actionType))
  )
    return undefined;
  if (actionType === "trigger_ability") {
    const title = label.match(/^(.+?):\s+.+$/)?.[1]?.trim();
    if (title && !isGenericCardLabel(title)) return title;
  }
  if (actionType === "break_subroutine") {
    const title = sourceTitleFromActionLabel(label);
    if (title) return title;
  }
  const patterns: RegExp[] = [];
  if (
    [
      "install_card",
      "play_event",
      "play_operation",
      "rez_ice",
      "pump_breaker",
      "trash_accessed_card",
      "trash_resource",
      "steal_agenda",
    ].includes(actionType)
  ) {
    patterns.push(
      /^(.+?)\s+(?:installieren|spielen|rezzen|pumpen|trashen|stehlen)$/i,
    );
    patterns.push(/^(.+?)\s+auf\s+.+$/i);
  }
  for (const pattern of patterns) {
    const match = label.match(pattern);
    const title = match?.[1]?.trim();
    if (title && !isGenericCardLabel(title)) return title;
  }
  return undefined;
}

function sourceTitleFromActionLabel(
  label: string | undefined,
): string | undefined {
  const title = label?.match(/^(.+?):\s+.+$/)?.[1]?.trim();
  return title && !isGenericCardLabel(title) ? title : undefined;
}

function shellTradersAbilityFromPayload(
  payload: Record<string, unknown>,
  abilityId: string | undefined,
): string | undefined {
  const explicit = stringValue(payload.shellTradersAbility);
  if (explicit) return explicit;
  if (
    cardDefinitionIdValue(payload.sourceDefinitionId) === SHELL_TRADERS_ID &&
    (abilityId === "set_aside_from_grip" ||
      abilityId === "remove_shell_counter" ||
      abilityId === "start_turn_remove_shell_counter")
  ) {
    return abilityId;
  }
  return undefined;
}

function targetCardTitleFromPayload(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string | undefined {
  const explicitTitle = stringValue(payload.targetCardTitle);
  if (explicitTitle) return explicitTitle;
  const targetDefinitionId = cardDefinitionIdValue(
    payload.targetCardDefinitionId,
  );
  return publicCardTitle(targetDefinitionId, cardPresentationsById);
}

function publicRevealTitleFromPayload(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string | undefined {
  return titleForDefinitionId(
    cardDefinitionIdValue(payload.publicRevealDefinitionId),
    cardPresentationsById,
  );
}

function titleForDefinitionId(
  definitionId: CardDefinitionId | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): string | undefined {
  return publicCardTitle(definitionId, cardPresentationsById);
}

function titlesForDefinitionIds(
  value: string | CardDefinitionId | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): string[] {
  const ids = isCardDefinitionId(value)
    ? [value]
    : cardDefinitionIdsFromCsv(value);
  return ids
    .map((definitionId) =>
      titleForDefinitionId(definitionId, cardPresentationsById),
    )
    .filter((title): title is string => Boolean(title));
}

function iceTitlesForDefinitionIds(
  value: string | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): string[] {
  return cardDefinitionIdsFromCsv(value)
    .map((definitionId) =>
      publicCardPresentation(definitionId, cardPresentationsById),
    )
    .flatMap((definition) =>
      definition?.type === "ice" ? [definition.title] : [],
    );
}

function runnerHardwareDeckReplacementSuffix(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  if (payload.deckUniqueReplacement !== true) return "";
  const titles = titlesForDefinitionIds(
    stringValue(payload.trashedDeckDefinitionIds),
    cardPresentationsById,
  );
  const target =
    titles.length > 0
      ? joinChronicleParts(titles)
      : "ein älteres Hardware-Deck";
  const verb = titles.length > 1 ? "wurden" : "wurde";
  return `; ${target} ${verb} getrasht, weil nur ein Hardware-Deck installiert sein darf`;
}

function runnerHardwareDeckReplacementChips(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string[] {
  if (payload.deckUniqueReplacement !== true) return [];
  const titles = titlesForDefinitionIds(
    stringValue(payload.trashedDeckDefinitionIds),
    cardPresentationsById,
  );
  return [
    "Deck-Einzigartigkeit",
    "Trashen",
    ...(titles.length > 0
      ? [`${titles.length} Deck${titles.length === 1 ? "" : "s"}`]
      : []),
  ];
}

function installBlockedReasonLabel(
  reason: string | undefined,
): string | undefined {
  if (reason === "insufficient_credits") return "nicht genug Credits";
  if (reason === "unique_already_installed")
    return "Unique bereits installiert";
  return undefined;
}

function mysteryBoxRevealedStackText(revealCount: number | undefined): string {
  if (revealCount === 1) return "Die oberste Stack-Karte wurde";
  if (revealCount && revealCount > 1)
    return `Die obersten ${revealCount} Stack-Karten wurden`;
  return "Die gezeigten Stack-Karten wurden";
}

function mysteryBoxTopChip(revealCount: number | undefined): string {
  return revealCount && revealCount > 0 ? `Top ${revealCount}` : "Top 5";
}

function abilityTextFromLabel(
  label: string | undefined,
  cardTitle: string | undefined,
): string {
  if (!label || !cardTitle) return "";
  const escapedTitle = cardTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = label.match(new RegExp(`^${escapedTitle}:\\s*(.+)$`, "i"));
  const abilityText = match?.[1]?.trim();
  return abilityText ? `: ${abilityText}` : "";
}

function isGenericCardLabel(value: string): boolean {
  return /^(karte|eine karte|agenda|corp|runner|run|nicht)$/i.test(value);
}

function runPhaseLabel(phase: string): string {
  const labels: Record<string, string> = {
    approach_ice: "Annäherung",
    encounter_ice: "Begegnung",
    break: "Brechen",
    access: "Zugriff",
    complete: "Abschluss",
  };
  return labels[phase] ?? phase;
}

function groupLabelFor(
  category: ChronicleCategory,
  actor: Side | undefined,
  label: string | undefined,
  serverLabel: string | undefined,
  turnNumber?: number,
  turnSide?: Side,
): string {
  if (category === "system") return "System";
  if (category === "run")
    return `Run${serverLabel ? ` auf ${serverLabel}` : label && /Run auf/i.test(label) ? ` auf ${runTargetFromLabel(label)}` : ""}`;
  if (category === "turn" && actor)
    return chronicleTurnGroupLabel(actor, turnNumber);
  if (turnSide) return chronicleTurnGroupLabel(turnSide, turnNumber);
  if (actor) return chronicleTurnGroupLabel(actor, undefined);
  return "Spiel";
}

export function chronicleTurnGroupLabel(
  side: Side,
  turnNumber: number | undefined | null,
  translate?: ChronicleTranslate,
): string {
  if (translate)
    return translate("group.turn", {
      side: translate(`side.${side}`),
      number: turnNumber ?? "",
    });
  return turnNumber
    ? `Zug ${turnNumber} - ${side === "corp" ? "Korp" : "Runner"}`
    : `Zug - ${side === "corp" ? "Korp" : "Runner"}`;
}

/** Actual public run creation, including runs started by installed cards. */
function resolvedRunStartServer(event: PublicGameEvent): string | undefined {
  const effect = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  ).find(
    (effect) => effect.kind === "start_run" && effect.visibility === "public",
  );
  if (!effect) return undefined;
  const server = stringValue(effect.serverId);
  if (!server) throw Error("chronicle_run_start_server_missing");
  return server;
}

export function chronicleRunGroupLabelFromEvent(
  event: PublicGameEvent,
  translate?: ChronicleTranslate,
): string | null {
  const actionType = stringValue(event.publicPayload.actionType) ?? event.type;
  const redirectsRun =
    event.publicPayload.classicDeflector === true &&
    event.publicPayload.deflectedRun === true;
  const resolvedServer = resolvedRunStartServer(event);
  const startsRun =
    resolvedServer !== undefined ||
    actionType === "start_run" ||
    (actionType === "play_event" &&
      event.publicPayload.runnerEventRun === true) ||
    (actionType === "resolve_choice" &&
      (event.publicPayload.socialEngineeringRun === true ||
        payloadBooleanValue(event.publicPayload, "autoPassChosenIce") ===
          true)) ||
    redirectsRun;
  if (!startsRun) return null;
  const serverLabel =
    resolvedServer ??
    stringValue(event.publicPayload.selectedServerLabel) ??
    stringValue(event.publicPayload.serverLabel);
  const label = stringValue(event.publicPayload.label);
  if (translate) {
    const target = serverLabel
      ? semanticServerLabel(serverLabel, translate)
      : translate("server.unknown");
    return translate("group.run", { server: target });
  }
  const target =
    (serverLabel
      ? displayServerLabel(serverLabel)
      : runTargetFromLabel(label)) ?? "einen Server";
  return `Run auf ${target}`;
}

function turnLabel(
  side: Side | undefined,
  turnNumber: number | undefined,
): string | undefined {
  if (!side || !turnNumber) return undefined;
  return chronicleTurnGroupLabel(side, turnNumber);
}

function agendaPointSuffix(points: number | null | undefined): string {
  return typeof points === "number"
    ? ` und ${points} Agenda-Punkte erhalten`
    : "";
}

function agendaPointChips(points: number | null | undefined): string[] {
  return typeof points === "number" ? [`+${points} Agenda`] : [];
}

function stealCostPaymentSuffix(payload: Record<string, unknown>): string {
  const amount =
    positiveIntegerValue(payload.stealAdditionalCost) ??
    positiveIntegerValue(payload.stealCost);
  if (!amount) return "";
  const source = joinChronicleParts(stealCostSourceTitles(payload));
  return ` und ${creditText(amount)}${source ? ` wegen ${source}` : ""} bezahlt`;
}

function stealCostPaymentChips(payload: Record<string, unknown>): string[] {
  const amount =
    positiveIntegerValue(payload.stealAdditionalCost) ??
    positiveIntegerValue(payload.stealCost);
  if (!amount) return [];
  return [
    `${amount} ${creditLabel(amount)}`,
    ...stealCostSourceTitles(payload),
  ];
}

function stealCostSourceTitles(payload: Record<string, unknown>): string[] {
  return (
    stringValue(payload.stealCostSourceTitles)
      ?.split(",")
      .map((title) => title.trim())
      .filter(Boolean) ?? []
  );
}

function safeLabel(label: string): string {
  return label.replace(/\b[a-z]+_[a-z0-9_.-]+/gi, "Aktion");
}

function ensurePeriod(value: string): string {
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

function uniqueChips(chips: string[]): string[] {
  return Array.from(new Set(chips));
}

function resolvedEffectsFromPayload(
  value: unknown,
): PublicResolvedGameEffect[] {
  if (!Array.isArray(value)) return [];
  return value.filter((effect): effect is PublicResolvedGameEffect => {
    if (!effect || typeof effect !== "object") return false;
    const candidate = effect as Partial<PublicResolvedGameEffect>;
    return (
      isPublicResolvedGameEffectId(candidate.effectId) &&
      typeof candidate.kind === "string" &&
      typeof candidate.visibility === "string"
    );
  });
}

function counterLabel(counterType: unknown): string {
  if (counterType === "trace_tag_counter" || counterType === "data_raven")
    return "Data-Raven-Counter";
  if (counterType === "cerberus") return "Cerberus-Counter";
  if (counterType === "mastiff") return "Mastiff-Counter";
  if (counterType === "crying") return "Crying-Counter";
  if (
    counterType === "link_reduction_counter" ||
    counterType === "doppelganger_antibody"
  )
    return "Doppelganger-Counter";
  if (isPattelAccessCounterType(counterType)) return "Pattel-Counter";
  if (counterType === "cockroach") return "Cockroach-Counter";
  if (counterType === "cascade") return "Cascade-Counter";
  if (counterType === "highlighter") return "Highlighter-Counter";
  if (counterType === "garbage") return "Garbage-Counter";
  if (counterType === "scaldan") return "Scaldan-Counter";
  if (counterType === "tax") return "Tax-Counter";
  if (counterType === "vienna") return "Vienna-Counter";
  if (counterType === "pipe") return "Pipe-Counter";
  if (counterType === "spy") return "Spy-Counter";
  if (isSocketCounterType(counterType)) return "Socket-Counter";
  if (counterType === "recurring_credit") return "Recurring Credits";
  if (counterType === "bit") return "Bit";
  if (counterType === "shell") return "Shell-Counter";
  return counterType === "virus" ? "Virus-Counter" : "Counter";
}

function isSocketCounterType(counterType: unknown): boolean {
  return (
    counterType === "socket_archives" ||
    counterType === "socket_hq" ||
    counterType === "socket_rd"
  );
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function payloadNumberValue(
  payload: Record<string, unknown>,
  key: string,
): number | undefined {
  return (
    numberValue(payload[key]) ?? numberValueFromRecord(payload.amounts, key)
  );
}

function payloadBooleanValue(
  payload: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const direct = payload[key];
  if (typeof direct === "boolean") return direct;
  const targets = payload.targets;
  if (!targets || typeof targets !== "object") return undefined;
  const nested = (targets as Record<string, unknown>)[key];
  return typeof nested === "boolean" ? nested : undefined;
}

function numberValueFromRecord(
  value: unknown,
  key: string,
): number | undefined {
  if (!value || typeof value !== "object") return undefined;
  return numberValue((value as Record<string, unknown>)[key]);
}

function definitionIdFromRecord(
  value: unknown,
  key: string,
): CardDefinitionId | undefined {
  if (!value || typeof value !== "object") return undefined;
  return cardDefinitionIdValue((value as Record<string, unknown>)[key]);
}

function stringValueFromRecord(
  value: unknown,
  key: string,
): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  return stringValue((value as Record<string, unknown>)[key]);
}

function numberArrayValue(value: unknown): number[] {
  if (typeof value === "string")
    return value
      .split(",")
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isFinite(item));
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is number => typeof item === "number" && Number.isFinite(item),
  );
}

function publicRevealTitleList(value: unknown): string[] {
  return (
    stringValue(value)
      ?.split("||")
      .map((item) => item.trim())
      .filter(Boolean) ?? []
  );
}

function positiveIntegerValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : undefined;
}

function sideValue(value: unknown): Side | undefined {
  return value === "corp" || value === "runner" ? value : undefined;
}

function sideLabel(side: Side | undefined): string {
  if (side === "corp") return "Korp";
  if (side === "runner") return "Runner";
  return "Eine Seite";
}
