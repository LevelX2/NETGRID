import type {
  ChronicleItem,
  ChronicleIcon,
  ChronicleContext,
  ChronicleViewer,
} from "./types";
import type { CardDefinitionId, PublicGameEvent } from "@netgrid/shared";

import {
  stringValue,
  sideValue,
  numberValue,
  positiveIntegerValue,
} from "./payload";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { displayServerLabel } from "./locations";
import { turnLabel } from "./grouping";
import { actionUseFromPayload } from "./action-use";
import {
  eventCardTitles,
  extractCardTitleFromLabel,
  shellTradersAbilityFromPayload,
} from "./card-titles";
import { subjectFor, baseChips, categoryFor } from "./wording";
import {
  summarizeContextCardEffect,
  mergedCardResolverEventEffect,
} from "./card-summary";
import { payloadAbilityId } from "../../actions/action-payload";
import { isPlayfulAiDiceLoopPayload } from "./run-details";

export type EventDraft = Pick<
  ChronicleItem,
  | "category"
  | "importance"
  | "visibility"
  | "title"
  | "chips"
  | "cardDetailLines"
> & {
  icon: ChronicleIcon | undefined;
  description: string | undefined;
  cardTitle: string | undefined;
  cardDefinitionId: CardDefinitionId | undefined;
  cardText: string | undefined;
};

export type EventFacts = Readonly<ReturnType<typeof prepareEvent>["facts"]>;

export function prepareEvent(
  event: PublicGameEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side">,
) {
  const titles = eventCardTitles(context.cardPresentationsById);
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
  const cardTitle = explicitCardTitle ?? labelCardTitle;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const sourceTitle = stringValue(payload.sourceTitle);
  const cardDefinitionId = cardDefinitionIdValue(payload.cardDefinitionId);
  const cardText = context.cardText ?? undefined;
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
  const shellTradersTargetTitle =
    shellTradersAbility === "set_aside_from_grip" ||
    shellTradersAbility === "remove_shell_counter" ||
    shellTradersAbility === "start_turn_remove_shell_counter" ||
    shellTradersAbility === "auto_install_after_memory_choice"
      ? (titles.targetCardTitleFromPayload(payload) ?? cardTitle)
      : undefined;
  const baseChipList = baseChips(actor, isAi);
  const item: EventDraft = {
    cardTitle,
    cardText,
    cardDefinitionId,
    cardDetailLines: context.cardDetailLines ?? [],
    category: effect.category ?? categoryFor(actionType),
    importance: "normal",
    visibility: "public",
    icon: undefined,
    title: "",
    description: undefined,
    chips: [...baseChipList],
  };
  return {
    facts: {
      ...titles,
      label,
      actor,
      payload,
      sourceTitle,
      sourceDefinitionId,
      subject,
      side,
      hiddenZoneAction,
      context,
      abilityId,
      shellTradersAbility,
      playfulAiDiceLoop,
      serverLabel,
      selectedServerLabel,
      isAi,
      searchDestination,
      searchReveal,
      mergedCardResolverEffect,
      turnChip,
      agendaAbility,
      amount,
      redactedKind,
      zoneLabel,
      actionType,
      effect,
      agendaPoints,
      encounterContinue,
      result,
      runPhase,
      actionUse,
      shellTradersTargetTitle,
      baseChipList,
      event,
      turnNumber,
      turnSide,
    },
    item,
  };
}
