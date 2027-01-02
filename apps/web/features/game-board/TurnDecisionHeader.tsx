import { useLocale, useTranslations } from "use-intl/react";
import type { ReactNode } from "react";
import type { PlayerView } from "../../lib/presented-player-view";
import { localizedServerDisplayLabel } from "../../app/action-board-ui";
import { normalizeAppLocale } from "../../i18n/locale";
import { PriorityWindowHoldToggle } from "../actions/ActionControls";
import { turnDecisionStatus } from "./turn-decision-status";
import { useConfirmedDecisionOwnerSide } from "./MatchClockCluster";

export type TurnDecisionAudience = "human" | "botOpponent" | "observer";

export function TurnDecisionHeader({
  modeControl,
  view,
  audience,
  fortControl,
  live = true,
}: {
  modeControl?: ReactNode;
  view: PlayerView;
  audience: TurnDecisionAudience;
  fortControl?: ReactNode;
  live?: boolean;
}) {
  const t = useTranslations("Board.turnDecision");
  const locale = normalizeAppLocale(useLocale());
  const status = turnDecisionStatus(
    view,
    useConfirmedDecisionOwnerSide(view.side),
  );
  const side = (value: "corp" | "runner") => t(`side.${value}`);
  const turn =
    status.turn !== null && status.turnSide
      ? t("turn", { turn: status.turn, side: side(status.turnSide) })
      : t(`phase.${status.phase}`);
  const decision =
    status.phase === "finished"
      ? null
      : status.decisionSide === null
        ? t("pending")
        : audience !== "observer" && status.decisionSide === view.side
          ? t("you")
          : audience === "botOpponent"
            ? t("bot")
            : t("sideDecides", { side: side(status.decisionSide) });
  const phase = status.serverId
    ? t.rich("run", {
        fort: () =>
          fortControl ?? localizedServerDisplayLabel(status.serverId!, locale),
      })
    : t(`phase.${status.phase}`);
  return (
    <div
      className={`turnDecisionHeader${status.turnSide ? ` side-${status.turnSide}` : ""}`}
      data-viewer={view.side}
      data-testid="turn-decision-status"
    >
      <div
        className="turnDecisionText"
        role={live ? "status" : undefined}
        aria-live={live ? "polite" : undefined}
        aria-atomic={live ? true : undefined}
      >
        <div className="turnDecisionRow">
          <span>{turn}</span>
          {decision && (
            <span className="turnDecisionActor">
              {decision}
              {status.ownReaction && audience !== "observer" ? (
                <small> · {t("youMayReact")}</small>
              ) : null}
            </span>
          )}
        </div>
        <div className="turnDecisionRow turnDecisionPhase">
          <span>{phase}</span>
          <span aria-hidden="true">›</span>
          <strong>
            {status.step === "actions"
              ? t("step.actions", { number: (view.turnActionsSpent ?? 0) + 1 })
              : t(`step.${status.step}`)}
          </strong>
        </div>
      </div>
      {status.phase !== "finished" && <PriorityWindowHoldToggle />}
      {modeControl}
    </div>
  );
}
