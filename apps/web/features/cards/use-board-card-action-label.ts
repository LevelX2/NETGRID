import { useLocale } from "use-intl/react";
import {
  boardCardActionLabel,
  type InstallMenuLabel,
} from "../../app/action-board-ui";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useCardDisplayPresentations } from "./card-display-settings";

/** Use the current side-safe board for card actions in every active zone. */
export function useBoardCardActionLabel(view: PlayerView) {
  const locale = useLocale();
  const presentations = useCardDisplayPresentations();
  return (action: LegalAction, part?: InstallMenuLabel) =>
    boardCardActionLabel(view, action, presentations, locale, part);
}
