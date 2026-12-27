"use client";

import type { ReleaseChannel } from "@netgrid/shared";
import {
  Cable,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Flag,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Square,
  RotateCcw,
} from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslations } from "use-intl/react";
import {
  ActiveMatchWorkspaceNav,
  AppBrand,
  ConnectionStatus,
  type ActiveMatchWorkspace,
  type ConnectionState,
} from "./AppShell";
import { AppRuntimeStatus } from "./AppRuntimeStatus";
import { ServerOverview, type OverviewSummary } from "./ServerOverview";
import type { ReportOptions } from "./ReportIssue";
import {
  nextChronicleWidth,
  type ChronicleWidth,
} from "../chronicle/chronicle-width";

type PendingUndoState =
  | {
      needsResponse?: boolean;
    }
  | undefined;

export function ActiveMatchTopbar({
  reportOptions,
  hidden,
  practiceStatus,
  topbarRef,
  appName,
  appStatusLabel,
  privateInternetBeta,
  releaseChannel,
  seatBlocked,
  overviewSummary,
  matchId,
  accessPanel,
  appIconSrc,
  appWordmarkSrc,
  badgeState,
  statusText,
  connection,
  workspace,
  accountActive,
  activeMatchIsGame,
  undoPanelOpen,
  pendingUndo,
  canReconnect,
  matchDetailsOpen,
  canStartNextSeriesGame,
  seriesTransitioning,
  canReturnToStart,
  canForfeit,
  canRequestPause,
  soloPause = false,
  onRequestPause,
  canAbortWithoutRating,
  canCancelSimulation,
  rightRailCollapsed,
  railMenu,
  allDetached,
  phoneRail,
  customWidth,
  chronicleWidth,
  rightRailToggleDisabled,
  canOpenDeckGuide,
  onWorkspace,
  onToggleUndoPanel,
  onReconnect,
  onToggleMatchDetails,
  onStartNextSeriesGame,
  onLeaveMatch,
  onRequestForfeitMatch,
  onRequestAbortMatch,
  onRequestCancelSimulation,
  onToggleRightRail,
  onOpenDeckGuide,
}: {
  practiceStatus?: import("react").ReactNode;
  reportOptions: Omit<ReportOptions, "area">;
  hidden: boolean;
  topbarRef: Ref<HTMLElement>;
  appName: string;
  appStatusLabel: string;
  privateInternetBeta?: boolean;
  releaseChannel?: ReleaseChannel | null | undefined;
  seatBlocked?: boolean;
  overviewSummary?: OverviewSummary | undefined;
  matchId?: string | undefined;
  accessPanel?: ReactNode;
  appIconSrc: string;
  appWordmarkSrc: string;
  badgeState?: ConnectionState | "interrupted";
  statusText: string;
  connection: ConnectionState;
  workspace: ActiveMatchWorkspace;
  accountActive: boolean;
  activeMatchIsGame: boolean;
  undoPanelOpen: boolean;
  pendingUndo: PendingUndoState;
  canReconnect: boolean;
  matchDetailsOpen: boolean;
  canStartNextSeriesGame: boolean;
  seriesTransitioning: boolean;
  canReturnToStart: boolean;
  canForfeit: boolean;
  canRequestPause?: boolean;
  soloPause?: boolean;
  onRequestPause?: () => void;
  canAbortWithoutRating: boolean;
  canCancelSimulation: boolean;
  rightRailCollapsed: boolean;
  railMenu?: ReactNode;
  allDetached?: boolean;
  phoneRail?: boolean;
  customWidth?: number | null;
  chronicleWidth: ChronicleWidth;
  rightRailToggleDisabled: boolean;
  canOpenDeckGuide: boolean;
  onWorkspace(workspace: ActiveMatchWorkspace): void;
  onToggleUndoPanel(): void;
  onReconnect(): void;
  onToggleMatchDetails(): void;
  onStartNextSeriesGame(): void;
  onLeaveMatch(): void;
  onRequestForfeitMatch(): void;
  onRequestAbortMatch(): void;
  onRequestCancelSimulation(): void;
  onToggleRightRail(): void;
  onOpenDeckGuide(): void;
}) {
  const t = useTranslations("AppShell.topbar");
  const interruptionT = useTranslations("MatchInterruption");
  const [partieOpen, setPartieOpen] = useState(false);
  const undoLabel = pendingUndo?.needsResponse
    ? t("answerUndo")
    : t("requestUndo");
  const matchDetailsLabel = matchDetailsOpen
    ? t("hideMatchStatus")
    : t("showMatchStatus");
  const railT = useTranslations("MatchRail");
  const rightRailLabel = allDetached
    ? railT("dockAll")
    : phoneRail
      ? t(rightRailCollapsed ? "showRightRail" : "hideRightRail")
      : t("cycleChronicle", {
          current:
            customWidth && !rightRailCollapsed
              ? customWidth + " px"
              : t(`chronicleWidths.${chronicleWidth}`),
          next: t(`chronicleWidths.${nextChronicleWidth(chronicleWidth)}`),
        });

  const [noticeTarget, setNoticeTarget] = useState<HTMLDivElement | null>(null);
  const header = (
    <header
      id="match-topbar"
      className="topbar"
      hidden={hidden}
      ref={topbarRef}
    >
      <div className="topbarStatusGroup">
        <AppBrand
          appName={appName}
          iconSrc={appIconSrc}
          wordmarkSrc={appWordmarkSrc}
        />
        <div className="topbarMeta">
          <AppRuntimeStatus
            statusLabel={appStatusLabel}
            privateInternetBeta={privateInternetBeta}
            releaseChannel={releaseChannel}
          />
        </div>
      </div>
      {practiceStatus}
      <ActiveMatchWorkspaceNav
        workspace={workspace}
        accountActive={accountActive}
        onWorkspace={onWorkspace}
      />
      {activeMatchIsGame ? (
        <div className="toolbar">
          <button
            className={`button iconOnly topbarUndoToggle ${undoPanelOpen ? "active" : ""} ${pendingUndo ? "attention" : ""}`}
            onClick={onToggleUndoPanel}
            title={undoLabel}
            aria-label={undoLabel}
            aria-expanded={undoPanelOpen}
            aria-controls="undo-strip"
            type="button"
          >
            <RotateCcw size={16} />
          </button>
          {canOpenDeckGuide ? (
            <button
              className="button iconOnly"
              onClick={onOpenDeckGuide}
              title={t("openDeckGuide")}
              aria-label={t("openDeckGuide")}
              type="button"
            >
              <BookOpen size={16} />
            </button>
          ) : null}
          {connection !== "online" ? (
            <button
              className="button"
              onClick={onReconnect}
              data-manual-reconnect
              disabled={!canReconnect}
              title={t("reconnect")}
              type="button"
            >
              <Cable size={16} />
              {t("reconnect")}
            </button>
          ) : null}
          <button
            className={`button iconOnly matchDetailsToggle ${matchDetailsOpen ? "active" : ""}`}
            onClick={onToggleMatchDetails}
            title={matchDetailsLabel}
            aria-label={matchDetailsLabel}
            aria-expanded={matchDetailsOpen}
            aria-controls="match-details-strip"
            type="button"
          >
            {matchDetailsOpen ? (
              <ChevronUp size={16} />
            ) : (
              <ChevronDown size={16} />
            )}
          </button>
          {canStartNextSeriesGame ? (
            <button
              className="button primary"
              onClick={onStartNextSeriesGame}
              disabled={seriesTransitioning}
              title={t("continueSeriesTitle")}
              type="button"
            >
              <Play size={16} />
              {seriesTransitioning ? t("creating") : t("continueSeries")}
            </button>
          ) : null}
          {canReturnToStart ? (
            <button
              className={canStartNextSeriesGame ? "button" : "button primary"}
              onClick={onLeaveMatch}
              title={t("backToStart")}
              disabled={seriesTransitioning}
              type="button"
            >
              <Play size={16} />
              {t("startScreen")}
            </button>
          ) : null}
          {canAbortWithoutRating ? (
            <button
              className="button dangerButton"
              onClick={onRequestAbortMatch}
              title={t("abortMatchTitle")}
              type="button"
            >
              <Square size={15} />
              {t("abortMatch")}
            </button>
          ) : null}
          {canForfeit && onRequestPause ? (
            <div className="matchPartieMenu">
              <button
                type="button"
                className="button"
                aria-expanded={partieOpen}
                onClick={() => setPartieOpen(!partieOpen)}
              >
                {interruptionT("partie")}{" "}
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {partieOpen && (
                <div className="matchPartieOptions">
                  <button
                    type="button"
                    className="button"
                    disabled={!canRequestPause}
                    onClick={() => {
                      setPartieOpen(false);
                      onRequestPause();
                    }}
                  >
                    {interruptionT(
                      soloPause ? "saveConscious" : "requestPause",
                    )}
                  </button>
                  <button
                    type="button"
                    className="button dangerButton"
                    onClick={() => {
                      setPartieOpen(false);
                      onRequestForfeitMatch();
                    }}
                  >
                    <Flag size={16} /> {t("forfeit")}
                  </button>
                </div>
              )}
            </div>
          ) : canForfeit ? (
            <button
              className="button dangerButton"
              onClick={onRequestForfeitMatch}
              title={t("forfeitTitle")}
              type="button"
            >
              <Flag size={16} />
              {t("forfeit")}
            </button>
          ) : null}
          {canCancelSimulation ? (
            <button
              className="button dangerButton"
              onClick={onRequestCancelSimulation}
              title={t("cancelSimulationTitle")}
              type="button"
            >
              <Square size={15} />
              {t("cancelSimulation")}
            </button>
          ) : null}
        </div>
      ) : null}
      <ServerOverview
        beta={privateInternetBeta}
        betaSummary={overviewSummary}
        matchId={activeMatchIsGame ? matchId : undefined}
        csrf={
          reportOptions.publicReporting === false
            ? undefined
            : reportOptions.csrf
        }
        seatBlocked={seatBlocked}
        noticeTarget={hidden ? noticeTarget : null}
      />
      <ConnectionStatus
        text={statusText}
        state={badgeState ?? connection}
        reportOptions={{ ...reportOptions, area: workspace }}
      />
      {activeMatchIsGame ? (
        <div className="toolbar matchRailControls">
          {railMenu}
          <button
            className={`button iconOnly rightRailHeaderToggle ${rightRailCollapsed ? "is-hidden" : "is-visible"}`}
            onClick={onToggleRightRail}
            disabled={rightRailToggleDisabled}
            title={rightRailLabel}
            aria-label={rightRailLabel}
            aria-expanded={!rightRailCollapsed}
            type="button"
          >
            {rightRailCollapsed ? (
              <PanelRightOpen size={16} />
            ) : (
              <PanelRightClose size={16} />
            )}
          </button>
        </div>
      ) : null}
      {!hidden && accessPanel}
    </header>
  );
  return (
    <>
      {hidden && accessPanel}
      {hidden && <div className="matchServerNotice" ref={setNoticeTarget} />}
      {header}
    </>
  );
}
