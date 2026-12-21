import { useTranslations } from "use-intl/react";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";

export function ArchiveServiceBadge({
  view,
  onAction,
  disabled,
}: {
  view: PlayerView;
  onAction(action: LegalAction): void;
  disabled: boolean;
}) {
  const t=useTranslations("Board.archives");
  const count=view.archiveServiceMarkers;
  if (!count) return null;
  const removal=view.side==="corp" ?
    view.legalActions.find(action=>action.payload?.corpAbility==="remove_archive_service_counter") : undefined;
  return (
    <div className="archiveServiceCount" data-testid="archive-service-count">
      <span className="archivesOverflowBadge">{t("serviceCounters",{count})}</span>
      {removal ? (
        <button type="button" disabled={disabled} onClick={()=>onAction(removal)}>
          {t("removeServiceCounter")}
        </button>
      ) : null}
    </div>
  );
}
