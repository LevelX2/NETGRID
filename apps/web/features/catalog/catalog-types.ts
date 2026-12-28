import { type CardDefinitionId } from "@netgrid/shared";
import type { Side } from "@netgrid/shared";
import type { CardTextLocalizations } from "../../i18n/card-rule-translations";

import type { CatalogAiInspector } from "../../app/ai-hint-inspector-ui";
import type {
  CatalogAiInspectorSummary,
  CatalogStatusKey,
  CatalogStatuses,
} from "./catalog-model";

export type CatalogAiHints = {
  roles: string[];
  planRoles: string[];
  requiredMechanics: string[];
  valueHints: Record<string, number>;
  riskTags: string[];
  aiSupportStatus: "none" | "hinted_only" | "scenario_ready" | "ai_supported";
  scenarioRefs: string[];
};

export type CatalogCardSummary = {
  catalogCardId: CardDefinitionId;
  title: string;
  localizations?: CardTextLocalizations;
  side: Side;
  type: string;
  subtypes: string[];
  unique?: boolean;
  faction: string;
  setId: string;
  rarity?: {
    code: string;
    labelDe: string;
    labelEn?: string;
    sourceValue?: string;
    sourceId?: string;
  };
  statuses: CatalogStatuses;
  blockReasons: string[];
  aiInspectorSummary?: CatalogAiInspectorSummary | null;
};

export type CatalogCardDetail = CatalogCardSummary & {
  setName: string;
  collectorNumber: string;
  text: string;
  numeric: Record<string, number | null>;
  engineCardId: CardDefinitionId | null;
  aiHints?: CatalogAiHints | null;
  aiInspector?: CatalogAiInspector | null;
};

export type CatalogPresentationCard = Pick<
  CatalogCardSummary,
  "catalogCardId" | "title" | "type" | "setId" | "localizations"
> & {
  rarity?: Pick<NonNullable<CatalogCardSummary["rarity"]>, "code">;
};

export type CatalogDeckCard = Pick<
  CatalogCardDetail,
  | "catalogCardId"
  | "title"
  | "side"
  | "type"
  | "subtypes"
  | "unique"
  | "faction"
  | "setId"
  | "setName"
  | "collectorNumber"
  | "rarity"
  | "text"
  | "numeric"
> & {
  statuses: Pick<CatalogStatuses, "catalog_ready" | "playable" | "deck_legal">;
};

export type CatalogCardList<Card> = { cards: Card[] };
export type CatalogLoadStatus = "loading" | "ready" | "error";

export type CatalogBrowseCard = Pick<
  CatalogCardSummary,
  "catalogCardId" | "title" | "side" | "type" | "subtypes" | "unique" | "setId"
> & {
  localizedTitles?: Partial<Record<"de" | "en" | "fr", string>>;
  rarity?: Pick<NonNullable<CatalogCardSummary["rarity"]>, "code">;
};

export type CatalogBrowseList = CatalogCardList<CatalogBrowseCard> & {
  filters: { sides: Side[]; types: string[] };
};

export type CatalogBrowseSearch = CatalogCardList<{
  catalogCardId: CardDefinitionId;
}>;
