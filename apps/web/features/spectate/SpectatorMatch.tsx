"use client";

import type { Side } from "@netgrid/shared";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";

import type { ReturnTypeOfUseAccountSession } from "../account/account-types";
import { ActiveMatchChrome } from "../app-shell/ActiveMatchChrome";
import { useObservedElementHeight } from "../app-shell/useObservedElementHeight";
import { useShellBackgrounds } from "../app-shell/useShellBackgrounds";
import { usePersistentCardScaleSettings } from "../cards/usePersistentCardScaleSettings";
import { catalogCardPresentationsFor } from "../catalog/catalog-card-presentations";
import { useCatalogDetails } from "../catalog/useCatalogDetails";
import { useCatalogPresentationIndex } from "../catalog/useCatalogListResource";
import { publicChronicleCardDefinitionIds } from "../chronicle/chronicle-public-card-ids";
import { useChronicleWidthPreference } from "../chronicle/useChronicleWidthPreference";
import { usePhoneBoard } from "../game-board/BoardLayout";
import { RailMenu } from "../match-rail/MatchPanels";
import { useMatchWindows } from "../match-rail/useMatchWindows";
import { ReplayBoardProviders } from "../replay/ReplayBoardProviders";
import { useReplayBoardSettings } from "../replay/useReplayBoardSettings";
import { PreferenceStorageNotice } from "../settings/PreferenceStorageNotice";
import { useProfileIssues } from "../settings/ProfilePreferences";
import { useGameplayPreferences } from "../settings/useGameplayPreferences";
import { useShellPreferences } from "../settings/useShellPreferences";
import { SpectatorTable } from "./SpectatorTable";
import { computerParticipantName } from "../games/public-games-model";
import { useSpectatorMatch } from "./useSpectatorMatch";

const SIDES = ["runner", "corp"] as const satisfies readonly Side[];

