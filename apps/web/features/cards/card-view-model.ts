import { type CardDefinitionId } from "@netgrid/shared";
import type { PublicGameEvent, Side, VisibleCard } from "@netgrid/shared";
import {
  visibleServerCards,
  type PlayerView,
} from "../../lib/presented-player-view";

import { actionPresentationText } from "../../i18n/action-presentation";
import { catalogSetDetailLabel } from "../catalog/catalog-model";
import { localCardImageUrl } from "./card-image-service";
import { visibleKnownCardRulesText } from "../../app/card-text-source";

type CardViewCatalogDetail = {
  catalogCardId: CardDefinitionId;
  title: string;
  side: Side;
  type: string;
  subtypes: string[];
  text: string;
  setId: string;
  rarity?: { code: string };
  setName: string;
  collectorNumber: string;
  numeric: Record<string, number | null | undefined>;
};

export type DisplayVisibleCard = VisibleCard & {
  imageUrl?: string;
  strengthModifier?: number;
  printedStrength?: number | null;
  printedSubtypes?: string[];
  setId?: string;
  setName?: string;
  collectorNumber?: string;
  setDetailLabel?: string;
  rarityCode?: string;
};

type CardDisplayContext = Pick<PlayerView, "run" | "servers"> &
  Partial<Pick<PlayerView, "own" | "opponent">>;

export function visibleKnownCardIds(
  view: PlayerView | undefined,
): CardDefinitionId[] {
  if (!view) return [];
  const cards = [
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    ...(view.opponent.discardCards ?? []),
    ...view.opponent.scoreArea,
    ...view.servers.flatMap(visibleServerCards),
    ...(view.run?.approachedIce ? [view.run.approachedIce] : []),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
  ];
  return Array.from(
    new Set(
      cards
        .filter((card) => card.known && card.definitionId)
        .map((card) => card.definitionId!),
    ),
  );
}

export function enrichVisibleCard(
  card: VisibleCard,
  detailsById: Record<string, CardViewCatalogDetail>,
  context?: CardDisplayContext,
): DisplayVisibleCard {
  const installedCard =
    context?.servers
      .flatMap((server) => server.ice)
      .find((ice) => ice.instanceId === card.instanceId) ??
    context?.own?.rig?.find(
      (installed) => installed.instanceId === card.instanceId,
    ) ??
    context?.opponent?.rig?.find(
      (installed) => installed.instanceId === card.instanceId,
    );
  if (installedCard) card = installedCard;
  if (!card.known || !card.definitionId) return card;
  const detail = detailsById[card.definitionId];
  const imageUrl = localCardImageUrl(card.definitionId);
  const enriched: DisplayVisibleCard = {
    ...card,
    ...(imageUrl ? { imageUrl } : {}),
  };
  const displayStrength =
    remainingIceEncounterStrength(card, context) ??
    currentBreakerEncounterStrength(card, context);
  if (displayStrength !== undefined) enriched.strength = displayStrength;
  if (!detail) return enriched;
  addCatalogSetDisplay(enriched, detail);
  enriched.printedSubtypes = detail.subtypes.slice();
  const rulesText = visibleKnownCardRulesText({
    catalogText: detail.text,
    visibleRulesText: card.rulesText ?? null,
  });
  if (rulesText !== undefined) enriched.rulesText = rulesText;
  addNumeric(enriched, "cost", card.cost, detail.numeric.cost);
  addNumeric(
    enriched,
    "installCost",
    card.installCost,
    detail.numeric.installCost,
  );
  addNumeric(
    enriched,
    "memoryCost",
    card.memoryCost,
    detail.numeric.memoryCost,
  );
  addNumeric(enriched, "strength", enriched.strength, detail.numeric.strength);
  addPrintedStrength(enriched, detail.numeric.strength);
  addNumeric(enriched, "rezCost", card.rezCost, detail.numeric.rezCost);
  addNumeric(enriched, "trashCost", card.trashCost, detail.numeric.trashCost);
  addNumeric(
    enriched,
    "advancementRequirement",
    card.advancementRequirement,
    detail.numeric.advancementRequirement,
  );
  addNumeric(
    enriched,
    "agendaPoints",
    card.agendaPoints,
    detail.numeric.agendaPoints,
  );
  if (
    typeof enriched.strength === "number" &&
    typeof detail.numeric.strength === "number"
  ) {
    const modifier = enriched.strength - detail.numeric.strength;
    if (modifier === 0) delete enriched.strengthModifier;
    else enriched.strengthModifier = modifier;
  }
  return enriched;
}

