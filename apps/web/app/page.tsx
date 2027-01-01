"use client";
import {
  usePracticeTab,
  usePracticeHost,
  WaitingPractice,
} from "../features/match-start/WaitingPractice";
import { isLobbyPin, type ApiAiFailureNotice } from "@netgrid/shared";
import { isCurrentPlay } from "../features/actions/current-play";
import { useAccessContinuation } from "../features/actions/useAccessContinuation";
import { useAccessEvents } from "../features/actions/useAccessEvents";
import { useActionCueEvents } from "../features/actions/useActionCueEvents";
import {
  sendAiAdvance,
  useAiAdvanceFeedback,
  useAiPacing,
} from "../features/actions/useAiPacing";
import { useAutomaticActions } from "../features/actions/useAutomaticActions";
import { usePaymentSupport } from "../features/actions/usePaymentSupport";
import { WorkspaceReloadContext } from "../features/app-shell/DeferredWorkspace";
import shellImages from "../lib/shell-images.json";
import { useShellBackgrounds } from "../features/app-shell/useShellBackgrounds";
import { InformationButton, InformationDialog, type InformationTab, type InformationAccess } from "../features/app-shell/InformationDialog";
import { StartScreen, type EntryTab } from "../features/app-shell/StartScreen";
import {
  BetaPlayerAccess,
  useBetaPlayerAccess,
  type BetaArea,
} from "../features/account/BetaPlayerAccess";
import {
  AudioLab,
  CatalogPanel,
  DeckEditorPanel,
  FloatingAiDecisionDebugOverlay,
  OptionsPanel,
} from "../features/app-shell/deferred-workspaces";
import { deckEditorControls } from "../features/decks/deck-editor-controls";
import { initialDeckLibraryFilters } from "../features/decks/deck-library-filters";
import { deckFingerprint } from "../features/decks/deck-table-model";
import { useDeckFormatReports } from "../features/decks/use-deck-format-reports";
import { usePersonalDeckLibrary } from "../features/decks/usePersonalDeckLibrary";
import { DeckPerformanceContext } from "../features/decks/DeckPerformance";
import { useStandardDeckCatalog } from "../features/decks/useStandardDeckCatalog";
import { BoardField } from "../features/game-board/BoardField";
import { GameScreen } from "../features/game-board/GameScreen";
import { useBoardCardStyles } from "../features/game-board/useBoardCardStyles";
import { useBoardChoices } from "../features/game-board/useBoardChoices";
import { useMatchLists } from "../features/games/useMatchLists";
import { computerParticipantName } from "../features/games/public-games-model";
import { matchEntry } from "../features/match-session/match-entry";
import {
  bindHumanAction,
  humanOfferKey,
} from "../features/match-session/human-action";
import { matchLifecycle } from "../features/match-session/match-lifecycle";
import { applyMatchMessage } from "../features/match-session/match-messages";
import { AiFailureDialog } from "../features/match-session/AiFailureDialog";
import { isCurrentAiFailure, confirmedAiRetry, type AiFailureRetry } from "../features/match-session/ai-failure";
import { matchRecovery } from "../features/match-session/match-recovery";
import type { MatchSessionBinding } from "../features/match-session/match-session-state";
import { matchTransitions } from "../features/match-session/match-transitions";
import { useMatchEntryRequests } from "../features/match-session/useMatchEntryRequests";
import { useMatchPresentation } from "../features/match-session/useMatchPresentation";
import { openSeatReplay } from "../features/replay/replay-seat";
import { usePlayerSession } from "../features/match-session/usePlayerSession";
import { SessionStorageNotice } from "../features/match-session/SessionStorageNotice";
import { sealedStartBlocked } from "../features/match-start/sealed-play-model";
import { loadSealed } from "../features/match-start/sealed-client";
import { resolveWorkspaceSwitch } from "../features/decks/deck-workspace-switch";
import { SealedAccountPreparations } from "../features/match-start/SealedAccountPreparations";
import { SealedStartPanel } from "../features/match-start/SealedStartPanel";
import {
  DeckWorkspaceNavigation,
  DeckSwitchDialog,
} from "../features/decks/DeckWorkspaceNavigation";
import {
  SealedDeckEditor,
  type SealedEditorWorkspaceState,
  type SealedEditorHandle,
} from "../features/decks/SealedDeckEditor";
import type { SealedSessionView } from "@netgrid/decks";
import { MatchSetup } from "../features/match-start/MatchSetup";
import { useMatchSetup } from "../features/match-start/useMatchSetup";
import { useMatchSetupPreferences } from "../features/match-start/useMatchSetupPreferences";
import { PreferenceStorageNotice } from "../features/settings/PreferenceStorageNotice";
import { useActionCuePreferences } from "../features/settings/useActionCuePreferences";
import { useMenuMusic } from "../features/settings/useMenuMusic";
import { useAudioPreferences } from "../features/settings/useAudioPreferences";
import { useCardPreferences } from "../features/settings/useCardPreferences";
import { useActionCardPreview } from "../features/actions/useActionCardPreview";
import { useGameplayPreferences } from "../features/settings/useGameplayPreferences";
import { useShellPreferences } from "../features/settings/useShellPreferences";
import { dismissDamageImpact } from "./action-cues";

import {
  IceCounterRepairSelectionContext,
  useIceCounterRepairSelection,
} from "../features/actions/IceCounterRepairSelection";
import {
  TurnStartOrderPreferencesContext,
  TurnStartOrderStorageError,
  useAutomaticTurnStartOrder,
  useTurnStartOrderPreferences,
} from "../features/actions/TurnStartOrderPreferences";
import { useChronicleWidthPreference } from "../features/chronicle/useChronicleWidthPreference";
import { localizedDeckValidationIssues } from "../i18n/deck-validation";
import { type SelectionId } from "../lib/presented-player-view";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildMatchInformation } from "../features/app-shell/match-information-model";
import { useLocale, useTranslations } from "use-intl/react";
import type { AppLocale } from "../i18n/locale";

import type {
  ApiClientGameMode,
  ApiServerMessage,
  Side,
  VisibleCard,
} from "@netgrid/shared";
import {
  isApiUserErrorCode,
  isMatchOfferId,
  type MatchChoiceSelection,
} from "@netgrid/shared";
import type { ComponentProps, ReactNode } from "react";
import type { LegalAction } from "../lib/presented-player-view";
import { type ChronicleTranslate } from "./chronicle";

import { hqBottomCardChoiceProps } from "../features/actions/hq-bottom-card-choice";
import {
  accessPresentationOwnsActionCue,
  actionCueAfterAiAdvanceRequest,
  observerAccessAutoDismissMs,
} from "./access-presentation";
import {
  shouldKeepAccessRevealOpen,
  type PendingAccessContinuation,
} from "./access-reveal-ui";
import {
  actionContextStillVisible,
  actionMatchesContext,
  activeRunIceInstanceId,
  aiAdvanceRequestMode,
  aiPacingFallbackDelayMs,
  aiPacingForGame,
  baseActionSlotCapacity,
  groupRunnerRigCards,
  attachedSpareParts,
  humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance,
  isHqBottomCardChoice,
  isSingleInstalledCorpExposeChoice,
  runTargetServerIds,
  runWindowActions,
  runnerRigMemorySummary,
  splitLegalActions,
  type ActionContext,
} from "./action-board-ui";
import {
  cueOwnsAction,
  filterActionCues,
  type ActionCuePresentation,
} from "./action-cues";

import { isHumanVsAiMatchMode } from "./match-deck-details";
import {
  boardOverlayVisibility,
  turnDecisionHost,
} from "./match-overlay-presentation";
import { deriveMatchStart } from "./match-start";
import { matchTimerDecisionKey, matchTimerScopeLabel } from "./match-timer-ui";
import { latestSuccessfulRunOutcomePresentation } from "./successful-run-outcome-presentation";

import { isCardActionSurfaceTarget } from "./card-action-menu-ui";
import {
  boardTrashActionProps,
  isTrashChoice,
  resourceTrashOption,
} from "./action-board/trash-targets";
import { actionPresentationText } from "../i18n/action-presentation";

import { actionNeedsRegionReplacementConfirmation } from "./action-payload";
import {
  preparedAiDecisionDebugMatchesState,
  preparedAiDecisionDebugTrace,
  retainPreparedAiDecisionDebugTurnPlanTrace,
} from "./ai-decision-debug-prepared-trace";
import type { AiDecisionDebugTrace } from "./maintenance";
import type { RecentSessionInfo } from "./session-recovery";

import { runtimeRandomId } from "../lib/runtime-id";

import { JoinCardPoolError } from "../features/match-start/join-card-pool";
import { NETGRID_APP_STATUS_LABEL } from "../lib/app-build-info";

import {
  ActiveMatchChrome,
} from "../features/app-shell/ActiveMatchChrome";
import { MatchTopbarToggle } from "../features/app-shell/MatchTopbarToggle";
import {
  MatchInterruptionNotice,
  type PauseAction,
} from "../features/match-session/MatchInterruptionNotice";
import { openSoloSaveDialog } from "../features/match-session/solo-save-dialog";
import { useAccountReadySocket } from "../features/match-session/useAccountReadySocket";
import { ActiveMatchTopbar } from "../features/app-shell/ActiveMatchTopbar";
import { ActiveMatchWorkspaceArea } from "../features/app-shell/ActiveMatchWorkspaceArea";
import {
  type ActiveMatchWorkspace,
  type ConnectionState,
} from "../features/app-shell/AppShell";
import {
  ConfirmationDialog,
  type ConfirmationDialogRequest,
} from "../features/app-shell/ConfirmationDialog";
import { UndoPanel } from "../features/app-shell/UndoPanel";
import { useObservedElementHeight } from "../features/app-shell/useObservedElementHeight";
import {
  ActionCardPreviewContext,
  CardImagePreferenceContext,
  CardScaleSettingsContext,
  CardTooltipSettingsContext,
} from "../features/cards/card-display-settings";
import {
  enrichVisibleCard,
  visibleCardFromCatalogDetail,
  type DisplayVisibleCard,
} from "../features/cards/card-view-model";
import { usePersistentCardScaleSettings } from "../features/cards/usePersistentCardScaleSettings";

import { catalogDeckLibrary } from "../features/catalog/catalog-card-decks";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { useCatalogWorkspace } from "../features/catalog/useCatalogWorkspace";

import { StandardDeckGuideDialog } from "../features/decks/StandardDeckGuideDialog";
import type {
  DeckSnapshot,
  DeckTemplate,
  DeckTemplatesResponse,
  DeckValidationResponse,
  DeckValidationResult,
} from "../features/decks/deck-api-types";
import { catalogCardAllowedForDeckEditor } from "../features/decks/deck-match-filters";
import { type DeckSlotSelection } from "../features/decks/deck-slot-selection";
import {
  type DeckEditorMode,
  type EditableDeck,
} from "../features/decks/deck-table-model";
import { attachStandardDeckGuides } from "../features/decks/standard-deck-guide-ui";
import { editableStandardDeckPreview } from "../features/decks/standard-deck-table-preview";
import {
  aiDeckSlot,
  primaryDeckNeedsAi,
} from "../features/match-start/ai-deck-selection";
import { usesSecondaryDeckSelection } from "../features/match-start/deck-selection-payload";
import {
  matchDeckSlotIsEligible,
  resolveMatchDeckPair,
} from "../features/match-start/resolve-match-deck-pair";

import { userErrorMessageKey } from "../i18n/presentation";
import { audioContext, playActionCueSound } from "../lib/audio";
import {
  fetchPreparedAiDecisionDebug,
  type PreparedAiDecisionDebug,
  type PublicMatchEntry,
} from "../lib/client-api";
import { type OverlayPositionPreference } from "../lib/overlay-position";

import {
  AccessRevealModal,
  ExposeReviewModal,
} from "../features/actions/AccessReviewModals";
import { PlayerWindowControls } from "../features/actions/ActionControls";
import { DamageImpactOverlay } from "../features/actions/DamageImpactOverlay";
import { FloatingActionPanelOverlay, useFloatingActionAnchor } from "../features/actions/FloatingActionPanelOverlay";
import {
  LegalActionsPanel,
  TurnActionSummary,
} from "../features/actions/LegalActionsPanel";
import { OpponentActionOverlay } from "../features/actions/OpponentActionOverlay";
import { OpponentCueTitle } from "../features/actions/OpponentCueTitle";
import { SuccessfulRunOutcomeModal } from "../features/actions/SuccessfulRunOutcomeModal";
import {
  actionCueDisplayDurationMs,
  shouldUseFloatingCue,
} from "../features/actions/cue-display";
import {
  localActionSoundKey,
  localActionSoundKind,
} from "../features/actions/local-action-sounds";
import { runHiddenContextActionHint } from "../features/actions/run-hidden-context-hint";
import {
  ChatUnread,
  MatchPanels,
  RailMenu,
} from "../features/match-rail/MatchPanels";
import { useMatchWindows } from "../features/match-rail/useMatchWindows";
import { ActiveHandCards } from "../features/game-board/ActiveHandCards";
import { BoardViewToggle } from "../features/game-board/BoardViewToggle";
import {
  BoardLayoutContext,
  usePhoneBoard,
} from "../features/game-board/BoardLayout";
import {
  DesktopHand,
  HandContext,
  useDesktopHandEnabled,
} from "../features/game-board/DesktopHand";
import {
  BarClock,
  MatchClockCluster,
  MatchClockProvider,
} from "../features/game-board/MatchClockCluster";
import {
  TurnDecisionHeader,
  type TurnDecisionAudience,
} from "../features/game-board/TurnDecisionHeader";
import { PhoneBoardBar } from "../features/game-board/PhoneBoardBar";
import { RunTimelineOverlay } from "../features/game-board/RunTimelineOverlay";
import { type FieldChoiceCardProps } from "../features/game-board/RunnerBoardStrips";
import { ScoredAgendaActions } from "../features/game-board/ScoredAgendaActions";
import { ScoredAgendaOverlay } from "../features/game-board/ScoredAgendaOverlay";
import {
  OpponentPanel,
  PlayerPanel,
} from "../features/game-board/SideStatusPanels";
import { SpecialZonesStrip } from "../features/game-board/SpecialZonesStrip";
import { PublicGamesPanel } from "../features/games/PublicGamesPanel";
import { ContinueGames } from "../features/games/ContinueGames";
import {
  menuMusicAllowed,
  sessionStatus,
} from "../features/app-shell/session-presentation";
import { RecentGamesPanel } from "../features/recent/RecentGamesPanel";
import { GameOverModal } from "../features/results/GameOverModal";
import { type AiPacingMode } from "../features/settings/settings-model";

import { type AiDecisionDebugOverlayStatus } from "../features/debug/AiDecisionDebugOverlay";
import { AiPacingControls } from "../features/debug/AiPacingControls";
import { effectiveAiTurnPresentation } from "../features/match-session/client-payload-helpers";
import { useMatchNotice } from "../features/match-session/useMatchNotice";
import { NoticeHistory, NoticeSurface } from "../features/app-shell/NoticeHistory";
import type { NoticeEntry } from "../features/match-session/notice-history";
import type { MatchTransportNoticeKey } from "../features/match-session/useMatchTransport";
import { useMatchTransport } from "../features/match-session/useMatchTransport";
import { MatchHostConsole } from "../features/match-start/MatchHostConsole";
import { MatchJoinConsole } from "../features/match-start/MatchJoinConsole";
import { MatchResumePanel } from "../features/match-start/MatchResumePanel";

import { AccountPanel } from "../features/account/AccountPanel";
import { BetaGate } from "../features/account/BetaGate";
import {
  actionSlotSideForView,
  opponentSide,
  updateActionSlotCapacity,
  zoneHighlighted,
} from "../features/game-board/board-view-helpers";

import { standardDeckCatalogBlocksSources, standardDeckCatalogNotice } from "../features/account/standard-deck-catalog-state";
import {
  useProfileIssues,
  ProfilePreferences,
} from "../features/settings/ProfilePreferences";
import { useAccountSession } from "../features/account/useAccountSession";

const APP_NAME = "NETGRID";
const APP_STATUS_LABEL = NETGRID_APP_STATUS_LABEL;
const APP_BRAND_ASSET_VERSION = "2026-05-10-brand-fix-2";
const APP_ICON_SRC = `/brand/netgrid-icon-cyber-v1.png?v=${APP_BRAND_ASSET_VERSION}`;
const APP_WORDMARK_SRC = shellImages.wordmark;
type GameMode = ApiClientGameMode;
type RunOverlayPositionPreference = OverlayPositionPreference;
type LocalMatchClockAnchor = {
  matchId: string;
  matchStartedAtMs: number;
  decisionKey: string;
  decisionStartedAtMs: number;
};
type ServerMessage = ApiServerMessage;

type FocusedCard = {
  card: VisibleCard;
  matchId: string;
  side: Side;
  hiddenSide?: Side;
};

