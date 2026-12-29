import { type CardDefinitionId } from "@netgrid/shared";
import { Activity, Bot, Check, Move, Play, User } from "lucide-react";
import { useEffect, useRef } from "react";
import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import type { Side, VisibleCard } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import { publicCardTitle } from "../../app/public-card-presentation";

import {
  actionCueInteractionAmbience,
  clampCuePosition,
  cuePositionClassName,
  cuePositionStyle,
  interactionAmbienceClassName,
  type CuePositionPreference,
} from "../../app/action-board-ui";
import type { OpponentActionCue } from "../../app/action-cues";
import { CardView } from "../cards/CardView";
import {
  enrichVisibleCard,
  type DisplayVisibleCard,
} from "../cards/card-view-model";
import { useCardDisplayPresentations } from "../cards/card-display-settings";
import type {
  CardDisplayMode,
  CueDisplayMode,
} from "../settings/settings-model";
import { shouldUseFloatingCue } from "./cue-display";
import { TurnActionBadge } from "./TurnActionBadge";
import { WindowEventIcon } from "./WindowEventIcon";
import { windowEventIconKindForActionCue } from "./window-event-icon-kind";

type OpponentOverlayCatalogDetail = {
  catalogCardId: CardDefinitionId;
  title: string;
  side: Side;
  type: string;
  subtypes: string[];
  text: string;
  setId: string;
  setName: string;
  collectorNumber: string;
  numeric: Record<string, number | null | undefined>;
};

