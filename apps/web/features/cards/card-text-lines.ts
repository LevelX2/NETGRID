import { maintenanceWindowGermanCardTerms } from "@netgrid/shared";
import type { useTranslations } from "use-intl/react";

import { neededDevelopmentLabel } from "./card-detail-lines";

export type CardTextLineCard = {
  type: string;
  subtypes: readonly string[];
  unique?: boolean;
  setId?: string;
};

export type CardTextLineDetail = {
  numeric: Record<string, number | null | undefined>;
};

const CARD_NUMERIC_LABELS: Record<string, string> = {
  cost: "Kosten",
  installCost: "Install",
  memoryCost: "MU",
  strength: "Stärke",
  rezCost: "Rez",
  trashCost: "Trashkosten",
  advancementRequirement: "Benötigt",
  agendaPoints: "Agenda",
};

export function cardMetricLine(
  detail: CardTextLineDetail | null | undefined,
): string {
  if (!detail) return "";
  return Object.entries(CARD_NUMERIC_LABELS)
    .map(([key, label]) => {
      const value = detail.numeric[key];
      return cardNumericLabel(key, label, value);
    })
    .filter(Boolean)
    .join(" · ");
}

type CardClassificationTranslate = ReturnType<
  typeof useTranslations<"Cards.classification">
>;

type CardTypeLabel = Extract<
  Parameters<CardClassificationTranslate>[0],
  `type.${string}`
>;
type CardSubtypeLabel = Extract<
  Parameters<CardClassificationTranslate>[0],
  `subtype.${string}`
>;

export function formatCardTypeLine(
  card: CardTextLineCard,
  translate: CardClassificationTranslate,
  locale: string,
): string {
  const terms =
    locale === "de" && card.setId === "maintenance-window"
      ? maintenanceWindowGermanCardTerms
      : undefined;
  const type =
    terms?.type[card.type] ?? translate(`type.${card.type}` as CardTypeLabel);
  const subtypes = new Set(
    card.subtypes.map((subtype) =>
      subtype.toLowerCase().replace(/[-_ ]+/g, "_"),
    ),
  );
  const hasUniqueSubtype = subtypes.delete("unique");
  if (card.type === "asset") subtypes.delete("node");
  const subtypeLine = Array.from(
    subtypes,
    (subtype) =>
      terms?.subtype[subtype] ??
      translate(`subtype.${subtype}` as CardSubtypeLabel),
  ).join(" / ");
  const unique =
    card.unique || hasUniqueSubtype ? translate("subtype.unique") : "";

  return [type, subtypeLine, unique].filter(Boolean).join(" – ");
}

function cardNumericLabel(
  key: string,
  label: string,
  value: number | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;
  if (key === "advancementRequirement") return neededDevelopmentLabel(value);
  return `${label} ${value}`;
}
