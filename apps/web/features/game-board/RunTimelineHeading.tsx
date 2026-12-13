import { useTranslations } from "use-intl/react";
import type { PlayerView } from "../../lib/presented-player-view";
import { useBoardLayout } from "./BoardLayout";
import { scrollToFort } from "./FortColumns";
import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import { runHeaderTargetLabel } from "./run-header";
import { ZoneIdentityIcon, serverZoneIdentityIconKind } from "./ZoneFrame";

/** Two single-line rows; the phase remains visible when the server is long. */
export function RunTimelineHeading({
  view,
  serverLabel,
  phaseLabel,
  hiddenIceLabel,
  statusLabel,
  cardPresentationsById,
}: {
  view: PlayerView;
  serverLabel: string;
  phaseLabel: string;
  hiddenIceLabel: string;
  statusLabel: string | null;
  cardPresentationsById: PublicCardPresentationsById;
}) {
  const { runFortRef } = useBoardLayout();
  const t = useTranslations("Board.run");
  const jumpLabel = t("jumpToFort", { fort: serverLabel });
  const detail =
    runHeaderTargetLabel(view, hiddenIceLabel, cardPresentationsById) ??
    statusLabel;
  const title = [serverLabel, phaseLabel, statusLabel]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <strong className="runTimelineTitle" title={title}>
        {view.run ? (
          <ZoneIdentityIcon
            side="corp"
            kind={serverZoneIdentityIconKind(view.run.attackedServerId)}
            label={serverLabel}
            className="runTimelineServerIcon"
          />
        ) : null}
        <button
          type="button"
          className="runTimelineServerLabel"
          aria-label={jumpLabel}
          title={jumpLabel}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => {
            if (runFortRef?.current) scrollToFort(runFortRef.current, true);
          }}
        >
          {serverLabel}
        </button>
        <small> · {phaseLabel}</small>
      </strong>
      {detail ? (
        <small className="runTimelineDetail" title={detail}>
          {detail}
        </small>
      ) : null}
    </>
  );
}