export function OpponentActionOverlay({
  cue,
  queued,
  position,
  cardDetailsById,
  displayMode,
  cueDisplayMode,
  autoDismissMs,
  canAdvanceAi = false,
  aiAdvancePending = false,
  manualAdvanceRequired = false,
  renderTitle,
  onPosition,
  onDismiss,
  onAdvanceAi,
}: {
  cue: OpponentActionCue | null;
  queued: number;
  position: CuePositionPreference;
  cardDetailsById: Record<string, OpponentOverlayCatalogDetail>;
  displayMode: CardDisplayMode;
  cueDisplayMode: CueDisplayMode;
  autoDismissMs: number;
  canAdvanceAi?: boolean;
  aiAdvancePending?: boolean;
  manualAdvanceRequired?: boolean;
  renderTitle(cue: OpponentActionCue): ReactNode;
  onPosition(position: CuePositionPreference): void;
  onDismiss(): void;
  onAdvanceAi?(): void;
}) {
  const t = useTranslations("Actions.opponentCue");
  const cardPresentations = useCardDisplayPresentations();
  const overlayRef = useRef<HTMLElement | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number } | null>(null);
  const showAiAdvanceButton = Boolean(
    (cue?.source === "ai" || cue?.traceTagOutcome?.pending) &&
    canAdvanceAi &&
    onAdvanceAi,
  );
  const showFloatingCue = Boolean(
    cue &&
    shouldUseFloatingCue(
      cueDisplayMode,
      manualAdvanceRequired && showAiAdvanceButton,
      cue.presentationKind === "trace_result",
    ),
  );
  useEffect(() => {
    if (!cue || position.kind !== "custom") return;
    const overlay = overlayRef.current;
    if (!overlay) return;
    const keepInsideViewport = () => {
      const rect = overlay.getBoundingClientRect();
      const clamped = clampCuePosition(
        position.xPercent,
        position.yPercent,
        window.innerWidth,
        window.innerHeight,
        rect.width,
        rect.height,
      );
      if (
        clamped.kind === "custom" &&
        (clamped.xPercent !== position.xPercent ||
          clamped.yPercent !== position.yPercent)
      )
        onPosition(clamped);
    };
    keepInsideViewport();
    window.addEventListener("resize", keepInsideViewport);
    const observer = new ResizeObserver(keepInsideViewport);
    observer.observe(overlay);
    return () => {
      window.removeEventListener("resize", keepInsideViewport);
      observer.disconnect();
    };
  }, [cue, onPosition, position, showFloatingCue]);
  if (!cue) return null;

  const relatedCard = cue.relatedCard
    ? enrichVisibleCard(cue.relatedCard, cardDetailsById)
    : null;
  const cueCardType =
    relatedCard?.type ??
    (cue.cardDefinitionId
      ? cardDetailsById[cue.cardDefinitionId]?.type
      : null) ??
    null;
  const ambience = cue.presentationKind?.startsWith("trace_")
    ? "trace"
    : actionCueInteractionAmbience({
        actionType: cue.actionType,
        title: cue.title,
        cardType: cueCardType,
        visibility: cue.visibility,
      });
  const ambienceClass = interactionAmbienceClassName(ambience);
  const runHighlight = cue.highlight?.kind === "run" ? cue.highlight : null;
  const cueCardDisplayMode: CardDisplayMode =
    displayMode === "placeholder" ? displayMode : "placeholder";
  const showHiddenCardBack =
    cue.visibility === "redacted" && cue.actionType === "install_card";
  const hasCueVisual = Boolean(relatedCard || showHiddenCardBack);
  const tagOutcome = cue.traceTagOutcome;
  const dismissLabel =
    showAiAdvanceButton || tagOutcome ? t("continue") : t("dismiss");
  const { creditChanges } = cue;
  const creditBalanceRow = creditChanges?.length ? (
    <div className="cueCreditChanges">
      {creditChanges.map(({ side, before, after }) => {
        const sideLabel = t(`actor.${side}`);
        const delta = after - before;
        return (
          <span
            key={side}
            className="cueCreditChange"
            role="img"
            aria-label={t("creditBalanceChange", {
              side: sideLabel,
              before,
              after,
            })}
          >
            <span
              className="cardCreditCounterIcon balanceCreditIcon"
              aria-hidden="true"
            />
            {creditChanges.length > 1 || side !== cue.actor ? sideLabel : null}
            <span>{before}</span>
            <span>→</span>
            <b>{after}</b>
            <small>
              ({delta > 0 ? "+" : "−"}
              {Math.abs(delta)})
            </small>
          </span>
        );
      })}
    </div>
  ) : null;
  const preventionCardNames =
    tagOutcome?.pending === false
      ? tagOutcome.preventionCardIds.flatMap((id) => {
          const title =
            publicCardTitle(id, cardPresentations) ??
            cardDetailsById[id]?.title;
          return title ? [title] : [];
        })
      : [];
  const cueStyle = {
    ...cuePositionStyle(position),
    "--cue-duration": `${autoDismissMs}ms`,
  } as CSSProperties;
  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    dragOffsetRef.current = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragCue = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const overlay = overlayRef.current;
    const offset = dragOffsetRef.current;
    if (!overlay || !offset) return;
    const rect = overlay.getBoundingClientRect();
    onPosition(
      clampCuePosition(
        ((event.clientX - offset.x) / window.innerWidth) * 100,
        ((event.clientY - offset.y) / window.innerHeight) * 100,
        window.innerWidth,
        window.innerHeight,
        rect.width,
        rect.height,
      ),
    );
  };
  const stopDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragOffsetRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  if (showFloatingCue) {
    return (
      <aside
        ref={overlayRef}
        className={`opponentCueOverlay floatingCue ${ambienceClass} ${cuePositionClassName(position)} actor-${cue.actor ?? "system"} importance-${cue.importance} visibility-${cue.visibility}`}
        style={cueStyle}
        aria-live="polite"
        aria-atomic="true"
        data-testid="opponent-cue"
        data-cue-display="floating"
      >
        <div key={cue.cueId} className="floatingCueMessage">
          <span className="floatingCueActor">{cue.actorLabel}</span>
          <div className="floatingCueHeadline">
            {cue.actionUse ? (
              <TurnActionBadge actionUse={cue.actionUse} side={cue.actor} />
            ) : null}
            <strong>{renderTitle(cue)}</strong>
          </div>
          {creditBalanceRow}
          {cue.description ? <span>{cue.description}</span> : null}
        </div>
      </aside>
    );
  }

  return (
    <aside
      ref={overlayRef}
      className={`opponentCueOverlay ${ambienceClass} ${cuePositionClassName(position)} actor-${cue.actor ?? "system"} importance-${cue.importance} visibility-${cue.visibility}`}
      style={cueStyle}
      aria-live="polite"
      data-testid="opponent-cue"
    >
      <div className="opponentCueHeader">
        <div className="opponentCueIdentity">
          <span className="opponentCueIcon" aria-hidden="true">
            {cue.source === "ai" ? (
              <Bot size={18} />
            ) : cue.source === "human" ? (
              <User size={18} />
            ) : (
              <Activity size={18} />
            )}
          </span>
          <span>{cue.actorLabel}</span>
          {cue.presentationLabel ? (
            <span className="opponentCuePresentationKind">
              {cue.presentationLabel}
            </span>
          ) : null}
          {cue.actionUse ? (
            <span className="opponentCueActionUse" title={cue.actionUse.title}>
              {cueActionUseLabel(cue, t)}
            </span>
          ) : null}
        </div>
        <div className="opponentCueHeaderActions">
          <button
            className="button iconOnly cueDragHandle"
            onPointerDown={startDrag}
            onPointerMove={dragCue}
            onPointerUp={stopDrag}
            onPointerCancel={stopDrag}
            aria-label={t("move")}
            title={t("move")}
            type="button"
          >
            <Move size={15} />
          </button>
        </div>
      </div>
      <div className={`opponentCueBody${hasCueVisual ? " hasVisual" : ""}`}>
        {relatedCard || showHiddenCardBack ? (
          <div className="opponentCueVisual">
            {relatedCard ? (
              <div className="opponentCueCard">
                <CardView
                  card={relatedCard}
                  displayMode={cueCardDisplayMode}
                  preview
                  {...(cue.relatedCardPositionBadge
                    ? { positionBadge: cue.relatedCardPositionBadge }
                    : {})}
                />
              </div>
            ) : (
              <div className="opponentCueCardBack" aria-hidden="true">
                <span>{t("hiddenCard")}</span>
              </div>
            )}
          </div>
        ) : null}
        <div className="opponentCueMessage">
          <WindowEventIcon
            {...(cue.actor ? { side: cue.actor } : {})}
            kind={windowEventIconKindForActionCue({
              actionType: cue.actionType,
              ambience,
              ...(runHighlight?.serverId
                ? { serverId: runHighlight.serverId }
                : {}),
              ...(runHighlight?.serverLabel
                ? { serverLabel: runHighlight.serverLabel }
                : {}),
              ...(cue.presentationKind
                ? { presentationKind: cue.presentationKind }
                : {}),
            })}
            {...(cue.iconBadge ? { badge: cue.iconBadge } : {})}
          />
          <div className="opponentCueText">
            <strong>{renderTitle(cue)}</strong>
            {creditBalanceRow}
            {tagOutcome?.pending ? <p>{t("traceTagPending")}</p> : null}
            {tagOutcome?.pending === false ? (
              <>
                {tagOutcome.preventedTags > 0 ? (
                  <strong>
                    {preventionCardNames.length > 0
                      ? t("traceTagsPreventedBy", {
                          cards: preventionCardNames.join(", "),
                          count: tagOutcome.preventedTags,
                        })
                      : t("traceTagsPrevented", {
                          count: tagOutcome.preventedTags,
                        })}
                  </strong>
                ) : null}
                {tagOutcome.tagsAdded > 0 ? (
                  <strong>
                    {t("traceTagsAdded", { count: tagOutcome.tagsAdded })}
                  </strong>
                ) : null}
              </>
            ) : null}
            {cue.description ? <p>{cue.description}</p> : null}
          </div>
        </div>
      </div>
      <div className="opponentCueFooter">
        {queued > 0 ? (
          <small>{t("queued", { count: queued })}</small>
        ) : (
          <span aria-hidden="true" />
        )}
        {(!tagOutcome?.pending || showAiAdvanceButton) && (
          <button
            className="button cueAdvanceButton"
            disabled={showAiAdvanceButton && aiAdvancePending}
            onClick={
              showAiAdvanceButton && onAdvanceAi ? onAdvanceAi : onDismiss
            }
            aria-label={dismissLabel}
            title={dismissLabel}
            type="button"
          >
            {showAiAdvanceButton ? <Play size={14} /> : <Check size={14} />}
            {dismissLabel}
          </button>
        )}
      </div>
    </aside>
  );
}

function cueActionUseLabel(
  cue: OpponentActionCue,
  t: (key: any, values?: any) => string,
): string {
  const actor = t(`actor.${cue.actor ?? "game"}`);
  if (!cue.actionUse) return actor;
  return cue.actionUse.start === cue.actionUse.end
    ? t("singleAction", { number: cue.actionUse.start, actor })
    : t("actionRange", {
        actor,
        start: cue.actionUse.start,
        end: cue.actionUse.end,
      });
}
