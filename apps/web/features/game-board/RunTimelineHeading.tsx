import type { ReactNode } from "react";
import {
  TurnDecisionHeader,
  type TurnDecisionAudience,
} from "./TurnDecisionHeader";
import { useTranslations } from "use-intl/react";
import type { PlayerView } from "../../lib/presented-player-view";
import { useBoardLayout } from "./BoardLayout";
import { scrollToFort } from "./FortColumns";
import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import { runHeaderTargetLabel } from "./run-header";
import { ZoneIdentityIcon, serverZoneIdentityIconKind } from "./ZoneFrame";

/** Two single-line rows; the phase remains visible when the server is long. */
export function RunTimelineHeading({
  modeControl,
  view,
  turnStatusAudience,
  serverLabel,
  phaseLabel,
  hiddenIceLabel,
  statusLabel,
  cardPresentationsById,
}: {
  modeControl?: ReactNode;
  view: PlayerView;
  turnStatusAudience?: TurnDecisionAudience | undefined;
  serverLabel: string;
  phaseLabel: string;
  hiddenIceLabel: string;
  statusLabel: string | null;
  cardPresentationsById: PublicCardPresentationsById;
}) {
  const { runFortRef } = useBoardLayout();
  const t = useTranslations("Board.run");
  const jumpLabel = t("jumpToFort", { fort: serverLabel });
  // The legacy generic server-position label says "before access" even
  // during the actual run-start/Fort reaction. The common header owns the
  // verified step; retain actual ICE target details in either layout.
  const redundantServerStep =
    Boolean(turnStatusAudience) && view.run?.position?.kind === "server";
  const detail =
    runHeaderTargetLabel(view, hiddenIceLabel, cardPresentationsById) ??
    (redundantServerStep ? null : statusLabel);
  const title = [serverLabel, phaseLabel, statusLabel]
    .filter(Boolean)
    .join(" · ");
  const fortControl = (
    <>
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
    </>
  );
  return (
    <>
      {turnStatusAudience ? (
        <div className="runTimelineTitle runTimelineTurnStatus">
          <TurnDecisionHeader
            view={view}
            audience={turnStatusAudience}
            modeControl={modeControl}
            fortControl={fortControl}
            live={false}
          />
        </div>
      ) : (
        <strong className="runTimelineTitle" title={title}>
          {fortControl}
          <small> · {phaseLabel}</small>
        </strong>
      )}
      {detail ? (
        <small className="runTimelineDetail" title={detail}>
          {detail}
        </small>
      ) : null}
    </>
  );
}