export default function Page() {
  const accountSession = useAccountSession();
  return (
    <ProfilePreferences session={accountSession}>
      <BetaGate
        accountSession={accountSession}
        key={
          accountSession.accessPolicy?.betaAdmissionEnabled
            ? accountSession.session?.sessionId
            : "local"
        }
      >
        {(betaAccess, onArea) => (
          <>
            <link
              rel="preload"
              as="image"
              href={shellImages.world}
              fetchPriority="high"
            />
            <GamePage
              key={accountSession.account?.accountId ?? "guest"}
              accountSession={accountSession}
              betaAccess={betaAccess}
              onArea={onArea}
            />
          </>
        )}
      </BetaGate>
    </ProfilePreferences>
  );
}
function GamePage({
  accountSession,
  betaAccess,
  onArea,
}: {
  accountSession: ReturnType<typeof useAccountSession>;
  betaAccess: ReturnType<typeof useBetaPlayerAccess>;
  onArea: (area: BetaArea) => void;
}) {
  const profileIssues = useProfileIssues();
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const boardT = useTranslations("Board");
  const gameT = useTranslations("Board.page");
  const errorT = useTranslations("Errors");
  const noticeT = useTranslations("Notices");
  const deckIssueT = useTranslations("Decks.issues");
  const sealedT = useTranslations("Sealed");
  const deckValidationT = useTranslations("Decks.validation");

  const chronicleT = useTranslations("Chronicle");
  const catalogT = useTranslations("Catalog");
  const chronicleTranslate = chronicleT as unknown as ChronicleTranslate;
  const localizedUserError = (error: { code: string }) =>
    errorT(
      userErrorMessageKey(
        isApiUserErrorCode(error.code) ? error.code : "server_operation_failed",
      ),
    );
  const [selectedEntryTab, setEntryTab] = useState<EntryTab>();
  const accountId = accountSession.account?.accountId;
  const [deckAcquisition, setDeckAcquisition] = useState<
    "constructed" | "sealed"
  >("constructed");
  const [sealedDirty, setSealedDirty] = useState(false);
  const sealedEditorHandle = useRef<SealedEditorHandle>(null);
  const openAccountFromHash = useRef<() => void>(() => setEntryTab("account"));
  const workspaceScope = accountSession.session?.sessionId ?? accountId;
  const sealedWorkspaceCache = useRef<{
    scope: typeof workspaceScope;
    states: Map<string, SealedEditorWorkspaceState>;
  }>({ scope: workspaceScope, states: new Map() });
  if (sealedWorkspaceCache.current.scope !== workspaceScope)
    sealedWorkspaceCache.current = { scope: workspaceScope, states: new Map() };
  const workspaceBinding = sealedWorkspaceCache.current;
  const [deckSwitch, setDeckSwitch] = useState<{
    binding: typeof workspaceBinding;
    name: string;
    timed: boolean;
    save(): Promise<boolean>;
    discard(): boolean;
    switchTo(): void;
  }>();
  const [deckSwitchBusy, setDeckSwitchBusy] = useState(false);
  const deckSwitchLock = useRef(false);
  const [sealedEditor, setSealedEditor] = useState<{
    accountId: string;
    scope: typeof workspaceScope;
    session: SealedSessionView;
  }>();
  const ownSealedEditor =
    sealedEditor &&
    sealedEditor.accountId === accountId &&
    accountId &&
    sealedEditor.scope === workspaceScope
      ? sealedEditor
      : undefined;
  const sealedEditorIdentity = useRef<string | undefined>(undefined);
  sealedEditorIdentity.current = ownSealedEditor?.session.sessionId;
  useEffect(() => {
    sealedEditorIdentity.current = undefined;
    setSealedEditor(undefined);
    setSealedDirty(false);
    setDeckSwitch(undefined);
  }, [workspaceScope]);
  useEffect(() => {
    if (accountId) {
      setEntryTab((tab) => (tab === "account" ? undefined : tab));
    }
  }, [accountId]);
  useEffect(() => {
    const openInvitation = () => {
      if (/^#(invite|reset)=/.test(window.location.hash))
        openAccountFromHash.current();
    };
    openInvitation();
    window.addEventListener("hashchange", openInvitation);
    return () => window.removeEventListener("hashchange", openInvitation);
  }, []);
  const [activeMatchWorkspace, setActiveMatchWorkspace] =
    useState<ActiveMatchWorkspace>("game");
  const [deckEditorMode, setDeckEditorMode] = useState<DeckEditorMode>("list");
  const [deckLibraryFilters, setDeckLibraryFilters] = useState(
    initialDeckLibraryFilters,
  );
  const {
    session,
    sessionRef,
    sessionState,
    matchSnapshot,
    sessionStorage,
    storageSnapshot,
    payload,
    lobby,
  } = usePlayerSession();
  const {
    colorScheme,
    colorSchemeLoaded,
    setColorScheme,
    cardDisplayMode,
    setCardDisplayMode,
    localAiPacingMode: savedAiPacingMode,
    setLocalAiPacingMode,
    aiPacingSettingsReady,
    railLayout,
    saveRailLayout,
    rememberDisplayName,
    displayNameStorageLoaded,
    storageIssues: shellStorageIssues,
  } = useShellPreferences();
  const practiceId = usePracticeTab();
  const practice = Boolean(practiceId);
  const setup = useMatchSetup({
    practice,
    aiVsAiOpen: betaAccess.aiVsAiOpen,
    accountSession,
    hasActiveSession: Boolean(session),
  });
  const {
    mode,
    recoveryTabSelected,
    setRecoveryTabSelected,
    playMode,
    humanSideSelection,
    setHumanSideSelection,
    humanAiSideSelection,
    setHumanAiSideSelection,
    rulesFormatId,
    setRulesFormatId,
    matchFormat,
    setMatchFormat,
    seriesGamesPlanned,
    setSeriesGamesPlanned,
    matchCardPool,
    setMatchCardPool,
    traceRulesProfile,
    setTraceRulesProfile,
    playerClockMode,
    setPlayerClockMode,
    playerClockMinutes,
    setPlayerClockMinutes,
    playerClockGraceSeconds,
    playerClockGraceReset,
    setPlayerClockGraceSeconds,
    setPlayerClockGraceReset,
    setAiDeckPolicy,
    aiDecks,
    setAiDecks,
    corpAiVariant,
    setCorpAiVariant,
    hideAiDeck,
    setHideAiDeck,
    aiTraceStartMode,
    setAiTraceStartMode,
    testSetupMode,
    setTestSetupMode,
    displayName,
    setDisplayName,
    matchStartSettingsLoaded,
    countdownSeconds,
    setCountdownSeconds,
    seed,
    setSeed,
    joinLinkInput,
    setJoinLinkInput,
    joinMatchId,
    setJoinMatchId,
    joinToken,
    setJoinToken,
    isPublic,
    setIsPublic,
    spectatorsAllowed,
    setSpectatorsAllowed,
    replayChoice,
    hostLimit,
    lobbySetup,
    joinLobbyOptions,
    joinPin,
    setJoinPin,
    runnerDeckSource,
    setRunnerDeckSource,
    corpDeckSource,
    setCorpDeckSource,
    participantBRunnerDeckSource,
    setParticipantBRunnerDeckSource,
    participantBCorpDeckSource,
    setParticipantBCorpDeckSource,
    selectedRunnerSnapshotId,
    setSelectedRunnerSnapshotId,
    selectedCorpSnapshotId,
    setSelectedCorpSnapshotId,
    selectedRunnerLocalDeckId,
    setSelectedRunnerLocalDeckId,
    selectedCorpLocalDeckId,
    setSelectedCorpLocalDeckId,
    aiDeckPolicy,
    joinCardPool,
    joinRulesFormat,
    joinPreselectedDecks,
    joinInfoError,
    selectStartTab,
    updatePlayMode,
    updateJoinLinkInput,
    initializeDeckSlots,
    selectDeckForSide,
    selectedParticipantBRunnerSnapshotId,
    setSelectedParticipantBRunnerSnapshotId,
    selectedParticipantBCorpSnapshotId,
    setSelectedParticipantBCorpSnapshotId,
    selectedParticipantBRunnerLocalDeckId,
    setSelectedParticipantBRunnerLocalDeckId,
    selectedParticipantBCorpLocalDeckId,
    setSelectedParticipantBCorpLocalDeckId,
    storageIssues: setupStorageIssues,
  } = setup;
  const entryTab =
    selectedEntryTab ??
    (accountId &&
    !practice &&
    !session &&
    mode !== "join" &&
    !recoveryTabSelected
      ? "games"
      : "play");
  const { requests: matchEntryRequests, pending: matchEntryPending } =
    useMatchEntryRequests({
      sessionState,
      accountId: accountSession.account?.accountId ?? null,
      csrfToken: accountSession.csrfToken,
    });
  const accountRejoiningMatchId =
    matchEntryPending?.kind === "rejoin" ? matchEntryPending.matchId : null;
  const [matchStartLogoMatchId, setMatchStartLogoMatchId] = useState<
    string | null
  >(null);
  const [matchClockAnchor, setMatchClockAnchor] =
    useState<LocalMatchClockAnchor | null>(null);

  const [connection, setConnection] = useState<ConnectionState>("offline");
  const genericInvalidRequest = errorT("badRequest");
  const noticeArea = session && payload ? activeMatchWorkspace : session ? "lobby" : entryTab;
  // The self-session identifier is public account metadata, NOT a cookie, CSRF or seat token.
  const noticeScope = accountSession.status === "guest" && accountSession.accessPolicy ? "guest"
    : accountSession.status === "authenticated" && accountSession.account && accountSession.session
      ? `account:${accountSession.account.accountId}:${accountSession.session.sessionId}` : null;
  const noticeBinding = session ? { matchId: session.matchId, side: session.side, stateVersion: payload?.playerView.stateVersion ?? 0, revision: matchSnapshot.revision } : undefined;
  const history = useMatchNotice(noticeScope, noticeArea, noticeBinding, genericInvalidRequest);
  const { setNotice, confirmNotice, publish, observeProblem, resolve, resolveConnection, resolveDeckLoad, syncAnnouncement, onMatchEvent } = history;
  const dismissNotice = () => { if (history.success) history.dismiss(history.success.id); };
  const setDeckNotice = useCallback((text: string) => {
    if (text) publish({ source: "decks", kind: "error", area: "decks", cause: "", text });
  }, [publish]);
  const confirmDeckNotice = useCallback((text: string) => {
    if (text) publish({ source: "decks", kind: "success", area: "decks", cause: "", text });
  }, [publish]);
  const decksLoadedText = noticeT("personalDecksLoaded");
  const onDeckLoadNotice = useCallback((result: "failed" | "loaded", text: string) => {
    if (result === "loaded") resolveDeckLoad(decksLoadedText);
    else publish({ source: "decks", kind: "error", cause: "personal_load", text, area: "decks" });
  }, [publish, resolveDeckLoad, decksLoadedText]);
  const onDeckMutationNotice = useCallback((result: "failed" | "resolved", cause: string, text?: string) => {
    if (result === "resolved") resolve("decks", cause);
    else if (text) publish({ source: "decks", kind: "error", cause, text, area: "decks" });
  }, [publish, resolve]);
  const onSealedHistoryFeedback = useCallback((kind: "error" | "resolved" | "information" | "success", cause: string, text?: string) => {
    if (kind === "resolved") resolve("decks", cause);
    else if (text) publish({ source: "decks", kind, area: kind === "success" ? "decks" : "sealed-owner", cause, text });
  }, [publish, resolve]);
  const transportNotice = useCallback((key: MatchTransportNoticeKey, text: string) => {
    if (!session) return;
    if (key === "reconnectCompleted" || key === "reconnecting") {
      // Wait for the transport to report online after its confirmed synchronization.
      return;
    } else {
      publish({ source: "connection", kind: "critical", cause: "connection", area: "game",
        matchId: session.matchId, side: session.side, text });
    }
  }, [session?.matchId, session?.side, publish]);
  const reconnectText = useRef(noticeT("reconnectCompleted"));
  reconnectText.current = noticeT("reconnectCompleted");
  // Only the transport's confirmed online state resolves its own offline incident.
  const onTransportConnection = useCallback((value: ConnectionState) => {
    setConnection(value);
    if (session && value === "online") resolveConnection(session.matchId, session.side, reconnectText.current);
  }, [session?.matchId, session?.side, resolveConnection]);
  const sessionNoticeT = useTranslations("Account.session");
  useEffect(() => {
    if (accountSession.error && noticeScope &&
      accountSession.error !== sessionNoticeT("passwordResetSuccess") &&
      accountSession.error !== sessionNoticeT("passwordChangedSuccess")) {
      observeProblem({ source:"account", kind:"error", cause:"account_operation", text:sessionNoticeT("requestFailed"), area:"account-owner" });
    }
  }, [accountSession.error, noticeScope, observeProblem, sessionNoticeT]);
  const [undoNotice, setUndoNotice] = useState("");
  const {
    standardDecks,
    standardDeckCatalogState,
    deckSnapshots,
    standardDecksLoaded,
    reloadStandardDeckCatalog,
  } = useStandardDeckCatalog();

  const [deckTemplates, setDeckTemplates] = useState<DeckTemplate[]>([]);
  const [runnerLocalSnapshot, setRunnerLocalSnapshot] =
    useState<DeckSnapshot | null>(null);
  const [corpLocalSnapshot, setCorpLocalSnapshot] =
    useState<DeckSnapshot | null>(null);
  const {
    localDecks,
    localDecksLoaded,
    localDecksLoadError,
    reloadPersonalDecks,
    accountDeckBusy,
    deckLibraryStoragePath,
    savedDeckFingerprints,
    selectedLocalDeckId,
    setSelectedLocalDeckId,
    selectedDeck,
    selectedDeckDirty,
    deckImportText,
    setDeckImportText,
    deckExportText,
    copyStandardToAccount,
    copyToAccount,
    createEmptyDeck,
    updateSelectedDeck,
    saveSelectedDeck,
    discardSelectedDeck,
    updateDeckCardQuantity,
    duplicateSelectedDeck,
    deleteSelectedDeck,
    exportSelectedDeck,
    importLocalDeck,
    libraryReady,
  } = usePersonalDeckLibrary({
    accountSession,
    matchCardPool,
    rulesFormatId,
    deckTemplates,
    setNotice: setDeckNotice,
    confirmNotice: confirmDeckNotice,
    onLoadNotice: onDeckLoadNotice,
    onMutationNotice: onDeckMutationNotice,
    onLoadedDecks: initializeDeckSlots,
    onDraftChanged: clearDeckValidation,
  });

  const [standardDeckTablePreviewId, setStandardDeckTablePreviewId] = useState<
    string | null
  >(null);
  const [localDeckTableEditId, setLocalDeckTableEditId] = useState<
    string | null
  >(null);

  const [deckValidation, setDeckValidation] =
    useState<DeckValidationResult | null>(null);
  const [validatedSnapshot, setValidatedSnapshot] =
    useState<DeckSnapshot | null>(null);
  const {
    storageIssues: cardStorageIssues,
    followActionCard,
    setFollowActionCard,
    cardLanguage,
    cardImageSourcePreference,
    showSetBadges,
    cardTooltipHoverDelayMs,
    cardTooltipMode,
    cardTooltipLanguage,
    chronicleDetailMode,
    setCardTooltipHoverDelayMs,
    setCardTooltipMode,
    setCardTooltipLanguage,
    setCardLanguage,
    setCardImageSourcePreference,
    setShowSetBadges,
    setChronicleDetailMode,
  } = useCardPreferences();

  const [boardZoneCollapsed, setBoardZoneCollapsed] = useState<
    Record<string, boolean>
  >({});
  const [scoreAreaOverlays, setScoreAreaOverlays] = useState<
    Record<Side, boolean>
  >({ runner: false, corp: false });
  const [scoreAreaOverlayPositions, setScoreAreaOverlayPositions] = useState<
    Record<Side, RunOverlayPositionPreference>
  >({
    runner: { kind: "default" },
    corp: { kind: "default" },
  });
  const chronicleWidthPreference = useChronicleWidthPreference(accountSession);
  const chronicleWidth = chronicleWidthPreference.width;
  const [undoPanelOpen, setUndoPanelOpen] = useState(false);
  const [focusedCard, setFocusedCard] = useState<FocusedCard | null>(null);
  const [informationTab, setInformationTab] = useState<InformationTab | null>(null);
  useEffect(() => setInformationTab(null), [noticeScope]);
  const matchStartedText = noticeT("matchStarted");
  const onMatchStartNotice = useCallback((matchId: string, _text: string) => {
    // Deck names belong to the current PlayerView in the detail window, not a persisted start record.
    publish({ source: "match", kind: "information", cause: "start", area: "game", matchId, text: matchStartedText, once: true });
  }, [publish, matchStartedText]);
  const {
    storageIssues: audioStorageIssues,
    audioLoaded,
    audioEnabled,
    audioVolume: masterVolume,
    muteInBackground,
    setMuteInBackground,
    audioMix,
    setAudioMix,
    updateAudioEnabled,
    setAudioVolume,
  } = useAudioPreferences();
  // Event sources keep their own safety limits. The common buses apply master volume once.
  const audioVolume = masterVolume > 0 ? 1 : 0;

  const [audioLabEnabled, setAudioLabEnabled] = useState(false);
  const boardZoneCollapsedFor = (key: string): boolean =>
    Boolean(boardZoneCollapsed[key]);
  const toggleBoardZoneCollapsed = (key: string) => {
    setBoardZoneCollapsed((current) => ({ ...current, [key]: !current[key] }));
  };
  const [
    { current: currentActionCue, queue: actionCueQueue },
    setActionCuePresentation,
  ] = useState<ActionCuePresentation>({ current: null, queue: [] });
  const dismissActionCue = useCallback((cueId: string) => {
    setActionCuePresentation((presentation) =>
      presentation.current?.cueId === cueId
        ? { ...presentation, current: null }
        : presentation,
    );
  }, []);
  const dismissActionCueForAiAdvance = useCallback(() => {
    setActionCuePresentation((presentation) => {
      const current = actionCueAfterAiAdvanceRequest(presentation.current);
      return current === presentation.current
        ? presentation
        : { ...presentation, current };
    });
  }, []);
  const [aiPacingFallbackVisible, setAiPacingFallbackVisible] = useState(false);
  const [seriesTransitioning, setSeriesTransitioning] = useState(false);
  const [aiFailure, setAiFailure] = useState<ApiAiFailureNotice | null>(null);
  const retryAiFailureBinding = useRef<(AiFailureRetry & { revision: number }) | null>(null);
  useEffect(() => {
    if (aiFailure && session?.matchId === aiFailure.matchId && session.side === aiFailure.side) {
      const retry = retryAiFailureBinding.current;
      const repeated = retry && retry.matchId === aiFailure.matchId && retry.side === aiFailure.side && retry.stateVersion === aiFailure.stateVersion;
      if (repeated) retryAiFailureBinding.current = null;
      (repeated ? publish : observeProblem)({ source:"ai", kind:"error", cause:`ai_failure:${aiFailure.stateVersion}`, text:noticeT("aiStepFailed"), area:"ai-owner",
        matchId:aiFailure.matchId, side:aiFailure.side, minVersion:aiFailure.stateVersion });
    }
  }, [aiFailure, session?.matchId, session?.side, observeProblem, publish, noticeT]);
  useEffect(() => {
    const retry = retryAiFailureBinding.current;
    if (!retry || !payload) return;
    if (retry.revision !== matchSnapshot.revision || payload.matchId !== retry.matchId || payload.side !== retry.side) {
      retryAiFailureBinding.current = null;
      return;
    }
    // A successful send or another player's action is not recovery. Require
    // side-safe native evidence of the AI progressing from the failed version.
    if (confirmedAiRetry(retry, payload)) {
      resolve("ai", `ai_failure:${retry.stateVersion}`, retry.matchId, retry.side);
      resolve("ai", `ai_send:${retry.stateVersion}`, retry.matchId, retry.side);
      retryAiFailureBinding.current = null;
    }
  }, [payload, matchSnapshot.revision, resolve]);
  const [startupStorageError, setStartupStorageError] = useState(false);
  const startupRecoveryStartedRef = useRef(false);
  useEffect(() => {
    if (session) setStartupStorageError(false);
  }, [session]);
  const [matchDeckGuideOpen, setMatchDeckGuideOpen] = useState(false);
  const [confirmationDialog, setConfirmationDialog] =
    useState<ConfirmationDialogRequest | null>(null);
  const {
    storageIssues: cueStorageIssues,
    actionCueAutoDismissMs,
    actionCueDisplayMode,
    actionCuesEnabled,
    automaticEffectCuesEnabled,
    cuePosition,
    setActionCueAutoDismissMs,
    setActionCueDisplayMode,
    setActionCuesEnabled,
    setAutomaticEffectCuesEnabled,
    setCuePosition,
  } = useActionCuePreferences();

  const {
    storageIssues: gameplayStorageIssues,
    boardView,
    setBoardView,
    iceOverlap,
    setIceOverlap,
    handPlacement,
    actionPanelMode,
    topbarStickyEnabled,
    aiDecisionDebugOverlayEnabled,
    cyberspaceBackgroundEnabled,
    exposedCardHighlightEnabled,
    priorityWindowHoldEnabled,
    windowHoldMode,
    setWindowHoldMode,
    autoCorpMandatoryDrawEnabled,
    gameplaySettingsInitialized,
    gameplaySettingsLoaded,
    autoEndTurnEnabled,
    autoDiscardEnabled,
    playableHandHighlightEnabled,
    setAutoCorpMandatoryDrawEnabled,
    setAutoDiscardEnabled,
    setAutoEndTurnEnabled,
    setTopbarStickyEnabled,
    setCyberspaceBackgroundEnabled,
    setActionPanelMode,
    setHandPlacement,
    setAiDecisionDebugOverlayEnabled,
    setExposedCardHighlightEnabled,
    setPlayableHandHighlightEnabled,
    actionPanelOverlayPosition,
    setActionPanelOverlayPosition,
    aiDecisionDebugOverlayPosition,
    setAiDecisionDebugOverlayPosition,
  } = useGameplayPreferences();
  const floatingAnchor = useFloatingActionAnchor(actionPanelOverlayPosition);
  const backgroundStyle = useShellBackgrounds({
    world: true,
    board: cyberspaceBackgroundEnabled ? colorScheme : null,
    settingsReady: colorSchemeLoaded && gameplaySettingsLoaded,
  });

  const [corpRunAutoPassKey, setCorpRunAutoPassKey] = useState<string | null>(
    null,
  );
  useEffect(() => {
    if (windowHoldMode === "reinforced") setCorpRunAutoPassKey(null);
  }, [windowHoldMode]);

  const phone = usePhoneBoard();

  const runFortRef = useRef<HTMLElement>(null);
  const boardLayout = {
    runFortRef,
    phone,
    boardView,
    setBoardView,
    iceOverlap,
    setIceOverlap,
  };
  const desktopHandEnabled = useDesktopHandEnabled(handPlacement === "desktop");

  const [aiDecisionDebugStatus, setAiDecisionDebugStatus] =
    useState<AiDecisionDebugOverlayStatus>("off");
  const [aiDecisionDebugError, setAiDecisionDebugError] = useState("");
  const [
    aiDecisionDebugWithoutPreviewKey,
    setAiDecisionDebugWithoutPreviewKey,
  ] = useState("");
  const [preparedAiDecisionDebug, setPreparedAiDecisionDebug] =
    useState<PreparedAiDecisionDebug | null>(null);
  const [aiDecisionDebugTurnPlanTrace, setAiDecisionDebugTurnPlanTrace] =
    useState<AiDecisionDebugTrace | null>(null);

  const {
    storageIssues: scaleStorageIssues,
    cardScale,
    setCardTooltipScalePercent,
    setCardHandScalePercent,
    setCardBoardScalePercent,
  } = usePersistentCardScaleSettings();
  const [selectedActionContext, setSelectedActionContext] =
    useState<ActionContext | null>(null);
  const [actionSlotCapacities, setActionSlotCapacities] = useState<
    Record<Side, number>
  >({
    runner: baseActionSlotCapacity("runner"),
    corp: baseActionSlotCapacity("corp"),
  });
  const [recentSession, setRecentSession] = useState<RecentSessionInfo | null>(
    null,
  );

  const lastAnimatedMatchIdRef = useRef<string | null>(null);

  const activeCueClockRef = useRef<{ cueId: string; startedAt: number } | null>(
    null,
  );
  const lastCueSoundIdRef = useRef<string | null>(null);

  const locallyPlayedActionSoundKeysRef = useRef<Set<string>>(new Set());

  const pendingAccessContinuationRef = useRef<PendingAccessContinuation | null>(
    null,
  );
  const pendingAiAdvanceKeyRef = useRef<string | null>(null);
  const reconnectInFlightRef = useRef(false);

  const lastActionSlotTurnRef = useRef<{
    matchId: string;
    turnSide: Side;
    turnSerial: number | undefined;
  } | null>(null);
  const [hiddenTopbarMatch, setHiddenTopbarMatch] = useState<string | null>(
    null,
  );
  const activeMatchIsGame = activeMatchWorkspace === "game";
  const topbarHidden =
    activeMatchIsGame && hiddenTopbarMatch === payload?.matchId;
  const { elementRef: topbarRef, heightPx: topbarHeightPx } =
    useObservedElementHeight<HTMLElement>(
      `${activeMatchIsGame ? "game" : "entry"}:${payload?.matchId ?? ""}`,
    );

  useEffect(() => {
    setAudioLabEnabled(
      new URLSearchParams(window.location.search).get("audioLab") === "1",
    );
  }, []);
  useEffect(() => {
    if (
      startupRecoveryStartedRef.current ||
      accountSession.status === "loading" ||
      (!matchStartSettingsLoaded && setupStorageIssues.length === 0)
    )
      return;
    startupRecoveryStartedRef.current = true;
    void restoreStartup();
  }, [
    accountSession.status,
    matchStartSettingsLoaded,
    setupStorageIssues.length,
  ]);

  async function restoreStartup() {
    setStartupStorageError(false);
    const result = await restoreOnStart(new URL(window.location.href));
    setStartupStorageError(
      Boolean(
        result && typeof result === "object" && result.kind === "storage-error",
      ),
    );
  }

  function presentMatchStartLogo(matchId: string) {
    if (lastAnimatedMatchIdRef.current === matchId) return;
    lastAnimatedMatchIdRef.current = matchId;
    setMatchStartLogoMatchId(matchId);
    onMatchStartNotice(matchId, noticeT("matchStarted"));
  }

  useEffect(() => {
    setActionCuePresentation({ current: null, queue: [] });
  }, [locale]);

  useEffect(() => {
    if (!matchStartLogoMatchId) return;
    const timeout = window.setTimeout(
      () => setMatchStartLogoMatchId(null),
      2200,
    );
    return () => window.clearTimeout(timeout);
  }, [matchStartLogoMatchId]);

  const betaArea: BetaArea =
    payload?.matchStatus === "active"
      ? session?.mode === "human_vs_human"
        ? "human"
        : "ai"
      : session && lobby
        ? "lobby"
        : entryTab === "decks"
          ? "decks"
          : entryTab === "catalog"
            ? "collection"
            : "menu";
  useEffect(() => onArea(betaArea), [betaArea, onArea]);
  const {
    closeSocket,
    ensureSocketConnected,
    reconnectSocket,
    sendSocketMessage,
    submitMatchAction,
    submitCardOrder,
    pendingOrder,
    actionPending,
    windowHoldReady,
    playerClockUpdates,
    chat,
  } = useMatchTransport({
    session: betaAccess.seatBlocked ? null : session,
    windowHoldMode,
    gameplaySettingsInitialized,
    gameplaySettingsLoaded,
    chatAvailable: payload?.matchChatAvailable === true,
    sessionState,
    connectionState: connection,
    playerClockPresenceEnabled:
      payload?.matchStatus === "active" &&
      payload.playerClock?.pausesWhenHidden === true,
    onMessage: applyServerMessage,
    setConnection: onTransportConnection,
    setNotice: transportNotice,
    translateNotice: (key) => noticeT(key),
  });
  const actionInputDisabled =
    betaAccess.seatBlocked ||
    session?.mode === "ai_vs_ai" ||
    Boolean(payload?.winner) ||
    connection !== "online" ||
    actionPending ||
    !windowHoldReady ||
    payload?.matchResumePending === true ||
    Boolean(payload?.matchInterruption);
  const catalogDeckUsageDecks = useMemo(
    () => catalogDeckLibrary(localDecks, standardDecks, locale),
    [localDecks, standardDecks, locale],
  );
  const catalogDeckUsageStatus =
    accountSession.status === "loading" || !localDecksLoaded
      ? "loading"
      : localDecksLoadError
        ? "error"
        : standardDeckCatalogState.phase;
  const visibleWorkspace = session && payload ? activeMatchWorkspace : entryTab;
  const {
    presentationCards,
    presentationIndexStatus,
    catalogCardPresentationsById,
    catalogDetailsById,
    catalogDetailRequests,
    catalogPanelProps,
    deckCatalogCards,
    deckCatalogStatus,
    retryDeckCatalog,
    retryPresentationIndex,
  } = useCatalogWorkspace({
    cardLanguage,
    playerView: payload?.playerView,
    catalogOpen: visibleWorkspace === "catalog",
    decksOpen: visibleWorkspace === "decks",
    runOutcomeCardId: payload
      ? latestSuccessfulRunOutcomePresentation(
          payload.playerView.publicEvents,
          null,
        )?.sourceDefinitionId
      : undefined,
  });

  useEffect(() => {
    if (presentationIndexStatus === "error") publish({ source:"catalog", kind:"error", cause:"presentation_index", text:catalogT("loadFailed"), area:"catalog-owner" });
    if (presentationIndexStatus === "ready") resolve("catalog", "presentation_index");
  }, [presentationIndexStatus, publish, resolve, catalogT]);
  useEffect(() => {
    const outcome = standardDeckCatalogNotice(standardDeckCatalogState);
    if (outcome === "failure" || outcome === "cachedFailure") {
      publish({ source:"catalog", kind:outcome === "cachedFailure" ? "warning" : "error", cause:"standard_decks",
        text:noticeT(outcome === "cachedFailure" ? "standardDecksRefreshFailed" : "standardDecksUnavailable"), area:"catalog-owner" });
    }
    if (outcome === "loaded") resolve("catalog", "standard_decks");
  }, [standardDeckCatalogState.phase, standardDeckCatalogState.lastError, standardDeckCatalogState.loadedAt, standardDeckCatalogState.hasUsableCatalog, standardDeckCatalogState.refreshing, publish, resolve, noticeT]);
  useEffect(() => {
    if (deckCatalogStatus === "error") observeProblem({ source:"catalog", kind:"error", cause:"deck_catalog", text:catalogT("loadFailed"), area:"catalog-owner" });
    if (deckCatalogStatus === "ready") resolve("catalog", "deck_catalog");
  }, [deckCatalogStatus, observeProblem, resolve, catalogT]);
  const {
    setPendingAccessPresentationEvents,
    dismissedAccessEventIds,
    dismissExposeReview,
    dismissSuccessfulRunOutcome,
    damageImpactQueue,
    setDamageImpactQueue,
    currentDamageImpact,
    setDismissedResultKey,
    resultSummary,
    resultKey,
    matchEnded,
    successfulRunOutcome,
    showSuccessfulRunOutcome,
    successfulRunOutcomeCard,
    latestAccessRevealEvent,
    accessReveal,
    overlayPresentation,
    showAccessReveal,
    dismissAccessPresentation,
    accessDamageImpact,
    standaloneDamageImpact,
    exposeReview,
    viewedApproachIceId,
    viewedInstalledExposeCardId,
    showExposeReview,
    outermostIceReviewOpen,
    exposedBoardIce,
    interactionPresentationBlocked,
    actionCuePresentationBlocked,
    showResultModal,
  } = useMatchPresentation({
    payload,
    locale,
    activeMatchIsGame,
    catalogDetailsById,
    pendingAccessContinuationRef,
  });

  useEffect(() => {
    if (!accountSession.account) return;
    setDisplayName(accountSession.account.displayName);
    if (displayNameStorageLoaded)
      rememberDisplayName(accountSession.account.displayName);
  }, [accountSession.account, displayNameStorageLoaded, rememberDisplayName]);

  useEffect(() => {
    if (chronicleWidthPreference.error) {
      publish({ source:"options", kind:"error", area:"options", cause:"chronicle_width", text:
        noticeT(
          chronicleWidthPreference.error.operation === "load"
            ? "chronicleWidthLoadFailed"
            : "chronicleWidthSaveFailed",
        ) });
    }
  }, [chronicleWidthPreference.error, noticeT, publish]);

  useEffect(() => {
    void fetch("/api/decks/templates", { cache: "no-store" })
      .then((response) => response.json() as Promise<DeckTemplatesResponse>)
      .then((data) => setDeckTemplates(data.templates ?? []))
      .catch(() => setDeckTemplates([]));
  }, []);

  const activeView = useMemo(
    () =>
      payload?.cardOrders
        ? { ...payload.playerView, cardOrders: payload.cardOrders }
        : payload?.playerView,
    [payload?.playerView, payload?.cardOrders],
  );
  useMenuMusic(
    audioLoaded &&
      audioEnabled &&
      audioMix.menuMusic > 0 &&
      !audioLabEnabled &&
      menuMusicAllowed(Boolean(activeView), activeMatchIsGame) &&
      !matchStartLogoMatchId &&
      (!accountSession.required || Boolean(accountSession.account)),
    audioVolume,
  );
  const turnStartOrderSettings = useTurnStartOrderPreferences(
    session?.matchId,
    session?.side,
  );
  const activeStandardDeck = activeView?.ownDeckGuideRef
    ? standardDecks.find(
        (deck) =>
          deck.standardDeckId === activeView.ownDeckGuideRef?.standardDeckId,
      )
    : undefined;
  const activeStandardDeckGuide =
    activeStandardDeck?.guideStatus === "available" && activeStandardDeck.guide
      ? activeStandardDeck.guide
      : undefined;

  useEffect(() => {
    setMatchDeckGuideOpen(false);
  }, [payload?.matchId]);

  useEffect(() => {
    if (!activeStandardDeckGuide) setMatchDeckGuideOpen(false);
  }, [activeStandardDeckGuide]);
  useEffect(() => {
    if (!payload || !activeView) {
      setMatchClockAnchor(null);
      return;
    }
    const decisionKey = matchTimerDecisionKey({
      matchId: payload.matchId,
      playerView: activeView,
      legalActions: payload.playerView.legalActions,
      winner: payload.winner,
    });
    const now = Date.now();
    setMatchClockAnchor((current) => {
      if (!current || current.matchId !== payload.matchId) {
        return {
          matchId: payload.matchId,
          matchStartedAtMs: now,
          decisionKey,
          decisionStartedAtMs: now,
        };
      }
      if (current.decisionKey !== decisionKey) {
        return {
          ...current,
          decisionKey,
          decisionStartedAtMs: now,
        };
      }
      return current;
    });
  }, [
    activeView,
    payload?.playerView.legalActions,
    payload?.matchId,
    payload?.winner,
  ]);

  const offerKey = humanOfferKey(matchSnapshot);
  const {
    choiceAction: activeFieldCardChoiceAction,
    activeFieldCardChoice,
    fieldChoiceOptionsForCard,
    selectedFieldCardChoiceOptionIds,
    toggleFieldCardChoiceCardOptions,
    selectedFieldCardChoiceOptionIdSet,
    activeDiscardChoice,
    selectedDiscardOptionIds,
    discardOptionForCard,
    selectedDiscardOptionIdSet,
    toggleDiscardOption,
    clearFieldCardChoiceSelection,
  } = useBoardChoices(activeView, offerKey);
  const {
    publicGamesSettings,
    setPublicGamesSettings,
    publicGamesStorageIssues,
    openLanMatches,
    refreshOpenLanMatches,
    openLanLoading,
    openLanError,
    openLanUpdatedAt,
    activeGamesError,
    refreshOwnActiveMatches,
    serverUnavailable,
    accountActiveMatches,
    accountMatchCapacity,
    recentGameResults,
    recentGameResultsLoading,
    recentGameResultsError,
    recentGameResultsUpdatedAt,
    refreshRecentGameResults,
  } = useMatchLists({
    accessBlocked: betaAccess.seatBlocked,
    accountId: accountSession.account?.accountId,
    sessionId: accountSession.session?.sessionId,
    matchId: session?.matchId,
    disconnected: Boolean(session && connection === "offline"),
    hasActivePlayerView: Boolean(session && payload && activeView),
    entryTab,
    activeMatchWorkspace,
  });

  const boardChoice = activeView?.pendingChoice;
  const iceCounterRepairSelection = useIceCounterRepairSelection({
    view: activeView,
    offerKey,
    disabled: actionInputDisabled,
    locale,
    onBegin: () => setSelectedActionContext(null),
    onAction: (action) => submitAction(action),
  });
  const latestEventId = payload?.playerView.publicEvents.at(-1)?.eventId;
  const canReconnect = Boolean(session?.reconnectToken);
  const selectionCardPool =
    lobby?.startLobby?.cardPool ??
    (mode === "join" ? joinCardPool : matchCardPool);
  const selectionRulesFormat =
    lobby?.startLobby?.rulesFormatId ??
    (mode === "join" ? joinRulesFormat : rulesFormatId);
  const formatInputs = [...deckSnapshots, ...localDecks];
  const formatComparison = useDeckFormatReports(
    formatInputs,
    selectionCardPool,
  );
  const withFormats = <T extends (typeof formatInputs)[number]>(deck: T) => {
    const formatReports = formatComparison.reportsFor(deck);
    return { ...deck, ...(formatReports ? { formatReports } : {}) };
  };
  const runnerSnapshots = deckSnapshots
    .filter((snapshot) => snapshot.side === "runner")
    .map(withFormats);
  const corpSnapshots = deckSnapshots
    .filter((snapshot) => snapshot.side === "corp")
    .map(withFormats);
  const runnerDeckSlotSnapshots = attachStandardDeckGuides(
    runnerSnapshots,
    standardDecks,
  );
  const corpDeckSlotSnapshots = attachStandardDeckGuides(
    corpSnapshots,
    standardDecks,
  );
  const matchStartLocalDecks = localDecks.map(withFormats);
  const {
    accountMatchStartPreferencesBaselineRef,
    accountMatchStartPreferencesLoadedFor,
    currentAccountMatchStartPreferences,
    preferencesLoadFailed,
    preferencesLoading,
    retryPreferences,
  } = useMatchSetupPreferences({
    setup,
    accountSession,
    deckSnapshots,
    localDecksLoaded,
    standardDecksLoaded,
    presentationCardCount: presentationCards.length,
    runnerSnapshots,
    corpSnapshots,
    setNotice,
  });
  const matchStart = deriveMatchStart({
    playMode,
    matchFormat,
    corpAiVariant,
    hideAiDeck,
    humanSideSelection,
    humanAiSideSelection,
  });
  const gameMode: GameMode =
    matchStart.technicalMode ??
    (playMode === "human_vs_ai" ? "human_runner_vs_corp_ai" : "human_vs_human");
  const hasAiOpponent = matchStart.hasAiOpponent;
  const isHumanVsHuman = playMode === "human_vs_human";
  const isHumanVsAi = playMode === "human_vs_ai";
  const isAiVsAiMatch = session?.mode === "ai_vs_ai";
  const simulationPacing = (session?.mode ?? gameMode) === "ai_vs_ai";
  const { tempo: localAiPacingMode, trigger: aiPacingTrigger } =
    aiPacingForGame(
      savedAiPacingMode,
      simulationPacing,
      priorityWindowHoldEnabled,
    );
  const phoneBoard = phone && !isAiVsAiMatch;
  const [phoneLog, setPhoneLog] = useState(false);
  const railScope = payload
    ? JSON.stringify([payload.matchId, payload.side])
    : null;
  const rail = useMatchWindows(
    railScope,
    Boolean(chat),
    colorScheme,
    railLayout,
    saveRailLayout,
    () => {
      if (phoneBoard) setPhoneLog(true);
      else if (chronicleWidth === "off") chronicleWidthPreference.reset();
    },
  );
  const allDetached = rail.inline.length === 0;
  const rightRailCollapsed = allDetached || chronicleWidth === "off";
  const showDesktopHand = desktopHandEnabled && !isAiVsAiMatch && !phoneBoard;
  const handOutsideBoard = showDesktopHand || phoneBoard;
  const inlineRun = phoneBoard || actionPanelMode === "docked";
  const humanOpponentIsAi = isHumanVsAiMatchMode(session?.mode);
  const effectiveStartMatchFormat = matchFormat;
  const aiTurnPresentation = effectiveAiTurnPresentation(payload);
  const currentCorpRunAutoPassKey =
    session && payload?.playerView.run?.runId
      ? `${session.matchId}:${payload.playerView.run.runId}`
      : null;
  const corpRunAutoPassActive = Boolean(
    windowHoldMode !== "reinforced" &&
    currentCorpRunAutoPassKey &&
    corpRunAutoPassKey === currentCorpRunAutoPassKey,
  );
  const humanCorpRunServerActionBlocksAiPacing = Boolean(
    humanOpponentIsAi &&
    humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
      payload?.playerView,
      payload?.playerView.legalActions ?? [],
      corpRunAutoPassActive,
    ),
  );
  const hasPendingAiCue =
    currentActionCue?.source === "ai" ||
    actionCueQueue.some((cue) => cue.source === "ai");
  const traceTagConfirmationRequired =
    currentActionCue?.traceTagOutcome?.pending === false;
  const aiPacingFallbackDelay = aiPacingFallbackDelayMs(
    aiPacingTrigger,
    hasPendingAiCue,
  );
  const aiAdvance = useAiAdvanceFeedback(session, payload, connection);
  const showAiPacingControls = Boolean(
    aiTurnPresentation?.canAdvanceAi &&
    !matchEnded &&
    !traceTagConfirmationRequired &&
    (isAiVsAiMatch ||
      aiAdvance.phase === "thinking" ||
      (aiAdvance.phase === "idle" &&
        aiPacingFallbackDelay !== null &&
        (aiPacingFallbackDelay === 0 || aiPacingFallbackVisible))),
  );
  const aiSlotDisabled = hasAiOpponent && aiDeckPolicy !== "selected";
  const aiDeckPolicyUsesPrimaryDeckSlots =
    aiDeckPolicy === "selected" || aiDeckPolicy === "same_as_participant_a";
  const useSecondaryDeckSlots = usesSecondaryDeckSelection({
    playMode,
    matchFormat: effectiveStartMatchFormat,
    aiDeckPolicy,
    testSetupMode,
  });
  const slotNeedsAi = (side: Side, secondary = false) =>
    mode !== "join" &&
    (secondary
      ? hasAiOpponent
      : primaryDeckNeedsAi(
          playMode,
          matchFormat,
          aiDeckPolicy,
          humanAiSideSelection,
          side,
        ));
  const primaryDeckSlots = {
    runner: {
      source: runnerDeckSource,
      selectedSnapshotId: selectedRunnerSnapshotId,
      selectedLocalDeckId: selectedRunnerLocalDeckId,
    },
    corp: {
      source: corpDeckSource,
      selectedSnapshotId: selectedCorpSnapshotId,
      selectedLocalDeckId: selectedCorpLocalDeckId,
    },
  };
  const secondaryDeckSlots =
    mode === "host" && isHumanVsAi
      ? {
          runner: aiDeckSlot(aiDecks?.runner, runnerSnapshots),
          corp: aiDeckSlot(aiDecks?.corp, corpSnapshots),
        }
      : {
          runner: {
            source: participantBRunnerDeckSource,
            selectedSnapshotId: selectedParticipantBRunnerSnapshotId,
            selectedLocalDeckId: selectedParticipantBRunnerLocalDeckId,
          },
          corp: {
            source: participantBCorpDeckSource,
            selectedSnapshotId: selectedParticipantBCorpSnapshotId,
            selectedLocalDeckId: selectedParticipantBCorpLocalDeckId,
          },
        };
  const matchDeckCatalog = {
    snapshots: { runner: runnerSnapshots, corp: corpSnapshots },
    localDecks: matchStartLocalDecks,
    rulesFormatId: selectionRulesFormat,
  };
  const slotEligible = (
    side: Side,
    slot: DeckSlotSelection,
    secondary = false,
  ) =>
    selectionCardPool !== undefined &&
    matchDeckSlotIsEligible(
      matchDeckCatalog,
      side,
      slot,
      slotNeedsAi(side, secondary),
    );
  const primaryDecksEligible =
    slotEligible("runner", primaryDeckSlots.runner) &&
    slotEligible("corp", primaryDeckSlots.corp);
  const secondaryDecksEligible =
    slotEligible("runner", secondaryDeckSlots.runner, true) &&
    slotEligible("corp", secondaryDeckSlots.corp, true);
  const deckSelectionInvalid =
    ((gameMode !== "ai_vs_ai" || aiDeckPolicyUsesPrimaryDeckSlots) &&
      !primaryDecksEligible) ||
    (useSecondaryDeckSlots && !secondaryDecksEligible);
  const standardDeckCatalogBlocksStart = standardDeckCatalogBlocksSources(
    standardDeckCatalogState,
    [
      runnerDeckSource,
      corpDeckSource,
      ...(useSecondaryDeckSlots
        ? [secondaryDeckSlots.runner.source, secondaryDeckSlots.corp.source]
        : []),
    ],
  );
  const openLanJoinableIds = new Set(
    openLanMatches
      .filter((entry) => entry.status === "open")
      .map((entry) => entry.matchId),
  );
  const joinMatchIdTrimmed = joinMatchId.trim();
  const joinTokenTrimmed = joinToken.trim();
  const canJoinViaOpenLan =
    joinMatchIdTrimmed.length > 0 &&
    joinTokenTrimmed.length === 0 &&
    openLanJoinableIds.has(joinMatchIdTrimmed);
  const canSubmitJoin =
    !betaAccess.seatBlocked &&
    !preferencesLoading &&
    !preferencesLoadFailed &&
    joinCardPool !== undefined &&
    (joinLobbyOptions?.access !== "pin" || isLobbyPin(joinPin)) &&
    joinRulesFormat !== undefined &&
    (joinPreselectedDecks || secondaryDecksEligible) &&
    joinMatchIdTrimmed.length > 0 &&
    (joinTokenTrimmed.length > 0 || canJoinViaOpenLan);
  const standardDeckTablePreview =
    standardDecks.find(
      (deck) => deck.standardDeckId === standardDeckTablePreviewId,
    ) ?? null;
  const deckEditorContextDeck = useMemo(
    () =>
      standardDeckTablePreview
        ? editableStandardDeckPreview(standardDeckTablePreview)
        : selectedDeck,
    [selectedDeck, standardDeckTablePreview],
  );
  const playableCatalogCards = useMemo(
    () =>
      deckCatalogCards.filter((card) =>
        catalogCardAllowedForDeckEditor(card, deckEditorContextDeck),
      ),
    [
      deckCatalogCards,
      deckEditorContextDeck?.formatProfileId,
      deckEditorContextDeck?.side,
    ],
  );
  const deckCatalogDetailsById = useMemo(
    () =>
      Object.fromEntries(
        deckCatalogCards.map((card) => [card.catalogCardId, card]),
      ),
    [deckCatalogCards],
  );
  const { actionCardId, clearActionCard } = useActionCardPreview(
    payload,
    followActionCard && !matchEnded,
    sessionState.getSnapshot().revision,
  );
  const actionCardDetail =
    actionCardId !== undefined ? catalogDetailsById[actionCardId] : undefined;
  const gripPreviewCard =
    activeView?.own.gripOrHq.find((card) => card.known) ?? null;
  const rigPreviewCard =
    activeView?.own.rig?.find((card) => card.known) ?? null;
  const currentFocusedCard =
    focusedCard?.matchId === payload?.matchId &&
    focusedCard?.side === payload?.side
      ? focusedCard
      : null;
  const previewSelection =
    (actionCardDetail
      ? { card: visibleCardFromCatalogDetail(actionCardDetail) }
      : null) ??
    currentFocusedCard ??
    (activeView?.run?.approachedIce
      ? { card: activeView.run.approachedIce, hiddenSide: "corp" as const }
      : null) ??
    (activeView?.run?.encounteredIce
      ? { card: activeView.run.encounteredIce, hiddenSide: "corp" as const }
      : null) ??
    (gripPreviewCard ? { card: gripPreviewCard } : null) ??
    (rigPreviewCard ? { card: rigPreviewCard } : null);
  const previewCard = previewSelection?.card ?? null;
  const previewHiddenSide = previewSelection?.hiddenSide;
  const enrichCard = (card: VisibleCard) =>
    enrichVisibleCard(card, catalogDetailsById, activeView);
  const enrichedPreviewCard = previewCard ? enrichCard(previewCard) : null;
  const focusCard = (card: DisplayVisibleCard, hiddenSide?: Side) => {
    if (!payload?.matchId) return;
    clearActionCard();
    setFocusedCard({
      card,
      matchId: payload.matchId,
      side: payload.side,
      ...(hiddenSide ? { hiddenSide } : {}),
    });
  };
  const selectActionCard = (card: DisplayVisibleCard, hiddenSide?: Side) => {
    focusCard(card, hiddenSide);
    if (card.known) {
      setSelectedActionContext((current) =>
        current?.kind === "card" && current.id === card.instanceId
          ? null
          : { kind: "card", id: card.instanceId, label: card.title ?? "Karte" },
      );
    }
  };

  const fieldChoiceCardProps = (card: VisibleCard): FieldChoiceCardProps => {
    if (iceCounterRepairSelection.active)
      return iceCounterRepairSelection.cardProps(card);
    if (!boardChoice && activeView)
      return boardTrashActionProps(
        activeView,
        selectedActionContext,
        card.instanceId,
      );
    if (boardChoice?.presentationKey === "resource_trash_for_credits") {
      const target = resourceTrashOption(boardChoice, card.instanceId);
      if (!target || !activeFieldCardChoiceAction) return {};
      return {
        choiceShortcut: {
          icon: "trash",
          selected: false,
          disabled: actionInputDisabled,
          label: actionPresentationText(locale, "actionTrash"),
          selectedLabel: gameT("removeSelection"),
          onToggle: () =>
            submitChoiceOption(
              activeFieldCardChoiceAction,
              boardChoice.choiceId,
              target.id,
            ),
        },
      };
    }
    const options = fieldChoiceOptionsForCard(card);
    const option = options[0] ?? null;
    if (!option) return {};
    if (isHqBottomCardChoice(activeFieldCardChoice)) {
      return hqBottomCardChoiceProps({
        choice: activeFieldCardChoice,
        option,
        selected: selectedFieldCardChoiceOptionIds,
        disabled: actionInputDisabled || !activeFieldCardChoiceAction,
        locale,
        presentations: catalogCardPresentationsById,
        onSubmit: (ids) => {
          if (!activeFieldCardChoiceAction) return;
          submitChoiceOptions(
            activeFieldCardChoiceAction,
            activeFieldCardChoice.choiceId,
            ids,
          );
        },
        onToggle: toggleFieldCardChoiceCardOptions,
      });
    }
    if (isSingleInstalledCorpExposeChoice(activeFieldCardChoice)) {
      const disabled = actionInputDisabled || !activeFieldCardChoiceAction;
      const submitExposeTarget = () => {
        if (!activeFieldCardChoice || !activeFieldCardChoiceAction) return;
        submitChoiceOptions(
          activeFieldCardChoiceAction,
          activeFieldCardChoice.choiceId,
          [option.id],
        );
      };
      return {
        choiceSelected: false,
        choiceShortcut: {
          selected: false,
          disabled,
          onToggle: submitExposeTarget,
          label: gameT("viewCard"),
          selectedLabel: gameT("viewCard"),
          icon: "eye",
        },
        onSelect: submitExposeTarget,
      };
    }
    const optionIds = options.map((candidate) => candidate.id);
    const selectedCount = optionIds.filter((optionId) =>
      selectedFieldCardChoiceOptionIdSet.has(optionId),
    ).length;
    const selected = selectedCount > 0;
    const multiOptionCard = optionIds.length > 1;
    const trash = activeFieldCardChoice && isTrashChoice(activeFieldCardChoice);
    return {
      choiceSelected: selected,
      choiceShortcut: {
        selected,
        disabled: actionInputDisabled,
        onToggle: () => toggleFieldCardChoiceCardOptions(optionIds),
        ...(trash ? { icon: "trash" as const } : {}),
        label: trash
          ? actionPresentationText(locale, "actionTrash")
          : multiOptionCard
            ? gameT("markSelectionCount", {
                selected: selectedCount,
                total: optionIds.length,
              })
            : gameT("markSelection"),
        selectedLabel: multiOptionCard
          ? gameT("selectedCount", {
              selected: selectedCount,
              total: optionIds.length,
            })
          : gameT("removeSelection"),
      },
      onSelect: () => toggleFieldCardChoiceCardOptions(optionIds),
    };
  };
  const manualAiAdvanceRequired =
    localAiPacingMode === "manual" && aiTurnPresentation?.canAdvanceAi === true;
  const manualAiCue =
    manualAiAdvanceRequired && currentActionCue?.source === "ai";
  const holdActionCue =
    manualAiCue || Boolean(currentActionCue?.traceTagOutcome);
  const actionCueDurationMs = actionCueDisplayDurationMs(
    actionCueAutoDismissMs,
    shouldUseFloatingCue(
      actionCueDisplayMode,
      manualAiCue,
      currentActionCue?.presentationKind === "trace_result",
    ),
    actionCueQueue.length > 0,
  );
  const canReturnToStart = Boolean(
    payload &&
    (resultSummary ||
      payload.winner ||
      payload.matchStatus === "finished" ||
      payload.matchStatus === "forfeited" ||
      payload.matchStatus === "cancelled"),
  );
  const canStartNextSeriesGame = Boolean(resultSummary?.series?.nextAvailable);
  const opponentDisplayName =
    payload && (isAiVsAiMatch || humanOpponentIsAi)
      ? computerParticipantName(
          payload.opponentStatus.side,
          gameT(payload.opponentStatus.side === "corp" ? "corpAi" : "runnerAi"),
          payload.opponentStatus.displayName,
        )
      : (payload?.opponentStatus.displayName ??
        lobby?.opponentStatus.displayName ??
        null);
  const canForfeit = Boolean(
    payload &&
    payload.matchStatus === "active" &&
    !payload.winner &&
    !payload.matchResumePending &&
    !isAiVsAiMatch,
  );
  const canCancelSimulation = Boolean(
    isAiVsAiMatch && payload?.matchStatus === "active" && !payload.winner,
  );
  const activeMatchClockAnchor =
    matchClockAnchor?.matchId === payload?.matchId ? matchClockAnchor : null;
  const activeCueHighlight = currentActionCue?.highlight ?? null;
  const hasDecisionCue = Boolean(
    !matchEnded &&
    (activeFieldCardChoiceAction ||
      (activeView?.activeSide === activeView?.side &&
        payload?.playerView.legalActions.length)),
  );
  const legalActionSplit = useMemo(
    () => splitLegalActions(payload?.playerView.legalActions ?? []),
    [payload?.playerView.legalActions],
  );
  const runActions = useMemo(
    () =>
      activeView
        ? runWindowActions(activeView, payload?.playerView.legalActions ?? [])
        : [],
    [activeView, payload?.playerView.legalActions],
  );
  const selectedPanelContext =
    selectedActionContext?.kind === "server" ? selectedActionContext : null;
  const selectedPanelContextActions = selectedPanelContext
    ? legalActionSplit.contextualActions.filter((action) =>
        actionMatchesContext(action, selectedPanelContext),
      )
    : [];
  const runActionIds = new Set(runActions.map((action) => action.actionId));
  const floatingPanelPrimaryActions = activeView?.run
    ? legalActionSplit.primaryActions.filter(
        (action) => !runActionIds.has(action.actionId),
      )
    : legalActionSplit.primaryActions;
  const floatingPanelContextualActions = activeView?.run
    ? selectedPanelContextActions.filter(
        (action) => !runActionIds.has(action.actionId),
      )
    : selectedPanelContextActions;
  const floatingPanelNeededDuringRun = Boolean(
    activeView?.run &&
    (activeView.pendingChoice ||
      floatingPanelPrimaryActions.length > 0 ||
      floatingPanelContextualActions.length > 0),
  );
  const { showFloatingActionPanel, showRunWindow } = boardOverlayVisibility({
    activeMatchIsGame,
    matchEnded,
    hasView: Boolean(activeView),
    phoneBoard,
    floating: actionPanelMode === "floating",
    runActive: Boolean(activeView?.run),
    inlineRun,
    pendingChoice: Boolean(activeView?.pendingChoice),
    floatingPanelNeededDuringRun,
  });
  const aiDecisionDebugMatchId =
    activeMatchIsGame && session && payload ? session.matchId : "";
  const showAiDecisionDebugOverlay = Boolean(
    activeMatchIsGame && aiDecisionDebugOverlayEnabled && session,
  );
  const aiDecisionDebugPreparationKey =
    aiDecisionDebugOverlayEnabled &&
    session &&
    payload &&
    aiTurnPresentation?.canAdvanceAi
      ? `${session.matchId}:${payload.matchVersion}:${payload.playerView.stateVersion}`
      : "";
  const aiDecisionDebugPreparationReady = Boolean(
    session &&
    payload &&
    preparedAiDecisionDebugMatchesState(preparedAiDecisionDebug, {
      matchId: session.matchId,
      matchVersion: payload.matchVersion,
      stateVersion: payload.playerView.stateVersion,
    }),
  );
  const aiDecisionDebugShouldWaitForPreparation = Boolean(
    aiDecisionDebugPreparationKey &&
    aiDecisionDebugWithoutPreviewKey !== aiDecisionDebugPreparationKey &&
    !aiDecisionDebugPreparationReady,
  );
  const aiDecisionDebugTrace = useMemo(
    () =>
      preparedAiDecisionDebug
        ? preparedAiDecisionDebugTrace(preparedAiDecisionDebug)
        : null,
    [preparedAiDecisionDebug],
  );
  const floatingPanelHasHiddenContextActions = Boolean(
    !activeView?.run &&
    legalActionSplit.contextualActions.length > 0 &&
    selectedActionContext?.kind !== "card",
  );
  const cardActionsFor = (card: VisibleCard): LegalAction[] => {
    if (!card.known) return [];
    return legalActionSplit.contextualActions.filter((action) =>
      actionMatchesContext(action, {
        kind: "card",
        id: card.instanceId,
        label: card.title ?? "Karte",
      }),
    );
  };

  const activeRunTargetIds = activeView ? runTargetServerIds(activeView) : [];
  const activeRunIceId = activeView ? activeRunIceInstanceId(activeView) : null;
  const hiddenContextHint = activeView
    ? runHiddenContextActionHint(activeView, legalActionSplit.contextualActions)
    : null;
  const ownRigGroups = activeView
    ? groupRunnerRigCards(activeView.own.rig ?? [], {
        includeEmptyProgramGroup: Boolean(
          runnerRigMemorySummary(activeView, "own"),
        ),
      })
    : [];
  const scoreAreaCardsBySide = (side: Side): VisibleCard[] => {
    if (!activeView) return [];
    return side === activeView.side
      ? activeView.own.scoreArea
      : activeView.opponent.scoreArea;
  };
  const agendaPointsBySide = (side: Side): number => {
    if (!activeView) return 0;
    return side === activeView.side
      ? activeView.own.agendaPoints
      : activeView.opponent.agendaPoints;
  };
  const toggleScoreAreaOverlay = (side: Side) => {
    setScoreAreaOverlays((value) => ({ ...value, [side]: !value[side] }));
  };
  const effectiveAgendaTarget = activeView?.agendaPointsToWin ?? 7;
  const activeMatchClassName = [
    "app",
    "activeMatch",
    topbarStickyEnabled && !phoneBoard ? "" : "topbarStickyDisabled",
    !phoneBoard && actionPanelMode === "floating"
      ? "actionPanelFloatingMode"
      : "",
    phoneBoard ? "phoneBoard" : "",
  ]
    .filter(Boolean)
    .join(" ");

  useEffect(() => {
    if (!aiDecisionDebugOverlayEnabled || !aiDecisionDebugMatchId) {
      setAiDecisionDebugStatus("off");
      setAiDecisionDebugError("");
      setPreparedAiDecisionDebug(null);
      setAiDecisionDebugTurnPlanTrace(null);
      return;
    }
    setAiDecisionDebugTurnPlanTrace(null);
    setAiDecisionDebugStatus("waiting");
    setAiDecisionDebugError("");
  }, [aiDecisionDebugOverlayEnabled, aiDecisionDebugMatchId]);

  useEffect(() => {
    if (!aiDecisionDebugPreparationKey || !session || !payload) {
      setPreparedAiDecisionDebug(null);
      setAiDecisionDebugWithoutPreviewKey("");
      return;
    }
    let current = true;
    setAiDecisionDebugStatus("activating");
    setAiDecisionDebugError("");
    setAiDecisionDebugWithoutPreviewKey("");
    void fetchPreparedAiDecisionDebug(session, payload)
      .then((prepared) => {
        if (!current) return;
        setPreparedAiDecisionDebug(prepared);
        if (prepared)
          setAiDecisionDebugTurnPlanTrace((retained) =>
            retainPreparedAiDecisionDebugTurnPlanTrace(retained, prepared),
          );
        setAiDecisionDebugWithoutPreviewKey(
          prepared ? "" : aiDecisionDebugPreparationKey,
        );
        setAiDecisionDebugStatus("live");
      })
      .catch((error) => {
        if (!current) return;
        setPreparedAiDecisionDebug(null);
        setAiDecisionDebugWithoutPreviewKey(aiDecisionDebugPreparationKey);
        setAiDecisionDebugStatus("error");
        setAiDecisionDebugError(
          error instanceof Error
            ? error.message
            : noticeT("aiPreparationFailed"),
        );
      });
    return () => {
      current = false;
    };
  }, [aiDecisionDebugPreparationKey, payload, session, noticeT]);

  useEffect(() => {
    if (!selectedActionContext) return;
    if (
      !activeView ||
      payload?.winner ||
      !actionContextStillVisible(selectedActionContext, activeView)
    )
      setSelectedActionContext(null);
  }, [activeView, payload?.winner, selectedActionContext]);

  useEffect(() => {
    if (!matchEnded) return;
    setSelectedActionContext(null);
    setFocusedCard(null);
    setScoreAreaOverlays((current) =>
      current.runner || current.corp ? { runner: false, corp: false } : current,
    );
    setActionCuePresentation({ current: null, queue: [] });
  }, [matchEnded, resultKey]);

  useEffect(() => {
    if (selectedActionContext?.kind !== "card") return;
    const closeCardActionMenu = (event: PointerEvent) => {
      if (isCardActionSurfaceTarget(event.target)) return;
      setSelectedActionContext(null);
    };
    window.addEventListener("pointerdown", closeCardActionMenu, {
      capture: true,
    });
    return () =>
      window.removeEventListener("pointerdown", closeCardActionMenu, {
        capture: true,
      });
  }, [selectedActionContext]);

  useEffect(() => {
    if (!payload || !activeView) return;
    const ownSide = activeView.side;
    const opponent = opponentSide(ownSide);
    const turnSide = actionSlotSideForView(activeView);
    const turnKey = {
      matchId: payload.matchId,
      turnSide,
      turnSerial: activeView.turnSerial,
    };
    const previousTurnKey = lastActionSlotTurnRef.current;
    const newTurn =
      !previousTurnKey ||
      previousTurnKey.matchId !== turnKey.matchId ||
      previousTurnKey.turnSide !== turnKey.turnSide ||
      previousTurnKey.turnSerial !== turnKey.turnSerial;
    lastActionSlotTurnRef.current = turnKey;

    setActionSlotCapacities((current) => {
      const next = { ...current };
      updateActionSlotCapacity(
        next,
        ownSide,
        activeView.own.clicks,
        turnSide === ownSide,
        newTurn,
        activeView.publicEvents,
      );
      updateActionSlotCapacity(
        next,
        opponent,
        activeView.opponent.clicks,
        turnSide === opponent,
        newTurn,
        activeView.publicEvents,
      );
      return next.runner === current.runner && next.corp === current.corp
        ? current
        : next;
    });
  }, [activeView, payload?.matchId]);

  useEffect(() => {
    if (entryTab === "decks") return;
    if (standardDeckTablePreviewId) setStandardDeckTablePreviewId(null);
    if (localDeckTableEditId) setLocalDeckTableEditId(null);
  }, [entryTab, localDeckTableEditId, standardDeckTablePreviewId]);

  const exposedCardHighlightIds = useAccessEvents({
    payload,
    exposedCardHighlightEnabled,
    pendingAccessContinuationRef,
    setPendingAccessPresentationEvents,
    dismissedAccessEventIds,
  });

  useEffect(() => {
    if (connection === "online") pendingAiAdvanceKeyRef.current = null;
  }, [connection]);

  useEffect(() => {
    if (payload?.pendingUndo) setUndoPanelOpen(true);
  }, [
    payload?.pendingUndo?.undoRequestId,
    payload?.pendingUndo?.needsResponse,
  ]);

  const updateLocalAiPacingMode = (mode: AiPacingMode) => {
    if (setLocalAiPacingMode(mode)) pendingAiAdvanceKeyRef.current = null;
  };

  useActionCueEvents({
    payload,
    matchStartLogoMatchId,
    resultKey,
    session,
    setActionCuePresentation,
    lastCueSoundIdRef,
    locallyPlayedActionSoundKeysRef,
    setDamageImpactQueue,
    pendingAiAdvanceKeyRef,
    setFocusedCard,
    audioEnabled,
    audioVolume,
    presentationIndexStatus,
    catalogDetailsById,
    cardLanguage,
    catalogCardPresentationsById,
    matchEnded,
    actionCuesEnabled,
    actionCueDisplayMode,
    automaticEffectCuesEnabled,
    chronicleTranslate,
  });

  useEffect(() => {
    const outcomeEventId = successfulRunOutcome?.eventId;
    const sourceDefinitionId = successfulRunOutcome?.sourceDefinitionId;
    if (!showSuccessfulRunOutcome || !outcomeEventId || !sourceDefinitionId)
      return;
    setActionCuePresentation((presentation) =>
      filterActionCues(
        presentation,
        (cue) =>
          !cueOwnsAction(cue) ||
          Boolean(cue.traceTagOutcome) ||
          (cue.eventId !== outcomeEventId &&
            cue.cardDefinitionId !== sourceDefinitionId),
      ),
    );
  }, [
    showSuccessfulRunOutcome,
    successfulRunOutcome?.eventId,
    successfulRunOutcome?.sourceDefinitionId,
  ]);

  useEffect(() => {
    if (!showAccessReveal) return;
    setActionCuePresentation((presentation) =>
      filterActionCues(
        presentation,
        (cue) => !accessPresentationOwnsActionCue(cue.actionType),
      ),
    );
  }, [accessReveal?.eventId, showAccessReveal]);

  useEffect(() => {
    if (
      !isAiVsAiMatch ||
      !showAccessReveal ||
      !accessReveal ||
      overlayPresentation.concludingAgendaAccessAwaitingConfirmation
    )
      return;
    const autoDismissMs = observerAccessAutoDismissMs({
      observerMode: isAiVsAiMatch,
      pacingMode: localAiPacingMode,
      configuredAutoDismissMs: actionCueAutoDismissMs,
    });
    if (autoDismissMs === null) return;
    const identity = accessReveal.identity;
    const timeout = window.setTimeout(
      () => dismissAccessPresentation(identity),
      autoDismissMs,
    );
    return () => window.clearTimeout(timeout);
  }, [
    accessReveal?.identity,
    accessReveal?.outcome?.eventId,
    actionCueAutoDismissMs,
    dismissAccessPresentation,
    isAiVsAiMatch,
    localAiPacingMode,
    overlayPresentation.concludingAgendaAccessAwaitingConfirmation,
    showAccessReveal,
  ]);

  useEffect(() => {
    if (
      actionCuePresentationBlocked ||
      currentActionCue ||
      actionCueQueue.length === 0
    )
      return;
    setActionCuePresentation((presentation) => {
      const [nextCue, ...rest] = presentation.queue;
      return presentation.current || !nextCue
        ? presentation
        : { current: nextCue, queue: rest };
    });
  }, [actionCueQueue.length, currentActionCue, actionCuePresentationBlocked]);

  useEffect(() => {
    if (
      !audioEnabled ||
      !currentActionCue?.sound ||
      actionCuePresentationBlocked ||
      lastCueSoundIdRef.current === currentActionCue.cueId
    )
      return;
    lastCueSoundIdRef.current = currentActionCue.cueId;
    playActionCueSound(
      currentActionCue.sound,
      audioVolume,
      currentActionCue.soundCount,
    );
  }, [
    actionCuePresentationBlocked,
    audioEnabled,
    audioVolume,
    currentActionCue,
  ]);

  const currentActionCueId = currentActionCue?.cueId;
  useEffect(() => {
    if (
      !currentActionCueId ||
      actionCuePresentationBlocked ||
      holdActionCue ||
      actionCueDurationMs === 0
    ) {
      activeCueClockRef.current = null;
      return;
    }
    const now = performance.now();
    const previous = activeCueClockRef.current;
    const startedAt =
      previous?.cueId === currentActionCueId ? previous.startedAt : now;
    activeCueClockRef.current = { cueId: currentActionCueId, startedAt };
    const timeout = window.setTimeout(
      () => dismissActionCue(currentActionCueId),
      Math.max(0, actionCueDurationMs - (now - startedAt)),
    );
    return () => window.clearTimeout(timeout);
  }, [
    actionCueDurationMs,
    actionCuePresentationBlocked,
    currentActionCueId,
    dismissActionCue,
    holdActionCue,
  ]);

  const feedback = { noticeT, setNotice, confirmNotice, localizedUserError };
  const transitions = matchTransitions({
    sessionState,
    storage: sessionStorage,
    presentMatchStartLogo,
  });
  const { createMatch, createSealedMatch, joinMatch, rejoinAccountGame } =
    matchEntry({
      feedback,
      onMatchStartNotice,
      getAccountResumeReadyId: (matchId) => getResumeReadyId(matchId),
      transitions,
      requests: matchEntryRequests,
      accountSession,
      gameT,
      locale,
      displayName,
      rememberDisplayName,
      setupPreferencesStatus: preferencesLoadFailed
        ? "failed"
        : preferencesLoading
          ? "loading"
          : "ready",
      seed,
      setSeed,
      deckPairPayload,
      host: {
        deckSelectionInvalid,
        storageCapacity: accountMatchCapacity,
        refreshStorageQuote: () => refreshOwnActiveMatches(true),
        standardDeckCatalogBlocksStart,
        accountMatchStartPreferencesLoadedFor,
        currentAccountMatchStartPreferences,
        accountMatchStartPreferencesBaselineRef,
        matchStart,
        aiTraceStartMode,
        countdownSeconds,
        practice,
        isPublic,
        spectatorsAllowed,
        replayChoice,
        effectiveStartMatchFormat,
        lobbySetup,
        seriesGamesPlanned,
        matchCardPool,
        rulesFormatId,
        traceRulesProfile,
        effectiveAgendaTarget,
        gameMode,
        playerClockMode,
        playerClockMinutes,
        playerClockGraceSeconds,
        playerClockGraceReset,
        aiDeckPolicyUsesPrimaryDeckSlots,
        aiDeckPolicy,
        playMode,
        testSetupMode,
        useSecondaryDeckSlots,
      },
      join: {
        replayChoice,
        closeSocket,
        setEntryTab,
        setActiveMatchWorkspace,
        refreshOpenLanMatches,
        joinMatchIdTrimmed,
        joinTokenTrimmed,
        canJoinViaOpenLan,
        preselectedDecks: joinPreselectedDecks,
        ...(joinLobbyOptions?.access === "pin"
          ? { lobbyPin: joinPin, clearPin: () => setJoinPin("") }
          : {}),
      },
    });
  const {
    restoreOnStart,
    reconnect,
    resumeRecentSession,
    discardRecentSession,
  } = matchRecovery({
    feedback,
    transitions,
    session,
    recentSession,
    setRecentSession,
    setConnection,
    reconnectSocket,
    setRecoveryTabSelected,
    selectStartTab,
    setEntryTab,
    setJoinLinkInput,
    setJoinMatchId,
    setJoinToken,
    setDisplayName: (name) =>
      setDisplayName(accountSession.account?.displayName ?? name),
    reconnectInFlightRef,
    ...(accountSession.account
      ? {
          accountRecovery: {
            requests: matchEntryRequests,
            displayName: accountSession.account.displayName,
          },
        }
      : {}),
  });
  const {
    startNextSeriesGame,
    forfeitBetweenGames,
    endAfterAiFailure,
    replayAfterAiFailure,
    cancelMatchLifecycle,
    completeLobbyCancellation,
    cancelPracticeLobby,
    leaveMatchLifecycle,
    recreateMatch,
    leaveMatch,
    copyJoinLink,
    renewJoinLink,
    copyReconnectLink,
    returnToStartFromGame,
    requestForfeitMatch,
    requestAbortMatch,
    matchInterruptionAction,
    returnToSavedGames,
    requestCancelSimulation,
    returnToMatchCreation,
    setRetentionProtection,
  } = matchLifecycle({
    accountCsrfToken: accountSession.csrfToken,
    feedback,
    transitions,
    session,
    payload,
    closeSocket,
    setConnection,
    setRecentSession,
    setSeriesTransitioning,
    setDismissedResultKey,
    selectStartTab,
    setEntryTab,
    setConfirmationDialog,
    updateLocalAiPacingMode,
    presentMatchStartLogo,
    canStartNextSeriesGame,
    seriesTransitioning,
    canCancelSimulation,
    isAiVsAiMatch,
  });

  const openNextSeriesPreparation = async () => {
    const sealedId = resultSummary?.series?.sealedSessionId;
    if (!sealedId) return startNextSeriesGame();
    if (!accountId || !session || seriesTransitioning) return;
    const binding = transitions.sessionState.captureSession();
    setSeriesTransitioning(true);
    try {
      const { session: preparation } = await loadSealed(sealedId);
      if (!transitions.sessionState.isCurrent(binding)) return;
      if (preparation.build?.phase !== "between") {
        setNotice(sealedT("requestFailed"));
        return;
      }
      returnToSavedGames();
      sealedEditorIdentity.current = preparation.sessionId;
      setSealedEditor({
        accountId,
        scope: workspaceScope,
        session: preparation,
      });
      setEntryTab("decks");
    } catch {
      if (transitions.sessionState.isCurrent(binding))
        setNotice(sealedT("requestFailed"));
    } finally {
      setSeriesTransitioning(false);
    }
  };
  const interruptionT = useTranslations("MatchInterruption");
  const [interruptionBusy, setInterruptionBusy] = useState(false);
  const interruptionLock = useRef(false);
  const sendInterruptionAction = async (
    action: PauseAction | "activity",
    requestId?: string,
  ) => {
    if (interruptionLock.current) return;
    interruptionLock.current = true;
    setInterruptionBusy(true);
    try {
      await matchInterruptionAction(action, requestId);
    } finally {
      interruptionLock.current = false;
      setInterruptionBusy(false);
    }
  };
  const requestConsciousPause = () => {
    if (
      !session ||
      !payload ||
      payload.matchInterruption ||
      payload.matchStatus !== "active"
    )
      return;
    if (session.mode === "human_vs_human") {
      void sendInterruptionAction("request");
      return;
    }
    const version = payload.matchVersion;
    const binding = sessionState.captureSession();
    void openSoloSaveDialog({
      matchId: session.matchId,
      refreshCapacity: () => refreshOwnActiveMatches(true),
      setDialog: setConfirmationDialog,
      t: interruptionT,
      onConfirm: async () => {
        const current = sessionState.getSnapshot().view;
        if (
          sessionState.isCurrent(binding) &&
          current?.matchId === session.matchId &&
          current.matchVersion === version
        )
          await sendInterruptionAction("request");
        else setNotice(interruptionT("pauseChanged"), "information");
      },
    });
  };
  const pendingResumeMatch = useRef<string | null>(null);
  const previouslyActiveMatch = useRef<string | null>(null);
  useEffect(() => {
    if (payload?.matchResumePending) {
      pendingResumeMatch.current = payload.matchId;
      return;
    }
    const failedHandoff = payload?.matchId === pendingResumeMatch.current;
    if (
      !payload?.matchInterruption &&
      payload?.matchStatus === "active" &&
      connection === "online"
    )
      previouslyActiveMatch.current = payload.matchId;
    if (!payload) previouslyActiveMatch.current = null;
    pendingResumeMatch.current = null;
    if (
      payload?.matchInterruption?.status === "interrupted" &&
      (failedHandoff ||
        previouslyActiveMatch.current !== payload.matchId ||
        payload.matchInterruption.reason === "agreed_pause" ||
        payload.matchInterruption.reason === "inactivity")
    ) {
      returnToSavedGames();
      void refreshOwnActiveMatches();
    }
  }, [
    payload?.matchId,
    payload?.matchInterruption?.status,
    payload?.matchInterruption?.reason,
    payload?.matchResumePending,
    connection,
    returnToSavedGames,
  ]);
  const sealedPvpMenu =
    !session &&
    entryTab === "decks" &&
    ownSealedEditor?.session.pvp === true &&
    (ownSealedEditor.session.status === "registered" ||
      Boolean(ownSealedEditor.session.build));
  const safeMenu =
    !session &&
    (entryTab === "games" || entryTab === "recent" || sealedPvpMenu);
  const waitingMatch =
    session &&
    payload?.matchInterruption?.status === "interrupted" &&
    payload.matchInterruption.reason === "offline" &&
    activeMatchWorkspace === "game";
  const readyAccount =
    accountSession.account &&
    accountSession.session &&
    !betaAccess.seatBlocked &&
    !practice &&
    !confirmationDialog &&
    (!selectedDeckDirty || sealedPvpMenu) &&
    !deckSwitch &&
    (!sealedDirty || sealedPvpMenu) &&
    (!matchEntryPending ||
      matchEntryPending.kind === "rejoin" ||
      (sealedPvpMenu && matchEntryPending.kind === "create")) &&
    (safeMenu || waitingMatch)
      ? {
          accountId: accountSession.account.accountId,
          sessionId: accountSession.session.sessionId,
          ...(waitingMatch && session
            ? { waitingMatchId: session.matchId }
            : sealedPvpMenu &&
                ownSealedEditor?.session.build?.phase === "between" &&
                ownSealedEditor.session.build.previousMatchId
              ? {
                  waitingMatchId: ownSealedEditor.session.build.previousMatchId,
                }
              : {}),
          ...(sealedPvpMenu && ownSealedEditor
            ? {
                preparationScope: ownSealedEditor.session.sessionId,
                preparationBusy: sealedDirty,
              }
            : {}),
          ...(matchEntryPending?.kind === "rejoin"
            ? { requestedMatchId: matchEntryPending.matchId }
            : {}),
        }
      : null;
  const getResumeReadyId = useAccountReadySocket(readyAccount, (resumed) => {
    const account = accountSession.account;
    if (!account || !readyAccount) return;
    if (
      session &&
      (session.matchId !== resumed.matchId ||
        !payload?.matchInterruption ||
        resumed.matchVersion < payload.matchVersion)
    )
      return;
    // A simultaneous local request for this exact match is superseded by the
    // selected server handoff. Its old HTTP result will lose its binding.
    const samePending =
      (matchEntryPending?.kind === "rejoin" &&
        matchEntryPending.matchId === resumed.matchId) ||
      (sealedPvpMenu && matchEntryPending?.kind === "create");
    const request = samePending
      ? null
      : matchEntryRequests.begin(
          { kind: "rejoin", matchId: resumed.matchId },
          matchEntryRequests.capture(),
        );
    if (!samePending && !request) return;
    try {
      closeSocket();
      transitions.openJoined(resumed, account.displayName);
      if (sealedPvpMenu) {
        sealedEditorIdentity.current = undefined;
        setSealedEditor(undefined);
        setSealedDirty(false);
      }
      setEntryTab("play");
      setActiveMatchWorkspace("game");
      confirmNotice(
        interruptionT("resumedByOpponent", {
          name: resumed.opponentStatus.displayName ?? interruptionT("opponent"),
        }),
      );
    } finally {
      request?.finish();
      if (samePending) matchEntryRequests.discardStale();
    }
  });

  useEffect(() => {
    // Only the guest relies exclusively on the host's broadcast.
    if (
      lobby?.matchStatus === "cancelled" &&
      lobby.lifecycleResult &&
      (lobby.lifecycleResult.actorSide !== lobby.side ||
        lobby.lifecycleResult.reason === "match_aborted" ||
        lobby.lifecycleResult.reason === "match_offline_timeout" ||
        lobby.lifecycleResult.reason === "ai_failure" ||
        lobby.lifecycleResult.reason === "series_forfeit" ||
        lobby.lifecycleResult.reason === "series_abandoned" ||
        lobby.lifecycleResult.reason === "series_timeout")
    )
      completeLobbyCancellation();
    if (
      payload?.matchStatus === "cancelled" &&
      (payload.lifecycleResult?.reason === "match_aborted" ||
        payload.lifecycleResult?.reason === "match_offline_timeout")
    )
      completeLobbyCancellation();
  }, [lobby, payload, completeLobbyCancellation]);

  const practiceAction = usePracticeHost(
    lobby,
    connection === "online",
    cancelPracticeLobby,
  );

  const practiceStatus = practiceId ? (
    <WaitingPractice
      matchId={practiceId}
      canExit={
        !matchEntryPending &&
        (!session || Boolean(payload && payload.matchStatus !== "active"))
      }
    />
  ) : null;

  function deckPairPayload(
    participant: "participant_a" | "participant_b",
    matchSeed: string | undefined,
  ) {
    const secondary = participant === "participant_b";
    return resolveMatchDeckPair({
      participant,
      seed: matchSeed,
      slots: secondary ? secondaryDeckSlots : primaryDeckSlots,
      ...matchDeckCatalog,
      savedFingerprints: savedDeckFingerprints,
      needsAi: (side) => slotNeedsAi(side, secondary),
      validateLocalDeck: validateDeckForMatch,
    });
  }

  const selectOpenLanMatch = (
    entry: PublicMatchEntry,
    verifiedPin?: string,
  ) => {
    if (entry.status !== "open" || session) return;
    setJoinPin(verifiedPin ?? "", entry.matchId);
    setEntryTab("play");
    selectStartTab("join");
    setJoinMatchId(entry.matchId);
    setJoinToken("");
    setJoinLinkInput("");
  };

  const playConfirmedActionAudio = (
    action: LegalAction,
    stateVersion: number,
  ) => {
    if (!audioEnabled) return;
    const sound = localActionSoundKind(action);
    if (!sound) return;
    playActionCueSound(sound, audioVolume);
    const keys = locallyPlayedActionSoundKeysRef.current;
    keys.add(localActionSoundKey(action.side, stateVersion, action.type));
    const oldestKey = keys.values().next().value;
    if (keys.size > 20 && oldestKey) keys.delete(oldestKey);
  };

  const submitAction = (
    action: LegalAction,
    options: {
      confirmationAudio?: boolean;
      confirmed?: boolean;
      selectedChoices?: MatchChoiceSelection;
    } = {},
  ): boolean => {
    if (
      (outermostIceReviewOpen && !options.selectedChoices) ||
      actionPending ||
      !windowHoldReady
    )
      return false;
    const submission = bindHumanAction(
      matchSnapshot,
      sessionState.getSnapshot(),
      action,
      options.selectedChoices,
    );
    if (!submission || !ensureSocketConnected()) return false;
    if (
      !options.confirmed &&
      !options.selectedChoices &&
      actionNeedsRegionReplacementConfirmation(action)
    ) {
      setConfirmationDialog({
        title: noticeT("replaceRegionTitle"),
        message: noticeT("replaceRegionMessage"),
        confirmLabel: noticeT("continue"),
        onConfirm: () => {
          submitAction(action, { ...options, confirmed: true });
        },
      });
      return false;
    }
    const { clientKnownStateVersion: stateVersion, side, matchId } = submission;
    const sent = submitMatchAction(
      {
        ...submission,
        idempotencyKey: `${side}-${stateVersion}-${submission.actionId}-${runtimeRandomId()}`,
      },
      options.confirmationAudio !== false
        ? () => playConfirmedActionAudio(action, stateVersion)
        : undefined,
    );
    if (!sent || options.selectedChoices) return sent;
    if (
      selectedActionContext &&
      actionMatchesContext(action, selectedActionContext)
    )
      setSelectedActionContext(null);
    recordPaymentAction(matchId, action, stateVersion);
    return true;
  };

  useAccessContinuation({
    session,
    payload,
    connection,
    actionPending,
    pendingAccessContinuationRef,
    latestEventId: latestAccessRevealEvent?.eventId,
    dismissAccessPresentation,
    submitAction,
  });

  const {
    paymentSupportPreselection,
    togglePaymentSupportAbility,
    clearContinuation,
    clearPayments,
    recordPaymentAction,
  } = usePaymentSupport({
    session,
    payload,
    connection,
    submitAction,
    noticeT,
    setNotice,
  });

  useEffect(() => {
    if (
      corpRunAutoPassKey &&
      corpRunAutoPassKey !== currentCorpRunAutoPassKey
    ) {
      setCorpRunAutoPassKey(null);
    }
  }, [corpRunAutoPassKey, currentCorpRunAutoPassKey]);

  const submitChoiceOption = (
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionId: SelectionId,
  ) => submitChoiceOptions(action, choiceId, [selectedOptionId]);

  const submitChoiceOptions = (
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionIds: SelectionId[],
    options: {
      confirmationAudio?: boolean;
      selectedOptionAmounts?: number[];
    } = {},
  ): boolean => {
    if (
      !isMatchOfferId(choiceId) ||
      !selectedOptionIds.every(isMatchOfferId) ||
      payload?.playerView.pendingChoice?.choiceId !== choiceId
    )
      return false;
    return submitAction(action, {
      confirmationAudio: options.confirmationAudio !== false,
      selectedChoices: {
        choiceId,
        selectedOptionIds,
        ...(options.selectedOptionAmounts === undefined
          ? {}
          : { selectedOptionAmounts: options.selectedOptionAmounts }),
      },
    });
  };

  useAutomaticActions({
    session,
    payload,
    connection,
    corpRunAutoPassKey,
    gameplaySettingsLoaded,
    reinforcedWindowHoldEnabled: windowHoldMode === "reinforced",
    autoCorpMandatoryDrawEnabled,
    autoEndTurnEnabled,
    autoDiscardEnabled,
    activeDiscardChoice,
    selectedDiscardOptionIds,
    submitAction,
    submitChoiceOptions,
    overlays: {
      accessRevealVisible: showAccessReveal || showSuccessfulRunOutcome,
      exposeReviewVisible: showExposeReview,
      damageImpactVisible: Boolean(currentDamageImpact),
      confirmationVisible: Boolean(confirmationDialog),
      actionCueVisible: Boolean(currentActionCue) || actionCueQueue.length > 0,
    },
  });
  useAutomaticTurnStartOrder({
    matchId: session?.matchId,
    view: payload?.playerView,
    settings: turnStartOrderSettings,
    disabled:
      actionInputDisabled ||
      !isCurrentPlay(session, payload) ||
      Boolean(confirmationDialog) ||
      aiTurnPresentation?.activeAiSide === session?.side,
    submit: (action, choiceId, ids) =>
      submitChoiceOptions(action, choiceId, ids, { confirmationAudio: false }),
  });

  const advanceAi = (automatic = false): boolean => {
    if (
      aiAdvance.isInFlight() ||
      (automatic && priorityWindowHoldEnabled) ||
      !session ||
      !payload ||
      payload.matchResumePending ||
      payload.matchInterruption ||
      !isCurrentPlay(session, payload) ||
      !windowHoldReady ||
      !aiTurnPresentation?.canAdvanceAi
    )
      return false;
    if (aiDecisionDebugShouldWaitForPreparation) {
      publish({ source:"ai", kind:"information", cause:`prepare:${payload.playerView.stateVersion}`, text:noticeT("aiPreparing"), area:"game", matchId:payload.matchId, side:payload.side, once:true });
      return false;
    }
    if (!ensureSocketConnected()) return false;
    try {
      const sent = sendAiAdvance(
        () =>
          sendSocketMessage("advance_ai", {
            knownStateVersion: payload.playerView.stateVersion,
            knownMatchVersion: payload.matchVersion,
            mode: aiAdvanceRequestMode(aiPacingTrigger, isAiVsAiMatch),
          }),
        () => {
          aiAdvance.sent(automatic);
          setPreparedAiDecisionDebug(null);
          dismissActionCueForAiAdvance();
        },
      );
      if (!sent) reportAiSendFailure(payload);
      else {
        const version = payload.playerView.stateVersion;
        const aiSide = aiTurnPresentation.activeAiSide;
        if (aiSide && history.entries.some((entry) => entry.source === "ai" && entry.cause === `ai_send:${version}` &&
          entry.matchId === payload.matchId && entry.side === payload.side && entry.resolvedAt === undefined)) {
          retryAiFailureBinding.current = { matchId:payload.matchId, side:payload.side, stateVersion:version, aiSide, revision:matchSnapshot.revision };
        }
      }
      return sent;
    } catch {
      pendingAiAdvanceKeyRef.current = null;
      reportAiSendFailure(payload);
      return false;
    }
  };
  function reportAiSendFailure(current: NonNullable<typeof payload>) {
    publish({source:"ai",kind:"error",cause:`ai_send:${current.playerView.stateVersion}`,text:noticeT("aiStepFailed"),area:"game",
      matchId:current.matchId,side:current.side,minVersion:current.playerView.stateVersion});
  }
  useAiPacing({
    payload,
    session,
    connection,
    canAdvance:
      aiPacingSettingsReady &&
      gameplaySettingsLoaded &&
      windowHoldReady &&
      aiTurnPresentation?.canAdvanceAi === true,
    priorityWindowHoldEnabled,
    humanCorpRunServerActionBlocksAiPacing,
    aiDecisionDebugShouldWaitForPreparation,
    interactionPresentationBlocked,
    traceTagConfirmationRequired,
    localAiPacingMode: aiPacingTrigger,
    hasPendingCue: Boolean(currentActionCue) || actionCueQueue.length > 0,
    actionCueAutoDismissMs,
    pendingAiAdvanceKeyRef,
    advanceAi: () => advanceAi(true),
    isAiVsAiMatch,
    aiPacingFallbackDelay,
    setAiPacingFallbackVisible,
  });
  const requestUndo = () => {
    if (!payload || latestEventId === undefined || !ensureSocketConnected())
      return;
    clearPayments();
    pendingAccessContinuationRef.current = null;
    setUndoNotice("");
    sendSocketMessage("request_undo", {
      targetEventId: latestEventId,
      clientKnownMatchVersion: payload.matchVersion,
    });
  };

  const resolveUndo = (accepted: boolean) => {
    if (!payload?.pendingUndo || !ensureSocketConnected()) return;
    if (accepted) {
      clearPayments();
      pendingAccessContinuationRef.current = null;
    }
    setUndoNotice("");
    sendSocketMessage(accepted ? "accept_undo" : "decline_undo", {
      undoRequestId: payload.pendingUndo.undoRequestId,
    });
  };

  const updateDisplayName = (value: string) => {
    if (accountSession.account) return;
    if (rememberDisplayName(value)) setDisplayName(value);
  };

  function switchDeckWorkspace(switchTo: () => void, checkPersonal = true) {
    if (deckSwitchLock.current || deckSwitch) return;
    const sealed = ownSealedEditor ? sealedEditorHandle.current : null;
    if (
      sealed?.busy ||
      (ownSealedEditor && sealedDirty && !sealed) ||
      (!sealed && accountDeckBusy && checkPersonal)
    )
      return;
    const source = sealed?.dirty
      ? sealed
      : !ownSealedEditor && checkPersonal && selectedDeckDirty && selectedDeck
        ? {
            name: selectedDeck.name,
            timed: false,
            save: saveSelectedDeck,
            discard: discardSelectedDeck,
          }
        : undefined;
    if (!source) {
      switchTo();
      return;
    }
    setDeckSwitch({
      binding: workspaceBinding,
      name: source.name,
      timed: source.timed,
      save: source.save,
      discard: source.discard,
      switchTo,
    });
  }
  async function resolveDeckSwitch(choice: "save" | "discard" | "stay") {
    if (
      deckSwitchLock.current ||
      !deckSwitch ||
      deckSwitch.binding !== sealedWorkspaceCache.current
    )
      return;
    if (choice === "stay") {
      setDeckSwitch(undefined);
      return;
    }
    const request = deckSwitch;
    deckSwitchLock.current = true;
    setDeckSwitchBusy(true);
    try {
      await resolveWorkspaceSwitch(
        request,
        choice,
        () => request.binding === sealedWorkspaceCache.current,
      );
      if (request.binding === sealedWorkspaceCache.current)
        setDeckSwitch(undefined);
    } finally {
      deckSwitchLock.current = false;
      setDeckSwitchBusy(false);
    }
  }
  openAccountFromHash.current = () => {
    if (ownSealedEditor) leaveSealedWorkspace("account");
    else setEntryTab("account");
  };
  const deckWorkspaceNavigation = (
    <DeckWorkspaceNavigation
      key={workspaceScope ?? "guest"}
      accountId={accountId}
      current={ownSealedEditor?.session}
      onPersonal={() => {
        if (ownSealedEditor) leaveSealedWorkspace("decks");
        else setStandardDeckTablePreviewId(null);
      }}
      onOpen={openSealedWorkspace}
      onPreparation={() => {
        if (ownSealedEditor) leaveSealedWorkspace("play", true);
        else {
          setDeckAcquisition("sealed");
          setEntryTab("play");
        }
      }}
    />
  );

  function openSealedWorkspace(view: SealedSessionView) {
    if (!accountId || ownSealedEditor?.session.sessionId === view.sessionId)
      return;
    switchDeckWorkspace(() => {
      if (workspaceBinding !== sealedWorkspaceCache.current) return;
      setSealedDirty(false);
      sealedEditorIdentity.current = view.sessionId;
      setSealedEditor({ accountId, scope: workspaceScope, session: view });
      setEntryTab("decks");
      dismissNotice();
    });
  }
  function leaveSealedWorkspace(tab: EntryTab, prepare = false) {
    switchDeckWorkspace(() => {
      setSealedDirty(false);
      sealedEditorIdentity.current = undefined;
      setSealedEditor(undefined);
      if (tab === "decks") {
        setStandardDeckTablePreviewId(null);
        setLocalDeckTableEditId(null);
      }
      setEntryTab(tab);
      if (prepare) setDeckAcquisition("sealed");
      dismissNotice();
    }, false);
  }
  const openStandardDeckOnTable = (standardDeckId: string) => {
    if (!standardDecks.some((deck) => deck.standardDeckId === standardDeckId)) {
      setNotice(noticeT("standardDecksUnavailable"));
      return;
    }
    switchDeckWorkspace(() => {
      sealedEditorIdentity.current = undefined;
      setSealedEditor(undefined);
      setSealedDirty(false);
      setLocalDeckTableEditId(null);
      setStandardDeckTablePreviewId(standardDeckId);
      setEntryTab("decks");
      dismissNotice();
    });
  };

  const openLocalDeckOnTable = (deckId: string) => {
    if (!localDecks.some((deck) => deck.deckId === deckId)) {
      setNotice(noticeT("personalDeckNotFound"));
      return;
    }
    switchDeckWorkspace(() => {
      sealedEditorIdentity.current = undefined;
      setSealedEditor(undefined);
      setSealedDirty(false);
      setStandardDeckTablePreviewId(null);
      setSelectedLocalDeckId(deckId);
      setLocalDeckTableEditId(deckId);
      setEntryTab("decks");
      dismissNotice();
    });
  };

  const closeStandardDeckTablePreview = () => {
    setStandardDeckTablePreviewId(null);
    setEntryTab("play");
  };

  const finishStandardDeckTablePreviewCopy = () => {
    setStandardDeckTablePreviewId(null);
    setEntryTab("decks");
  };

  const validateSelectedDeck = async () => {
    if (!selectedDeck) return;
    const result = await fetch("/api/decks/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deck: selectedDeck, snapshot: false }),
    }).then((response) => response.json() as Promise<DeckValidationResponse>);
    if (result.error) {
      setNotice(noticeT("deckNeedsCorrections"));
      return;
    }
    setDeckValidation(result.validation);
    setValidatedSnapshot(result.snapshot);
    if (result.validation.ok) confirmNotice(noticeT("deckValidated"));
    else setNotice(noticeT("deckNeedsCorrections"));
  };

  const useValidatedDeckForMatch = async () => {
    if (!selectedDeck) return;
    try {
      const snapshot = await validateDeckForMatch(selectedDeck);
      setValidatedSnapshot(snapshot);
      selectDeckForSide(selectedDeck);
      setEntryTab("play");
      confirmNotice(noticeT("snapshotForSetup"));
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : noticeT("deckNeedsCorrections"),
      );
    }
  };

  const useValidatedDeckForNextMatch = () => {
    if (!validatedSnapshot) return;
    if (validatedSnapshot.side === "runner") {
      setRunnerLocalSnapshot(validatedSnapshot);
    } else {
      setCorpLocalSnapshot(validatedSnapshot);
    }
    if (selectedDeck) selectDeckForSide(selectedDeck);
    confirmNotice(noticeT("snapshotForNext"));
  };

  function clearDeckValidation() {
    setDeckValidation(null);
    setValidatedSnapshot(null);
  }

  async function validateDeckForMatch(
    deck: EditableDeck,
  ): Promise<DeckSnapshot> {
    if (selectionCardPool === undefined)
      throw new JoinCardPoolError("join_info_card_pool_missing");
    const result = await fetch("/api/decks/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        deck,
        matchCardPool: selectionCardPool,
        rulesFormatId: selectionRulesFormat,
      }),
    }).then((response) => response.json() as Promise<DeckValidationResponse>);
    if (result.error) throw new Error(result.error.message);
    if (!result.validation.ok || !result.snapshot) {
      const details = localizedDeckValidationIssues(
        result.validation,
        deckIssueT,
        { cards: catalogCardPresentationsById, cardLanguage },
      ).join(" ");
      throw new Error(
        deckValidationT("notMatchReady", { name: deck.name, details }),
      );
    }
    if (deck.side === "runner") setRunnerLocalSnapshot(result.snapshot);
    else setCorpLocalSnapshot(result.snapshot);
    return result.snapshot;
  }

  function applyServerMessage(
    message: ServerMessage,
    source: MatchSessionBinding,
  ) {
    applyMatchMessage(message, {
      sessionState,
      storage: sessionStorage,
      source,
      onMatchNotice: onMatchEvent,
      setAiFailure,
      presentMatchStartLogo,
      setRecentSession,
      setUndoNotice,
      setUndoPanelOpen,
      localizedUserError,
      clearAiAdvance: () => {
        pendingAiAdvanceKeyRef.current = null;
        if (message.type === "error") aiAdvance.clear();
      },
      clearContinuation,
      clearPayments,
    });
  }

  const badge = sessionStatus(
    Boolean(accountSession.account),
    Boolean(session && (payload || lobby)),
    connection,
    serverUnavailable,
    payload?.humanAiInterruption !== undefined ||
      payload?.matchInterruption?.status === "interrupted",
  );
  const statusText = badge ? gameT(badge.label) : "";
  const informationT = useTranslations("AppShell.information");
  const deckModeT = useTranslations("Games.deckMode");
  const informationAccess: InformationAccess = {
    inMatch: Boolean(session && payload && activeView && activeMatchIsGame),
    open: informationTab !== null,
    unread: history.unread,
    onOpen: () => setInformationTab(session && payload && activeView && activeMatchIsGame ? "match" : "messages"),
  };
  const remedy = (entry: NoticeEntry) => {
    if (entry.source === "decks" && entry.cause === "personal_load") {
      return <button type="button" className="button" disabled={!localDecksLoaded} onClick={reloadPersonalDecks}>{informationT("retryDecks")}</button>;
    }
    if (entry.source === "decks" && selectedDeck && entry.cause === `save:${selectedDeck.deckId}`) {
      return <button type="button" className="button" disabled={accountDeckBusy} onClick={() => void saveSelectedDeck()}>{catalogT("retry")}</button>;
    }
    if (entry.source === "catalog" && entry.cause === "presentation_index") {
      return <button type="button" className="button" onClick={retryPresentationIndex}>{catalogT("retry")}</button>;
    }
    if (entry.source === "catalog" && entry.cause === "deck_catalog") {
      return <button type="button" className="button" onClick={retryDeckCatalog}>{catalogT("retry")}</button>;
    }
    if (entry.source === "catalog" && entry.cause === "standard_decks") {
      return <button type="button" className="button" onClick={reloadStandardDeckCatalog}>{catalogT("retry")}</button>;
    }
    if (entry.source === "storage" && entry.cause.startsWith("session:") && storageSnapshot.issues.some((issue) => entry.cause === `session:${issue.target}:${issue.operation}`)) {
      return <button type="button" className="button" onClick={retrySessionStorage}>{catalogT("retry")}</button>;
    }
    if (entry.source === "connection" && entry.kind === "critical" && entry.resolvedAt === undefined &&
        connection === "offline" && session?.matchId === entry.matchId && session?.side === entry.side && canReconnect) {
      return <button type="button" className="button" data-manual-reconnect onClick={reconnect}>{gameT("reconnect")}</button>;
    }
    return null;
  };
  const informationMessages = <NoticeHistory entries={history.entries}
    matchId={payload?.matchId} onRead={history.markRead}
    remedy={remedy} storageFailed={history.storageFailed} />;
  const noticeSurface = <NoticeSurface compact={Boolean(session && payload && activeMatchIsGame)} problems={history.visibleProblems} success={history.success}
    onDismiss={history.dismiss} onCollapse={history.toggleCollapse} remedy={remedy}
    openHistory={() => setInformationTab("messages")} storageFailed={history.storageFailed} />;


  const showingSessionRecovery = Boolean(session && !payload && !lobby);
  const canResumeRecentSession = Boolean(
    recentSession &&
    storageSnapshot.issues.length === 0 &&
    storageSnapshot.storedSession.status === "ready" &&
    storageSnapshot.storedSession.value?.matchId === recentSession.matchId &&
    storageSnapshot.storedSession.value?.side === recentSession.side,
  );

  const { handCardsStyle, boardLaneStyle, zoneCardsStyle, ownRigCardsStyle } =
    useBoardCardStyles(cardScale);

  const audioLab = audioLabEnabled ? (
    <AudioLab
      audioEnabled={audioEnabled}
      audioVolume={masterVolume}
      onAudioEnabled={updateAudioEnabled}
      onAudioVolume={setAudioVolume}
    />
  ) : null;
  const provideBoardLayout = (children: ReactNode) => {
    const content = (
      <WindowHoldControls
        mode={windowHoldMode}
        setMode={setWindowHoldMode}
        pending={Boolean(session) && !windowHoldReady}
      >
        <CardScaleSettingsContext.Provider value={cardScale}>
          <CatalogCardPresentationsProvider
            value={catalogCardPresentationsById}
          >
            <CardImagePreferenceContext.Provider
              value={{ cardLanguage, cardImageSourcePreference, showSetBadges }}
            >
              <CardTooltipSettingsContext.Provider
                value={{
                  hoverOpenDelayMs: cardTooltipHoverDelayMs,
                  mode: cardTooltipMode,
                  language: cardTooltipLanguage,
                }}
              >
                <DeckPerformanceContext.Provider
                  value={{
                    standards: standardDecks,
                    personal: localDecks,
                    saved: savedDeckFingerprints,
                    account: Boolean(accountSession.account),
                    session: accountSession.session?.sessionId,
                  }}
                >
                  <ActionCardPreviewContext.Provider
                    value={actionCardId !== undefined}
                  >
                    {children}
                  </ActionCardPreviewContext.Provider>
                </DeckPerformanceContext.Provider>
              </CardTooltipSettingsContext.Provider>
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </CardScaleSettingsContext.Provider>
      </WindowHoldControls>
    );
    return (
      <WorkspaceReloadContext.Provider
        value={{
          hasUnsavedDecks:
            (Boolean(ownSealedEditor) && sealedDirty) ||
            localDecks.some(
              (deck) =>
                savedDeckFingerprints[deck.deckId] !== deckFingerprint(deck),
            ),
        }}
      >
        <BoardLayoutContext.Provider value={boardLayout}>
          {resourceNotices}
          {session && payload && activeView ? (
            <MatchClockProvider
              matchId={payload.matchId}
              matchVersion={payload.matchVersion}
              side={payload.side}
              updates={playerClockUpdates}
              snapshot={payload.playerClock}
            >
              {content}
            </MatchClockProvider>
          ) : (
            content
          )}
        </BoardLayoutContext.Provider>
      </WorkspaceReloadContext.Provider>
    );
  };
  const observeStorageProblem = useCallback((cause: string, text: string) => observeProblem({
    source: "storage", kind: "error", cause, text, area: "storage-owner",
  }), [observeProblem]);
  const resolveStorageProblem = useCallback((cause: string) => resolve("storage", cause), [resolve]);
  const preferenceNotices = (
    <PreferenceStorageNotice
      onObserve={observeStorageProblem}
      onResolved={resolveStorageProblem}
      issues={[
        ...profileIssues,
        ...cardStorageIssues,
        ...audioStorageIssues,
        ...cueStorageIssues,
        ...gameplayStorageIssues,
        ...scaleStorageIssues,
        ...shellStorageIssues,
        ...setupStorageIssues,
        ...publicGamesStorageIssues,
      ]}
    />
  );
  useEffect(() => {
    if (storageSnapshot.storedSession.status === "ready") resolve("storage", "session:tab-session:read");
  }, [storageSnapshot.storedSession.status, resolve]);
  const retrySessionStorage = () => {
    sessionStorage.retry();
    const recent = sessionStorage.readRecent();
    if (recent.ok) { setRecentSession(recent.value); resolve("storage", "session:recent-sessions:read"); }
    if (startupStorageError && !sessionState.getSnapshot().session)
      void restoreStartup();
  };
  const sessionStorageNotice = (
    <SessionStorageNotice
      onObserve={observeStorageProblem}
      issues={storageSnapshot.issues}
      hasActiveSession={Boolean(session)}
      onRetry={retrySessionStorage}
    />
  );
  const resourceNotices = (
    <>
      {preferenceNotices}
      {sessionStorageNotice}
      {startupStorageError &&
      storageSnapshot.issues.length === 0 &&
      !session ? (
        <section className="notice" role="alert">
          <p>{noticeT("sessionStorageReadFailed")}</p>
          <button
            type="button"
            onClick={() => {
              setNotice("");
              retrySessionStorage();
            }}
          >
            {catalogT("retry")}
          </button>
        </section>
      ) : null}
      {presentationIndexStatus === "error" ? (
        <section className="notice" role="alert">
          <p>{catalogT("loadFailed")}</p>
          <button type="button" onClick={retryPresentationIndex}>
            {catalogT("retry")}
          </button>
        </section>
      ) : null}
    </>
  );
  const publicGamesPanelProps = {
    settings: publicGamesSettings,
    onSettings: setPublicGamesSettings,
    matches: openLanMatches,
    loading: openLanLoading,
    error: openLanError || activeGamesError || "",
    updatedAt: openLanUpdatedAt,
    rejoinableMatchIds: practice
      ? []
      : accountActiveMatches
          .filter((entry) => entry.isPublic && entry.status === "active")
          .map((entry) => entry.matchId),
    rejoiningMatchId: accountRejoiningMatchId,
    onRefresh: () => void refreshOpenLanMatches(),
    onJoinOpen: selectOpenLanMatch,
    onRejoin: rejoinAccountGame,
  } satisfies Omit<ComponentProps<typeof PublicGamesPanel>, "canJoinOpen">;
  const deckEditorPanelProps = {
    ...deckEditorControls(
      deckEditorMode,
      setDeckEditorMode,
      deckLibraryFilters,
      setDeckLibraryFilters,
      reloadStandardDeckCatalog,
      Boolean(accountSession.account),
      copyStandardToAccount,
    ),
    localDecks,
    selectedDeck,
    selectedDeckDirty,
    storagePath: deckLibraryStoragePath,
    validation: deckValidation,
    validatedSnapshot,
    playableCards: playableCatalogCards,
    cardDetailsById: deckCatalogDetailsById,
    catalogStatus: deckCatalogStatus,
    onRetryCatalog: retryDeckCatalog,
    importText: deckImportText,
    exportText: deckExportText,
    onCreateEmpty: createEmptyDeck,
    onSelectDeck: setSelectedLocalDeckId,
    onUpdateDeck: updateSelectedDeck,
    onSave: saveSelectedDeck,
    onUpdateQuantity: updateDeckCardQuantity,
    onDuplicate: duplicateSelectedDeck,
    onDelete: deleteSelectedDeck,
    onValidate: validateSelectedDeck,
    onExport: exportSelectedDeck,
    onImportText: setDeckImportText,
    onImport: importLocalDeck,
    standardDecks,
    standardDeckCatalogPhase: standardDeckCatalogState.phase,
    standardDeckCatalogRefreshing: standardDeckCatalogState.refreshing,
    standardCopyBusy: accountDeckBusy,
    saveBusy: accountDeckBusy,
    libraryReady,
    standardDeckPreview: standardDeckTablePreview,
    openLocalDeckOnTableId: localDeckTableEditId,
    onLocalDeckTableOpened: () => setLocalDeckTableEditId(null),
    onCloseStandardDeckPreview: closeStandardDeckTablePreview,
    onStandardDeckPreviewCopied: finishStandardDeckTablePreviewCopy,
  } satisfies Omit<ComponentProps<typeof DeckEditorPanel>, "onUseForMatch">;
  const continueGames = (waitingLobbyOnly: boolean) =>
    accountSession.account && !practice ? (
      <>
        <ContinueGames
          matches={accountActiveMatches}
          capacity={accountMatchCapacity}
          pending={accountRejoiningMatchId}
          loading={openLanLoading}
          error={activeGamesError}
          onResume={(entry) => {
            if (
              entry.matchId === session?.matchId &&
              connection === "online" &&
              !entry.matchInterruption
            ) {
              if (lobby) {
                setEntryTab("play");
                return;
              }
              if (payload) {
                setActiveMatchWorkspace("game");
                return;
              }
            }
            void rejoinAccountGame(entry);
          }}
          waitingLobbyOnly={waitingLobbyOnly}
        />
        {!waitingLobbyOnly ? (
          <SealedAccountPreparations
            key={workspaceScope ?? "guest"}
            accountId={accountId}
            csrf={accountSession.csrfToken}
            onOpen={openSealedWorkspace}
          />
        ) : null}
      </>
    ) : null;
  const recentGamesPanelProps = {
    activeGames: continueGames(false),
    results: recentGameResults,
    loading: recentGameResultsLoading,
    error: recentGameResultsError,
    updatedAt: recentGameResultsUpdatedAt,
    accountMode: Boolean(accountSession.account),
    onRefresh: () => {
      void refreshRecentGameResults();
      void refreshOwnActiveMatches();
    },
  } satisfies ComponentProps<typeof RecentGamesPanel>;
  const publicReporting =
    accountSession.accessPolicy?.issueReportingEnabled === true;
  const privateDiagnostics =
    accountSession.accessPolicy?.privateDiagnosticReportingEnabled === true;
  const reportCsrf =
    (publicReporting || privateDiagnostics) && accountSession.account
      ? accountSession.csrfToken
      : undefined;
  const optionsPanelProps = {
    actionCueAutoDismissMs,
    actionCueDisplayMode,
    actionCuesEnabled,
    automaticEffectCuesEnabled,
    autoCorpMandatoryDrawEnabled,
    autoDiscardEnabled,
    autoEndTurnEnabled,
    topbarStickyEnabled,
    cyberspaceBackgroundEnabled,
    actionPanelMode,
    handPlacement,
    aiDecisionDebugOverlayEnabled,
    exposedCardHighlightEnabled,
    playableHandHighlightEnabled,
    audioEnabled,
    audioVolume: masterVolume,
    muteInBackground,
    onMuteInBackground: setMuteInBackground,
    cardTooltipHoverDelayMs,
    cardTooltipMode,
    cardTooltipLanguage,
    cardTooltipScalePercent: cardScale.tooltipPercent,
    cardHandScalePercent: cardScale.handPercent,
    cardBoardScalePercent: cardScale.boardPercent,
    cardDisplayMode,
    cardLanguage,
    cardImageSourcePreference,
    showSetBadges,
    chronicleDetailMode,
    colorScheme,
    cuePosition,
    aiPacingMode: localAiPacingMode,
    simulationPacing,
    onActionCueAutoDismissMs: setActionCueAutoDismissMs,
    onActionCueDisplayMode: setActionCueDisplayMode,
    onActionCuesEnabled: setActionCuesEnabled,
    onAutomaticEffectCuesEnabled: setAutomaticEffectCuesEnabled,
    onAutoCorpMandatoryDrawEnabled: setAutoCorpMandatoryDrawEnabled,
    onAutoDiscardEnabled: setAutoDiscardEnabled,
    onAutoEndTurnEnabled: setAutoEndTurnEnabled,
    onTopbarStickyEnabled: setTopbarStickyEnabled,
    onCyberspaceBackgroundEnabled: setCyberspaceBackgroundEnabled,
    onActionPanelMode: setActionPanelMode,
    onHandPlacement: setHandPlacement,
    onAiDecisionDebugOverlayEnabled: setAiDecisionDebugOverlayEnabled,
    onExposedCardHighlightEnabled: setExposedCardHighlightEnabled,
    onPlayableHandHighlightEnabled: setPlayableHandHighlightEnabled,
    onAudioEnabled: updateAudioEnabled,
    onAudioVolume: setAudioVolume,
    audioMix,
    onAudioMix: setAudioMix,
    onCardTooltipHoverDelayMs: setCardTooltipHoverDelayMs,
    onCardTooltipMode: setCardTooltipMode,
    onCardTooltipLanguage: setCardTooltipLanguage,
    onCardTooltipScalePercent: setCardTooltipScalePercent,
    onCardHandScalePercent: setCardHandScalePercent,
    onCardBoardScalePercent: setCardBoardScalePercent,
    onCardDisplayMode: setCardDisplayMode,
    onCardLanguage: setCardLanguage,
    onCardImageSourcePreference: setCardImageSourcePreference,
    onShowSetBadges: setShowSetBadges,
    followActionCard,
    onFollowActionCard: setFollowActionCard,
    onChronicleDetailMode: setChronicleDetailMode,
    onColorScheme: setColorScheme,
    onCuePosition: setCuePosition,
    onAiPacingMode: updateLocalAiPacingMode,
    legalPages: accountSession.accessPolicy?.legalPages,
  } satisfies ComponentProps<typeof OptionsPanel>;
  if (!session || !payload || !activeView) {
    const participantProps = {
      displayName,
      identityKind: accountSession.account ? "account" : "guest",
      runnerSnapshots: runnerDeckSlotSnapshots,
      corpSnapshots: corpDeckSlotSnapshots,
      localDecks: matchStartLocalDecks,
      decksLoaded:
        localDecksLoaded &&
        standardDecksLoaded &&
        standardDeckCatalogState.hasUsableCatalog &&
        !preferencesLoading &&
        !preferencesLoadFailed,
      participantBRunnerDeckSource,
      participantBCorpDeckSource,
      selectedParticipantBRunnerSnapshotId,
      selectedParticipantBCorpSnapshotId,
      selectedParticipantBRunnerLocalDeckId,
      selectedParticipantBCorpLocalDeckId,
      onDisplayName: updateDisplayName,
      onOpenStandardDeck: openStandardDeckOnTable,
      onOpenLocalDeck: openLocalDeckOnTable,
      onParticipantBRunnerDeckSource: setParticipantBRunnerDeckSource,
      onParticipantBCorpDeckSource: setParticipantBCorpDeckSource,
      onSelectedParticipantBRunnerSnapshotId:
        setSelectedParticipantBRunnerSnapshotId,
      onSelectedParticipantBCorpSnapshotId:
        setSelectedParticipantBCorpSnapshotId,
      onSelectedParticipantBRunnerLocalDeckId:
        setSelectedParticipantBRunnerLocalDeckId,
      onSelectedParticipantBCorpLocalDeckId:
        setSelectedParticipantBCorpLocalDeckId,
    } as const;
    return provideBoardLayout(
      <StartScreen
        reportCsrf={reportCsrf}
        publicReporting={publicReporting}
        privateDiagnostics={privateDiagnostics}
        backgroundStyle={backgroundStyle}
        practiceStatus={practiceStatus}
        entryTab={entryTab}
        onTab={(tab) => {
          if (ownSealedEditor && entryTab === "decks" && tab !== "decks") {
            leaveSealedWorkspace(tab);
            return;
          }
          setEntryTab(tab);
        }}
        deckSwitchDialog={
          deckSwitch?.binding === workspaceBinding ? (
            <DeckSwitchDialog
              name={deckSwitch.name}
              timed={deckSwitch.timed}
              busy={deckSwitchBusy}
              onResolve={(choice) => void resolveDeckSwitch(choice)}
            />
          ) : null
        }
        accountActive={Boolean(accountSession.account)}
        accountName={accountSession.account?.displayName}
        menuLogout={
          accountSession.account && !session && !practice
            ? {
                busy: accountSession.busy,
                error: accountSession.error,
                perform: async () => {
                  if (ownSealedEditor) {
                    switchDeckWorkspace(() => {
                      void accountSession.logout();
                    }, false);
                    return false;
                  }
                  return accountSession.logout();
                },
              }
            : undefined
        }
        topbarStickyEnabled={topbarStickyEnabled}
        topbarRef={topbarRef}
        topbarHeightPx={topbarHeightPx}
        colorScheme={colorScheme}
        brand={{
          appName: APP_NAME,
          iconSrc: APP_ICON_SRC,
          wordmarkSrc: APP_WORDMARK_SRC,
        }}
        statusLabel={APP_STATUS_LABEL}
        accessPanel={<BetaPlayerAccess access={betaAccess} area={betaArea} />}
        seatBlocked={betaAccess.seatBlocked}
        overviewSummary={betaAccess.status?.overviewSummary}
        onAnnouncement={history.ready ? syncAnnouncement : undefined}
        privateInternetBeta={
          accountSession.accessPolicy?.betaAdmissionEnabled === true
        }
        releaseChannel={accountSession.accessPolicy?.releaseChannel}
        statusText={statusText}
        information={informationAccess}
        informationDialog={informationTab !== null ? (
          <InformationDialog tab={informationTab} onTab={setInformationTab}
            onDismiss={() => setInformationTab(null)} messages={informationMessages} />
        ) : null}
        connection={connection}
        badgeState={badge?.state ?? connection}
        audioLab={audioLab}
        noticeSurface={noticeSurface}
        lobbyProps={
          session && lobby && lobby.matchStatus !== "cancelled"
            ? {
                lobby,
                joinUrl: session.joinUrl,
                joinVolume: audioEnabled ? audioVolume : 0,
                practiceAction,
                send: sendSocketMessage,
                onCancelMatch: cancelMatchLifecycle,
                onLeaveMatch: leaveMatchLifecycle,
                onRecreate: recreateMatch,
                onDiscardLocal: leaveMatch,
                onCopyJoinLink: copyJoinLink,
                onRenewJoinLink: renewJoinLink,
                ...(session.reconnectToken ? { onReconnect: reconnect } : {}),
              }
            : null
        }
        panels={{
          play: (
            <MatchSetup
              practice={practice}
              mode={mode}
              recoverySelected={recoveryTabSelected}
              selectStartTab={selectStartTab}
              onJoinLink={setup.openJoinLink}
              waitingLobby={continueGames(true)}
              hasRecentSession={Boolean(
                recentSession &&
                (!accountSession.account || canResumeRecentSession) &&
                !accountActiveMatches.some(
                  (entry) => entry.matchId === recentSession.matchId,
                ),
              )}
              showingSessionRecovery={showingSessionRecovery}
              formatError={formatComparison.error}
              preferencesLoadFailed={preferencesLoadFailed}
              preferencesLoading={preferencesLoading}
              retry={retryPreferences}
              resume={
                <MatchResumePanel
                  showingSessionRecovery={showingSessionRecovery}
                  session={session}
                  connection={connection}
                  canReconnect={canReconnect}
                  recentSession={recentSession}
                  canResumeRecentSession={canResumeRecentSession}
                  onReconnect={reconnect}
                  onCopyReconnectLink={copyReconnectLink}
                  onLeaveMatch={leaveMatch}
                  onResumeRecentSession={resumeRecentSession}
                  onDiscardRecentSession={discardRecentSession}
                />
              }
              host={
                <MatchHostConsole
                  acquisition={deckAcquisition}
                  onAcquisition={(value) => {
                    setDeckAcquisition(value);
                  }}
                  sealedPanel={(configuration) => (
                    <SealedStartPanel
                      key={workspaceScope ?? "guest"}
                      accountId={accountId}
                      csrf={accountSession.csrfToken}
                      allowed={!betaAccess.newMatchBlocked}
                      format="unlimited"
                      initialSide={humanAiSideSelection}
                      swap={false}
                      capacity={accountMatchCapacity}
                      canStartAiTrace={accountSession.account?.role === "admin"}
                      onOpen={openSealedWorkspace}
                      configuration={configuration}
                    />
                  )}
                  practice={practice}
                  {...participantProps}
                  entryPending={matchEntryPending?.kind ?? null}
                  preferencesLoading={preferencesLoading}
                  preferencesLoadFailed={preferencesLoadFailed}
                  deckSelectionInvalid={deckSelectionInvalid}
                  playAccessBlocked={betaAccess.newMatchBlocked}
                  aiMatchesFull={betaAccess.aiMatchesFull}
                  aiVsAiOpen={betaAccess.aiVsAiOpen}
                  storageCapacity={accountMatchCapacity}
                  rulesFormatId={rulesFormatId}
                  onRulesFormat={setRulesFormatId}
                  playMode={playMode}
                  matchFormat={effectiveStartMatchFormat}
                  seriesGamesPlanned={seriesGamesPlanned}
                  matchCardPool={matchCardPool}
                  traceRulesProfile={traceRulesProfile}
                  isHumanVsAi={isHumanVsAi}
                  humanAiSideSelection={humanAiSideSelection}
                  gameMode={gameMode}
                  aiDeckPolicyUsesPrimaryDeckSlots={
                    aiDeckPolicyUsesPrimaryDeckSlots
                  }
                  agendaPointsToWin={effectiveAgendaTarget}
                  savedFingerprints={savedDeckFingerprints}
                  standardDeckCatalogState={standardDeckCatalogState}
                  standardDeckCatalogBlocksStart={
                    standardDeckCatalogBlocksStart
                  }
                  runnerDeckSource={runnerDeckSource}
                  corpDeckSource={corpDeckSource}
                  selectedRunnerSnapshotId={selectedRunnerSnapshotId}
                  selectedCorpSnapshotId={selectedCorpSnapshotId}
                  selectedRunnerLocalDeckId={selectedRunnerLocalDeckId}
                  selectedCorpLocalDeckId={selectedCorpLocalDeckId}
                  isHumanVsHuman={isHumanVsHuman}
                  testSetupMode={testSetupMode}
                  hasAiOpponent={hasAiOpponent}
                  humanSideSelection={humanSideSelection}
                  countdownSeconds={countdownSeconds}
                  isPublic={isPublic}
                  replayChoice={replayChoice}
                  spectatorsAllowed={spectatorsAllowed}
                  lobbySetup={lobbySetup}
                  playerClockMode={playerClockMode}
                  playerClockMinutes={playerClockMinutes}
                  playerClockGraceSeconds={playerClockGraceSeconds}
                  playerClockGraceReset={playerClockGraceReset}
                  seed={seed}
                  canStartAiTrace={accountSession.account?.role === "admin"}
                  corpAiVariant={corpAiVariant}
                  onCorpAiVariant={setCorpAiVariant}
                  hideAiDeck={hideAiDeck}
                  onHideAiDeck={setHideAiDeck}
                  aiTraceStartMode={aiTraceStartMode}
                  aiDeckPolicy={aiDeckPolicy}
                  aiSlotDisabled={aiSlotDisabled}
                  onPlayMode={updatePlayMode}
                  onMatchFormat={setMatchFormat}
                  onSeriesGamesPlanned={setSeriesGamesPlanned}
                  onMatchCardPool={setMatchCardPool}
                  onTraceRulesProfile={setTraceRulesProfile}
                  onHumanAiSideSelection={setHumanAiSideSelection}
                  onRunnerDeckSource={setRunnerDeckSource}
                  onCorpDeckSource={setCorpDeckSource}
                  onSelectedRunnerSnapshotId={setSelectedRunnerSnapshotId}
                  onSelectedCorpSnapshotId={setSelectedCorpSnapshotId}
                  onSelectedRunnerLocalDeckId={setSelectedRunnerLocalDeckId}
                  onSelectedCorpLocalDeckId={setSelectedCorpLocalDeckId}
                  onReloadStandardDeckCatalog={reloadStandardDeckCatalog}
                  onCreateMatch={() => {
                    if (betaAccess.newMatchBlocked) return;
                    if (
                      isHumanVsHuman &&
                      audioEnabled &&
                      audioVolume > 0 &&
                      audioMix.music > 0
                    )
                      audioContext();
                    void createMatch();
                  }}
                  onHumanSideSelection={setHumanSideSelection}
                  onCountdownSeconds={setCountdownSeconds}
                  onIsPublic={setIsPublic}
                  onSpectatorsAllowed={setSpectatorsAllowed}
                  onPlayerClockMode={setPlayerClockMode}
                  onPlayerClockMinutes={setPlayerClockMinutes}
                  onPlayerClockGraceSeconds={setPlayerClockGraceSeconds}
                  onPlayerClockGraceReset={setPlayerClockGraceReset}
                  onSeed={setSeed}
                  onAiTraceStartMode={setAiTraceStartMode}
                  onTestSetupMode={setTestSetupMode}
                  secondaryDeckSlots={secondaryDeckSlots}
                  onAiDeckPolicy={(policy) => {
                    if (isHumanVsAi && policy === "selected" && !aiDecks) {
                      const { runnerDeck, corpDeck } =
                        currentAccountMatchStartPreferences;
                      setAiDecks({
                        ...(runnerDeck ? { runner: runnerDeck } : {}),
                        ...(corpDeck ? { corp: corpDeck } : {}),
                      });
                    }
                    setAiDeckPolicy(policy);
                  }}
                  onAiDeck={(side, deck) =>
                    setAiDecks((pair) => ({
                      ...pair,
                      [side]: deck,
                    }))
                  }
                />
              }
              join={
                <MatchJoinConsole
                  replayChoice={replayChoice}
                  hostLimit={hostLimit}
                  key={accountSession.account?.accountId}
                  {...participantProps}
                  cardPool={joinCardPool}
                  preselectedDecks={joinPreselectedDecks}
                  loadingFormats={formatComparison.loading}
                  joinInfoError={joinInfoError}
                  localizedUserError={localizedUserError}
                  catalogState={standardDeckCatalogState}
                  onReloadCatalog={reloadStandardDeckCatalog}
                  entryPending={matchEntryPending?.kind ?? null}
                  rulesFormatId={selectionRulesFormat}
                  joinMatchIdTrimmed={joinMatchIdTrimmed}
                  joinTokenTrimmed={joinTokenTrimmed}
                  lobbyOptions={joinLobbyOptions}
                  pin={joinPin}
                  setPin={setJoinPin}
                  joinLinkInput={joinLinkInput}
                  canSubmitJoin={canSubmitJoin}
                  onJoinLinkInput={updateJoinLinkInput}
                  onJoinMatch={joinMatch}
                />
              }
            />
          ),
          games: (
            <PublicGamesPanel
              {...publicGamesPanelProps}
              key={accountSession.account?.accountId}
              canJoinOpen={!session && !practice}
              onCreateGame={() => {
                selectStartTab("host");
                setEntryTab("play");
              }}
            />
          ),
          catalog: (
            <CatalogPanel
              {...catalogPanelProps}
              deckUsageDecks={catalogDeckUsageDecks}
              deckUsageStatus={catalogDeckUsageStatus}
            />
          ),
          decks: (
            <>
              {!ownSealedEditor ? deckWorkspaceNavigation : null}
              {ownSealedEditor ? (
                <SealedDeckEditor
                  onHistoryFeedback={onSealedHistoryFeedback}
                  key={`${ownSealedEditor.accountId}/${ownSealedEditor.session.sessionId}`}
                  initial={ownSealedEditor.session}
                  navigation={deckWorkspaceNavigation}
                  editorRef={sealedEditorHandle}
                  workspaceState={workspaceBinding.states.get(
                    ownSealedEditor.session.sessionId,
                  )}
                  onWorkspaceChange={(state) => {
                    if (workspaceBinding === sealedWorkspaceCache.current)
                      workspaceBinding.states.set(
                        ownSealedEditor.session.sessionId,
                        state,
                      );
                  }}
                  onCopyToPersonal={libraryReady ? copyToAccount : undefined}
                  csrf={accountSession.csrfToken}
                  playableCards={deckCatalogCards.filter((card) =>
                    catalogCardAllowedForDeckEditor(card, null),
                  )}
                  cardDetailsById={deckCatalogDetailsById}
                  catalogStatus={deckCatalogStatus}
                  onRetryCatalog={retryDeckCatalog}
                  onDirtyChange={setSealedDirty}
                  onClosed={(outcome) => {
                    if (
                      workspaceBinding !== sealedWorkspaceCache.current ||
                      sealedEditorIdentity.current !==
                        ownSealedEditor.session.sessionId
                    )
                      return;
                    setSealedDirty(false);
                    sealedEditorIdentity.current = undefined;
                    setSealedEditor(undefined);
                    workspaceBinding.states.delete(
                      ownSealedEditor.session.sessionId,
                    );
                    setEntryTab("recent");
                    setNotice(
                      sealedT(
                        outcome === "withdrawn"
                          ? "invitationWithdrawn"
                          : outcome === "cancelled"
                            ? "preparationCancelled"
                            : "preparationClosed",
                      ),
                      "information",
                    );
                  }}
                  getReadyId={getResumeReadyId}
                  play={{
                    initialCorpBot: corpAiVariant,
                    blocked:
                      sealedStartBlocked(ownSealedEditor.session, betaAccess) ||
                      Boolean(session),
                    blockedReason: session
                      ? sealedT("startActiveMatch")
                      : betaAccess.newMatchBlocked
                        ? sealedT("startAccessBlocked")
                        : !ownSealedEditor.session.pvp &&
                            betaAccess.aiMatchesFull
                          ? sealedT("startAiFull")
                          : undefined,
                    busy: matchEntryPending !== null,
                    onStart: (view, bot, onError) => {
                      void createSealedMatch(view, bot, onError).then(
                        (started) => {
                          if (
                            started &&
                            workspaceBinding === sealedWorkspaceCache.current
                          ) {
                            resolve("decks", `sealed:${ownSealedEditor.session.sessionId}:start`);
                            setSealedDirty(false);
                            sealedEditorIdentity.current = undefined;
                            setSealedEditor(undefined);
                          }
                        },
                      );
                    },
                  }}
                  onSessionChange={(view) =>
                    setSealedEditor((previous) =>
                      previous &&
                      previous.accountId === accountId &&
                      previous.scope === workspaceScope &&
                      workspaceBinding === sealedWorkspaceCache.current &&
                      previous.session.sessionId === view.sessionId
                        ? { ...previous, session: view }
                        : previous,
                    )
                  }
                />
              ) : (
                <DeckEditorPanel
                  {...deckEditorPanelProps}
                  onUseForMatch={useValidatedDeckForMatch}
                />
              )}
            </>
          ),
          recent: <RecentGamesPanel {...recentGamesPanelProps} />,
          options: <OptionsPanel {...optionsPanelProps} />,
          account: <AccountPanel accountSession={accountSession} />,
        }}
      />,
    );
  }

  const matchOptionsPanelProps = {
    ...optionsPanelProps,
    matchView: activeView,
  } satisfies ComponentProps<typeof OptionsPanel>;
  const resourcesFor = (side: Side) => ({
    view: activeView,
    scoreAreaCards: scoreAreaCardsBySide(side),
    scoreAreaOpen: scoreAreaOverlays[side],
    agendaPointsToWin: effectiveAgendaTarget,
    scoreAreaHighlighted: zoneHighlighted(
      activeCueHighlight,
      side,
      "scoreArea",
    ),
    onToggleScoreArea: () => toggleScoreAreaOverlay(side),
  });
  const otherSide = opponentSide(activeView.side);
  const opponentPanel = (
    <OpponentPanel
      {...resourcesFor(otherSide)}
      aiControlled={humanOpponentIsAi || isAiVsAiMatch}
      deckIconId={payload.deckIcons?.[otherSide]}
      disconnected={Boolean(
        payload.matchChatAvailable &&
        connection === "online" &&
        !payload.opponentStatus.connected,
      )}
      portraitId={payload.opponentStatus.portraitId}
      {...(opponentDisplayName ? { displayName: opponentDisplayName } : {})}
    />
  );
  const scoredActions =
    activeView.side === "corp" && !isAiVsAiMatch ? (
      <ScoredAgendaActions
        view={activeView}
        actions={payload.playerView.legalActions}
        disabled={actionInputDisabled}
        onAction={submitAction}
      />
    ) : null;
  const windowControls = !matchEnded && (
    <PlayerWindowControls
      phoneBoard={phoneBoard}
      mode={actionPanelMode}
      onMode={setActionPanelMode}
    />
  );
  const playerPanel = (
    <PlayerPanel
      {...resourcesFor(activeView.side)}
      aiControlled={isAiVsAiMatch}
      deckIconId={payload.deckIcons?.[activeView.side]}
      {...payload.ownPortrait}
      title={
        isAiVsAiMatch
          ? gameT("aiPlayerTitle", {
              bot: gameT(activeView.side === "corp" ? "corpAi" : "runnerAi"),
              side: gameT(`side.${activeView.side}`),
            })
          : gameT("youTitle", { side: gameT(`side.${activeView.side}`) })
      }
    />
  );
  const matchClock =
    activeMatchClockAnchor || payload.playerClock ? (
      <MatchClockCluster
        anchor={activeMatchClockAnchor}
        scopeLabel={
          payload.winner
            ? gameT("gameEnded")
            : matchTimerScopeLabel(
                activeView,
                payload.playerView.legalActions,
                boardT,
              )
        }
      />
    ) : null;
  const statusFor = (side: Side) => (
    <>
      {side === activeView.side && windowControls}
      {side === activeView.side ? playerPanel : opponentPanel}
      <div className="barDetails">
        {!matchEnded &&
          activeView.phase !== "setup" &&
          actionSlotSideForView(activeView) === side && (
            <TurnActionSummary
              view={activeView}
              actionCapacities={actionSlotCapacities}
            />
          )}
        {side === activeView.side && !phoneBoard && (
          <HandContext
            info={activeView}
            selectedCount={
              selectedFieldCardChoiceOptionIds.length +
              selectedDiscardOptionIds.length
            }
          />
        )}
        <div className="barTimes">
          {side === otherSide && !payload.playerClock && matchClock}
          <BarClock side={side} />
        </div>
      </div>
    </>
  );
  const handRequired = Boolean(
    phoneBoard &&
    activeView.pendingChoice?.side === activeView.side &&
    activeView.pendingChoice.minSelections > 0 &&
    activeView.own.gripOrHq.some((card) => {
      const props = fieldChoiceCardProps(card);
      return (
        discardOptionForCard(card) || props.choiceShortcut || props.onSelect
      );
    }),
  );
  const bottomHand = (
    <ActiveHandCards
      desktop={showDesktopHand}
      phone={phoneBoard}
      view={activeView}
      actionDisabled={actionInputDisabled}
      playableHandHighlightEnabled={playableHandHighlightEnabled}
      selectedActionContext={selectedActionContext}
      selectedDiscardOptionIdSet={selectedDiscardOptionIdSet}
      handCardsStyle={handCardsStyle}
      cardDisplayMode={cardDisplayMode}
      cardActionsFor={cardActionsFor}
      enrichCard={enrichCard}
      discardOptionForCard={discardOptionForCard}
      toggleDiscardOption={toggleDiscardOption}
      fieldChoiceCardProps={fieldChoiceCardProps}
      corpScoreAreaCards={scoreAreaCardsBySide("corp")}
      onAction={submitAction}
      onFocus={focusCard}
      onActionContextSelect={selectActionCard}
    />
  );
  const statusHost = turnDecisionHost({
    phoneBoard,
    showRunWindow,
    showFloatingActionPanel,
    actionPanelMode,
    floatingPanelNeededDuringRun,
    repairActive: iceCounterRepairSelection.active,
  });
  const statusAudience: TurnDecisionAudience = isAiVsAiMatch
    ? "observer"
    : humanOpponentIsAi
      ? "botOpponent"
      : "human";
  const pacingControls = showAiPacingControls ? (
    <AiPacingControls
      presentation={aiTurnPresentation}
      phase={aiAdvance.phase}
      mode={localAiPacingMode}
      connection={connection}
      observerMode={isAiVsAiMatch}
      onMode={updateLocalAiPacingMode}
      onAdvance={() => {
        if (isAiVsAiMatch) updateLocalAiPacingMode("manual");
        advanceAi();
      }}
    />
  ) : null;
  const botControl = isAiVsAiMatch ? null : pacingControls;
  const turnStatus = (
    <>
      <TurnDecisionHeader view={activeView} audience={statusAudience} />
      {botControl}
    </>
  );
  const runWindow = showRunWindow ? (
    <RunTimelineOverlay
      inline={inlineRun}
      turnStatusAudience={statusHost === "run" ? statusAudience : undefined}
      botControl={statusHost === "run" ? botControl : null}
      view={activeView}
      legalActions={payload.playerView.legalActions}
      runActions={runActions}
      cardDetailsById={catalogDetailsById}
      actionDisabled={actionInputDisabled}
      highlighted={activeCueHighlight?.kind === "run"}
      corpRunAutoPassActive={corpRunAutoPassActive}
      onAction={submitAction}
      onChoiceOption={submitChoiceOption}
      onCorpRunAutoPassEnabled={(enabled) => {
        setCorpRunAutoPassKey(enabled ? currentCorpRunAutoPassKey : null);
      }}
    />
  ) : null;
  const boardActions =
    runWindow &&
    inlineRun &&
    !floatingPanelNeededDuringRun &&
    !iceCounterRepairSelection.active ? null : (
      <LegalActionsPanel
        botControlVisible={botControl !== null}
        key={offerKey}
        cardPreview={{
          cardDetailsById: catalogDetailsById,
          cardDetailRequests: catalogDetailRequests,
          displayMode: cardDisplayMode,
          onFocusCard: focusCard,
        }}
        view={activeView}
        primaryActions={
          runWindow && inlineRun
            ? floatingPanelPrimaryActions
            : legalActionSplit.primaryActions
        }
        contextualActions={
          runWindow && inlineRun
            ? floatingPanelContextualActions
            : selectedPanelContextActions
        }
        selectedContext={selectedPanelContext}
        hasHiddenContextActions={
          legalActionSplit.contextualActions.length > 0 &&
          selectedActionContext?.kind !== "card"
        }
        cardContextActive={selectedActionContext?.kind === "card"}
        hiddenContextHint={hiddenContextHint}
        disabled={actionInputDisabled}
        highlighted={hasDecisionCue}
        selectedDiscardOptionIds={selectedDiscardOptionIds}
        selectedFieldCardChoiceOptionIds={selectedFieldCardChoiceOptionIds}
        onAction={submitAction}
        onChoiceOption={submitChoiceOption}
        onChoiceOptions={submitChoiceOptions}
        onDiscardChoiceToggle={toggleDiscardOption}
        onFieldCardChoiceClear={clearFieldCardChoiceSelection}
        onFieldCardChoiceToggle={toggleFieldCardChoiceCardOptions}
        enrichCard={enrichCard}
        connection={connection}
        onClearContext={() => setSelectedActionContext(null)}
      />
    );
  const zoneProps = {
    view: activeView,
    desktopHandEnabled: handOutsideBoard,
    actionDisabled: actionInputDisabled,
    playableHandHighlightEnabled,
    activeHighlight: activeCueHighlight,
    selectedActionContext,
    selectedDiscardOptionIdSet,
    handCardsStyle,
    zoneCardsStyle,
    cardDisplayMode,
    boardZoneCollapsedFor,
    toggleBoardZoneCollapsed,
    cardActionsFor,
    enrichCard,
    discardOptionForCard,
    toggleDiscardOption,
    fieldChoiceCardProps,
    onAction: submitAction,
    onFocus: focusCard,
    onActionContextSelect: selectActionCard,
  } satisfies ComponentProps<typeof BoardField>["shared"];
  return provideBoardLayout(
    <IceCounterRepairSelectionContext.Provider
      value={iceCounterRepairSelection}
    >
      <TurnStartOrderPreferencesContext.Provider value={turnStartOrderSettings}>
        <main
          className={activeMatchClassName}
          data-theme={colorScheme}
          style={backgroundStyle}
        >
          <TurnStartOrderStorageError settings={turnStartOrderSettings} />
          <MatchPanels
            key={railScope}
            rail={rail}
            chat={chat}
            preview={{
              card: enrichedPreviewCard,
              displayMode: cardDisplayMode,
              ...(previewHiddenSide ? { hiddenSide: previewHiddenSide } : {}),
            }}
            chronicle={{
              events: payload.playerView.publicEvents,
              side: payload.side,
              cardDetailsById: catalogDetailsById,
              cardDetailRequests: catalogDetailRequests,
              cardPresentationsById: catalogCardPresentationsById,
              cardPresentationStatus: presentationIndexStatus,
              displayMode: cardDisplayMode,
              detailMode: chronicleDetailMode,
              cardLanguage,
              onFocusCard: focusCard,
            }}
          />
          {audioLab}
          {matchStartLogoMatchId ? (
            <div
              className="matchStartLogoOverlay"
              role="status"
              aria-label="Match startet"
              data-testid="match-start-logo-overlay"
            >
              <div className="matchStartLogoLockup">
                <img className="matchStartLogoIcon" src={APP_ICON_SRC} alt="" />
                <img
                  className="matchStartLogoWordmark"
                  src={APP_WORDMARK_SRC}
                  alt=""
                />
              </div>
            </div>
          ) : null}
          <ActiveMatchChrome topbarHeight={topbarHeightPx}>
            <ActiveMatchTopbar
              reportOptions={{
                csrf: reportCsrf,
                publicReporting,
                privateDiagnostics,
                match: {
                  matchId: payload.matchId,
                  matchVersion: payload.matchVersion,
                  stateVersion: payload.playerView.stateVersion,
                },
                ...(privateDiagnostics &&
                session?.matchId === payload.matchId &&
                session.side === payload.side
                  ? {
                      diagnosticSeat: {
                        matchId: payload.matchId,
                        side: payload.side,
                        seatToken: session.sessionToken,
                      },
                    }
                  : {}),
              }}
              hidden={topbarHidden}
              practiceStatus={practiceStatus}
              topbarRef={topbarRef}
              appName={APP_NAME}
              appStatusLabel={APP_STATUS_LABEL}
              accessPanel={
                <BetaPlayerAccess access={betaAccess} area={betaArea} />
              }
              seatBlocked={betaAccess.seatBlocked}
              overviewSummary={betaAccess.status?.overviewSummary}
              onAnnouncement={history.ready ? syncAnnouncement : undefined}
              matchId={payload?.matchId}
              privateInternetBeta={
                accountSession.accessPolicy?.betaAdmissionEnabled === true
              }
              releaseChannel={accountSession.accessPolicy?.releaseChannel}
              appIconSrc={APP_ICON_SRC}
              appWordmarkSrc={APP_WORDMARK_SRC}
              statusText={statusText}
              connection={connection}
              badgeState={badge?.state ?? connection}
              workspace={activeMatchWorkspace}
              accountActive={Boolean(accountSession.account)}
              activeMatchIsGame={activeMatchIsGame}
              undoPanelOpen={undoPanelOpen}
              pendingUndo={payload.pendingUndo}
              information={informationAccess}
              canStartNextSeriesGame={canStartNextSeriesGame}
              seriesTransitioning={seriesTransitioning}
              canReturnToStart={canReturnToStart}
              canForfeit={canForfeit}
              canRequestPause={Boolean(
                canForfeit &&
                !payload.matchInterruption &&
                !payload.matchPauseRequest &&
                !interruptionBusy &&
                connection === "online",
              )}
              {...(session &&
              (session.mode === "human_vs_human" ||
                session.mode === "human_runner_vs_corp_ai" ||
                session.mode === "human_corp_vs_runner_ai") &&
              accountSession.account &&
              !practice
                ? {
                    onRequestPause: requestConsciousPause,
                    soloPause: session.mode !== "human_vs_human",
                  }
                : {})}
              canAbortWithoutRating={
                payload?.canAbortWithoutRating === true &&
                !payload.matchInterruption &&
                !payload.matchResumePending &&
                payload.matchStatus === "active" &&
                !payload.winner
              }
              canCancelSimulation={canCancelSimulation}
              railMenu={
                <RailMenu
                  rail={rail}
                  chat={chat}
                  resetWidth={chronicleWidthPreference.reset}
                />
              }
              allDetached={allDetached}
              phoneRail={phoneBoard}
              customWidth={railLayout.width}
              rightRailCollapsed={
                phoneBoard ? !phoneLog || allDetached : rightRailCollapsed
              }
              chronicleWidth={
                phoneBoard ? (phoneLog ? "wide" : "off") : chronicleWidth
              }
              rightRailToggleDisabled={
                !allDetached && !phoneBoard && chronicleWidthPreference.disabled
              }
              canOpenDeckGuide={Boolean(activeStandardDeckGuide)}
              onWorkspace={setActiveMatchWorkspace}
              onToggleUndoPanel={() => setUndoPanelOpen((open) => !open)}
              onStartNextSeriesGame={openNextSeriesPreparation}
              onLeaveMatch={returnToStartFromGame}
              onRequestForfeitMatch={requestForfeitMatch}
              onRequestAbortMatch={requestAbortMatch}
              onRequestCancelSimulation={requestCancelSimulation}
              onToggleRightRail={
                allDetached
                  ? rail.dockAll
                  : phoneBoard
                    ? () => setPhoneLog((v) => !v)
                    : () => {
                        if (railLayout.width !== null)
                          saveRailLayout((prev) => ({ ...prev, width: null }));
                        chronicleWidthPreference.cycle();
                      }
              }
              onOpenDeckGuide={() => setMatchDeckGuideOpen(true)}
            />
            {payload.matchStatus === "active" && (
              <MatchInterruptionNotice
                payload={payload}
                pending={interruptionBusy}
                onPause={(action, id) =>
                  void sendInterruptionAction(action, id)
                }
                onActivity={() => void sendInterruptionAction("activity")}
                onAbort={requestAbortMatch}
                onOverview={returnToSavedGames}
              />
            )}
            {activeMatchIsGame && (
              <div className="matchStatusRow">
                <MatchTopbarToggle
                  badge={topbarHidden && chat && <ChatUnread chat={chat} />}
                  hidden={topbarHidden}
                  onToggle={() =>
                    setHiddenTopbarMatch(topbarHidden ? null : payload.matchId)
                  }
                />
                <div className={`playerBar opponentBar side-${otherSide}`}>
                  {statusFor(otherSide)}
                </div>
                {topbarHidden && (
                  <InformationButton text={statusText} state={badge?.state ?? connection} access={informationAccess} compact />
                )}
                <BoardViewToggle />
              </div>
            )}
            {activeMatchIsGame && noticeSurface}
          </ActiveMatchChrome>

          {informationTab !== null && (
            <InformationDialog
              key={payload.matchId}
              tab={informationTab}
              onTab={setInformationTab}
              onDismiss={() => setInformationTab(null)}
              messages={informationMessages}
              details={buildMatchInformation({
                matchId: payload.matchId,
                matchStatus: payload.matchStatus,
                interrupted: Boolean(payload.humanAiInterruption || payload.matchInterruption?.status === "interrupted"),
                mode: session.mode ?? accountActiveMatches.find((match) => match.matchId === payload.matchId)?.matchMode,
                connected: connection === "online",
                view: activeView,
                locale,
                knownDeckMode: payload.seriesGame?.sealedSessionId ? deckModeT("sealed") : undefined,
                ownName: isAiVsAiMatch ? computerParticipantName(activeView.side, gameT(activeView.side === "corp" ? "corpAi" : "runnerAi"), payload.ownPortrait?.displayName) : payload.ownPortrait?.displayName ?? session.displayName,
                opponentName: opponentDisplayName ?? gameT(`side.${otherSide}`),
                matchVersion: payload.matchVersion,
                ...(payload.matchChatAvailable ? {
                  leave: { disabled: connection !== "online" || actionPending, perform: () => { setInformationTab(null); returnToStartFromGame(); } },
                } : {}),
              })}
            />
          )}
          {!activeMatchIsGame && noticeSurface}
          <UndoPanel
            open={undoPanelOpen}
            pendingUndo={payload.pendingUndo}
            undoNotice={undoNotice}
            latestEventId={latestEventId}
            connection={connection}
            onRequest={requestUndo}
            onResolve={resolveUndo}
          />
          {activeMatchIsGame ? (
            <DamageImpactOverlay
              cue={standaloneDamageImpact}
              queued={Math.max(0, damageImpactQueue.length - 1)}
              onDismiss={() =>
                setDamageImpactQueue((queue) =>
                  dismissDamageImpact(queue, standaloneDamageImpact),
                )
              }
            />
          ) : null}
          {activeMatchIsGame && !matchEnded && !actionCuePresentationBlocked ? (
            <OpponentActionOverlay
              cue={currentActionCue}
              queued={actionCueQueue.length}
              position={cuePosition}
              cardDetailsById={catalogDetailsById}
              displayMode={cardDisplayMode}
              cueDisplayMode={actionCueDisplayMode}
              autoDismissMs={actionCueDurationMs}
              aiAdvancePending={aiAdvance.phase !== "idle"}
              canAdvanceAi={Boolean(
                aiTurnPresentation?.canAdvanceAi &&
                connection === "online" &&
                !traceTagConfirmationRequired,
              )}
              manualAdvanceRequired={
                manualAiAdvanceRequired && connection === "online"
              }
              renderTitle={(cue) => {
                const titleCard = cue.cardDefinitionId
                  ? (catalogDetailsById[cue.cardDefinitionId] ?? null)
                  : null;
                return (
                  <OpponentCueTitle
                    cue={cue}
                    card={titleCard}
                    previewCard={
                      titleCard ? visibleCardFromCatalogDetail(titleCard) : null
                    }
                    displayMode={cardDisplayMode}
                    onFocusCard={focusCard}
                  />
                );
              }}
              onPosition={setCuePosition}
              onDismiss={() => {
                if (currentActionCueId) dismissActionCue(currentActionCueId);
              }}
              onAdvanceAi={() => {
                pendingAiAdvanceKeyRef.current = null;
                advanceAi();
              }}
            />
          ) : null}
          {!inlineRun && runWindow}
          {showFloatingActionPanel && activeView ? (
            <FloatingActionPanelOverlay
              {...floatingAnchor}
              onPosition={setActionPanelOverlayPosition}
              onDock={() => setActionPanelMode("docked")}
            >
              {statusHost === "floating" && turnStatus}
              <LegalActionsPanel
                botControlVisible={botControl !== null}
                key={offerKey}
                cardPreview={{
                  cardDetailsById: catalogDetailsById,
                  cardDetailRequests: catalogDetailRequests,
                  displayMode: cardDisplayMode,
                  onFocusCard: focusCard,
                }}
                view={activeView}
                primaryActions={floatingPanelPrimaryActions}
                contextualActions={floatingPanelContextualActions}
                selectedContext={selectedPanelContext}
                hasHiddenContextActions={floatingPanelHasHiddenContextActions}
                cardContextActive={selectedActionContext?.kind === "card"}
                hiddenContextHint={hiddenContextHint}
                disabled={actionInputDisabled}
                highlighted={hasDecisionCue}
                selectedDiscardOptionIds={selectedDiscardOptionIds}
                selectedFieldCardChoiceOptionIds={
                  selectedFieldCardChoiceOptionIds
                }
                onAction={submitAction}
                onChoiceOption={submitChoiceOption}
                onChoiceOptions={submitChoiceOptions}
                onDiscardChoiceToggle={toggleDiscardOption}
                onFieldCardChoiceClear={clearFieldCardChoiceSelection}
                onFieldCardChoiceToggle={toggleFieldCardChoiceCardOptions}
                enrichCard={enrichCard}
                connection={connection}
                onClearContext={() => setSelectedActionContext(null)}
              />
            </FloatingActionPanelOverlay>
          ) : null}
          {showAiDecisionDebugOverlay ? (
            <FloatingAiDecisionDebugOverlay
              position={aiDecisionDebugOverlayPosition}
              status={aiDecisionDebugTrace ? "live" : aiDecisionDebugStatus}
              error={aiDecisionDebugError}
              trace={aiDecisionDebugTrace}
              turnPlanTrace={aiDecisionDebugTurnPlanTrace}
              traceCount={aiDecisionDebugTrace ? 1 : 0}
              onPosition={setAiDecisionDebugOverlayPosition}
              onClose={() => setAiDecisionDebugOverlayEnabled(false)}
            />
          ) : null}
          {activeMatchIsGame ? (
            <ScoredAgendaOverlay
              side="corp"
              cards={scoreAreaCardsBySide("corp")}
              spareParts={attachedSpareParts(activeView)}
              agendaPoints={agendaPointsBySide("corp")}
              agendaPointsToWin={effectiveAgendaTarget}
              open={Boolean(scoreAreaOverlays.corp)}
              position={scoreAreaOverlayPositions.corp}
              cardDisplayMode={cardDisplayMode}
              enrichCard={enrichCard}
              cardActionsFor={cardActionsFor}
              actionDisabled={actionInputDisabled}
              selectedContext={selectedActionContext}
              onAction={submitAction}
              onFocus={focusCard}
              onActionContextSelect={selectActionCard}
              onClose={() =>
                setScoreAreaOverlays((value) => ({
                  ...value,
                  corp: false,
                }))
              }
              onPosition={(position) =>
                setScoreAreaOverlayPositions((value) => ({
                  ...value,
                  corp: position,
                }))
              }
            />
          ) : null}
          {activeMatchIsGame ? (
            <ScoredAgendaOverlay
              side="runner"
              cards={scoreAreaCardsBySide("runner")}
              agendaPoints={agendaPointsBySide("runner")}
              agendaPointsToWin={effectiveAgendaTarget}
              open={Boolean(scoreAreaOverlays.runner)}
              position={scoreAreaOverlayPositions.runner}
              cardDisplayMode={cardDisplayMode}
              enrichCard={enrichCard}
              cardActionsFor={cardActionsFor}
              actionDisabled={actionInputDisabled}
              selectedContext={selectedActionContext}
              onAction={submitAction}
              onFocus={focusCard}
              onActionContextSelect={selectActionCard}
              onClose={() =>
                setScoreAreaOverlays((value) => ({
                  ...value,
                  runner: false,
                }))
              }
              onPosition={(position) =>
                setScoreAreaOverlayPositions((value) => ({
                  ...value,
                  runner: position,
                }))
              }
            />
          ) : null}

          {activeMatchIsGame ? (
            <GameScreen
              key={`${session.matchId}:${session.side}`}
              cardTable={{
                orders: payload.cardOrders,
                pending: pendingOrder,
                submit:
                  !isAiVsAiMatch &&
                  connection === "online" &&
                  payload.matchStatus === "active"
                    ? submitCardOrder
                    : undefined,
              }}
              chronicleWidth={rightRailCollapsed ? "off" : chronicleWidth}
              rightRailCollapsed={rightRailCollapsed}
              phoneBoard={phoneBoard}
              inlineRun={inlineRun}
              scoredActions={scoredActions}
              pacing={isAiVsAiMatch ? pacingControls : null}
              runWindow={runWindow}
              offerKey={offerKey}
              actionStatus={statusHost === "dock" ? turnStatus : null}
              actions={actionPanelMode === "docked" ? boardActions : null}
              specialZones={
                <SpecialZonesStrip
                  onAction={submitAction}
                  actionDisabled={actionInputDisabled}
                  view={activeView}
                  cardDetailsById={catalogDetailsById}
                  displayMode={cardDisplayMode}
                  compact
                  onFocus={focusCard}
                />
              }
              railRef={rail.setHost}
              phoneBar={
                phoneBoard ? (
                  <PhoneBoardBar
                    key={session.matchId}
                    view={activeView}
                    hand={bottomHand}
                    status={statusFor(activeView.side)}
                    turnStatus={statusHost === "phone" ? turnStatus : null}
                    decision={
                      <>
                        {runWindow}
                        {boardActions}
                      </>
                    }
                    handRequired={handRequired}
                    log={<div className="matchRail" ref={rail.setHost} />}
                    logBadge={chat && <ChatUnread chat={chat} />}
                    logOpen={phoneLog && !allDetached}
                    restoreLog={allDetached ? rail.dockAll : undefined}
                    onLog={setPhoneLog}
                    serverContext={selectedPanelContext?.id ?? null}
                    repairActive={iceCounterRepairSelection.active}
                  />
                ) : null
              }
              desktopHand={
                !phoneBoard ? (
                  <DesktopHand
                    statusOnly={!showDesktopHand}
                    status={statusFor(activeView.side)}
                    side={activeView.side}
                    count={activeView.own.gripOrHq.length}
                    limit={activeView.own.maxHandSize}
                    highlighted={zoneHighlighted(
                      activeCueHighlight,
                      activeView.side,
                      activeView.side === "corp" ? "hq" : "grip",
                    )}
                  >
                    {bottomHand}
                  </DesktopHand>
                ) : null
              }
            >
              <BoardField
                shared={zoneProps}
                contextualActions={legalActionSplit.contextualActions}
                cardDetailsById={catalogDetailsById}
                winner={payload.winner}
                servers={{
                  activeRunTargetIds,
                  activeRunIceId,
                  viewedApproachIceId,
                  viewedInstalledExposeCardId,
                  ...(exposedBoardIce ? { exposedBoardIce } : {}),
                  exposedCardHighlightIds: new Set(exposedCardHighlightIds),
                  boardLaneStyle,
                  showRunActions: !isAiVsAiMatch && !matchEnded,
                  scoreAreaCardsBySide,
                  onSelectActionContext: setSelectedActionContext,
                }}
                runner={{
                  ownRigGroups,
                  ownRigCardsStyle,
                  paymentSupportPreselection,
                  onTogglePaymentSupportAbility: togglePaymentSupportAbility,
                }}
              />
            </GameScreen>
          ) : (
            <ActiveMatchWorkspaceArea
              workspace={activeMatchWorkspace}
              catalogPanelProps={{
                ...catalogPanelProps,
                deckUsageDecks: catalogDeckUsageDecks,
                deckUsageStatus: catalogDeckUsageStatus,
              }}
              deckEditorPanelProps={{
                ...deckEditorPanelProps,
                onUseForMatch: useValidatedDeckForNextMatch,
              }}
              publicGamesPanelProps={{
                ...publicGamesPanelProps,
                canJoinOpen: false,
              }}
              recentGamesPanelProps={recentGamesPanelProps}
              optionsPanelProps={matchOptionsPanelProps}
              accountPanelProps={{
                accountSession,
                ...(!matchEnded && {
                  confirmSessionEnd: setConfirmationDialog,
                }),
              }}
            />
          )}
          {activeMatchIsGame && showResultModal && resultSummary ? (
            <GameOverModal
              key={`result:${session.matchId}:${session.side}`}
              result={resultSummary}
              side={session.side}
              {...(matchEnded ? { deckPerformanceSession: session } : {})}
              playerName={
                isAiVsAiMatch
                  ? gameT(session.side === "corp" ? "corpAi" : "runnerAi")
                  : session.displayName
              }
              observerMode={isAiVsAiMatch}
              onDismiss={() => {
                if (resultKey) setDismissedResultKey(resultKey);
              }}
              onNewMatch={returnToMatchCreation}
              onForfeitSeries={forfeitBetweenGames}
              onReplay={() => router.push(openSeatReplay(session))}
              nextSeriesPending={seriesTransitioning}
              retentionProtected={payload?.retentionProtected === true}
              onRetentionProtection={setRetentionProtection}
              {...(isAiVsAiMatch
                ? {
                    opponentName:
                      opponentDisplayName ??
                      gameT(session.side === "corp" ? "runnerAi" : "corpAi"),
                  }
                : opponentDisplayName
                  ? { opponentName: opponentDisplayName }
                  : {})}
              {...(canStartNextSeriesGame
                ? { onNextSeriesGame: openNextSeriesPreparation }
                : {})}
            />
          ) : null}
          {activeMatchIsGame &&
          showSuccessfulRunOutcome &&
          successfulRunOutcome ? (
            <SuccessfulRunOutcomeModal
              outcome={successfulRunOutcome}
              displayMode={cardDisplayMode}
              onDismiss={() =>
                dismissSuccessfulRunOutcome(successfulRunOutcome.eventId)
              }
              {...(successfulRunOutcomeCard
                ? {
                    card: visibleCardFromCatalogDetail(
                      successfulRunOutcomeCard,
                    ),
                  }
                : {})}
            />
          ) : null}
          {activeMatchIsGame &&
          !showSuccessfulRunOutcome &&
          showAccessReveal &&
          accessReveal &&
          !standaloneDamageImpact ? (
            <AccessRevealModal
              reveal={accessReveal}
              displayMode={cardDisplayMode}
              disabled={matchEnded || actionInputDisabled}
              damageImpact={accessDamageImpact}
              onAction={(action) => {
                const breach = payload?.playerView.run?.breach;
                const continueAccess = shouldKeepAccessRevealOpen(
                  action,
                  accessReveal.hasMoreAccesses,
                );
                const submitted = submitAction(action);
                if (submitted && continueAccess && breach && payload) {
                  pendingAccessContinuationRef.current = {
                    access: accessReveal.identity,
                    breachId: breach.breachId,
                    fromStateVersion: payload.playerView.stateVersion,
                    nextAccessSubmitted: false,
                  };
                }
                return submitted;
              }}
              onChoiceOption={submitChoiceOption}
              onDamageDismiss={() =>
                setDamageImpactQueue((queue) =>
                  dismissDamageImpact(queue, accessDamageImpact),
                )
              }
              onDismiss={() => dismissAccessPresentation(accessReveal.identity)}
            />
          ) : null}
          {activeMatchIsGame && showExposeReview && exposeReview ? (
            <ExposeReviewModal
              review={exposeReview}
              displayMode={cardDisplayMode}
              onDismiss={() => dismissExposeReview(exposeReview.eventId)}
            />
          ) : null}
          {matchDeckGuideOpen && activeStandardDeckGuide ? (
            <StandardDeckGuideDialog
              side={activeView.side}
              guide={activeStandardDeckGuide}
              onDismiss={() => setMatchDeckGuideOpen(false)}
            />
          ) : null}
          {aiFailure && isCurrentAiFailure(aiFailure, payload) ? (
            <AiFailureDialog
              key={`${aiFailure.matchId}:${aiFailure.stateVersion}`}
              report={aiFailure.report}
              inSeries={payload.seriesGame !== undefined}
              busy={seriesTransitioning || connection !== "online"}
              onRetry={() => {
                pendingAiAdvanceKeyRef.current = null;
                if (advanceAi()) {
                  const aiSide = payload.aiTurnPresentation?.activeAiSide;
                  if (aiSide) retryAiFailureBinding.current = { matchId: aiFailure.matchId, side: aiFailure.side, stateVersion: aiFailure.stateVersion, aiSide, revision: matchSnapshot.revision };
                  setAiFailure(null);
                }
              }}
              onReplay={() => void replayAfterAiFailure()}
              onEnd={() => void endAfterAiFailure()}
            />
          ) : null}
          {confirmationDialog ? (
            <ConfirmationDialog
              key={confirmationDialog.title}
              request={confirmationDialog}
              onCancel={() => setConfirmationDialog(null)}
              onConfirm={() => {
                const request = confirmationDialog;
                setConfirmationDialog(null);
                void request.onConfirm();
              }}
            />
          ) : null}
        </main>
      </TurnStartOrderPreferencesContext.Provider>
    </IceCounterRepairSelectionContext.Provider>,
  );
}
import { WindowHoldControls } from "../features/settings/WindowHoldControls";