function currentBreakerEncounterStrength(
  card: VisibleCard,
  context: CardDisplayContext | undefined,
): number | undefined {
  if (
    context?.run?.phase !== "encounter_ice" ||
    card.type !== "program" ||
    !card.subtypes?.includes("icebreaker") ||
    !card.rezzed ||
    card.maintenance ||
    card.strength === undefined ||
    ![...(context.own?.rig ?? []), ...(context.opponent?.rig ?? [])].some(
      (installed) => installed.instanceId === card.instanceId,
    )
  )
    return undefined;
  const ice = context.run.encounteredIce;
  if (!ice?.known || !ice.definitionId) return undefined;
  const encounter = card.currentBreakerEncounter;
  if (
    !encounter ||
    encounter.iceInstanceId !== ice.instanceId ||
    !Number.isSafeInteger(encounter.strength)
  )
    throw new Error("breaker_display_encounter_strength_quote_invalid");
  return encounter.strength;
}

function remainingIceEncounterStrength(
  card: VisibleCard,
  context: Pick<PlayerView, "run" | "servers"> | undefined,
): number | undefined {
  const run = context?.run;
  if (
    !context ||
    card.type !== "ice" ||
    !card.rezzed ||
    run?.position?.kind !== "ice" ||
    run.position.serverId !== run.attackedServerId
  )
    return undefined;
  const server = context.servers.find(
    (candidate) => candidate.id === run.attackedServerId,
  );
  const index = server?.ice.findIndex(
    (ice) => ice.instanceId === card.instanceId,
  );
  if (index === undefined || index < 0 || index > run.position.iceIndex)
    return undefined;
  const quote = card.effectiveRunQuote;
  const encounterStrength = quote?.encounterStrength;
  if (
    !quote ||
    quote.iceInstanceId !== card.instanceId ||
    quote.iceDefinitionId !== card.definitionId ||
    typeof encounterStrength !== "number" ||
    !Number.isSafeInteger(encounterStrength)
  )
    throw new Error("ice_display_encounter_strength_quote_invalid");
  return encounterStrength;
}

export function visibleCardFromCatalogDetail(
  card: CardViewCatalogDetail,
): DisplayVisibleCard {
  const visible: DisplayVisibleCard = {
    instanceId: `chronicle-${card.catalogCardId}`,
    known: true,
    title: card.title,
    definitionId: card.catalogCardId,
    subtypes: card.subtypes,
    rulesText: card.text,
  };
  visible.type = card.type as NonNullable<VisibleCard["type"]>;
  addCatalogSetDisplay(visible, card);
  const imageUrl = localCardImageUrl(card.catalogCardId);
  if (imageUrl) visible.imageUrl = imageUrl;
  addNumeric(visible, "cost", undefined, card.numeric.cost);
  addNumeric(visible, "installCost", undefined, card.numeric.installCost);
  addNumeric(visible, "memoryCost", undefined, card.numeric.memoryCost);
  addNumeric(visible, "strength", undefined, card.numeric.strength);
  addPrintedStrength(visible, card.numeric.strength);
  addNumeric(visible, "rezCost", undefined, card.numeric.rezCost);
  addNumeric(visible, "trashCost", undefined, card.numeric.trashCost);
  addNumeric(
    visible,
    "advancementRequirement",
    undefined,
    card.numeric.advancementRequirement,
  );
  addNumeric(visible, "agendaPoints", undefined, card.numeric.agendaPoints);
  return visible;
}

export function visibleCardFromPublicEvent(
  event: PublicGameEvent,
  cardId: CardDefinitionId,
  title: string,
): DisplayVisibleCard {
  const card: DisplayVisibleCard = {
    instanceId: `access-${event.eventId}-${cardId}`,
    known: true,
    title,
    definitionId: cardId,
  };
  const imageUrl = localCardImageUrl(cardId);
  if (imageUrl) card.imageUrl = imageUrl;
  return card;
}

