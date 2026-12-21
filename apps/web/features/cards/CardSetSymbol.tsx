import { SELECTABLE_CARD_SETS, type CardDefinitionId } from "@netgrid/shared";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import { useCardImagePreference } from "./card-display-settings";

// Solid silhouettes keep the six marks distinct even at hand-card size.
const marks = new Map([
  ["originalset-v1", "M16 5H25L18 14H25L10 28L14 18H7Z"],
  [
    "proteus",
    "M5 12Q10 5 17 10Q22 13 27 8Q24 18 15 14Q10 11 5 16ZM5 20Q10 13 17 18Q22 21 27 16Q24 26 15 22Q10 19 5 24Z",
  ],
  [
    "classic",
    "M4 16Q16 0 28 16Q16 32 4 16ZM10 16A6 6 0 1 0 22 16A6 6 0 1 0 10 16ZM13 16A3 3 0 1 0 19 16A3 3 0 1 0 13 16Z",
  ],
  [
    "maintenance-window",
    "M8 6H24V10L19 16L24 22V26H8V22L13 16L8 10ZM12 10L16 15L20 10Z",
  ],
  [
    "chrysalid-matrix",
    "M15 13L17 13Q21 7 27 7Q28 16 21 17Q26 19 22 25Q18 24 16 19Q14 24 10 25Q6 19 11 17Q4 16 5 7Q11 7 15 13Z",
  ],
  [
    "repeat-intrusion-patterns",
    "M5 7H11L18 16L11 25H5L12 16ZM15 7H21L28 16L21 25H15L22 16Z",
  ],
]);

type SymbolFrame = {
  type?: string | undefined;
  subtypes?: readonly string[] | undefined;
};

export function CardSetSymbol({
  setId,
  cardId,
  type,
  subtypes,
}: SymbolFrame & {
  setId: string;
  cardId?: CardDefinitionId | undefined;
}) {
  const mark = marks.get(setId);
  if (!mark) {
    if (SELECTABLE_CARD_SETS.some((set) => set.setId === setId))
      throw new Error("card_set_symbol_missing:" + setId);
    return null;
  }
  // Doppelganger Antibody has a raised rules panel (120 units in EN,
  // 60 in DE). Use the shared illustration area across its editions.
  const shortArt = cardId === 115;
  return (
    <svg
      className="cardSetSymbol"
      data-set-symbol={setId}
      data-split-ice={isSplitIceFrame(type, subtypes) || undefined}
      data-short-art={shortArt || undefined}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M8 1H24L31 8V24L24 31H8L1 24V8Z"
        fill="#060d17"
        fillOpacity=".94"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M3 9L9 3H23L29 9V12L3 20Z" fill="#fff" opacity=".09" />
      <path d={mark} fill="currentColor" fillRule="evenodd" />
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

export function CatalogSetSymbol({
  cardId,
  setId,
  type,
  subtypes,
}: SymbolFrame & {
  cardId: CardDefinitionId;
  setId?: string | undefined;
}) {
  const { showSetBadges } = useCardImagePreference();
  const presentation = useCatalogCardPresentations()[cardId];
  const visibleSetId = setId ?? presentation?.setId;
  return showSetBadges && visibleSetId ? (
    <CardSetSymbol
      setId={visibleSetId}
      cardId={cardId}
      type={type}
      subtypes={subtypes}
    />
  ) : null;
}
