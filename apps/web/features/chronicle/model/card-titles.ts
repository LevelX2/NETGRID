import {
  type Side,
  type CardDefinitionId,
  isCardDefinitionId,
} from "@netgrid/shared";
import { isGenericCardLabel } from "./wording";
import { stringValue } from "./payload";
import {
  cardDefinitionIdValue,
  cardDefinitionIdsFromCsv,
} from "../../cards/card-definition-id";
import { SHELL_TRADERS_ID } from "./card-ids";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
  publicCardPresentation,
} from "../../cards/public-card-presentation";

export function extractCardTitleFromLabel(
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

export function sourceTitleFromActionLabel(
  label: string | undefined,
): string | undefined {
  const title = label?.match(/^(.+?):\s+.+$/)?.[1]?.trim();
  return title && !isGenericCardLabel(title) ? title : undefined;
}

export function shellTradersAbilityFromPayload(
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

export function titleForDefinitionId(
  definitionId: CardDefinitionId | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): string | undefined {
  return publicCardTitle(definitionId, cardPresentationsById);
}

export function titlesForDefinitionIds(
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

export function iceTitlesForDefinitionIds(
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

export function eventCardTitles(
  cards: PublicCardPresentationsById | undefined,
) {
  return {
    titleForDefinitionId: (id: CardDefinitionId | undefined) =>
      titleForDefinitionId(id, cards),
    titlesForDefinitionIds: (value: string | undefined) =>
      titlesForDefinitionIds(value, cards),
    targetCardTitleFromPayload: (payload: Record<string, unknown>) =>
      targetCardTitleFromPayload(payload, cards),
    publicRevealTitleFromPayload: (payload: Record<string, unknown>) =>
      publicRevealTitleFromPayload(payload, cards),
  };
}