export function iceStrengthBadgeValue(
  card: DisplayVisibleCard,
  options: { preview?: boolean; forceCardBack?: boolean } = {},
): number | null {
  if (
    !card.known ||
    card.type !== "ice" ||
    typeof card.strength !== "number" ||
    options.preview ||
    options.forceCardBack ||
    (card.printedStrength !== null &&
      card.encounterStrengthModifier === undefined)
  ) {
    return null;
  }
  return Math.floor(card.strength);
}

export function aiBoonRunStrengthBadgeValue(
  card: DisplayVisibleCard,
  options: { preview?: boolean; forceCardBack?: boolean } = {},
): number | null {
  if (
    !card.known ||
    card.definitionId !== 214 ||
    card.type !== "program" ||
    typeof card.strength !== "number" ||
    options.preview ||
    options.forceCardBack ||
    typeof card.printedStrength === "number"
  ) {
    return null;
  }
  return Math.max(0, Math.floor(card.strength));
}

export function strengthModifierBadgeValue(
  card: DisplayVisibleCard,
  options: { preview?: boolean; forceCardBack?: boolean } = {},
): number | null {
  if (
    !card.known ||
    options.preview ||
    options.forceCardBack ||
    typeof card.strengthModifier !== "number" ||
    !Number.isFinite(card.strengthModifier)
  ) {
    return null;
  }
  const modifier = Math.trunc(card.strengthModifier);
  return modifier === 0 ? null : modifier;
}

/** Uses the displayed engine strength, including the current encounter quote. */
export function strengthModifierTooltipText(
  card: DisplayVisibleCard,
  amount: number,
  locale: unknown,
): string {
  if (typeof card.strength !== "number" || !Number.isFinite(card.strength)) {
    throw new Error("strength_modifier_tooltip_strength_missing");
  }
  const parts = [
    actionPresentationText(locale, "tooltipStrengthModifier", {
      strength: card.strength,
      amount: signedStrengthModifier(amount),
    }),
  ];
  if (typeof card.printedStrength === "number") {
    parts.push(
      actionPresentationText(locale, "tooltipPrintedStrength", {
        strength: card.printedStrength,
      }),
    );
  }
  if ((card.strengthDebt ?? 0) > 0) {
    parts.push(
      actionPresentationText(locale, "tooltipStrengthDebt", {
        amount: card.strengthDebt!,
      }),
    );
  }
  if (
    card.strengthAfterEncounter !== undefined &&
    card.strengthAfterEncounter !== card.strength
  ) {
    parts.push(
      actionPresentationText(locale, "tooltipStrengthAfterEncounter", {
        strength: card.strengthAfterEncounter,
      }),
    );
  }
  return parts.join(" ");
}

export function signedStrengthModifier(amount: number): string {
  const modifier = Math.trunc(amount);
  const sign = modifier < 0 ? "−" : "+";
  return `${sign}${Math.abs(modifier)}`;
}

function addCatalogSetDisplay(
  target: DisplayVisibleCard,
  detail: Pick<CardViewCatalogDetail, "catalogCardId" | "setId" | "setName" | "collectorNumber" | "rarity">,
): void {
  const detailLabel = catalogSetDetailLabel(detail);
  if (detail.setId) target.setId = detail.setId;
  if (detail.setName) target.setName = detail.setName;
  if (detail.collectorNumber) target.collectorNumber = detail.collectorNumber;
  if (detailLabel) target.setDetailLabel = detailLabel;
  if (target.definitionId === detail.catalogCardId && detail.rarity?.code)
    target.rarityCode = detail.rarity.code;
}

function addPrintedStrength(
  target: DisplayVisibleCard,
  printedStrength: number | null | undefined,
): void {
  if (typeof printedStrength === "number" || printedStrength === null) {
    target.printedStrength = printedStrength;
  }
}

function addNumeric(
  target: VisibleCard,
  key: keyof Pick<
    VisibleCard,
    | "cost"
    | "installCost"
    | "memoryCost"
    | "strength"
    | "rezCost"
    | "trashCost"
    | "advancementRequirement"
    | "agendaPoints"
  >,
  current: number | undefined,
  fallback: number | null | undefined,
): void {
  if (current !== undefined || fallback === null || fallback === undefined)
    return;
  target[key] = fallback;
}
