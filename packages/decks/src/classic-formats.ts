import {
  RULES_FORMAT_IDS,
  RULES_FORMAT_PRESENTATION,
  RULES_FORMAT_REVISION,
  type RulesFormatId,
  type ApiMatchCardPool,
} from "@netgrid/shared";
import type {
  DeckFormatProfile,
  DeckValidationContext,
  DeckValidationResult,
  EditableDeck,
} from "./index";
import { validateEditableDeck } from "./index";

// Each format binds its own agenda policy. Shared computation does not merge rules.
export const CLASSIC_FORMAT_PROFILES: readonly DeckFormatProfile[] = [
  {
    profileId: "unlimited",
    name: "Unlimited",
    version: RULES_FORMAT_REVISION,
    rulesFormatId: "unlimited",
    copyPolicy: { kind: "unlimited" },
    agenda: { policy: "classic_minimum", missingDataPolicy: "block" },
  },
  {
    profileId: "revised_constructed",
    name: "Revised Constructed",
    version: RULES_FORMAT_REVISION,
    rulesFormatId: "revised_constructed",
    copyPolicy: { kind: "unlimited" },
    bannedCardIds: [432, 144],
    agenda: { policy: "classic_minimum", missingDataPolicy: "block" },
  },
  {
    profileId: "one_fifteenth",
    name: "1/15",
    version: RULES_FORMAT_REVISION,
    rulesFormatId: "one_fifteenth",
    copyPolicy: { kind: "per_deck_cards", cardsPerCopy: 15 },
    agenda: { policy: "classic_minimum", missingDataPolicy: "block" },
  },
].map(
  (rules) =>
    ({
      ...rules,
      scope: "private_local",
      cardPoolSnapshotId: "card-snapshot-0.8",
      rulesBaselineIds: ["rules-baseline-mvp-0.94"],
      allowedCardStatuses: ["playable", "human_playable", "deck_legal"],
      minimumDeckCards: { runner: 45, corp: 45 },
      minimumAgendaPoints: { corp: 18 },
      // Neutral engine anchors, never cards in a classical deck.
      requireIdentity: true,
      allowedIdentityCards: { runner: [587], corp: [3] },
      influence: {
        enabled: false,
        missingDataPolicy: "block",
        neutralFactions: [],
        defaultInfluenceCost: 0,
      },
      hiddenInfoPolicy: {
        opponentDecklistPrivateByDefault: true,
        publicMetadataFields: [
          "side",
          "deckName",
          "formatProfileId",
          "formatProfileVersion",
          "deckHash",
        ],
      },
      nonGoals: [],
    }) as DeckFormatProfile,
);

export function classicFormatProfile(id: RulesFormatId): DeckFormatProfile {
  const profile = CLASSIC_FORMAT_PROFILES.find(
    (candidate) => candidate.rulesFormatId === id,
  );
  if (!profile) throw new Error(`rules_format_unknown:${id}`);
  return profile;
}

export type DeckFormatReport = {
  rulesFormatId: RulesFormatId;
  revision: string;
  status: "valid" | "invalid" | "unverifiable";
  formatLegal: boolean;
  playable: boolean;
  aiPlayable: boolean;
  validation: DeckValidationResult;
};

const AVAILABILITY_ISSUES = new Set([
  "card_missing_required_status",
  "deck_legal_without_human_playable",
  "format_legal_requires_deck_legal",
  "format_legal_requires_human_playable",
  "card_not_ai_supported",
  "card_outside_pool",
]);

export function validateClassicFormats(
  deck: EditableDeck,
  context: Omit<DeckValidationContext, "profile">,
): DeckFormatReport[] {
  return RULES_FORMAT_IDS.map((id) => {
    const validation = validateEditableDeck(deck, {
      ...context,
      profile: classicFormatProfile(id),
    });
    const unverifiable = validation.issues.some((issue) =>
      ["unknown_card", "agenda_points_missing", "identity_missing"].includes(
        issue.code,
      ),
    );
    const formatLegal =
      !unverifiable &&
      validation.issues.every(
        (issue) =>
          issue.severity !== "error" || AVAILABILITY_ISSUES.has(issue.code),
      );
    return {
      rulesFormatId: id,
      revision: RULES_FORMAT_REVISION,
      status: unverifiable ? "unverifiable" : formatLegal ? "valid" : "invalid",
      formatLegal,
      playable: validation.ok,
      aiPlayable:
        validation.ok &&
        deck.cards.every(
          (entry) =>
            context.cardsById[entry.cardId]?.statuses.ai_supported === true,
        ),
      validation,
    };
  });
}

export function classicDeckPreference(
  id: RulesFormatId,
  pool?: ApiMatchCardPool,
) {
  return {
    formatProfileId: id,
    formatProfileVersion: RULES_FORMAT_REVISION,
    cardPoolSnapshotId: "card-snapshot-0.8",
    ...(pool ? { cardPoolVersion: pool } : {}),
  };
}

export { RULES_FORMAT_IDS, RULES_FORMAT_PRESENTATION, RULES_FORMAT_REVISION };
