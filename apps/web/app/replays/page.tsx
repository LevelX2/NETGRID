"use client";

import {
  isCardDefinitionId,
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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";

import {
  CardImagePreferenceContext,
  CardScaleSettingsContext,
  CardTooltipSettingsContext,
} from "../../features/cards/card-display-settings";
import { useAccountSession } from "../../features/account/useAccountSession";
import {
  useProfileIssues,
  ProfilePreferences,
  useProfileStorage,
} from "../../features/settings/ProfilePreferences";
import { profileGroup } from "../../features/settings/profile-storage";
import { usePersistentCardScaleSettings } from "../../features/cards/usePersistentCardScaleSettings";
import { PreferenceStorageNotice } from "../../features/settings/PreferenceStorageNotice";
import type { PreferenceStorageFailure } from "../../features/settings/preference-storage";
import { ActiveMatchResourceStrip } from "../../features/game-board/ResourceStrip";
import { useShellBackgrounds } from "../../features/app-shell/useShellBackgrounds";
import { ActiveMatchChrome } from "../../features/app-shell/ActiveMatchChrome";
import { useObservedElementHeight } from "../../features/app-shell/useObservedElementHeight";
import {
  BoardLayoutContext,
  usePhoneBoard,
} from "../../features/game-board/BoardLayout";
import { ReplayBoard } from "../../features/replay/ReplayBoard";
import {
  DEFAULT_REPLAY_BOARD_SETTINGS,
  loadReplayBoardSettings,
} from "../../features/replay/replay-board-settings";
import {
  clampReplayFrame,
  nextReplayFrame,
  playbackDelayMs,
  publicEventsThroughReplayFrame,
} from "../../features/replay/replay-player-model";
import { readLocalStorage } from "../../lib/local-storage";
import { useCatalogDetails } from "../../features/catalog/useCatalogDetails";
import { useCatalogPresentationIndex } from "../../features/catalog/useCatalogListResource";
import { publicChronicleCardDefinitionIds } from "../../features/chronicle/chronicle-public-card-ids";
import {
  CatalogCardPresentationsProvider,
  catalogCardPresentationsFor,
} from "../../features/catalog/catalog-card-presentations";

import { configuredServerHttp } from "../../lib/server-endpoint";
import { actionSlotCapacityForTurn } from "../action-board-ui";

type ReplayIndexEntry = {
  replayId: string;
  matchId: string;
  status: string;
  matchMode: string;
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
      <ReplayContent />
    </ProfilePreferences>
  );
}
function ReplayContent() {
  const profileIssues = useProfileIssues();
  const profile = useProfileStorage();
  const phone = usePhoneBoard();
  const runFortRef = useRef<HTMLElement>(null);
  const t = useTranslations("Replay");
  const catalogT = useTranslations("Catalog");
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
  const [boardSettings, setBoardSettings] = useState(
    DEFAULT_REPLAY_BOARD_SETTINGS,
  );
  const cardScaleSettings = usePersistentCardScaleSettings();
  const [boardSettingsLoaded, setBoardSettingsLoaded] = useState(false);
  const [boardSettingsIssue, setBoardSettingsIssue] =
    useState<PreferenceStorageFailure | null>(null);
  const reloadBoardSettings = useCallback(() => {
    if (profile === null) {
      setBoardSettingsLoaded(false);
      return false;
    }
    let failedKey = "";
    try {
      const settings = loadReplayBoardSettings((key) => {
        failedKey = key;
        if (!profile) return readLocalStorage(key);
        const group = profileGroup(key);
        if (!group) throw new Error("unknown_replay_preference");
        return profile.values[group] ?? null;
      });
      setBoardSettings(settings);
      setBoardSettingsLoaded(true);
      setBoardSettingsIssue(null);
      return true;
    } catch (error) {
      setBoardSettingsLoaded(false);
      setBoardSettingsIssue({
        key: failedKey,
        operation: "read",
        name: error instanceof Error ? error.name : "StorageError",
      });
      return false;
    }
  }, [profile]);

  useEffect(() => {
    reloadBoardSettings();
  }, [reloadBoardSettings]);

  useEffect(() => {
    document.documentElement.dataset.theme = boardSettings.colorScheme;
  }, [boardSettings.colorScheme]);

  useEffect(() => {
    const requestedMatchId = new URLSearchParams(window.location.search).get(
      "matchId",
    );
    if (requestedMatchId) setSelectedMatchId(requestedMatchId);
    else setError(t("noReplaySelected"));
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
        const response = await fetch(
          `${configuredServerHttp()}/api/replays/${encodeURIComponent(selectedMatchId)}?perspective=local_analysis`,
          { cache: "no-store" },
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
  const replayView = currentFrame?.playerViews[perspective];
  const replayActionCapacities = useMemo(() => {
    if (!replayView) return null;
    return {
      runner: actionSlotCapacityForTurn(
        "runner",
        replayView.side === "runner"
          ? replayView.own.clicks
          : replayView.opponent.clicks,
        currentPublicEvents,
      ),
      corp: actionSlotCapacityForTurn(
        "corp",
        replayView.side === "corp"
          ? replayView.own.clicks
          : replayView.opponent.clicks,
        currentPublicEvents,
      ),
    };
  }, [replayView, currentPublicEvents]);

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
  const resourceStripVisible = boardSettings.resourceStripMode === "on";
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
    boardSettings.topbarStickyEnabled ? "" : "topbarStickyDisabled",
    `resourceStrip-${boardSettings.resourceStripMode}`,
    resourceStripVisible ? "resourceStripVisible" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main
      className={replayClassName}
      data-theme={boardSettings.colorScheme}
      style={backgroundStyle}
    >
      <ActiveMatchChrome topbarHeight={topbarHeightPx}>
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
                {participantLabel(
                  replay.metadata,
                  t("side.runner"),
                  t("side.corp"),
                )}
              </strong>
            ) : null}
          </div>

          <div className="replayTopbarControls" aria-label={t("controls")}>
            <div
              className="replayPerspectiveSwitch"
              aria-label={t("perspective")}
            >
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
          </div>
        </header>
        {replayView && replayActionCapacities ? (
          <ActiveMatchResourceStrip
            view={replayView}
            agendaPointsToWin={replayView.agendaPointsToWin}
            actionCapacities={replayActionCapacities}
            ariaHidden={!resourceStripVisible}
          />
        ) : null}
      </ActiveMatchChrome>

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
              <option value={0.5}>0,5×</option>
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
          ...cardScaleSettings.storageIssues,
          ...(boardSettingsIssue
            ? [{ ...boardSettingsIssue, retry: reloadBoardSettings }]
            : []),
        ]}
      />
      {loading && !currentFrame ? (
        <div className="activeMatchWorkspace">{t("loading")}</div>
      ) : null}

      {boardSettingsLoaded && currentFrame && replayActionCapacities ? (
        <CardScaleSettingsContext.Provider
          value={{
            tooltipPercent: cardScaleSettings.cardTooltipScalePercent,
            minimums: cardScaleSettings.minimums,
            handPercent: cardScaleSettings.cardHandScalePercent,
            archivePercent: cardScaleSettings.cardArchiveScalePercent,
            zonePercent: cardScaleSettings.cardZoneScalePercent,
            boardPercent: cardScaleSettings.cardBoardScalePercent,
            rigPercent: cardScaleSettings.cardRigScalePercent,
            specialZonePercent: cardScaleSettings.cardSpecialZoneScalePercent,
          }}
        >
          <CardImagePreferenceContext.Provider
            value={{
              cardLanguage: boardSettings.cardLanguage,
              cardImageSourcePreference:
                boardSettings.cardImageSourcePreference,
              showSetBadges: boardSettings.showSetBadges,
            }}
          >
            <CardTooltipSettingsContext.Provider
              value={{
                hoverOpenDelayMs: boardSettings.cardTooltipHoverDelayMs,
                mode: boardSettings.cardTooltipMode,
                language: boardSettings.cardTooltipLanguage,
              }}
            >
              <CatalogCardPresentationsProvider value={cardPresentationsById}>
                <BoardLayoutContext.Provider
                  value={{
                    runFortRef,
                    phone,
                    columns: phone || boardSettings.fortColumns,
                    preferColumns: boardSettings.fortColumns,
                    iceOverlap: boardSettings.iceOverlap,
                    handInfo: false,
                  }}
                >
                  <ReplayBoard
                    frame={currentFrame}
                    perspective={perspective}
                    displayNames={replay?.metadata.participantNames ?? {}}
                    publicEvents={currentPublicEvents}
                    actionCapacities={replayActionCapacities}
                    showResourceStats={!resourceStripVisible}
                    cardPresentationsById={cardPresentationsById}
                    cardPresentationStatus={
                      presentationIndex?.status ?? "loading"
                    }
                    cardDetailsById={cardDetailsById}
                    cardDetailRequests={cardDetailRequests}
                    cardDisplayMode={boardSettings.cardDisplayMode}
                    chronicleDetailMode={boardSettings.chronicleDetailMode}
                  />
                </BoardLayoutContext.Provider>
              </CatalogCardPresentationsProvider>
            </CardTooltipSettingsContext.Provider>
          </CardImagePreferenceContext.Provider>
        </CardScaleSettingsContext.Provider>
      ) : null}
    </main>
  );
}

function participantLabel(
  entry: ReplayIndexEntry,
  runnerFallback: string,
  corpFallback: string,
): string {
  return `${entry.participantNames.runner ?? runnerFallback} vs ${entry.participantNames.corp ?? corpFallback}`;
}
