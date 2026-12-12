import type { PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import type { IceModifierBadgeView } from "./board-types";
import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import type { VisibleCard } from "@netgrid/shared";

const TESSERACT_FORT_CONSTRUCTION_ID = 582;

export function iceModifierBadgesForServer(
  server: PlayerView["servers"][number],
  locale: AppLocale | string = "de",
): IceModifierBadgeView[] {
  if (!serverHasRezzedTesseractFortConstruction(server)) return [];
  return [
    {
      key: "tesseract-additional-subroutine",
      sourceDefinitionId: TESSERACT_FORT_CONSTRUCTION_ID,
      shortLabel: "+Sub",
      ariaLabel: actionPresentationText(locale, "tooltipTesseractAria"),
      tooltip: actionPresentationText(locale, "tooltipTesseract"),
      testId: "tesseract-ice-subroutine-badge",
    },
  ];
}

function serverHasRezzedTesseractFortConstruction(
  server: PlayerView["servers"][number],
): boolean {
  return (
    server.id === "archives"
      ? (server.archivesInstalledRoot ?? [])
      : server.root
  ).some(
    (card) =>
      card.known &&
      card.rezzed === true &&
      card.definitionId === TESSERACT_FORT_CONSTRUCTION_ID,
  );
}

export function variableIceSubtypeBadgeForCard(
  card: Pick<
    VisibleCard,
    | "instanceId"
    | "known"
    | "title"
    | "type"
    | "subtypes"
    | "rezzed"
    | "alternateIceSubtypeActive"
  > & { printedSubtypes?: readonly string[] },
  locale: AppLocale | string = "de",
): IceModifierBadgeView | null {
  if (
    !card.known ||
    card.type !== "ice" ||
    card.rezzed !== true ||
    card.alternateIceSubtypeActive !== true ||
    !card.printedSubtypes ||
    !card.subtypes
  ) {
    return null;
  }
  const printedSubtypes = stableSubtypeList(card.printedSubtypes);
  const currentSubtypes = stableSubtypeList(card.subtypes);
  if (
    printedSubtypes.length === 0 ||
    currentSubtypes.length === 0 ||
    printedSubtypes.join(",") === currentSubtypes.join(",")
  ) {
    return null;
  }
  const currentLabel = currentSubtypes.map(formatSubtypeLabel).join(" / ");
  const printedLabel = printedSubtypes.map(formatSubtypeLabel).join(" / ");
  return {
    key: `variable-subtype-${card.instanceId}-${currentSubtypes.join("-")}`,
    shortLabel: currentLabel,
    ariaLabel: actionPresentationText(locale, "tooltipVariableSubtypeAria", {
      card: card.title ?? "ICE",
      current: currentLabel,
    }),
    tooltip: actionPresentationText(locale, "tooltipVariableSubtype", {
      card:
        card.title ??
        (normalizeActionPresentationLocale(locale) === "fr"
          ? "Cette glace"
          : normalizeActionPresentationLocale(locale) === "en"
            ? "This ICE"
            : "Dieses ICE"),
      current: currentLabel,
      printed: printedLabel,
    }),
    testId: "variable-ice-subtype-badge",
    icon: "none",
    tone: "subtype",
  };
}

function stableSubtypeList(subtypes: readonly string[]): string[] {
  return [
    ...new Set(subtypes.map((subtype) => normalizeSubtypeLabel(subtype))),
  ].sort();
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function formatSubtypeLabel(subtype: string): string {
  switch (normalizeSubtypeLabel(subtype)) {
    case "code_gate":
      return "Code Gate";
    case "wall":
      return "Wall";
    case "sentry":
      return "Sentry";
    default:
      return subtype
        .replace(/[_-]+/g, " ")
        .split(" ")
        .filter(Boolean)
        .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
        .join(" ");
  }
}
