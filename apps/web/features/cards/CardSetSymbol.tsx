import { SELECTABLE_CARD_SETS, type CardDefinitionId } from "@netgrid/shared";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { useId } from "react";
import { useTranslations } from "use-intl/react";
import { useCardImagePreference } from "./card-display-settings";

// The motif and its contrast outline share one silhouette on the card art.
const marks = new Map([
  ["originalset-v1", "M15 4.5H24L17 13H25L8.5 28L14 17.5H7Z"],
  [
    "proteus",
    "M4 13Q9 4 17 9Q22 12 28 6Q25 16 16 13Q10 10 4 16ZM4 22Q9 13 17 18Q22 21 28 15Q25 25 16 22Q10 19 4 25Z",
  ],
  [
    "classic",
    "M4 16Q16 -1 28 16Q16 33 4 16ZM9.5 16A6.5 6.5 0 1 0 22.5 16A6.5 6.5 0 1 0 9.5 16ZM16 11.5L19 16L16 20.5L13 16Z",
  ],
  [
    "maintenance-window",
    "M6 4.5H26V7H24Q24 12 18 16Q24 20 24 25H26V27.5H6V25H8Q8 20 14 16Q8 12 8 7H6ZM11 7.5Q11 11 16 14Q21 11 21 7.5ZM11 24L16 21L21 24Q21 21 16 18Q11 21 11 24Z",
  ],
  [
    "chrysalid-matrix",
    "M16 10L19 15L16 25L13 15ZM4.5 6L10 8L13 12L11 17L6 15ZM27.5 6L22 8L19 12L21 17L26 15ZM7 18L11 19L13 23L8 26ZM25 18L21 19L19 23L24 26Z",
  ],
  [
    "repeat-intrusion-patterns",
    "M4 6H10L18 16L10 26H4L12 16ZM15 6H20L28 16L20 26H15L23 16ZM5 13L8 16L5 19Z",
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
    fill: "#08090b",
    outline: "#e4e9ef",
  },
  uncommon: {
    fill: "#c2cbd5",
    gradient: ["#edf0f5", "#adb8c5", "#d6dee7"],
  },
  rare: {
    fill: "#eac56c",
    gradient: ["#ffe8a3", "#c99a3f", "#f4d57d"],
  },
  vital: { fill: "#b67af3" },
  unknown: { fill: "#81909f" },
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
  rarity,
}: SymbolFrame & {
  setId: string;
  cardId?: CardDefinitionId | undefined;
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
  const rarityKey = cardSetSymbolRarity(rarity) ?? "unknown";
  const palette = rarityPalette[rarityKey];
  const gradient = "gradient" in palette ? palette.gradient : undefined;
  const outline = "outline" in palette ? palette.outline : "#060d17";
  const ink = gradient ? `url(#${gradientId})` : palette.fill;
  return (
    <svg
      className="cardSetSymbol"
      data-set-symbol={setId}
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
      <g
        transform="translate(16 16) scale(1.12) translate(-16 -16)"
        strokeLinejoin="round"
      >
        <path d={mark} fill="none" stroke={outline} strokeWidth="3.8" />
        <path
          d={mark}
          fill={ink}
          fillRule="evenodd"
          stroke={ink}
          strokeWidth="1.15"
        />
      </g>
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
  const { showSetBadges } = useCardImagePreference();
  const presentations = useCatalogCardPresentations();
  const presentation = cardId === undefined ? undefined : presentations[cardId];
  const visibleSetId =
    !showSetBadges || cardId === undefined
      ? undefined
      : (setId ?? presentation?.setId);
  const visibleRarity = cardSetSymbolRarity(
    rarity ??
      (presentation?.setId === visibleSetId
        ? presentation?.rarityCode
        : undefined),
  );
  return { setId: visibleSetId, rarity: visibleRarity };
}

export function useCardSetRarityLabel(
  cardId: CardDefinitionId | undefined,
  setId?: string,
  rarity?: string,
): string | undefined {
  const info = useCardSetSymbolInfo(cardId, setId, rarity);
  const t = useTranslations("Catalog");
  const settings = useTranslations("Settings.cardImages");
  if (!info.setId || !marks.has(info.setId))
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
  return info.setId ? (
    <CardSetSymbol
      setId={info.setId}
      cardId={cardId}
      type={type}
      subtypes={subtypes}
      rarity={info.rarity}
    />
  ) : null;
}
