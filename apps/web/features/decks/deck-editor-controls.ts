import type { ComponentProps } from "react";
import type { DeckEditorPanel } from "./DeckEditorPanel";
type Panel = ComponentProps<typeof DeckEditorPanel>;
export function deckEditorControls(
  mode: Panel["mode"],
  onModeChange: Panel["onModeChange"],
  filters: Panel["filters"],
  onFiltersChange: Panel["onFiltersChange"],
  onReloadStandardDecks: () => void,
  accountActive: boolean,
  onCopyStandard: NonNullable<Panel["onCopyStandard"]>,
) {
  return {
    mode,
    onModeChange,
    filters,
    onFiltersChange,
    onReloadStandardDecks,
    ...(accountActive ? { onCopyStandard } : {}),
  };
}
