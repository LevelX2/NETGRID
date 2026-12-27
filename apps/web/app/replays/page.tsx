"use client";

import {
  type ApiMatchMode,
  type ApiReplayAnalysisFrame,
  type MatchEventId,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { takeReplaySeat } from "../../features/replay/replay-seat";
import { useEffect, useMemo, useState, useRef } from "react";
import { useFormatter, useTranslations } from "use-intl/react";

import { useAccountSession } from "../../features/account/useAccountSession";
import {
  useProfileIssues,
  ProfilePreferences,
} from "../../features/settings/ProfilePreferences";
import { usePersistentCardScaleSettings } from "../../features/cards/usePersistentCardScaleSettings";
import { PreferenceStorageNotice } from "../../features/settings/PreferenceStorageNotice";
import { useChronicleWidthPreference } from "../../features/chronicle/useChronicleWidthPreference";
import { useGameplayPreferences } from "../../features/settings/useGameplayPreferences";
import { useShellPreferences } from "../../features/settings/useShellPreferences";
import { RailMenu } from "../../features/match-rail/MatchPanels";
import { useMatchWindows } from "../../features/match-rail/useMatchWindows";
import { useShellBackgrounds } from "../../features/app-shell/useShellBackgrounds";
import { ActiveMatchChrome } from "../../features/app-shell/ActiveMatchChrome";
import { useObservedElementHeight } from "../../features/app-shell/useObservedElementHeight";
import { usePhoneBoard } from "../../features/game-board/BoardLayout";
import { aiParticipantNames } from "../../features/games/public-games-model";
import { ReplayBoard } from "../../features/replay/ReplayBoard";
import { ReplayBoardProviders } from "../../features/replay/ReplayBoardProviders";
import { useReplayBoardSettings } from "../../features/replay/useReplayBoardSettings";
import {
  clampReplayFrame,
  nextReplayFrame,
  playbackDelayMs,
  publicEventsThroughReplayFrame,
} from "../../features/replay/replay-player-model";
import { useCatalogDetails } from "../../features/catalog/useCatalogDetails";
import { useCatalogPresentationIndex } from "../../features/catalog/useCatalogListResource";
import { publicChronicleCardDefinitionIds } from "../../features/chronicle/chronicle-public-card-ids";
import { catalogCardPresentationsFor } from "../../features/catalog/catalog-card-presentations";

import { configuredServerHttp } from "../../lib/server-endpoint";

type ReplayIndexEntry = {
  replayId: string;
  matchId: string;
  status: string;
  matchMode: ApiMatchMode;
  matchFormat: string;
  createdAt: string;
  updatedAt: string;
  winner?: string;
  finalStateHash: string;
  replayOk?: boolean;
  participantNames: { runner?: string; corp?: string };
};

type ReplayTimelineStep = {
  eventId: MatchEventId;
  index: number;
  side?: Side;
  label: string;
  timingPoint: string;
  stateVersionBefore: number;
  stateVersionAfter: number;
  hiddenInfoBarrier: boolean;
  eventFamily: string;
  learningHint: string;
};

type ReplayView = {
  openHands: boolean;
  replayId: string;
  matchId: string;
  perspective: Side | "local_analysis";
  metadata: ReplayIndexEntry;
  publicEvents: PublicGameEvent[];
  timeline: ReplayTimelineStep[];
  frames: ApiReplayAnalysisFrame[];
  replayErrors: string[];
};

export default function ReplayPage() {
  const session = useAccountSession();
  return (
    <ProfilePreferences session={session}>
      <ReplayContent session={session} />
    </ProfilePreferences>
  );
}
function ReplayContent({
  session,
}: {
  session: ReturnType<typeof useAccountSession>;
}) {
  const profileIssues = useProfileIssues();
  const phone = usePhoneBoard();
  const t = useTranslations("Replay");
  const boardT = useTranslations("Board.page");
  const format = useFormatter();
  const catalogT = useTranslations("Catalog");
  const replaySeat = useRef<ReturnType<typeof takeReplaySeat>>(undefined);
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const { elementRef: topbarRef, heightPx: topbarHeightPx } =
    useObservedElementHeight<HTMLElement>(selectedMatchId);
  const [perspective, setPerspective] = useState<Side>("runner");
  const [replay, setReplay] = useState<ReplayView>();
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const presentationIndex = useCatalogPresentationIndex();
  const cardPresentationsById = useMemo(
    () =>
      presentationIndex?.status === "ready"
        ? catalogCardPresentationsFor(presentationIndex.data.cards)
        : {},
    [presentationIndex],
  );
  const publicEvents = replay?.publicEvents;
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
  const {
    settings: boardSettings,
    loaded: boardSettingsLoaded,
    issue: boardSettingsIssue,
  } = useReplayBoardSettings();
  const cardScaleSettings = usePersistentCardScaleSettings();

  useEffect(() => {
    const requestedMatchId = new URLSearchParams(window.location.search).get(
      "matchId",
    );
    if (requestedMatchId) {
      if (replaySeat.current?.matchId !== requestedMatchId)
        replaySeat.current = takeReplaySeat(requestedMatchId);
      setSelectedMatchId(requestedMatchId);
    } else setError(t("noReplaySelected"));
  }, [t]);

  useEffect(() => {
    let closed = false;
    if (!selectedMatchId) {
      setReplay(undefined);
      return;
    }
    const loadReplay = async () => {
      setLoading(true);
      setError("");
      try {
        const seat = replaySeat.current;
        const params = new URLSearchParams({ perspective: "local_analysis" });
        if (seat) params.set("side", seat.side);
        const response = await fetch(
          `${configuredServerHttp()}/api/replays/${encodeURIComponent(selectedMatchId)}?${params}`,
          {
            cache: "no-store",
            credentials: "include",
            ...(seat && {
              headers: { Authorization: `Bearer ${seat.sessionToken}` },
            }),
          },
        );
        const payload = (await response.json()) as
          | ReplayView
          | { error?: { code?: string } };
        if (!response.ok) {
          throw new Error("replay_load_failed");
        }
        if (!closed) {
          setReplay(payload as ReplayView);
          setFrameIndex(0);
          setPerspective("runner");
          setPlaying(false);
        }
      } catch {
        if (!closed) {
          setReplay(undefined);
          setError(t("loadFailed"));
        }
      } finally {
        if (!closed) setLoading(false);
      }
    };
    void loadReplay();
    return () => {
      closed = true;
    };
  }, [selectedMatchId, t]);

  const displayNames = replay
    ? {
        ...replay.metadata.participantNames,
        ...aiParticipantNames(replay.metadata.matchMode, {
          runner: boardT("runnerAi"),
          corp: boardT("corpAi"),
        }, replay.metadata.participantNames),
      }
    : {};
  const frames = replay?.frames ?? [];
  const currentFrame = frames[clampReplayFrame(frameIndex, frames.length)];
  const currentPublicEvents = useMemo(
    () =>
      publicEventsThroughReplayFrame(
        replay?.publicEvents ?? [],
        currentFrame?.stateVersion ?? 0,
      ),
    [currentFrame?.stateVersion, replay?.publicEvents],
  );
  const gameplay = useGameplayPreferences();
  const shell = useShellPreferences();
  const chronicleWidth = useChronicleWidthPreference(session);
  const rail = useMatchWindows(
    replay ? JSON.stringify([replay.matchId, perspective]) : null,
    false,
    boardSettings.colorScheme,
    shell.railLayout,
    shell.saveRailLayout,
    () => {
      if (chronicleWidth.width === "off") chronicleWidth.reset();
    },
  );
  const playerBars = phone
    ? gameplay.resourceStripMode !== "off"
    : gameplay.handInfo;
  const floatingActions = !phone && gameplay.actionPanelMode === "floating";
  const inlineRun = phone || (gameplay.preferColumns && !floatingActions);

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    const timer = window.setInterval(() => {
      setFrameIndex((current) => nextReplayFrame(current, frames.length));
    }, playbackDelayMs(speed));
    return () => window.clearInterval(timer);
  }, [playing, speed, frames.length]);

  useEffect(() => {
    if (playing && frameIndex >= frames.length - 1) setPlaying(false);
  }, [playing, frameIndex, frames.length]);

  const seek = (next: number) => {
    setPlaying(false);
    setFrameIndex(clampReplayFrame(next, frames.length));
  };
  const togglePlayback = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (frameIndex >= frames.length - 1) setFrameIndex(0);
    setPlaying(true);
  };
  const resourceStripVisible =
    !playerBars && gameplay.resourceStripMode === "on";
  const backgroundStyle = useShellBackgrounds({
    world: false,
    board: boardSettings.cyberspaceBackgroundEnabled
      ? boardSettings.colorScheme
      : null,
    settingsReady: boardSettingsLoaded,
  });
  const replayClassName = [
    "app",
    "activeMatch",
    "replayApp",
    floatingActions ? "actionPanelFloatingMode" : "",
    boardSettings.topbarStickyEnabled && !phone ? "" : "topbarStickyDisabled",
    `resourceStrip-${gameplay.resourceStripMode}`,
    resourceStripVisible ? "resourceStripVisible" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const topbar = (
    <header className="topbar replayTopbar" ref={topbarRef}>
      <div className="replayTopbarIdentity">
        <button
          type="button"
          className="button replayBackButton"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else window.location.assign("/");
          }}
        >
          {t("backToGames")}
        </button>
        {replay ? (
          <strong>
            {participantLabel(displayNames, t("side.runner"), t("side.corp"))}
          </strong>
        ) : null}
      </div>

      <div className="replayTopbarControls" aria-label={t("controls")}>
        <div className="replayPerspectiveSwitch" aria-label={t("perspective")}>
          <button
            className="button"
            type="button"
            aria-pressed={perspective === "runner"}
            onClick={() => setPerspective("runner")}
            disabled={!currentFrame}
          >
            {t("side.runner")}
          </button>
          <button
            className="button"
            type="button"
            aria-pressed={perspective === "corp"}
            onClick={() => setPerspective("corp")}
            disabled={!currentFrame}
          >
            {t("side.corp")}
          </button>
        </div>
        <button
          className="button iconOnly"
          type="button"
          onClick={() => seek(0)}
          disabled={frameIndex === 0}
          aria-label={t("toStart")}
          title={t("toStart")}
        >
          <RotateCcw size={16} />
        </button>
        <button
          className="button"
          type="button"
          onClick={() => seek(frameIndex - 1)}
          disabled={frameIndex === 0}
        >
          <ChevronLeft size={16} /> {t("previous")}
        </button>
        <button
          className="button replayPlayButton"
          type="button"
          onClick={togglePlayback}
          disabled={!currentFrame}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
          {playing ? t("pause") : t("play")}
        </button>
        <button
          className="button"
          type="button"
          onClick={() => seek(frameIndex + 1)}
          disabled={frameIndex >= frames.length - 1}
        >
          {t("next")} <ChevronRight size={16} />
        </button>
        <strong className="replayStepCount">
          {frames.length > 0 ? frameIndex + 1 : 0} / {frames.length}
        </strong>
        {currentFrame && (
          <RailMenu rail={rail} chat={null} resetWidth={chronicleWidth.reset} />
        )}
      </div>
    </header>
  );
  const notices = (
    <>
      {currentFrame ? (
        <div className="matchStrip replayTimelineStrip">
          <label className="replayScrubberLabel">
            <span>
              {frameIndex === 0
                ? t("initialState")
                : t("step", { number: frameIndex + 1 })}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={frameIndex}
              onChange={(event) => seek(Number(event.target.value))}
              data-testid="replay-scrubber"
            />
          </label>
          <span className="replayLearningHint">
            {t("stateVersion", { version: currentFrame.stateVersion })}
          </span>
          <label className="replaySpeedLabel">
            {t("speed")}
            <select
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            >
              <option value={0.5}>{format.number(0.5)}×</option>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
            </select>
          </label>
        </div>
      ) : null}

      {error ? (
        <div className="matchNotice replayError" role="alert">
          {error}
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
          ...shell.storageIssues,
          ...gameplay.storageIssues,
          ...cardScaleSettings.storageIssues,
          ...(boardSettingsIssue ? [boardSettingsIssue] : []),
        ]}
      />
      {loading && !currentFrame ? (
        <div className="activeMatchWorkspace">{t("loading")}</div>
      ) : null}
    </>
  );
  return (
    <main
      className={replayClassName}
      data-theme={boardSettings.colorScheme}
      style={backgroundStyle}
    >
      {boardSettingsLoaded &&
      gameplay.gameplaySettingsLoaded &&
      currentFrame &&
      replay ? (
        <ReplayBoardProviders
          settings={boardSettings}
          cardScale={cardScaleSettings}
          phone={phone}
          playerBars={playerBars}
          cardPresentationsById={cardPresentationsById}
        >
          <ReplayBoard
            frame={currentFrame}
            openHands={replay.openHands}
            perspective={perspective}
            displayNames={displayNames}
            publicEvents={currentPublicEvents}
            matchId={replay.matchId}
            mode={replay.metadata.matchMode}
            settings={boardSettings}
            gameplay={gameplay}
            rail={rail}
            chronicleWidth={chronicleWidth.width}
            playerBars={playerBars}
            inlineRun={inlineRun}
            topbarHeight={topbarHeightPx}
            topbar={topbar}
            notices={notices}
            cardPresentationsById={cardPresentationsById}
            cardPresentationStatus={presentationIndex?.status ?? "loading"}
            cardDetailsById={cardDetailsById}
            cardDetailRequests={cardDetailRequests}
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

function participantLabel(
  names: ReplayIndexEntry["participantNames"],
  runnerFallback: string,
  corpFallback: string,
): string {
  return `${names.runner ?? runnerFallback} vs ${names.corp ?? corpFallback}`;
}
