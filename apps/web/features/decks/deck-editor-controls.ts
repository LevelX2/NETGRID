import type { ComponentProps } from "react";
import type { DeckEditorPanel } from "./DeckEditorPanel";
type Panel = ComponentProps<typeof DeckEditorPanel>;
export function deckEditorControls(
  mode: Panel["mode"],
  onModeChange: Panel["onModeChange"],
  onReloadStandardDecks: () => void,
  accountActive: boolean,
  onCopyStandard: NonNullable<Panel["onCopyStandard"]>,
) {
  return {
    mode,
    onModeChange,
    onReloadStandardDecks,
    ...(accountActive ? { onCopyStandard } : {}),
  };
}
