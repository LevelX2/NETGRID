import type { ChronicleItem, ChronicleVisibility } from "./types";
import type { CardDefinitionId } from "@netgrid/shared";

export function visibleCardFields(
  visibility: ChronicleVisibility,
  {
    cardDefinitionId,
    cardTitle,
    cardText,
    cardDetailLines,
  }: {
    cardDefinitionId: CardDefinitionId | undefined;
    cardTitle: string | undefined;
    cardText: string | null | undefined;
    cardDetailLines: string[] | undefined;
  },
): Pick<
  ChronicleItem,
  "cardDefinitionId" | "cardTitle" | "cardText" | "cardDetailLines"
> {
  if (visibility === "redacted") return { cardDetailLines: [] };
  return {
    ...(cardDefinitionId ? { cardDefinitionId } : {}),
    ...(cardTitle ? { cardTitle } : {}),
    ...(cardText ? { cardText } : {}),
    cardDetailLines: cardDetailLines ?? [],
  };
}
