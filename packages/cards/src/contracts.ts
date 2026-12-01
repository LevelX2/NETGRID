import type { CardDefinitionId, CardType, Side } from "@netgrid/shared";
import type { CardMechanicalSpec } from "./engine/card-mechanical-contracts";
import type { CardPlanningAnnotations } from "./planning-annotations";
import type { CapabilityKey } from "./capability-identity";

export type CardSpec = {
  schemaVersion: "card-spec-v1";
  identity: CardIdentitySpec;
  text: CanonicalCardTextSpec;
  rules: CardRulesSpec;
  engine: CardMechanicalSpec;
  planningAnnotations?: CardPlanningAnnotations;
  printings: readonly PrintingSpec[];
  publication: CardPublicationSpec;
};

export type CardIdentitySpec = {
  cardDefinitionId: CardDefinitionId;
  title: string;
  side: Side;
  cardType: CardType;
};

export type CardTextContentSpec = {
  rulesText: string;
  subtitle?: string;
  flavorText?: string;
  reminderText?: string;
  markCounterDisplay?: {
    id: string;
    label: string;
    ariaLabelName: string;
  };
  capabilityText?: readonly CapabilityTextSpec[];
};

export type LocalizedCardTextSpec = CardTextContentSpec & {
  title: string;
};

export type CardTextLocalizations = {
  de: LocalizedCardTextSpec;
  en: LocalizedCardTextSpec;
  fr?: LocalizedCardTextSpec;
};

export type CanonicalCardTextSpec = CardTextContentSpec & {
  schemaVersion: "canonical-card-text-v1";
  /**
   * Opts a new card into complete DE/EN text. English is authored only in
   * identity.title and the primary text fields; its public edition is derived.
   * An authored French edition is optional and complete when present.
   * Cards without this field retain their existing single-language text.
   */
  localizations?: { de: LocalizedCardTextSpec; fr?: LocalizedCardTextSpec };
};

export type CapabilityTextSpec = {
  capabilityKey: CapabilityKey;
  actionLabel: string;
};

/** Closed provenance only; executable semantics belong exclusively to engine. */
export type CardRulesSpec = {
  schemaVersion: "card-rules-v1";
  references: readonly CardRuleReferenceSpec[];
};

export type CardRuleReferenceSpec = {
  source: "comprehensive_rules" | "card_text" | "project_ruling";
  reference: string;
  note?: string;
};

export type PrintingId = string;
export type SetId = string;

export type PrintingSpec = {
  schemaVersion: "printing-spec-v1";
  printingId: PrintingId;
  setId: SetId;
  collectorNumber?: string;
  rarity?: string;
  variant?: string;
  faceTextOverride?: string;
};

export type CardPublicationSpec =
  | {
      schemaVersion: "card-publication-v1";
      status: "active";
      blockReason?: never;
      catalogBlockReason?: never;
    }
  | {
      schemaVersion: "card-publication-v1";
      status: "experimental";
      blockReason?: never;
      /** Optional catalog-only diagnostic; never implies runtime support. */
      catalogBlockReason?: string;
    }
  | {
      schemaVersion: "card-publication-v1";
      status: "disabled";
      blockReason: string;
      catalogBlockReason?: never;
    };

export type SetSpec = {
  schemaVersion: "set-spec-v1";
  setId: SetId;
  name: string;
  code?: string;
  sortOrder: number;
  displayNames: { de: string; en: string; fr: string };
  cardPoolRole: "base" | "addon" | "internal";
  publication: SetPublicationSpec;
};

export type SetPublicationSpec =
  | {
      status: "active" | "experimental";
      blockReason?: never;
    }
  | {
      status: "disabled";
      blockReason: string;
    };
