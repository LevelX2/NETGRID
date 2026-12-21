"use client";

import {
  Cable,
  Brain,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Flag,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Square,
  RotateCcw,
  X,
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
import { ServerOverview } from "./ServerOverview";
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
  seatBlocked,
  accessPanel,
  appIconSrc,
  appWordmarkSrc,
  badgeState,
  statusText,
  connection,
  workspace,
  activeMatchIsGame,
  undoPanelOpen,
  pendingUndo,
  canReconnect,
  matchDetailsOpen,
  canStartNextSeriesGame,
  seriesTransitioning,
  canReturnToStart,
  canForfeit,
  canCancelSimulation,
  rightRailCollapsed,
  railMenu,
  allDetached,
  phoneRail,
  customWidth,
  chronicleWidth,
  rightRailToggleDisabled,
  canRequestHumanAiAdvice,
  canOpenDeckGuide,
  humanAiAdvice,
  humanAiAdviceError,
  humanAiAdviceLoading,
  onWorkspace,
  onToggleUndoPanel,
  onReconnect,
  onToggleMatchDetails,
  onStartNextSeriesGame,
  onLeaveMatch,
  onRequestForfeitMatch,
  onRequestCancelSimulation,
  onToggleRightRail,
  onRequestHumanAiAdvice,
  onOpenDeckGuide,
  onCloseHumanAiAdvice,
}: {
  practiceStatus?: import("react").ReactNode;
  reportOptions: Omit<ReportOptions, "area">;
  hidden: boolean;
  topbarRef: Ref<HTMLElement>;
  appName: string;
  appStatusLabel: string;
  privateInternetBeta?: boolean;
  seatBlocked?: boolean;
  accessPanel?: ReactNode;
  appIconSrc: string;
  appWordmarkSrc: string;
  badgeState?: ConnectionState | "interrupted";
  statusText: string;
  connection: ConnectionState;
  workspace: ActiveMatchWorkspace;
  activeMatchIsGame: boolean;
  undoPanelOpen: boolean;
  pendingUndo: PendingUndoState;
  canReconnect: boolean;
  matchDetailsOpen: boolean;
  canStartNextSeriesGame: boolean;
  seriesTransitioning: boolean;
  canReturnToStart: boolean;
  canForfeit: boolean;
  canCancelSimulation: boolean;
  rightRailCollapsed: boolean;
  railMenu?: ReactNode;
  allDetached?: boolean;
  phoneRail?: boolean;
  customWidth?: number | null;
  chronicleWidth: ChronicleWidth;
  rightRailToggleDisabled: boolean;
  canRequestHumanAiAdvice: boolean;
  canOpenDeckGuide: boolean;
  humanAiAdvice: string | null;
  humanAiAdviceError: string;
  humanAiAdviceLoading: boolean;
  onWorkspace(workspace: ActiveMatchWorkspace): void;
  onToggleUndoPanel(): void;
  onReconnect(): void;
  onToggleMatchDetails(): void;
  onStartNextSeriesGame(): void;
  onLeaveMatch(): void;
  onRequestForfeitMatch(): void;
  onRequestCancelSimulation(): void;
  onToggleRightRail(): void;
  onRequestHumanAiAdvice(): void;
  onOpenDeckGuide(): void;
  onCloseHumanAiAdvice(): void;
}) {
  const t = useTranslations("AppShell.topbar");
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
          />
        </div>
      </div>
      {practiceStatus}
      <ActiveMatchWorkspaceNav
        workspace={workspace}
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
          <button
            className="button iconOnly"
            onClick={onRequestHumanAiAdvice}
            disabled={!canRequestHumanAiAdvice || humanAiAdviceLoading}
            title={t("askAi")}
            aria-label={t("askAi")}
            type="button"
          >
            <Brain size={16} />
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
          {canForfeit ? (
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
      <ConnectionStatus
        text={statusText}
        state={badgeState ?? connection}
        reportOptions={{ ...reportOptions, area: workspace }}
      />
      {!hidden && accessPanel}
      <ServerOverview
        csrf={
          reportOptions.publicReporting === false
            ? undefined
            : reportOptions.csrf
        }
        seatBlocked={seatBlocked}
        noticeTarget={hidden ? noticeTarget : null}
      />
      {humanAiAdvice || humanAiAdviceError || humanAiAdviceLoading ? (
        <div className="humanAiAdviceOverlay" role="presentation">
          <section
            className="humanAiAdviceDialog"
            role="dialog"
            aria-modal="true"
            aria-label={t("aiAdvice")}
          >
            <div className="humanAiAdviceHeader">
              <strong>{t("aiAdvice")}</strong>
              <button
                className="button iconOnly"
                type="button"
                onClick={onCloseHumanAiAdvice}
                aria-label={t("closeAdvice")}
                title={t("close")}
              >
                <X size={15} />
              </button>
            </div>
            <p>
              {humanAiAdviceLoading
                ? t("aiLoading")
                : humanAiAdviceError || humanAiAdvice}
            </p>
          </section>
        </div>
      ) : null}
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