export function SpectatorMatch({
  accountSession,
  accessPanel,
}: {
  accountSession: ReturnTypeOfUseAccountSession;
  accessPanel?: ReactNode;
}) {
  const t = useTranslations("Spectate");
  const replayT = useTranslations("Replay");
  const boardT = useTranslations("Board.page");
  const catalogT = useTranslations("Catalog");
  const profileIssues = useProfileIssues();
  const phone = usePhoneBoard();
  const { elementRef: topbarRef, heightPx: topbarHeightPx } =
    useObservedElementHeight<HTMLElement>("spectator");
  const [matchId, setMatchId] = useState<string | null>();
  const [perspective, setPerspective] = useState<Side>("runner");
  const { settings, loaded, issue } = useReplayBoardSettings();
  const gameplay = useGameplayPreferences();
  const shell = useShellPreferences();
  const cardScale = usePersistentCardScaleSettings();
  const chronicleWidth = useChronicleWidthPreference(accountSession);
  const {
    status,
    view: match,
    replayAvailable,
  } = useSpectatorMatch(matchId ?? null);
  const rail = useMatchWindows(
    match ? JSON.stringify([match.matchId, perspective]) : null,
    false,
    settings.colorScheme,
    shell.railLayout,
    shell.saveRailLayout,
    () => {
      if (chronicleWidth.width === "off") chronicleWidth.reset();
    },
  );

  useEffect(() => {
    setMatchId(new URLSearchParams(window.location.search).get("matchId"));
  }, []);

  const publicEvents = match?.publicEvents;
  const detailCardIds = useMemo(
    () => (publicEvents ?? []).flatMap(publicChronicleCardDefinitionIds),
    [publicEvents],
  );
  const { cardDetailsById, failedDetailIds, requestCardDetail } =
    useCatalogDetails(detailCardIds);
  const cardDetailRequests = useMemo(
    () => ({ failedDetailIds, requestCardDetail }),
    [failedDetailIds, requestCardDetail],
  );
  const presentationIndex = useCatalogPresentationIndex();
  const cardPresentationsById = useMemo(
    () =>
      presentationIndex?.status === "ready"
        ? catalogCardPresentationsFor(presentationIndex.data.cards)
        : {},
    [presentationIndex],
  );

  const settingsReady = loaded && gameplay.gameplaySettingsLoaded;
  const backgroundStyle = useShellBackgrounds({
    world: false,
    board: settings.cyberspaceBackgroundEnabled ? settings.colorScheme : null,
    settingsReady,
  });
  const playerBars = phone
    ? gameplay.resourceStripMode !== "off"
    : gameplay.handInfo;
  const floatingActions = !phone && gameplay.actionPanelMode === "floating";
  const inlineRun = phone || (gameplay.preferColumns && !floatingActions);
  const resourceStripVisible =
    !playerBars && gameplay.resourceStripMode === "on";
  const className = [
    "app",
    "activeMatch",
    settings.topbarStickyEnabled ? "" : "topbarStickyDisabled",
    floatingActions ? "actionPanelFloatingMode" : "",
    `resourceStrip-${gameplay.resourceStripMode}`,
    resourceStripVisible ? "resourceStripVisible" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const notice =
    matchId === null
      ? t("noMatch")
      : status === "unavailable"
        ? t("unavailable")
        : status === "matchInterrupted"
          ? t("matchInterrupted")
          : status === "interrupted"
            ? t("connectionLost")
            : status === "ended"
              ? t("ended")
              : null;

  const topbar = (
    <header className="topbar replayTopbar spectatorTopbar" ref={topbarRef}>
      <div className="replayTopbarIdentity">
        <button
          type="button"
          className="button replayBackButton"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else window.location.assign("/");
          }}
        >
          {replayT("backToGames")}
        </button>
        {match ? (
          <strong>
            {match.aiSides.includes("runner")
              ? computerParticipantName("runner", boardT("runnerAi"), match.participantNames.runner)
              : match.participantNames.runner ?? replayT("side.runner")} vs{" "}
            {match.aiSides.includes("corp")
              ? computerParticipantName("corp", boardT("corpAi"), match.participantNames.corp)
              : match.participantNames.corp ?? replayT("side.corp")}
          </strong>
        ) : null}
        <span className="replayLearningHint" data-testid="spectator-status">
          {status === "live"
            ? `${t("subtitle")} · ${t("live")}`
            : status === "matchInterrupted"
              ? `${t("subtitle")} · ${t("interrupted")}`
              : t("subtitle")}
        </span>
      </div>
      <div className="replayTopbarControls">
        <div
          className="replayPerspectiveSwitch"
          role="group"
          aria-label={replayT("perspective")}
        >
          <span className="replayLearningHint" aria-hidden="true">
            {replayT("perspective")}:
          </span>
          {SIDES.map((side) => (
            <button
              key={side}
              className="button"
              type="button"
              aria-pressed={perspective === side}
              title={
                match
                  ? t(match.openHands ? "openHands" : "closedHands")
                  : undefined
              }
              onClick={() => setPerspective(side)}
              disabled={!match}
            >
              {replayT(`side.${side}`)}
            </button>
          ))}
        </div>
        <RailMenu rail={rail} chat={null} resetWidth={chronicleWidth.reset} />
      </div>
    </header>
  );
  const notices = (
    <>
      {accessPanel}
      {notice ? (
        <div className="matchNotice" role="status">
          <span>{notice}</span>{" "}
          {matchId && status === "ended" && replayAvailable ? (
            <Link href={`/replays?matchId=${encodeURIComponent(matchId)}`}>
              {t("openReplay")}
            </Link>
          ) : null}
        </div>
      ) : null}
      {presentationIndex?.status === "error" ? (
        <div className="matchNotice replayError" role="alert">
          <p>{catalogT("loadFailed")}</p>
          <button
            type="button"
            className="button"
            onClick={presentationIndex.retry}
          >
            {catalogT("retry")}
          </button>
        </div>
      ) : null}
      <PreferenceStorageNotice
        issues={[
          ...profileIssues,
          ...gameplay.storageIssues,
          ...shell.storageIssues,
          ...cardScale.storageIssues,
          ...(issue ? [issue] : []),
        ]}
      />
      {matchId && status === "loading" ? (
        <div className="activeMatchWorkspace">{t("loading")}</div>
      ) : null}
    </>
  );

  return (
    <main
      className={className}
      data-theme={settings.colorScheme}
      style={backgroundStyle}
    >
      {settingsReady && match ? (
        <ReplayBoardProviders
          settings={settings}
          cardScale={cardScale}
          phone={phone}
          playerBars={playerBars}
          cardPresentationsById={cardPresentationsById}
        >
          <SpectatorTable
            match={match}
            perspective={perspective}
            settings={settings}
            gameplay={gameplay}
            playerBars={playerBars}
            inlineRun={inlineRun}
            rail={rail}
            chronicleWidth={chronicleWidth.width}
            topbarHeight={topbarHeightPx}
            topbar={topbar}
            notices={notices}
            cardDetailsById={cardDetailsById}
            cardDetailRequests={cardDetailRequests}
            cardPresentationsById={cardPresentationsById}
            cardPresentationStatus={presentationIndex?.status ?? "loading"}
          />
        </ReplayBoardProviders>
      ) : (
        <>
          <ActiveMatchChrome topbarHeight={topbarHeightPx}>
            {topbar}
          </ActiveMatchChrome>
          {notices}
        </>
      )}
    </main>
  );
}
