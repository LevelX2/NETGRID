import {
  getCardSpecSupportSummary,
  listPublicCardViews,
} from "@netgrid/cards/server";
import { SELECTABLE_CARD_SETS, type CardDefinitionId } from "@netgrid/shared";
import { cardSupportAiSupportedData } from "@netgrid/runtime-data/card-support";
import { deriveCardSpecSupportEntry } from "./card-set-loader";
import type { CatalogRarityCode, CatalogSide } from "./catalog-types";
import { normalizeCatalogRarityCode } from "./rarity";

/** Registry projection for private Sealed generation, not a player payload. */
export type SealedCardFact = Readonly<{
  cardId: CardDefinitionId;
  printingId: string;
  setId: string;
  side: CatalogSide;
  rarity: CatalogRarityCode | null;
  type: string;
  agendaPoints: number | null;
  installCost: number | null;
  memoryCost: number | null;
  aiSupported: boolean;
  rulesFingerprint: string;
  printingFingerprint: string;
}>;

/** Each physical printing is explicit. No spoiler or identity/test cards. */
export function listSealedCardFacts(): SealedCardFact[] {
  const availableSets = new Set(SELECTABLE_CARD_SETS.map((set) => set.setId));
  const scenario = cardSupportAiSupportedData.scenarios.find(
    (entry) => entry.id === "active_card_support_ai_supported",
  );
  if (cardSupportAiSupportedData.status !== "ai_supported" || !scenario)
    throw new Error("sealed_catalog_ai_evidence_missing");
  const aiIds = new Set(scenario.coversCards);
  return listPublicCardViews().flatMap((card) => {
    const support = getCardSpecSupportSummary(card.cardDefinitionId);
    if (
      support?.releaseEligibilityStatus !== "active" ||
      support.runtimeProjectionStatus !== "playable_mvp" ||
      card.cardType === "identity"
    )
      return [];
    return card.printings
      .filter((printing) => availableSets.has(printing.setId))
      .map((printing) => ({
        cardId: card.cardDefinitionId,
        printingId: printing.printingId,
        setId: printing.setId,
        side: card.side,
        rarity: normalizeCatalogRarityCode(printing.rarity),
        type: card.cardType,
        agendaPoints: card.numeric.agendaPoints,
        installCost: card.numeric.installCost,
        memoryCost: card.numeric.memoryCost,
        aiSupported:
          deriveCardSpecSupportEntry(
            card.cardDefinitionId,
            printing.setId,
            support,
            aiIds,
          ).statuses.ai_supported === true,
        rulesFingerprint: support.cardRulesFingerprint,
        printingFingerprint: card.printingFingerprint,
      }));
  });
}
