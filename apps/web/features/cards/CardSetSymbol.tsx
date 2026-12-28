import { SELECTABLE_CARD_SETS, type CardDefinitionId } from "@netgrid/shared";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { useId } from "react";
import { useTranslations } from "use-intl/react";
import { useCardSetBadgeMode } from "./card-display-settings";

// Keep each original silhouette and its 32-unit frame; slim the actual
// filled paths rather than shrinking the whole mark at hand-card size.
const marks = new Map([
  ["originalset-v1", "M16 5H23L17 14H23L10 28L15 17H9Z"],
  [
    "proteus",
    "M5 12Q10 6 17 10.5Q22 13 27 8Q24 16.8 15 13Q10 10.8 5 15ZM5 20Q10 14 17 18.5Q22 21 27 16Q24 24.8 15 21Q10 18.8 5 23Z",
  ],
  [
    "classic",
    "M4 16Q16 0 28 16Q16 32 4 16ZM9.5 16A6.5 6.5 0 1 0 22.5 16A6.5 6.5 0 1 0 9.5 16ZM13.5 16A2.5 2.5 0 1 0 18.5 16A2.5 2.5 0 1 0 13.5 16Z",
  ],
  [
    "maintenance-window",
    "M8 6H24V9L18 16L24 23V26H8V23L14 16L8 9ZM11 9L16 15L21 9ZM12 23L16 19L20 23Z",
  ],
  [
    "chrysalid-matrix",
    "M15.2 13.5L16.8 13.5Q20 8 26 7Q27 14.5 20.5 17Q24 19 21.5 24Q18.5 23 16 18.5Q13.5 23 10.5 24Q8 19 11.5 17Q5 14.5 6 7Q12 8 15.2 13.5Z",
  ],
  [
    "repeat-intrusion-patterns",
    "M5 7H9.5L18 16L9.5 25H5L13.5 16ZM15 7H19.5L28 16L19.5 25H15L23.5 16Z",
  ],
]);

export type CardSetSymbolRarity = "common" | "uncommon" | "rare" | "vital";
export function cardSetSymbolRarity(
  value: unknown,
): CardSetSymbolRarity | undefined {
  return value === "common" ||
    value === "uncommon" ||
    value === "rare" ||
    value === "vital"
    ? value
    : undefined;
}

const rarityPalette = {
  common: {
    frame: "#d2d8e0",
    fill: "#08090b",
    background: "#59646f",
    outline: "#e4e9ef",
  },
  uncommon: {
    frame: "#c2cbd5",
    fill: "#c2cbd5",
    gradient: ["#edf0f5", "#adb8c5", "#d6dee7"],
  },
  rare: {
    frame: "#d8ae50",
    fill: "#eac56c",
    gradient: ["#ffe8a3", "#c99a3f", "#f4d57d"],
  },
  vital: { frame: "#c691ff", fill: "#b67af3" },
  unknown: { frame: "#81909f", fill: "#81909f" },
} as const;

type SymbolFrame = {
  type?: string | undefined;
  subtypes?: readonly string[] | undefined;
};

export function CardSetSymbol({
  setId,
  cardId,
  type,
  subtypes,
  colorMode = "set",
  rarity,
}: SymbolFrame & {
  setId: string;
  cardId?: CardDefinitionId | undefined;
  colorMode?: "set" | "rarity";
  rarity?: string | undefined;
}) {
  const gradientId = `edition-rarity-${useId()}`;
  const mark = marks.get(setId);
  if (!mark) {
    if (SELECTABLE_CARD_SETS.some((set) => set.setId === setId))
      throw new Error("card_set_symbol_missing:" + setId);
    return null;
  }
  // Doppelganger Antibody has a raised rules panel (120 units in EN,
  // 60 in DE). Use the shared illustration area across its editions.
  const shortArt = cardId === 115;
  const rarityKey =
    colorMode === "rarity"
      ? (cardSetSymbolRarity(rarity) ?? "unknown")
      : undefined;
  const palette = rarityKey ? rarityPalette[rarityKey] : undefined;
  const gradient =
    palette && "gradient" in palette ? palette.gradient : undefined;
  const outline = palette && "outline" in palette ? palette.outline : undefined;
  return (
    <svg
      className="cardSetSymbol"
      data-set-symbol={setId}
      data-symbol-color-mode={colorMode}
      data-rarity-symbol={rarityKey}
      data-split-ice={isSplitIceFrame(type, subtypes) || undefined}
      data-short-art={shortArt || undefined}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      {gradient && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={gradient[0]} />
            <stop offset=".55" stopColor={gradient[1]} />
            <stop offset="1" stopColor={gradient[2]} />
          </linearGradient>
        </defs>
      )}
      <path
        d="M8 1H24L31 8V24L24 31H8L1 24V8Z"
        fill={
          palette && "background" in palette ? palette.background : "#060d17"
        }
        fillOpacity=".94"
        stroke={palette?.frame ?? "currentColor"}
        strokeWidth="1.15"
      />
      <path d="M3 9L9 3H23L29 9V12L3 20Z" fill="#fff" opacity=".06" />
      <path
        d={mark}
        fill={
          gradient ? `url(#${gradientId})` : (palette?.fill ?? "currentColor")
        }
        fillRule="evenodd"
        stroke={outline}
        strokeWidth={outline ? ".8" : undefined}
        strokeLinejoin={outline ? "round" : undefined}
      />
    </svg>
  );
}

function isSplitIceFrame(type?: string, subtypes?: readonly string[]) {
  return (
    type === "ice" &&
    !!subtypes?.some(
      (kind) => kind === "wall" || kind === "code_gate" || kind === "code gate",
    )
  );
}

/** Resolve only the publicly catalogued edition corresponding to the visible
 * card ID/set, never another printing or a Sealed pack origin. */
export function useCardSetSymbolInfo(
  cardId: CardDefinitionId | undefined,
  setId?: string,
  rarity?: string,
) {
  const mode = useCardSetBadgeMode();
  const presentations = useCatalogCardPresentations();
  const presentation = cardId === undefined ? undefined : presentations[cardId];
  const visibleSetId =
    cardId === undefined ? undefined : (setId ?? presentation?.setId);
  const visibleRarity = cardSetSymbolRarity(
    rarity ??
      (presentation?.setId === visibleSetId
        ? presentation?.rarityCode
        : undefined),
  );
  return { mode, setId: visibleSetId, rarity: visibleRarity };
}

export function useCardSetRarityLabel(
  cardId: CardDefinitionId | undefined,
  setId?: string,
  rarity?: string,
): string | undefined {
  const info = useCardSetSymbolInfo(cardId, setId, rarity);
  const t = useTranslations("Catalog");
  const settings = useTranslations("Settings.cardImages");
  if (info.mode !== "rarity" || !info.setId || !marks.has(info.setId))
    return undefined;
  return info.rarity
    ? `${t("rarity")}: ${t(`rarityFilter.${info.rarity}`)}`
    : settings("badgeRarityUnknown");
}

export function CatalogSetSymbol({
  cardId,
  setId,
  rarity,
  type,
  subtypes,
}: SymbolFrame & {
  cardId: CardDefinitionId;
  setId?: string | undefined;
  rarity?: string | undefined;
}) {
  const info = useCardSetSymbolInfo(cardId, setId, rarity);
  return info.mode !== "hidden" && info.setId ? (
    <CardSetSymbol
      setId={info.setId}
      cardId={cardId}
      type={type}
      subtypes={subtypes}
      colorMode={info.mode}
      rarity={info.rarity}
    />
  ) : null;
}
