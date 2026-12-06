"use client";
import {
  DEFAULT_RULES_FORMAT,
  RULES_FORMAT_PRESENTATION,
  isRulesFormatId,
  type RulesFormatId,
} from "@netgrid/shared";
import { useDeckFormatReports } from "../features/decks/use-deck-format-reports";

import { importDeck } from "@netgrid/decks";
import { type SelectionId } from "../lib/presented-player-view";
import { useChronicleWidthPreference } from "../features/chronicle/useChronicleWidthPreference";
import { useMatchPresentationDismissals } from "../features/match-session/useMatchPresentationDismissals";
import {
  TurnStartOrderPreferencesContext,
  TurnStartOrderStorageError,
  useAutomaticTurnStartOrder,
  useTurnStartOrderPreferences,
} from "../features/actions/TurnStartOrderPreferences";
import {
  IceCounterRepairSelectionContext,
  useIceCounterRepairSelection,
} from "../features/actions/IceCounterRepairSelection";
import { localizedDeckValidationIssues } from "../i18n/deck-validation";

import {
  Check,
  CopyPlus,
  Download,
  Eye,
  FlaskConical,
  Award,
  Gamepad2,
  Image,
  Layers3,
  ListFilter,
  Move,
  Moon,
  PanelRightOpen,
  PanelTopOpen,
  Pause,
  Play,
  Plus,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "use-intl/react";
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type {
  CSSProperties,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
} from "react";
import type {
  ApiClientGameMode,
  ApiCreateMatchResponse,
  ApiGameResultSummary,
  ApiJoinMatchResponse,
  ApiLifecycleResultSummary,
  ApiLobbyParticipantPayload,
  ApiLobbyPayload,
  ApiMatchCardPool,
  ApiMatchStartLobbyPayload,
  ApiMatchStatus,
  ApiRecentResultEntry,
  ApiSeriesResultSummary,
  ApiServerMessage,
  ApiSidePayload,
  ApiUserErrorPayload,
  MatchEventId,
  PublicGameEvent,
  Side,
  TraceRulesProfile,
  VisibleCard,
  VisibleRunnerPaymentSupportAbility,
  Winner,
} from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../lib/presented-player-view";
import {
  isApiUserErrorCode,
  isMatchOfferId,
  type MatchChoiceSelection,
} from "@netgrid/shared";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  deckAgendaStatusForEditor,
  type DeckAgendaStatus,
} from "./deck-editor-ui";
import {
  actionSoundCountForAction,
  actionSoundForActionType,
  coalesceActionCues,
  damageAudioCueFromPublicPayload,
  deriveDamageImpactCues,
  deriveOpponentActionCues,
  filterActionCues,
  turnStartAudioCue,
  type ActionCuePresentation,
  type BoardHighlight,
  type DamageImpactCue,
  type TurnStartAudioState,
} from "./action-cues";
import {
  actionCueAfterAiAdvanceRequest,
  accessPresentationOwnsActionCue,
  interactionPresentationBlocksAi,
  latestStolenAgendaEvent,
  observerAccessAutoDismissMs,
} from "./access-presentation";
import {
  appendPendingAccessPresentationEvents,
  dismissPendingAccessPresentationEvent,
} from "./access-presentation-queue";
import {
  confirmedNextAccessAction,
  shouldKeepAccessRevealOpen,
  type AccessPresentationId,
  type PendingAccessContinuation,
} from "./access-reveal-ui";
import { matchOverlayPresentation } from "./match-overlay-presentation";
import { AudioLab } from "./audio-lab";
import { hqBottomCardChoiceProps } from "../features/actions/hq-bottom-card-choice";
import { latestSuccessfulRunOutcomePresentation } from "./successful-run-outcome-presentation";
import {
  humanAiDecisionProbeActionContext,
  humanAiDecisionProbeAvailable,
  humanAiDecisionProbeMatchesPayload,
} from "./human-ai-decision-probe";
import {
  ACTION_CUE_POSITION_STORAGE_KEY,
  DEFAULT_CUE_POSITION,
  actionConsumesClick,
  actionContextStillVisible,
  actionCostChips,
  aiAdvanceRequestMode,
  aiPacingFallbackDelayMs,
  aiPacingDelayMs,
  humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance,
  actionMatchesContext,
  activeRunIceInstanceId,
  approachIceExposeViewingIceId,
  automaticCorpMandatoryDrawAction,
  automaticCorpRunPassAction,
  automaticEndTurnAction,
  baseActionSlotCapacity,
  exposedCardInstanceIdsForEvent,
  installedCorpExposeReviewCardId,
  fieldCardChoiceOptionsForCard,
  groupRunnerRigCards,
  orderedCardContextActions,
  parseCuePositionPreference,
  isSingleInstalledCorpExposeChoice,
  isHandDiscardChoice,
  isHqBottomCardChoice,
  latestRetainableAccessRevealEvent,
  retainedAccessRevealEvent,
  retainedExposeReviewEvent,
  runTargetServerIds,
  runAwareActionButtonLabel,
  runWindowActions,
  runnerRigMemorySummary,
  serializeCuePositionPreference,
  shouldUseFieldCardChoice,
  serverDisplayLabel,
  splitLegalActions,
  type ActionContext,
  type CuePositionPreference,
  type CuePositionPreset,
  type IceModifierBadgeView,
} from "./action-board-ui";
import {
  deriveMatchStart,
  matchStartLobbyBlocksSetup,
  matchStartPlayerClockLabel,
  matchStartSummary,
  parseJoinLinkInput,
  type HumanAiSideSelection,
  type HumanSideSelection,
  type MatchFormatSelection,
  type MatchStartSeriesGames,
  type PlayMode,
} from "./match-start";
import { isHumanVsAiMatchMode } from "./match-deck-details";
import { matchTimerDecisionKey, matchTimerScopeLabel } from "./match-timer-ui";
import {
  parseMatchStartSettingsFromStorage,
  serializeMatchStartSettingsForStorage,
  type MatchStartPlayerClockGraceSeconds,
  type MatchStartPlayerClockMinutes,
  type MatchStartPlayerClockMode,
} from "./match-start-storage";
import { createMatchSeed, normalizeMatchSeed } from "./match-seed";
import {
  catalogCardMatchesTypeFilters,
  catalogRarityLabel,
  filterCatalogCardsBySet,
  isCatalogVisibleCard,
  summarizeCatalogSetFilters,
} from "./catalog-ui";
import { type DeckStrategyProfileViewerResponse } from "./deck-strategy-profile-ui";
import { isCardActionSurfaceTarget } from "./card-action-menu-ui";
import {
  actionBelongsToRunnerPaymentSupportWindow,
  createHiddenResourcePaymentPreselection,
  hiddenResourcePaymentPreselectionEquals,
  hiddenResourcePaymentPreselectionIsAvailable,
  paymentSupportSubmitKey,
  pendingPaymentSupportContinuation,
  resolveHiddenResourcePaymentPreselection,
  resolvePaymentSupportContinuation,
  shouldSubmitPaymentSupportAction,
  type HiddenResourcePaymentPreselection,
  type PendingPaymentSupportContinuation,
} from "./hidden-resource-payment-preselection";
import { actionNeedsRegionReplacementConfirmation } from "./action-payload";
import {
  clearStoredSession,
  loadRecentSession,
  loadStoredSession,
  persistSession,
  removeRecentSession,
  storedSessionMatches,
  subscribeToRecoverableSessionChanges,
  updateSessionRecovery,
  type RecentSessionInfo,
  type SessionInfo,
} from "./session-recovery";
import {
  preparedAiDecisionDebugMatchesState,
  preparedAiDecisionDebugTrace,
  retainPreparedAiDecisionDebugTurnPlanTrace,
} from "./ai-decision-debug-prepared-trace";
import type { AiDecisionDebugTrace } from "./maintenance";
import {
  ACTION_CUE_SETTINGS_STORAGE_KEY,
  ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY,
  AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY,
  AI_PACING_MODE_STORAGE_KEY,
  AUDIO_STORAGE_KEY,
  CARD_DISPLAY_MODE_STORAGE_KEY,
  CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
  CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
  CHRONICLE_DETAIL_MODE_STORAGE_KEY,
  COLOR_SCHEME_STORAGE_KEY,
  DISPLAY_NAME_STORAGE_KEY,
  GAMEPLAY_SETTINGS_STORAGE_KEY,
  MATCH_START_SETTINGS_STORAGE_KEY,
  cardPreviewCollapsedStorageKeyFor,
} from "../lib/storage-keys";
import {
  readLocalStorage,
  rememberDisplayName,
  removeLocalStorageKey,
} from "../lib/local-storage";
import { copyTextToClipboard } from "../lib/clipboard";
import { downloadTextFile } from "../lib/download";
import { runtimeRandomId } from "../lib/runtime-id";
import { reconnectUrlForSession } from "../lib/session-url";
import { NETGRID_APP_STATUS_LABEL } from "../lib/app-build-info";
import {
  fetchJoinCardPool,
  JoinCardPoolError,
} from "../features/match-start/join-card-pool";
import { AppRuntimeStatus } from "../features/app-shell/AppRuntimeStatus";
import { userErrorMessageKey } from "../i18n/presentation";
import {
  bootstrap,
  fetchAiDecisionPreview,
  fetchPreparedAiDecisionDebug,
  fetchPublicMatches,
  fetchPersonalRecentGameResults,
  fromInitialResponse,
  fromJoinedResponse,
  lobbyFromInitialResponse,
  lobbyFromJoinedResponse,
  postJson,
  type AiDecisionPreview,
  type PreparedAiDecisionDebug,
  type PublicMatchEntry,
} from "../lib/client-api";
import {
  playActionCueSound,
  playMatchStartJingle,
  playResultSound,
  primeAudio,
  seriesAudioOutcome,
} from "../lib/audio";
import {
  clampOverlayPosition,
  parseOverlayPositionPreference,
  serializeOverlayPositionPreference,
  type OverlayPositionPreference,
} from "../lib/overlay-position";
import {
  AppBrand,
  ConnectionBadge,
  type ActiveMatchWorkspace,
  type ConnectionState,
} from "../features/app-shell/AppShell";
import { ActiveMatchWorkspaceArea } from "../features/app-shell/ActiveMatchWorkspaceArea";
import { ActiveMatchTopbar } from "../features/app-shell/ActiveMatchTopbar";
import { useObservedElementHeight } from "../features/app-shell/useObservedElementHeight";
import {
  ActiveMatchChrome,
  matchViewportTop,
  observeMatchViewport,
} from "../features/app-shell/ActiveMatchChrome";
import {
  ConfirmationDialog,
  type ConfirmationDialogRequest,
} from "../features/app-shell/ConfirmationDialog";
import { OptionsDialog } from "../features/app-shell/OptionsDialog";
import { UndoPanel } from "../features/app-shell/UndoPanel";
import { OptionsPanel } from "../features/settings/OptionsPanel";
import { CatalogPanel } from "../features/catalog/CatalogPanel";
import { useCatalogWorkspace } from "../features/catalog/useCatalogWorkspace";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { DeckEditorPanel } from "../features/decks/DeckEditorPanel";
import { StandardDeckGuideDialog } from "../features/decks/StandardDeckGuideDialog";
import type {
  DeckLibraryResponse,
  DeckSnapshot,
  DeckTemplate,
  DeckTemplatesResponse,
  DeckValidationResponse,
  DeckValidationResult,
} from "../features/decks/deck-api-types";
import {
  deckFingerprint,
  deckMetadataFromEditable,
  normalizeDeckTablePileSortMode,
  type DeckCardEntry,
  type DeckEditorMode,
  type EditableDeck,
} from "../features/decks/deck-table-model";
import { editableStandardDeckPreview } from "../features/decks/standard-deck-table-preview";
import {
  DEFAULT_CORP_SNAPSHOT_ID,
  DEFAULT_DECK_CARD_POOL_SNAPSHOT_ID,
  DEFAULT_IDENTITY_BY_SIDE,
  DEFAULT_RUNNER_SNAPSHOT_ID,
  catalogCardAllowedForDeckEditor,
  deckProfileForMatchCardPool,
  editableDeckAllowedForMatchCardPool,
  snapshotAllowedForMatchCardPool,
} from "../features/decks/deck-match-filters";
import { visibleGuestDecks } from "../features/decks/deck-library-visibility";
import {
  RANDOM_STANDARD_DECK_SOURCE,
  randomStandardSnapshotForSlot,
  resolveDeckSlotSelection,
  type DeckSlotSource,
} from "../features/decks/deck-slot-selection";
import {
  buildMatchStartDeckPayload,
  usesSecondaryDeckSelection,
} from "../features/match-start/deck-selection-payload";
import { attachStandardDeckGuides } from "../features/decks/standard-deck-guide-ui";
import {
  enrichVisibleCard,
  visibleCardFromCatalogDetail,
  visibleKnownCardIds,
  type DisplayVisibleCard,
} from "../features/cards/card-view-model";
import {
  CardImagePreferenceContext,
  CardScaleSettingsContext,
  CardTooltipSettingsContext,
  useCardScaleSettings,
  usePreferredCardImageSource,
} from "../features/cards/card-display-settings";
import { usePersistentCardScaleSettings } from "../features/cards/usePersistentCardScaleSettings";
import {
  cardDetailLines,
  cardWithoutDevelopmentCounters,
} from "../features/cards/card-detail-lines";
import { scoreCardStateBadges } from "../features/cards/ScoredAgendaState";
import { CardPreviewPanel } from "../features/cards/CardPreviewPanel";
import { GameOverModal } from "../features/results/GameOverModal";
import {
  CARD_SCALE_PERCENT_MIN,
  CARD_TOOLTIP_HOVER_OPEN_DELAY_MS,
  CARD_TOOLTIP_OUTSIDE_CARD_CLICK_CLOSE_DELAY_MS,
  CARD_TOOLTIP_PIN_EVENT,
  normalizeActionPanelMode,
  normalizeAiPacingMode,
  normalizeCardDisplayMode,
  normalizeCardTooltipHoverDelayMs,
  normalizeCardTooltipMode,
  normalizeCardLanguage,
  normalizeCardImageSourcePreference,
  normalizeChronicleDetailMode,
  normalizeCueAutoDismissMs,
  normalizeCueDisplayMode,
  normalizeResourceStripMode,
  type ActionPanelMode,
  type AiPacingMode,
  type CardDisplayMode,
  type CardLanguage,
  type CardImageSourcePreference,
  type CardScaleSettings,
  type CardTooltipHoverDelayMs,
  type CardTooltipMode,
  type CardTooltipSettings,
  type ChronicleDetailMode,
  type ColorScheme,
  type CueAutoDismissMs,
  type CueDisplayMode,
  type ResourceStripMode,
} from "../features/settings/settings-model";
import { MatchClockCluster } from "../features/game-board/MatchClockCluster";
import {
  RunnerOpponentZonesStrip,
  RunnerRigStrip,
  type FieldChoiceCardProps,
} from "../features/game-board/RunnerBoardStrips";
import { ActiveServerGrid } from "../features/game-board/ActiveServerGrid";
import { ActiveRunnerZoneBoard } from "../features/game-board/ActiveRunnerZoneBoard";
import { ScoredAgendaActions } from "../features/game-board/ScoredAgendaActions";
import { ScoredAgendaOverlay } from "../features/game-board/ScoredAgendaOverlay";
import { RunTimelineOverlay } from "../features/game-board/RunTimelineOverlay";
import { SpecialZonesStrip } from "../features/game-board/SpecialZonesStrip";
import {
  ActionSlotMeter,
  ActiveMatchResourceStrip,
} from "../features/game-board/ResourceStrip";
import {
  OpponentPanel,
  PlayerPanel,
} from "../features/game-board/SideStatusPanels";
import {
  ActionPanelDockPlaceholder,
  CostChips,
} from "../features/actions/ActionControls";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { DamageImpactOverlay } from "../features/actions/DamageImpactOverlay";
import { OpponentActionOverlay } from "../features/actions/OpponentActionOverlay";
import {
  actionCueDisplayDurationMs,
  shouldUseFloatingCue,
} from "../features/actions/cue-display";
import { OpponentCueTitle } from "../features/actions/OpponentCueTitle";
import { FloatingActionPanelOverlay } from "../features/actions/FloatingActionPanelOverlay";
import {
  AccessRevealModal,
  ExposeReviewModal,
} from "../features/actions/AccessReviewModals";
import { SuccessfulRunOutcomeModal } from "../features/actions/SuccessfulRunOutcomeModal";
import {
  accessRevealFromCurrentRun,
  accessRevealFromLatestEvent,
  archivesRevealFromLatestEvent,
  exposeReviewFromLatestEvent,
  exposedBoardIceForReview,
  gypsyScheduleAnalyzerRevealFromPendingChoice,
  hqAgendaRevealFromLatestEvent,
  retainedArchivesRevealEvent,
  retainedHqAgendaRevealEvent,
  retainedSecurityPurgeRevealEvent,
  securityPurgeRevealFromLatestEvent,
} from "../features/actions/access-review-derivation";
import {
  eventActionType,
  localActionSoundKey,
  localActionSoundKind,
  publicEventsAfter,
  resourceEffectSounds,
} from "../features/actions/local-action-sounds";
import { runHiddenContextActionHint } from "../features/actions/run-hidden-context-hint";
import { RecentGamesPanel } from "../features/recent/RecentGamesPanel";
import { PublicGamesPanel } from "../features/games/PublicGamesPanel";
import { shouldRefreshPublicGames } from "../features/games/public-games-model";
import {
  effectiveAiTurnPresentation,
  latestSideUpdate,
} from "../features/match-session/client-payload-helpers";
import {
  noticeAfterActionReceipt,
  noticeAfterServerError,
  noticeAfterStateUpdate,
  type MatchNotice,
} from "../features/match-session/match-notice";
import { useMatchTransport } from "../features/match-session/useMatchTransport";
import {
  ChroniclePanel,
  chronicleContextByEventId,
} from "../features/chronicle/ChroniclePanel";
import {
  FloatingAiDecisionDebugOverlay,
  type AiDecisionDebugOverlayStatus,
} from "../features/debug/AiDecisionDebugOverlay";
import {
  DiagnosticsDrawer,
  shortDiagnosticsHash,
} from "../features/debug/DiagnosticsDrawer";
import { AiPacingControls } from "../features/debug/AiPacingControls";
import { MatchHostConsole } from "../features/match-start/MatchHostConsole";
import { accountMatchStartPreferencesFromUi } from "../features/match-start/account-match-start-preferences";
import { MatchJoinConsole } from "../features/match-start/MatchJoinConsole";
import { MatchResumePanel } from "../features/match-start/MatchResumePanel";
import { StartLobbyPanel } from "../features/match-start/StartLobbyPanel";
import {
  isInvalidatingTerminalStatus,
  matchFormatLabel,
  playerSlotForSide,
  resultReasonLabel,
  seriesStatusText,
} from "../features/match-start/lobby-format";
import {
  actionSlotSideForView,
  formatCardCount,
  opponentSide,
  sideLabel,
  sideStatusLineForView,
  turnActionHeaderLabel,
  updateActionSlotCapacity,
  zoneHighlighted,
} from "../features/game-board/board-view-helpers";
import { AccountPanel } from "../features/account/AccountPanel";
import {
  loadAccountActivePublicMatchIds,
  rejoinAccountPublicMatch,
} from "../features/account/account-client";
import {
  loadAccountMatchStartPreferences,
  resetAccountMatchStartPreferences,
  saveAccountMatchStartPreferences,
  type AccountMatchStartDeckSelection,
  type AccountMatchStartPreferences,
} from "../features/account/account-match-start-preferences-client";
import { useAccountSession } from "../features/account/useAccountSession";
import {
  createAccountDeck,
  deleteAccountDeck,
  loadAccountDecks,
  snapshotAccountDeck,
  updateAccountDeck,
  type AccountDeck,
  type StandardDeck,
} from "../features/account/account-deck-client";
import {
  INITIAL_STANDARD_DECK_CATALOG_STATE,
  beginStandardDeckCatalogLoad,
  completeStandardDeckCatalogLoad,
  failStandardDeckCatalogLoad,
  requestStandardDeckCatalog,
  standardDeckCatalogBlocksSources,
  standardDeckCatalogDiagnostic,
} from "../features/account/standard-deck-catalog-state";

const APP_NAME = "NETGRID";
const APP_STATUS_LABEL = NETGRID_APP_STATUS_LABEL;
const APP_BRAND_ASSET_VERSION = "2026-05-10-brand-fix-2";
const APP_ICON_SRC = `/brand/netgrid-icon-cyber-v1.png?v=${APP_BRAND_ASSET_VERSION}`;
const APP_WORDMARK_SRC = `/brand/netgrid-wordmark-cyber-v1.png?v=${APP_BRAND_ASSET_VERSION}`;

type MatchStatus = ApiMatchStatus;
type GameMode = ApiClientGameMode;
type MatchFormat = MatchFormatSelection;
type MatchCardPool = ApiMatchCardPool;
type AiDifficulty = "easy" | "normal" | "hard";
type AiDeckPolicy =
  | "fixed"
  | "selected"
  | "seeded_random"
  | "same_as_participant_a";
type AiTraceStartMode = "off" | "detailed";
type EntryTab =
  | "play"
  | "games"
  | "catalog"
  | "decks"
  | "recent"
  | "options"
  | "account";
type DeckSideFilter = Side | "all";
type RunOverlayPositionPreference = OverlayPositionPreference;

type SeriesResultSummary = ApiSeriesResultSummary;
type GameResultSummary = ApiGameResultSummary;
type LifecycleResultSummary = ApiLifecycleResultSummary;
type ClientPayload = ApiSidePayload;
type LocalMatchClockAnchor = {
  matchId: string;
  matchStartedAtMs: number;
  decisionKey: string;
  decisionStartedAtMs: number;
};

type LobbyParticipant = ApiLobbyParticipantPayload;
type MatchStartLobby = ApiMatchStartLobbyPayload;
type LobbyClientPayload = ApiLobbyPayload;
type ServerMessage = ApiServerMessage;
type CreateMatchResponse = ApiCreateMatchResponse;
type JoinMatchResponse = ApiJoinMatchResponse;

type LifecycleActionResponse =
  | {
      ok: true;
      actorPayload: ClientPayload | LobbyClientPayload;
      opponentPayload?: ClientPayload | LobbyClientPayload;
      newMatch?: CreateMatchResponse;
    }
  | { ok?: false; error: ApiUserErrorPayload };

type RetentionProtectionResponse =
  | { ok: true; payload: ClientPayload | LobbyClientPayload }
  | { ok?: false; error: ApiUserErrorPayload };

type VisibleChoice = NonNullable<PlayerView["pendingChoice"]>;
type VisibleChoiceOption = VisibleChoice["options"][number];

type FocusedCard = {
  card: VisibleCard;
  matchId: string;
  hiddenSide?: Side;
};

const CARD_DISPLAY_BASE_MIN_WIDTH = 108;

export default function Page() {
  const router = useRouter();
  const locale = useLocale();
  const gameT = useTranslations("Board.page");
  const errorT = useTranslations("Errors");
  const noticeT = useTranslations("Notices");
  const deckIssueT = useTranslations("Decks.issues");
  const deckValidationT = useTranslations("Decks.validation");
  const deckFormatsT = useTranslations("Decks.formats");
  const navigationT = useTranslations("AppShell.navigation");
  const chronicleT = useTranslations("Chronicle");
  const catalogT = useTranslations("Catalog");
  const chronicleTranslate = chronicleT as unknown as ChronicleTranslate;
  const localizedUserError = (error: { code: string }) =>
    errorT(
      userErrorMessageKey(
        isApiUserErrorCode(error.code) ? error.code : "server_operation_failed",
      ),
    );
  const [entryTab, setEntryTab] = useState<EntryTab>("play");
  const [activeMatchWorkspace, setActiveMatchWorkspace] =
    useState<ActiveMatchWorkspace>("game");
  const [deckEditorMode, setDeckEditorMode] = useState<DeckEditorMode>("list");
  const [mode, setMode] = useState<"host" | "join">("host");
  const [recoveryTabSelected, setRecoveryTabSelected] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>("human_vs_human");
  const [humanSideSelection, setHumanSideSelection] =
    useState<HumanSideSelection>("random");
  const [humanAiSideSelection, setHumanAiSideSelection] =
    useState<HumanAiSideSelection>("random");
  const [rulesFormatId, setRulesFormatId] =
    useState<RulesFormatId>(DEFAULT_RULES_FORMAT);
  const [matchFormat, setMatchFormat] = useState<MatchFormat>("rules_match");
  const [seriesGamesPlanned, setSeriesGamesPlanned] =
    useState<MatchStartSeriesGames>(2);
  const [matchCardPool, setMatchCardPool] =
    useState<MatchCardPool>("originalset");
  const [traceRulesProfile, setTraceRulesProfile] =
    useState<TraceRulesProfile>("modern_open");
  const [playerClockMode, setPlayerClockMode] =
    useState<MatchStartPlayerClockMode>("none");
  const [playerClockMinutes, setPlayerClockMinutes] =
    useState<MatchStartPlayerClockMinutes>(10);
  const [playerClockGraceSeconds, setPlayerClockGraceSeconds] =
    useState<MatchStartPlayerClockGraceSeconds>(10);
  const [runnerDifficulty, setRunnerDifficulty] =
    useState<AiDifficulty>("normal");
  const [corpDifficulty, setCorpDifficulty] = useState<AiDifficulty>("normal");
  const [aiDeckPolicy, setAiDeckPolicy] = useState<AiDeckPolicy>("selected");
  const [aiTraceStartMode, setAiTraceStartMode] =
    useState<AiTraceStartMode>("detailed");
  const [testSetupMode, setTestSetupMode] = useState(false);
  const [displayName, setDisplayName] = useState(() => noticeT("participantA"));
  const defaultDisplayNameRef = useRef(displayName);
  useEffect(() => {
    const nextDefault = noticeT("participantA");
    setDisplayName((current) =>
      current === defaultDisplayNameRef.current ? nextDefault : current,
    );
    defaultDisplayNameRef.current = nextDefault;
  }, [noticeT]);
  const accountSession = useAccountSession();
  const deckLibraryAccountIdRef = useRef(accountSession.account?.accountId);
  deckLibraryAccountIdRef.current = accountSession.account?.accountId;
  const accountIdRef = useRef<string | null>(null);
  const accountMatchStartPreferencesBaselineRef = useRef<string | null>(null);
  const accountMatchStartPreferencesRef =
    useRef<AccountMatchStartPreferences | null>(null);
  const previousAccountSessionStatusRef = useRef<
    "guest" | "authenticated" | null
  >(null);
  const [
    accountMatchStartPreferencesLoadedFor,
    setAccountMatchStartPreferencesLoadedFor,
  ] = useState<string | null>(null);
  const [
    accountMatchStartPreferencesResetting,
    setAccountMatchStartPreferencesResetting,
  ] = useState(false);
  const [matchStartSettingsLoaded, setMatchStartSettingsLoaded] =
    useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState<3 | 5 | 10>(3);
  const [seed, setSeed] = useState("");
  const [joinLinkInput, setJoinLinkInput] = useState("");
  const [joinMatchId, setJoinMatchId] = useState("");
  const [joinToken, setJoinToken] = useState("");
  const [joinCardPoolState, setJoinCardPoolState] = useState<
    | ({
        matchId: string;
        token: string;
      } & (
        | { cardPool: ApiMatchCardPool; rulesFormatId: RulesFormatId }
        | { error: { owner: string; code: string } }
      ))
    | null
  >(null);
  const joinCardPool =
    joinCardPoolState &&
    "cardPool" in joinCardPoolState &&
    joinCardPoolState.matchId === joinMatchId.trim() &&
    joinCardPoolState.token === joinToken.trim()
      ? joinCardPoolState.cardPool
      : undefined;
  const joinRulesFormat =
    joinCardPool !== undefined &&
    joinCardPoolState &&
    "rulesFormatId" in joinCardPoolState
      ? joinCardPoolState.rulesFormatId
      : undefined;
  const [isPublic, setIsPublic] = useState(true);
  const [openLanMatches, setOpenLanMatches] = useState<PublicMatchEntry[]>([]);
  const [openLanLoading, setOpenLanLoading] = useState(false);
  const [openLanError, setOpenLanError] = useState("");
  const [openLanUpdatedAt, setOpenLanUpdatedAt] = useState<string | null>(null);
  const [accountRejoinableMatchIds, setAccountRejoinableMatchIds] = useState<
    string[]
  >([]);
  const [accountRejoiningMatchId, setAccountRejoiningMatchId] = useState<
    string | null
  >(null);
  const [recentGameResults, setRecentGameResults] = useState<
    ApiRecentResultEntry[]
  >([]);
  const [recentGameResultsLoading, setRecentGameResultsLoading] =
    useState(false);
  const [recentGameResultsError, setRecentGameResultsError] = useState("");
  const [recentGameResultsUpdatedAt, setRecentGameResultsUpdatedAt] = useState<
    string | null
  >(null);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [payload, setPayload] = useState<ClientPayload | null>(null);
  const [lobby, setLobby] = useState<LobbyClientPayload | null>(null);
  const [matchStartLogoMatchId, setMatchStartLogoMatchId] = useState<
    string | null
  >(null);
  const [matchClockAnchor, setMatchClockAnchor] =
    useState<LocalMatchClockAnchor | null>(null);
  const [lobbyChatText, setLobbyChatText] = useState("");
  const [connection, setConnection] = useState<ConnectionState>("offline");
  const [matchNotice, setMatchNotice] = useState<MatchNotice>({ text: "" });
  const notice = matchNotice.text;
  const setNotice = useCallback((text: string) => setMatchNotice({ text }), []);
  const [undoNotice, setUndoNotice] = useState("");
  const [deckSnapshots, setDeckSnapshots] = useState<DeckSnapshot[]>([]);
  const [deckTemplates, setDeckTemplates] = useState<DeckTemplate[]>([]);
  const [runnerDeckSource, setRunnerDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [corpDeckSource, setCorpDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [participantBRunnerDeckSource, setParticipantBRunnerDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [participantBCorpDeckSource, setParticipantBCorpDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [selectedRunnerSnapshotId, setSelectedRunnerSnapshotId] = useState(
    DEFAULT_RUNNER_SNAPSHOT_ID,
  );
  const [selectedCorpSnapshotId, setSelectedCorpSnapshotId] = useState(
    DEFAULT_CORP_SNAPSHOT_ID,
  );
  const [
    selectedParticipantBRunnerSnapshotId,
    setSelectedParticipantBRunnerSnapshotId,
  ] = useState(DEFAULT_RUNNER_SNAPSHOT_ID);
  const [
    selectedParticipantBCorpSnapshotId,
    setSelectedParticipantBCorpSnapshotId,
  ] = useState(DEFAULT_CORP_SNAPSHOT_ID);
  const [selectedRunnerLocalDeckId, setSelectedRunnerLocalDeckId] =
    useState("");
  const [selectedCorpLocalDeckId, setSelectedCorpLocalDeckId] = useState("");
  const [
    selectedParticipantBRunnerLocalDeckId,
    setSelectedParticipantBRunnerLocalDeckId,
  ] = useState("");
  const [
    selectedParticipantBCorpLocalDeckId,
    setSelectedParticipantBCorpLocalDeckId,
  ] = useState("");
  const [runnerLocalSnapshot, setRunnerLocalSnapshot] =
    useState<DeckSnapshot | null>(null);
  const [corpLocalSnapshot, setCorpLocalSnapshot] =
    useState<DeckSnapshot | null>(null);
  const [localDecks, setLocalDecks] = useState<EditableDeck[]>([]);
  const [localDecksLoaded, setLocalDecksLoaded] = useState(false);
  const deckLibraryWrites = useRef<Promise<void>>(Promise.resolve());
  const [accountDeckRecords, setAccountDeckRecords] = useState<AccountDeck[]>(
    [],
  );
  const [standardDecks, setStandardDecks] = useState<StandardDeck[]>([]);
  const [standardDeckTablePreviewId, setStandardDeckTablePreviewId] = useState<
    string | null
  >(null);
  const [localDeckTableEditId, setLocalDeckTableEditId] = useState<
    string | null
  >(null);
  const [standardDecksLoaded, setStandardDecksLoaded] = useState(false);
  const [standardDeckCatalogState, setStandardDeckCatalogState] = useState(
    INITIAL_STANDARD_DECK_CATALOG_STATE,
  );
  const standardDeckCatalogRequestIdRef = useRef(0);
  const standardDeckCatalogAttemptRef = useRef(0);
  const [accountDeckBusy, setAccountDeckBusy] = useState(false);
  const [savedDeckFingerprints, setSavedDeckFingerprints] = useState<
    Record<string, string>
  >({});
  const [deckLibraryStoragePath, setDeckLibraryStoragePath] = useState("");
  const [selectedLocalDeckId, setSelectedLocalDeckId] = useState<string | null>(
    null,
  );
  const [deckValidation, setDeckValidation] =
    useState<DeckValidationResult | null>(null);
  const [validatedSnapshot, setValidatedSnapshot] =
    useState<DeckSnapshot | null>(null);
  const [deckImportText, setDeckImportText] = useState("");
  const [deckExportText, setDeckExportText] = useState("");
  const [cardDisplayMode, setCardDisplayMode] =
    useState<CardDisplayMode>("placeholder");
  const [cardLanguage, setCardLanguage] = useState<CardLanguage>("en");
  const [cardImageSourcePreference, setCardImageSourcePreference] =
    useState<CardImageSourcePreference>("netgrid");
  const [showSetBadges, setShowSetBadges] = useState(true);
  const [cardPreviewCollapsed, setCardPreviewCollapsed] = useState(false);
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
  const rightRailCollapsed = chronicleWidth === "off";
  const [undoPanelOpen, setUndoPanelOpen] = useState(false);
  const [focusedCard, setFocusedCard] = useState<FocusedCard | null>(null);
  const [pendingAccessPresentationEvents, setPendingAccessPresentationEvents] =
    useState<PublicGameEvent[]>([]);
  const {
    dismissedAccessEventIds,
    dismissedExposeReviewEventId,
    dismissedSuccessfulRunOutcomeEventId,
    dismissAccessEvent,
    dismissExposeReview,
    dismissSuccessfulRunOutcome,
  } = useMatchPresentationDismissals(payload, pendingAccessPresentationEvents);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [matchDetailsOpen, setMatchDetailsOpen] = useState(false);
  const [colorScheme, setColorScheme] = useState<ColorScheme>("black");
  const [colorSchemeLoaded, setColorSchemeLoaded] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioVolume, setAudioVolume] = useState(0.45);
  const [audioSettingsLoaded, setAudioSettingsLoaded] = useState(false);
  const [audioLabEnabled, setAudioLabEnabled] = useState(false);
  const [localAiPacingMode, setLocalAiPacingMode] =
    useState<AiPacingMode>("paced");
  const [aiPacingModeLoaded, setAiPacingModeLoaded] = useState(false);
  const [cardDisplayModeLoaded, setCardDisplayModeLoaded] = useState(false);
  const [cardImageSkinSettingsLoaded, setCardImageSkinSettingsLoaded] =
    useState(false);
  const [chronicleDetailMode, setChronicleDetailMode] =
    useState<ChronicleDetailMode>(() =>
      normalizeChronicleDetailMode(undefined),
    );
  const [chronicleDetailModeLoaded, setChronicleDetailModeLoaded] =
    useState(false);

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
  const [damageImpactQueue, setDamageImpactQueue] = useState<DamageImpactCue[]>(
    [],
  );
  const [currentDamageImpact, setCurrentDamageImpact] =
    useState<DamageImpactCue | null>(null);
  const [aiPacingFallbackVisible, setAiPacingFallbackVisible] = useState(false);
  const [dismissedResultKey, setDismissedResultKey] = useState<string | null>(
    null,
  );
  const [seriesTransitioning, setSeriesTransitioning] = useState(false);
  const [optionsDialogOpen, setOptionsDialogOpen] = useState(false);
  const [matchDeckGuideOpen, setMatchDeckGuideOpen] = useState(false);
  const [confirmationDialog, setConfirmationDialog] =
    useState<ConfirmationDialogRequest | null>(null);
  const [actionCuesEnabled, setActionCuesEnabled] = useState(true);
  const [actionCueAutoDismissMs, setActionCueAutoDismissMs] =
    useState<CueAutoDismissMs>(2500);
  const [actionCueDisplayMode, setActionCueDisplayMode] =
    useState<CueDisplayMode>(() => normalizeCueDisplayMode(undefined));
  const [automaticEffectCuesEnabled, setAutomaticEffectCuesEnabled] =
    useState(true);
  const [actionCueSettingsLoaded, setActionCueSettingsLoaded] = useState(false);
  const [autoEndTurnEnabled, setAutoEndTurnEnabled] = useState(true);
  const [autoCorpMandatoryDrawEnabled, setAutoCorpMandatoryDrawEnabled] =
    useState(true);
  const [autoDiscardEnabled, setAutoDiscardEnabled] = useState(true);
  const [corpRunAutoPassKey, setCorpRunAutoPassKey] = useState<string | null>(
    null,
  );
  const [priorityWindowHoldEnabled, setPriorityWindowHoldEnabled] =
    useState(false);
  const [paymentSupportPreselection, setPaymentSupportPreselection] =
    useState<HiddenResourcePaymentPreselection | null>(null);
  const [paymentSupportContinuation, setPaymentSupportContinuation] =
    useState<PendingPaymentSupportContinuation | null>(null);
  const [topbarStickyEnabled, setTopbarStickyEnabled] = useState(true);
  const [cyberspaceBackgroundEnabled, setCyberspaceBackgroundEnabled] =
    useState(true);
  const [resourceStripMode, setResourceStripMode] =
    useState<ResourceStripMode>("auto");
  const [actionPanelMode, setActionPanelMode] =
    useState<ActionPanelMode>("docked");
  const [aiDecisionDebugOverlayEnabled, setAiDecisionDebugOverlayEnabled] =
    useState(false);
  const [exposedCardHighlightEnabled, setExposedCardHighlightEnabled] =
    useState(true);
  const [playableHandHighlightEnabled, setPlayableHandHighlightEnabled] =
    useState(true);
  const [exposedCardHighlightIds, setExposedCardHighlightIds] = useState<
    string[]
  >([]);
  const [actionPanelOverlayPosition, setActionPanelOverlayPosition] =
    useState<RunOverlayPositionPreference>(() =>
      typeof window === "undefined"
        ? { kind: "default" }
        : parseOverlayPositionPreference(
            readLocalStorage(ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY),
          ),
    );
  const [aiDecisionDebugOverlayPosition, setAiDecisionDebugOverlayPosition] =
    useState<RunOverlayPositionPreference>(() =>
      typeof window === "undefined"
        ? { kind: "default" }
        : parseOverlayPositionPreference(
            readLocalStorage(AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY),
          ),
    );
  const [aiDecisionDebugStatus, setAiDecisionDebugStatus] =
    useState<AiDecisionDebugOverlayStatus>("off");
  const [aiDecisionDebugError, setAiDecisionDebugError] = useState("");
  const [
    aiDecisionDebugFailedPreparationKey,
    setAiDecisionDebugFailedPreparationKey,
  ] = useState("");
  const [preparedAiDecisionDebug, setPreparedAiDecisionDebug] =
    useState<PreparedAiDecisionDebug | null>(null);
  const [aiDecisionDebugTurnPlanTrace, setAiDecisionDebugTurnPlanTrace] =
    useState<AiDecisionDebugTrace | null>(null);
  const [aiDecisionDebugPreview, setAiDecisionDebugPreview] =
    useState<AiDecisionPreview | null>(null);
  const [aiDecisionDebugPreviewError, setAiDecisionDebugPreviewError] =
    useState("");
  const [aiDecisionDebugPreviewLoading, setAiDecisionDebugPreviewLoading] =
    useState(false);
  const [statusPanelsVisible, setStatusPanelsVisible] = useState(true);
  const [gameplaySettingsLoaded, setGameplaySettingsLoaded] = useState(false);
  const [discardChoiceSelection, setDiscardChoiceSelection] = useState<{
    choiceId: SelectionId;
    selectedOptionIds: SelectionId[];
  } | null>(null);
  const [fieldCardChoiceSelection, setFieldCardChoiceSelection] = useState<{
    choiceId: SelectionId;
    selectedOptionIds: SelectionId[];
  } | null>(null);
  const [cuePosition, setCuePosition] =
    useState<CuePositionPreference>(DEFAULT_CUE_POSITION);
  const [cuePositionLoaded, setCuePositionLoaded] = useState(false);
  const [cardTooltipHoverDelayMs, setCardTooltipHoverDelayMs] =
    useState<CardTooltipHoverDelayMs>(CARD_TOOLTIP_HOVER_OPEN_DELAY_MS);
  const [cardTooltipMode, setCardTooltipMode] = useState<CardTooltipMode>(() =>
    normalizeCardTooltipMode(undefined),
  );
  const [cardTooltipLanguage, setCardTooltipLanguage] =
    useState<CardLanguage>("en");
  const [cardTooltipSettingsLoaded, setCardTooltipSettingsLoaded] =
    useState(false);
  const {
    cardTooltipScalePercent,
    cardHandScalePercent,
    cardArchiveScalePercent,
    cardZoneScalePercent,
    cardBoardScalePercent,
    cardRigScalePercent,
    cardSpecialZoneScalePercent,
    setCardTooltipScalePercent,
    setCardHandScalePercent,
    setCardArchiveScalePercent,
    setCardZoneScalePercent,
    setCardBoardScalePercent,
    setCardRigScalePercent,
    setCardSpecialZoneScalePercent,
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
  const sessionRef = useRef<SessionInfo | null>(null);
  const lobbyRef = useRef<LobbyClientPayload | null>(null);
  const lastAnimatedMatchIdRef = useRef<string | null>(null);
  const resultAudioPrimedRef = useRef(false);
  const lastAudioResultKeyRef = useRef<string | null>(null);
  const lastSeenCueEventIdRef = useRef<MatchEventId | null>(null);
  const activeCueClockRef = useRef<{ cueId: string; startedAt: number } | null>(
    null,
  );
  const lastCueSoundIdRef = useRef<string | null>(null);
  const lastSeenAccessPresentationEventIdRef = useRef<MatchEventId | null>(
    null,
  );
  const lastSeenExposeHighlightEventIdRef = useRef<MatchEventId | null>(null);
  const exposedCardHighlightTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const lastTurnStartAudioStateRef = useRef<TurnStartAudioState | null>(null);
  const lastTurnStartAudioCueKeyRef = useRef<string | null>(null);
  const locallyPlayedActionSoundKeysRef = useRef<Set<string>>(new Set());
  const autoEndTurnSubmittedKeyRef = useRef<string | null>(null);
  const autoCorpMandatoryDrawSubmittedKeyRef = useRef<string | null>(null);
  const autoDiscardSubmittedKeyRef = useRef<string | null>(null);
  const corpRunAutoPassSubmittedKeyRef = useRef<string | null>(null);
  const paymentSupportSubmittedKeyRef = useRef<string | null>(null);
  const paymentSupportContinuationSubmittedKeyRef = useRef<string | null>(null);
  const pendingAccessContinuationRef = useRef<PendingAccessContinuation | null>(
    null,
  );
  const pendingAiAdvanceKeyRef = useRef<string | null>(null);
  const reconnectInFlightRef = useRef(false);
  const accountRejoinInFlightRef = useRef(false);
  const aiDecisionDebugPreviewRequestKeyRef = useRef<string | null>(null);
  const aiDecisionDebugPreviewContextRef = useRef<ActionContext | null>(null);
  const localAiPacingModeRef = useRef<AiPacingMode>("paced");
  const hasStoredMatchStartSettingsRef = useRef(false);
  const statusPanelsRef = useRef<HTMLElement | null>(null);
  const resourceStripRef = useRef<HTMLElement | null>(null);
  const lastActionSlotTurnRef = useRef<{
    matchId: string;
    turnSide: Side;
    turnSerial: number | undefined;
  } | null>(null);
  const cardPreviewCollapsedStorageKey = session
    ? cardPreviewCollapsedStorageKeyFor(session.matchId, session.side)
    : null;
  const activeMatchIsGame = activeMatchWorkspace === "game";
  const { elementRef: topbarRef, heightPx: topbarHeightPx } =
    useObservedElementHeight<HTMLElement>(
      `${activeMatchIsGame ? "game" : "entry"}:${payload?.matchId ?? ""}`,
    );

  const selectStartTab = (nextMode: "host" | "join" | "resume") => {
    if (nextMode === "resume") {
      setRecoveryTabSelected(true);
      return;
    }
    setRecoveryTabSelected(false);
    setMode(nextMode);
  };

  const updatePlayMode = (nextPlayMode: PlayMode) => {
    setPlayMode(nextPlayMode);
  };

  function presentMatchStartLogo(matchId: string) {
    if (lastAnimatedMatchIdRef.current === matchId) return;
    lastAnimatedMatchIdRef.current = matchId;
    if (audioEnabled) playMatchStartJingle(audioVolume);
    setMatchStartLogoMatchId(matchId);
  }

  useEffect(() => {
    setActionCuePresentation({ current: null, queue: [] });
    setCurrentDamageImpact(null);
    setDamageImpactQueue([]);
  }, [locale]);

  useEffect(() => {
    if (!matchStartLogoMatchId) return;
    const timeout = window.setTimeout(
      () => setMatchStartLogoMatchId(null),
      2200,
    );
    return () => window.clearTimeout(timeout);
  }, [matchStartLogoMatchId]);

  const updateCardPreviewCollapsed = (collapsed: boolean) => {
    setCardPreviewCollapsed(collapsed);
    if (cardPreviewCollapsedStorageKey)
      window.localStorage.setItem(
        cardPreviewCollapsedStorageKey,
        collapsed ? "true" : "false",
      );
  };

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(
    () =>
      subscribeToRecoverableSessionChanges((storedSession) => {
        const currentSession = sessionRef.current;
        if (
          !storedSession ||
          !currentSession ||
          storedSession.matchId !== currentSession.matchId ||
          storedSession.side !== currentSession.side
        )
          return;
        if (
          storedSession.sessionToken === currentSession.sessionToken &&
          storedSession.reconnectToken === currentSession.reconnectToken &&
          storedSession.webSocketUrl === currentSession.webSocketUrl
        )
          return;
        sessionRef.current = storedSession;
        setSession(storedSession);
      }),
    [],
  );

  const {
    closeSocket,
    ensureSocketConnected,
    reconnectSocket,
    sendSocketMessage,
    submitMatchAction,
    actionPending,
    playerClockUpdates,
  } = useMatchTransport({
    session,
    connectionState: connection,
    playerClockPresenceEnabled:
      payload?.matchStatus === "active" &&
      payload.playerClock?.pausesWhenHidden === true,
    onMessage: applyServerMessage,
    setConnection,
    setNotice,
    translateNotice: (key) => noticeT(key),
  });
  const actionInputDisabled =
    Boolean(payload?.winner) || connection !== "online" || actionPending;
  const visibleWorkspace = session && payload ? activeMatchWorkspace : entryTab;
  const matchPublicEvents = payload?.playerView.publicEvents;
  const successfulRunOutcome = useMemo(
    () =>
      matchPublicEvents
        ? latestSuccessfulRunOutcomePresentation(
            matchPublicEvents,
            dismissedSuccessfulRunOutcomeEventId,
          )
        : null,
    [matchPublicEvents, dismissedSuccessfulRunOutcomeEventId],
  );
  const {
    presentationCards,
    presentationIndexStatus,
    catalogCardPresentationsById,
    catalogDetailsById,
    catalogDetailRequests,
    catalogPanelProps,
    deckCatalogCards,
    deckCatalogStatus,
  } = useCatalogWorkspace({
    cardLanguage,
    playerView: payload?.playerView,
    catalogOpen: visibleWorkspace === "catalog",
    decksOpen: visibleWorkspace === "decks",
    runOutcomeCardId: successfulRunOutcome?.sourceDefinitionId,
  });

  useEffect(() => {
    if (presentationIndexStatus === "error") setNotice(catalogT("loadFailed"));
  }, [catalogT, presentationIndexStatus, setNotice]);

  useEffect(() => {
    lobbyRef.current = lobby;
  }, [lobby]);

  useEffect(() => {
    if (mode !== "join" || session) return;
    const matchId = joinMatchId.trim(),
      token = joinToken.trim();
    setJoinCardPoolState(null);
    if (!matchId) return;
    const controller = new AbortController();
    const refresh = () => {
      void fetchJoinCardPool(matchId, token, controller.signal)
        .then((context) => {
          if (!controller.signal.aborted)
            setJoinCardPoolState({ matchId, token, ...context });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setJoinCardPoolState({
              matchId,
              token,
              error: {
                owner: "match_join_info",
                code:
                  error instanceof JoinCardPoolError
                    ? error.code
                    : "join_info_request_failed",
              },
            });
        });
    };
    const timer = window.setTimeout(refresh, 200);
    const interval = window.setInterval(refresh, 5000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [mode, session?.matchId, joinMatchId, joinToken]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAudioLabEnabled(params.get("audioLab") === "1");
    const matchId = params.get("matchId");
    const token = params.get("joinToken");
    const reconnectToken = params.get("reconnectToken");
    const reconnectSessionToken = params.get("sessionToken");
    const reconnectSide = params.get("side");
    const recovery = params.get("recovery") === "1";
    const storedDisplayName = readLocalStorage(
      DISPLAY_NAME_STORAGE_KEY,
    )?.trim();
    const rawMatchStartSettings = readLocalStorage(
      MATCH_START_SETTINGS_STORAGE_KEY,
    );
    const storedMatchStartSettings = parseMatchStartSettingsFromStorage(
      rawMatchStartSettings,
    );
    if (rawMatchStartSettings && !storedMatchStartSettings)
      removeLocalStorageKey(MATCH_START_SETTINGS_STORAGE_KEY);
    if (storedMatchStartSettings) {
      hasStoredMatchStartSettingsRef.current = true;
      if (storedMatchStartSettings.mode) setMode(storedMatchStartSettings.mode);
      if (storedMatchStartSettings.playMode)
        setPlayMode(storedMatchStartSettings.playMode);
      if (storedMatchStartSettings.humanSideSelection)
        setHumanSideSelection(storedMatchStartSettings.humanSideSelection);
      if (storedMatchStartSettings.humanAiSideSelection)
        setHumanAiSideSelection(storedMatchStartSettings.humanAiSideSelection);
      if (storedMatchStartSettings.rulesFormatId)
        setRulesFormatId(storedMatchStartSettings.rulesFormatId);
      if (storedMatchStartSettings.matchFormat)
        setMatchFormat(storedMatchStartSettings.matchFormat);
      if (storedMatchStartSettings.seriesGamesPlanned)
        setSeriesGamesPlanned(storedMatchStartSettings.seriesGamesPlanned);
      if (storedMatchStartSettings.matchCardPool)
        setMatchCardPool(storedMatchStartSettings.matchCardPool);
      if (storedMatchStartSettings.playerClockMode)
        setPlayerClockMode(storedMatchStartSettings.playerClockMode);
      if (storedMatchStartSettings.playerClockMinutes)
        setPlayerClockMinutes(storedMatchStartSettings.playerClockMinutes);
      if (storedMatchStartSettings.playerClockGraceSeconds !== undefined)
        setPlayerClockGraceSeconds(
          storedMatchStartSettings.playerClockGraceSeconds,
        );
      if (storedMatchStartSettings.runnerDifficulty)
        setRunnerDifficulty(storedMatchStartSettings.runnerDifficulty);
      if (storedMatchStartSettings.corpDifficulty)
        setCorpDifficulty(storedMatchStartSettings.corpDifficulty);
      if (storedMatchStartSettings.aiDeckPolicy)
        setAiDeckPolicy(storedMatchStartSettings.aiDeckPolicy);
      if (typeof storedMatchStartSettings.testSetupMode === "boolean")
        setTestSetupMode(storedMatchStartSettings.testSetupMode);
      if (storedMatchStartSettings.countdownSeconds)
        setCountdownSeconds(storedMatchStartSettings.countdownSeconds);
      setSeed(createMatchSeed());
      if (storedMatchStartSettings.runnerDeckSource)
        setRunnerDeckSource(storedMatchStartSettings.runnerDeckSource);
      if (storedMatchStartSettings.corpDeckSource)
        setCorpDeckSource(storedMatchStartSettings.corpDeckSource);
      if (storedMatchStartSettings.participantBRunnerDeckSource)
        setParticipantBRunnerDeckSource(
          storedMatchStartSettings.participantBRunnerDeckSource,
        );
      if (storedMatchStartSettings.participantBCorpDeckSource)
        setParticipantBCorpDeckSource(
          storedMatchStartSettings.participantBCorpDeckSource,
        );
      if (typeof storedMatchStartSettings.selectedRunnerSnapshotId === "string")
        setSelectedRunnerSnapshotId(
          storedMatchStartSettings.selectedRunnerSnapshotId,
        );
      if (typeof storedMatchStartSettings.selectedCorpSnapshotId === "string")
        setSelectedCorpSnapshotId(
          storedMatchStartSettings.selectedCorpSnapshotId,
        );
      if (
        typeof storedMatchStartSettings.selectedParticipantBRunnerSnapshotId ===
        "string"
      )
        setSelectedParticipantBRunnerSnapshotId(
          storedMatchStartSettings.selectedParticipantBRunnerSnapshotId,
        );
      if (
        typeof storedMatchStartSettings.selectedParticipantBCorpSnapshotId ===
        "string"
      )
        setSelectedParticipantBCorpSnapshotId(
          storedMatchStartSettings.selectedParticipantBCorpSnapshotId,
        );
      if (
        typeof storedMatchStartSettings.selectedRunnerLocalDeckId === "string"
      )
        setSelectedRunnerLocalDeckId(
          storedMatchStartSettings.selectedRunnerLocalDeckId,
        );
      if (typeof storedMatchStartSettings.selectedCorpLocalDeckId === "string")
        setSelectedCorpLocalDeckId(
          storedMatchStartSettings.selectedCorpLocalDeckId,
        );
      if (
        typeof storedMatchStartSettings.selectedParticipantBRunnerLocalDeckId ===
        "string"
      )
        setSelectedParticipantBRunnerLocalDeckId(
          storedMatchStartSettings.selectedParticipantBRunnerLocalDeckId,
        );
      if (
        typeof storedMatchStartSettings.selectedParticipantBCorpLocalDeckId ===
        "string"
      )
        setSelectedParticipantBCorpLocalDeckId(
          storedMatchStartSettings.selectedParticipantBCorpLocalDeckId,
        );
    } else {
      hasStoredMatchStartSettingsRef.current = false;
      setSeed(createMatchSeed());
    }
    setMatchStartSettingsLoaded(true);
    const storedSession = loadStoredSession();
    if (
      matchId &&
      reconnectToken &&
      (reconnectSide === "runner" || reconnectSide === "corp")
    ) {
      setEntryTab("play");
      selectStartTab("join");
      void reconnectSession(
        {
          matchId,
          side: reconnectSide,
          sessionToken:
            reconnectSessionToken ||
            (storedSession?.matchId === matchId &&
            storedSession.side === reconnectSide
              ? storedSession.sessionToken
              : ""),
          reconnectToken,
          webSocketUrl:
            storedSession?.matchId === matchId &&
            storedSession.side === reconnectSide
              ? storedSession.webSocketUrl
              : "",
          displayName: storedDisplayName || noticeT("you"),
        },
        noticeT("sessionLoadFailed"),
        recovery,
      );
      return;
    }
    if (matchId && token) {
      if (storedSession && storedSession.matchId === matchId) {
        setRecoveryTabSelected(true);
        setSession(storedSession);
        void bootstrap(storedSession)
          .then((bootstrapped) => {
            if (bootstrapped && "playerView" in bootstrapped) {
              setPayload(bootstrapped);
              setLobby(null);
              persistSession(storedSession, bootstrapped);
              return;
            }
            if (bootstrapped) {
              setLobby(bootstrapped);
              setPayload(null);
              persistSession(storedSession, bootstrapped);
              return;
            }
            if (storedSession.reconnectToken) {
              void reconnectSession(
                storedSession,
                noticeT("sessionLoadFailed"),
              );
              return;
            }
            setNotice(noticeT("sessionLoadFailed"));
          })
          .catch(() => {
            if (storedSession.reconnectToken)
              void reconnectSession(
                storedSession,
                noticeT("sessionLoadFailed"),
              );
            else setNotice(noticeT("sessionLoadFailed"));
          });
        return;
      }
      setEntryTab("play");
      selectStartTab("join");
      setJoinLinkInput(window.location.href);
      setJoinMatchId(matchId);
      setJoinToken(token);
      setDisplayName(storedDisplayName || noticeT("participantB"));
      return;
    }
    if (storedDisplayName) setDisplayName(storedDisplayName);
    if (!storedSession) {
      setRecentSession(loadRecentSession());
      return;
    }
    setRecoveryTabSelected(true);
    setSession(storedSession);
    void bootstrap(storedSession)
      .then((bootstrapped) => {
        if (bootstrapped && "playerView" in bootstrapped) {
          setPayload(bootstrapped);
          setLobby(null);
          persistSession(storedSession, bootstrapped);
        } else if (bootstrapped) {
          setLobby(bootstrapped);
          setPayload(null);
          persistSession(storedSession, bootstrapped);
        } else if (storedSession.reconnectToken) {
          void reconnectSession(storedSession, noticeT("sessionLoadFailed"));
        } else setNotice(noticeT("sessionLoadFailed"));
      })
      .catch(() => {
        if (storedSession.reconnectToken)
          void reconnectSession(storedSession, noticeT("sessionLoadFailed"));
        else setNotice(noticeT("sessionLoadFailed"));
      });
  }, []);

  useEffect(() => {
    if (!accountSession.account) return;
    setDisplayName(accountSession.account.displayName);
    window.localStorage.setItem(
      DISPLAY_NAME_STORAGE_KEY,
      accountSession.account.displayName,
    );
  }, [accountSession.account]);

  useEffect(() => {
    const storedScheme = window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (storedScheme === "black" || storedScheme === "white") {
      document.documentElement.dataset.theme = storedScheme;
      setColorScheme(storedScheme);
    } else {
      document.documentElement.dataset.theme = "black";
    }
    setColorSchemeLoaded(true);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = colorScheme;
    if (colorSchemeLoaded)
      window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, colorScheme);
  }, [colorScheme, colorSchemeLoaded]);

  useEffect(() => {
    const stored = readLocalStorage(CARD_DISPLAY_MODE_STORAGE_KEY);
    if (stored !== null) setCardDisplayMode(normalizeCardDisplayMode(stored));
    setCardDisplayModeLoaded(true);
  }, []);

  useEffect(() => {
    if (!cardDisplayModeLoaded) return;
    window.localStorage.setItem(CARD_DISPLAY_MODE_STORAGE_KEY, cardDisplayMode);
  }, [cardDisplayModeLoaded, cardDisplayMode]);

  useEffect(() => {
    const stored = readLocalStorage(CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          cardLanguage?: unknown;
          cardImageSourcePreference?: unknown;
          showSetBadges?: unknown;
        };
        setCardLanguage(normalizeCardLanguage(parsed.cardLanguage));
        setCardImageSourcePreference(
          normalizeCardImageSourcePreference(parsed.cardImageSourcePreference),
        );
        if (typeof parsed.showSetBadges === "boolean")
          setShowSetBadges(parsed.showSetBadges);
      } catch {
        removeLocalStorageKey(CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY);
      }
    }
    setCardImageSkinSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!cardImageSkinSettingsLoaded) return;
    window.localStorage.setItem(
      CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        cardLanguage,
        cardImageSourcePreference,
        showSetBadges,
      }),
    );
  }, [
    cardImageSkinSettingsLoaded,
    cardLanguage,
    cardImageSourcePreference,
    showSetBadges,
  ]);

  useEffect(() => {
    setChronicleDetailMode(
      normalizeChronicleDetailMode(
        readLocalStorage(CHRONICLE_DETAIL_MODE_STORAGE_KEY),
      ),
    );
    setChronicleDetailModeLoaded(true);
  }, []);

  useEffect(() => {
    if (!chronicleDetailModeLoaded) return;
    window.localStorage.setItem(
      CHRONICLE_DETAIL_MODE_STORAGE_KEY,
      chronicleDetailMode,
    );
  }, [chronicleDetailModeLoaded, chronicleDetailMode]);

  useEffect(() => {
    if (chronicleWidthPreference.error) {
      setNotice(
        noticeT(
          chronicleWidthPreference.error.operation === "load"
            ? "chronicleWidthLoadFailed"
            : "chronicleWidthSaveFailed",
        ),
      );
    }
  }, [chronicleWidthPreference.error, noticeT, setNotice]);

  useEffect(() => {
    if (!cardPreviewCollapsedStorageKey) {
      setCardPreviewCollapsed(false);
      return;
    }
    const stored = window.localStorage.getItem(cardPreviewCollapsedStorageKey);
    if (stored === "true" || stored === "false") {
      setCardPreviewCollapsed(stored === "true");
      return;
    }
    if (stored !== null)
      window.localStorage.removeItem(cardPreviewCollapsedStorageKey);
    setCardPreviewCollapsed(false);
  }, [cardPreviewCollapsedStorageKey]);

  useEffect(() => {
    const stored = readLocalStorage(AI_PACING_MODE_STORAGE_KEY);
    if (stored !== null) setLocalAiPacingMode(normalizeAiPacingMode(stored));
    setAiPacingModeLoaded(true);
  }, []);

  useEffect(() => {
    if (!aiPacingModeLoaded) return;
    window.localStorage.setItem(AI_PACING_MODE_STORAGE_KEY, localAiPacingMode);
  }, [aiPacingModeLoaded, localAiPacingMode]);

  useEffect(() => {
    if (accountSession.status === "loading") return;
    let cancelled = false;
    async function loadDeckLibrary() {
      if (accountSession.account) {
        try {
          const data = await loadAccountDecks();
          if (cancelled) return;
          setAccountDeckRecords(data.decks);
          setDeckLibraryStoragePath(noticeT("personalStorage"));
          applyLoadedDecks(data.decks.map((record) => record.deck));
        } catch (error) {
          if (!cancelled) {
            setLocalDecks([]);
            setAccountDeckRecords([]);
            setNotice(noticeT("personalDecksLoadFailed"));
          }
        } finally {
          if (!cancelled) setLocalDecksLoaded(true);
        }
        return;
      }
      try {
        const response = await fetch("/api/decks/library", {
          cache: "no-store",
        });
        const data = (await response.json()) as DeckLibraryResponse;
        if (!response.ok || data.error)
          throw new Error(data.error?.message ?? "deck_library_load_failed");
        const decks = data.decks ?? [];
        if (cancelled) return;
        setAccountDeckRecords([]);
        setDeckLibraryStoragePath(data.storagePath ?? "");
        applyLoadedDecks(visibleGuestDecks(decks));
      } catch (error) {
        if (!cancelled) {
          applyLoadedDecks([]);
          setNotice(noticeT("fileDeckLibraryUnavailable"));
        }
      } finally {
        if (!cancelled) setLocalDecksLoaded(true);
      }
    }
    void loadDeckLibrary();
    return () => {
      cancelled = true;
    };
  }, [accountSession.status, accountSession.account?.accountId]);

  const reloadStandardDeckCatalog = useCallback(() => {
    const requestId = standardDeckCatalogRequestIdRef.current + 1;
    standardDeckCatalogRequestIdRef.current = requestId;
    const attempt = standardDeckCatalogAttemptRef.current + 1;
    standardDeckCatalogAttemptRef.current = attempt;
    setStandardDeckCatalogState((current) =>
      beginStandardDeckCatalogLoad(current, attempt),
    );
    void requestStandardDeckCatalog()
      .then((data) => {
        if (standardDeckCatalogRequestIdRef.current !== requestId) return;
        setStandardDecks(data.catalog.decks);
        setDeckSnapshots(data.catalog.snapshots);
        setStandardDeckCatalogState((current) =>
          completeStandardDeckCatalogLoad(current, new Date().toISOString()),
        );
      })
      .catch((error) => {
        if (standardDeckCatalogRequestIdRef.current !== requestId) return;
        const occurredAt = new Date().toISOString();
        setStandardDeckCatalogState((current) =>
          failStandardDeckCatalogLoad(
            current,
            standardDeckCatalogDiagnostic(error, attempt, occurredAt),
          ),
        );
      })
      .finally(() => {
        if (standardDeckCatalogRequestIdRef.current === requestId)
          setStandardDecksLoaded(true);
      });
  }, []);

  useEffect(() => {
    reloadStandardDeckCatalog();
    return () => {
      standardDeckCatalogRequestIdRef.current += 1;
    };
  }, [reloadStandardDeckCatalog]);

  useEffect(() => {
    const storedAudio = readLocalStorage(AUDIO_STORAGE_KEY);
    if (storedAudio) {
      try {
        const parsed = JSON.parse(storedAudio) as {
          enabled?: boolean;
          volume?: number;
        };
        setAudioEnabled(Boolean(parsed.enabled));
        if (typeof parsed.volume === "number")
          setAudioVolume(Math.min(1, Math.max(0, parsed.volume)));
      } catch {
        removeLocalStorageKey(AUDIO_STORAGE_KEY);
      }
    }
    setAudioSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!audioSettingsLoaded) return;
    window.localStorage.setItem(
      AUDIO_STORAGE_KEY,
      JSON.stringify({ enabled: audioEnabled, volume: audioVolume }),
    );
  }, [audioSettingsLoaded, audioEnabled, audioVolume]);

  useEffect(() => {
    const stored = readLocalStorage(ACTION_CUE_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          enabled?: boolean;
          autoDismissMs?: number;
          displayMode?: unknown;
          automaticEffectsEnabled?: boolean;
        };
        if (typeof parsed.enabled === "boolean")
          setActionCuesEnabled(parsed.enabled);
        if (typeof parsed.automaticEffectsEnabled === "boolean")
          setAutomaticEffectCuesEnabled(parsed.automaticEffectsEnabled);
        setActionCueAutoDismissMs(
          normalizeCueAutoDismissMs(parsed.autoDismissMs),
        );
        setActionCueDisplayMode(normalizeCueDisplayMode(parsed.displayMode));
      } catch {
        removeLocalStorageKey(ACTION_CUE_SETTINGS_STORAGE_KEY);
      }
    }
    setActionCueSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!actionCueSettingsLoaded) return;
    window.localStorage.setItem(
      ACTION_CUE_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        enabled: actionCuesEnabled,
        autoDismissMs: actionCueAutoDismissMs,
        displayMode: actionCueDisplayMode,
        automaticEffectsEnabled: automaticEffectCuesEnabled,
      }),
    );
  }, [
    actionCueSettingsLoaded,
    actionCuesEnabled,
    actionCueAutoDismissMs,
    actionCueDisplayMode,
    automaticEffectCuesEnabled,
  ]);

  useEffect(() => {
    const stored = readLocalStorage(GAMEPLAY_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          autoCorpMandatoryDrawEnabled?: unknown;
          autoDiscardEnabled?: unknown;
          autoEndTurnEnabled?: unknown;
          priorityWindowHoldEnabled?: unknown;
          topbarStickyEnabled?: unknown;
          cyberspaceBackgroundEnabled?: unknown;
          resourceStripMode?: unknown;
          actionPanelMode?: unknown;
          aiDecisionDebugOverlayEnabled?: unknown;
          exposedCardHighlightEnabled?: unknown;
          playableHandHighlightEnabled?: unknown;
        };
        if (typeof parsed.autoCorpMandatoryDrawEnabled === "boolean")
          setAutoCorpMandatoryDrawEnabled(parsed.autoCorpMandatoryDrawEnabled);
        if (typeof parsed.autoEndTurnEnabled === "boolean")
          setAutoEndTurnEnabled(parsed.autoEndTurnEnabled);
        if (typeof parsed.autoDiscardEnabled === "boolean")
          setAutoDiscardEnabled(parsed.autoDiscardEnabled);
        if (typeof parsed.priorityWindowHoldEnabled === "boolean")
          setPriorityWindowHoldEnabled(parsed.priorityWindowHoldEnabled);
        if (typeof parsed.topbarStickyEnabled === "boolean")
          setTopbarStickyEnabled(parsed.topbarStickyEnabled);
        if (typeof parsed.cyberspaceBackgroundEnabled === "boolean")
          setCyberspaceBackgroundEnabled(parsed.cyberspaceBackgroundEnabled);
        if (typeof parsed.aiDecisionDebugOverlayEnabled === "boolean")
          setAiDecisionDebugOverlayEnabled(
            parsed.aiDecisionDebugOverlayEnabled,
          );
        if (typeof parsed.exposedCardHighlightEnabled === "boolean")
          setExposedCardHighlightEnabled(parsed.exposedCardHighlightEnabled);
        if (typeof parsed.playableHandHighlightEnabled === "boolean")
          setPlayableHandHighlightEnabled(parsed.playableHandHighlightEnabled);
        setResourceStripMode(
          normalizeResourceStripMode(parsed.resourceStripMode),
        );
        setActionPanelMode(normalizeActionPanelMode(parsed.actionPanelMode));
      } catch {
        removeLocalStorageKey(GAMEPLAY_SETTINGS_STORAGE_KEY);
      }
    }
    setGameplaySettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!gameplaySettingsLoaded) return;
    window.localStorage.setItem(
      GAMEPLAY_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        autoCorpMandatoryDrawEnabled,
        autoDiscardEnabled,
        autoEndTurnEnabled,
        priorityWindowHoldEnabled,
        topbarStickyEnabled,
        cyberspaceBackgroundEnabled,
        resourceStripMode,
        actionPanelMode,
        aiDecisionDebugOverlayEnabled,
        exposedCardHighlightEnabled,
        playableHandHighlightEnabled,
      }),
    );
  }, [
    gameplaySettingsLoaded,
    autoCorpMandatoryDrawEnabled,
    autoDiscardEnabled,
    autoEndTurnEnabled,
    priorityWindowHoldEnabled,
    topbarStickyEnabled,
    cyberspaceBackgroundEnabled,
    resourceStripMode,
    actionPanelMode,
    aiDecisionDebugOverlayEnabled,
    exposedCardHighlightEnabled,
    playableHandHighlightEnabled,
  ]);

  useEffect(() => {
    window.localStorage.setItem(
      ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY,
      serializeOverlayPositionPreference(actionPanelOverlayPosition),
    );
  }, [actionPanelOverlayPosition]);

  useEffect(() => {
    window.localStorage.setItem(
      AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY,
      serializeOverlayPositionPreference(aiDecisionDebugOverlayPosition),
    );
  }, [aiDecisionDebugOverlayPosition]);

  useEffect(() => {
    const stored = readLocalStorage(CARD_TOOLTIP_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          hoverOpenDelayMs?: unknown;
          mode?: unknown;
          language?: unknown;
        };
        setCardTooltipHoverDelayMs(
          normalizeCardTooltipHoverDelayMs(parsed.hoverOpenDelayMs),
        );
        setCardTooltipMode(normalizeCardTooltipMode(parsed.mode));
        setCardTooltipLanguage(normalizeCardLanguage(parsed.language));
      } catch {
        removeLocalStorageKey(CARD_TOOLTIP_SETTINGS_STORAGE_KEY);
      }
    }
    setCardTooltipSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!cardTooltipSettingsLoaded) return;
    window.localStorage.setItem(
      CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        hoverOpenDelayMs: cardTooltipHoverDelayMs,
        mode: cardTooltipMode,
        language: cardTooltipLanguage,
      }),
    );
  }, [
    cardTooltipSettingsLoaded,
    cardTooltipHoverDelayMs,
    cardTooltipMode,
    cardTooltipLanguage,
  ]);

  useEffect(() => {
    setCuePosition(
      parseCuePositionPreference(
        readLocalStorage(ACTION_CUE_POSITION_STORAGE_KEY),
      ),
    );
    setCuePositionLoaded(true);
  }, []);

  useEffect(() => {
    if (!cuePositionLoaded) return;
    window.localStorage.setItem(
      ACTION_CUE_POSITION_STORAGE_KEY,
      serializeCuePositionPreference(cuePosition),
    );
  }, [cuePositionLoaded, cuePosition]);

  useEffect(() => {
    if (
      !matchStartSettingsLoaded ||
      !localDecksLoaded ||
      accountSession.status !== "guest" ||
      previousAccountSessionStatusRef.current === "authenticated"
    )
      return;
    window.localStorage.setItem(
      MATCH_START_SETTINGS_STORAGE_KEY,
      serializeMatchStartSettingsForStorage({
        mode,
        playMode,
        humanSideSelection,
        humanAiSideSelection,
        matchFormat,
        rulesFormatId,
        seriesGamesPlanned,
        matchCardPool,
        traceRulesProfile,
        playerClockMode,
        playerClockMinutes,
        playerClockGraceSeconds,
        runnerDifficulty,
        corpDifficulty,
        aiDeckPolicy,
        testSetupMode,
        countdownSeconds,
        runnerDeckSource,
        corpDeckSource,
        participantBRunnerDeckSource,
        participantBCorpDeckSource,
        selectedRunnerSnapshotId,
        selectedCorpSnapshotId,
        selectedParticipantBRunnerSnapshotId,
        selectedParticipantBCorpSnapshotId,
        selectedRunnerLocalDeckId,
        selectedCorpLocalDeckId,
        selectedParticipantBRunnerLocalDeckId,
        selectedParticipantBCorpLocalDeckId,
      }),
    );
  }, [
    matchStartSettingsLoaded,
    mode,
    playMode,
    humanSideSelection,
    humanAiSideSelection,
    matchFormat,
    rulesFormatId,
    seriesGamesPlanned,
    matchCardPool,
    traceRulesProfile,
    playerClockMode,
    playerClockMinutes,
    playerClockGraceSeconds,
    runnerDifficulty,
    corpDifficulty,
    aiDeckPolicy,
    testSetupMode,
    countdownSeconds,
    runnerDeckSource,
    corpDeckSource,
    participantBRunnerDeckSource,
    participantBCorpDeckSource,
    selectedRunnerSnapshotId,
    selectedCorpSnapshotId,
    selectedParticipantBRunnerSnapshotId,
    selectedParticipantBCorpSnapshotId,
    selectedRunnerLocalDeckId,
    selectedCorpLocalDeckId,
    selectedParticipantBRunnerLocalDeckId,
    selectedParticipantBCorpLocalDeckId,
    localDecksLoaded,
    accountSession.status,
  ]);

  useEffect(() => {
    void fetch("/api/decks/templates", { cache: "no-store" })
      .then((response) => response.json() as Promise<DeckTemplatesResponse>)
      .then((data) => setDeckTemplates(data.templates ?? []))
      .catch(() => setDeckTemplates([]));
  }, []);

  const activeView = payload?.playerView;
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

  const activeDiscardChoice =
    activeView?.pendingChoice && isHandDiscardChoice(activeView.pendingChoice)
      ? activeView.pendingChoice
      : null;
  const activeDiscardOptionIds = useMemo(
    () =>
      new Set<SelectionId>(
        activeDiscardChoice?.options.map((option) => option.id) ?? [],
      ),
    [activeDiscardChoice],
  );
  const currentDiscardChoiceSelection = discardChoiceSelection;
  const selectedDiscardOptionIds =
    currentDiscardChoiceSelection &&
    currentDiscardChoiceSelection.choiceId === activeDiscardChoice?.choiceId
      ? currentDiscardChoiceSelection.selectedOptionIds.filter((optionId) =>
          activeDiscardOptionIds.has(optionId),
        )
      : [];
  const selectedDiscardOptionIdSet = useMemo(
    () => new Set(selectedDiscardOptionIds),
    [selectedDiscardOptionIds.join("|")],
  );
  const activeFieldCardChoice =
    activeView?.pendingChoice &&
    shouldUseFieldCardChoice(activeView.pendingChoice, activeView)
      ? activeView.pendingChoice
      : null;
  const activeFieldCardChoiceOptionIds = useMemo(
    () =>
      new Set<SelectionId>(
        activeFieldCardChoice?.options
          .filter((option) => option.selectable !== false)
          .map((option) => option.id) ?? [],
      ),
    [activeFieldCardChoice],
  );
  const currentFieldCardChoiceSelection = fieldCardChoiceSelection;
  const selectedFieldCardChoiceOptionIds =
    currentFieldCardChoiceSelection &&
    currentFieldCardChoiceSelection.choiceId === activeFieldCardChoice?.choiceId
      ? currentFieldCardChoiceSelection.selectedOptionIds.filter((optionId) =>
          activeFieldCardChoiceOptionIds.has(optionId),
        )
      : [];
  const selectedFieldCardChoiceOptionIdSet = useMemo(
    () => new Set(selectedFieldCardChoiceOptionIds),
    [selectedFieldCardChoiceOptionIds.join("|")],
  );
  const activeFieldCardChoiceAction = activeFieldCardChoice
    ? payload?.playerView.legalActions.find(
        (action) =>
          action.type === "resolve_choice" &&
          action.payload?.choiceId === activeFieldCardChoice.choiceId,
      )
    : undefined;
  const iceCounterRepairSelection = useIceCounterRepairSelection({
    view: activeView,
    matchId: payload?.matchId,
    disabled: actionInputDisabled,
    locale,
    onBegin: () => setSelectedActionContext(null),
    onAction: (action) => submitAction(action),
  });
  const latestEventId = payload?.playerView.publicEvents.at(-1)?.eventId;
  const canReconnect = Boolean(session?.reconnectToken);
  const cardSetsById = useMemo(
    () =>
      Object.fromEntries(
        presentationCards
          .filter(isCatalogVisibleCard)
          .map((card) => [card.catalogCardId, card]),
      ),
    [presentationCards],
  );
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
  const selectedRunnerSnapshot =
    runnerSnapshots.find(
      (snapshot) => snapshot.deckSnapshotId === selectedRunnerSnapshotId,
    ) ?? null;
  const selectedCorpSnapshot =
    corpSnapshots.find(
      (snapshot) => snapshot.deckSnapshotId === selectedCorpSnapshotId,
    ) ?? null;
  const selectedParticipantBRunnerSnapshot =
    runnerSnapshots.find(
      (snapshot) =>
        snapshot.deckSnapshotId === selectedParticipantBRunnerSnapshotId,
    ) ?? null;
  const selectedParticipantBCorpSnapshot =
    corpSnapshots.find(
      (snapshot) =>
        snapshot.deckSnapshotId === selectedParticipantBCorpSnapshotId,
    ) ?? null;
  const runnerLocalDeck =
    matchStartLocalDecks.find(
      (deck) =>
        deck.deckId === selectedRunnerLocalDeckId && deck.side === "runner",
    ) ?? null;
  const corpLocalDeck =
    matchStartLocalDecks.find(
      (deck) => deck.deckId === selectedCorpLocalDeckId && deck.side === "corp",
    ) ?? null;
  const participantBRunnerLocalDeck =
    matchStartLocalDecks.find(
      (deck) =>
        deck.deckId === selectedParticipantBRunnerLocalDeckId &&
        deck.side === "runner",
    ) ?? null;
  const participantBCorpLocalDeck =
    matchStartLocalDecks.find(
      (deck) =>
        deck.deckId === selectedParticipantBCorpLocalDeckId &&
        deck.side === "corp",
    ) ?? null;
  const currentAccountMatchStartPreferences =
    accountMatchStartPreferencesFromUi({
      playMode,
      humanSideSelection,
      humanAiSideSelection,
      matchFormat,
      rulesFormatId,
      seriesGamesPlanned,
      matchCardPool,
      traceRulesProfile,
      runnerDifficulty,
      corpDifficulty,
      aiDeckPolicy,
      countdownSeconds,
      playerClockMode,
      playerClockMinutes,
      playerClockGraceSeconds,
      runnerDeckSource,
      corpDeckSource,
      selectedRunnerSnapshotId,
      selectedCorpSnapshotId,
      selectedRunnerLocalDeckId,
      selectedCorpLocalDeckId,
      runnerSnapshots,
      corpSnapshots,
    });
  const currentAccountMatchStartPreferencesSignature = JSON.stringify(
    currentAccountMatchStartPreferences,
  );
  accountMatchStartPreferencesRef.current = currentAccountMatchStartPreferences;

  function resetAccountMatchStartPreferencesToDefaults() {
    setPlayMode("human_vs_human");
    setHumanSideSelection("random");
    setHumanAiSideSelection("random");
    setMatchFormat("rules_match");
    setRulesFormatId(DEFAULT_RULES_FORMAT);
    setSeriesGamesPlanned(2);
    setMatchCardPool("originalset");
    setTraceRulesProfile("modern_open");
    setRunnerDifficulty("normal");
    setCorpDifficulty("normal");
    setAiDeckPolicy("selected");
    setCountdownSeconds(3);
    setPlayerClockMode("none");
    setPlayerClockMinutes(10);
    setPlayerClockGraceSeconds(10);
    setRunnerDeckSource("snapshot");
    setCorpDeckSource("snapshot");
    setSelectedRunnerSnapshotId(DEFAULT_RUNNER_SNAPSHOT_ID);
    setSelectedCorpSnapshotId(DEFAULT_CORP_SNAPSHOT_ID);
  }

  function applyAccountMatchStartDeckSelection(
    side: "runner" | "corp",
    cardPool: MatchCardPool,
    selection: AccountMatchStartDeckSelection | undefined,
  ): boolean {
    const fallback = () => {
      const snapshots = deckSnapshots.filter(
        (snapshot) =>
          snapshot.side === side &&
          snapshot.validation.ok &&
          snapshotAllowedForMatchCardPool(snapshot, cardPool, cardSetsById),
      );
      const defaultSnapshot =
        snapshots.find((snapshot) =>
          side === "runner"
            ? snapshot.deckSnapshotId === DEFAULT_RUNNER_SNAPSHOT_ID
            : snapshot.deckSnapshotId === DEFAULT_CORP_SNAPSHOT_ID,
        ) ?? snapshots[0];
      if (side === "runner") {
        setRunnerDeckSource("snapshot");
        if (defaultSnapshot)
          setSelectedRunnerSnapshotId(defaultSnapshot.deckSnapshotId);
      } else {
        setCorpDeckSource("snapshot");
        if (defaultSnapshot)
          setSelectedCorpSnapshotId(defaultSnapshot.deckSnapshotId);
      }
      return false;
    };
    if (!selection) return fallback();
    if (selection.kind === "random_standard") {
      if (side === "runner") setRunnerDeckSource("random_standard");
      else setCorpDeckSource("random_standard");
      return true;
    }
    if (selection.kind === "account") {
      const accountDeck = localDecks.find(
        (deck) =>
          deck.deckId === selection.cloudDeckId &&
          deck.side === side &&
          editableDeckAllowedForMatchCardPool(deck, cardPool, cardSetsById),
      );
      if (side === "runner") {
        setRunnerDeckSource("local");
        setSelectedRunnerLocalDeckId(selection.cloudDeckId);
      } else {
        setCorpDeckSource("local");
        setSelectedCorpLocalDeckId(selection.cloudDeckId);
      }
      return accountDeck !== undefined;
    }
    const standard = deckSnapshots.find(
      (snapshot) =>
        snapshot.sourceDeckId === selection.standardDeckId &&
        snapshot.side === side,
    );
    if (side === "runner") {
      setRunnerDeckSource("snapshot");
      setSelectedRunnerSnapshotId(standard?.deckSnapshotId ?? "");
    } else {
      setCorpDeckSource("snapshot");
      setSelectedCorpSnapshotId(standard?.deckSnapshotId ?? "");
    }
    return standard !== undefined;
  }

  function applyAccountMatchStartPreferences(
    preferences: AccountMatchStartPreferences,
  ) {
    setPlayMode(preferences.playMode);
    setHumanSideSelection(preferences.humanSideSelection);
    setHumanAiSideSelection(preferences.humanAiSideSelection);
    setMatchFormat(preferences.matchFormat);
    setRulesFormatId(preferences.rulesFormatId);
    setSeriesGamesPlanned(preferences.seriesGamesPlanned);
    setMatchCardPool(preferences.matchCardPool);
    setTraceRulesProfile(preferences.traceRulesProfile ?? "modern_open");
    setRunnerDifficulty(preferences.runnerDifficulty);
    setCorpDifficulty(preferences.corpDifficulty);
    setAiDeckPolicy(preferences.aiDeckPolicy);
    setCountdownSeconds(preferences.countdownSeconds);
    setPlayerClockMode(preferences.playerClockMode);
    setPlayerClockMinutes(preferences.playerClockMinutes);
    setPlayerClockGraceSeconds(preferences.playerClockGraceSeconds);
    const runnerDeckUsable = applyAccountMatchStartDeckSelection(
      "runner",
      preferences.matchCardPool,
      preferences.runnerDeck,
    );
    const corpDeckUsable = applyAccountMatchStartDeckSelection(
      "corp",
      preferences.matchCardPool,
      preferences.corpDeck,
    );
    return { runnerDeckUsable, corpDeckUsable };
  }

  useEffect(() => {
    if (accountSession.status === "loading") return;
    const accountId = accountSession.account?.accountId;
    if (!accountId) {
      accountMatchStartPreferencesBaselineRef.current = null;
      setAccountMatchStartPreferencesLoadedFor(null);
      return;
    }
    if (
      !matchStartSettingsLoaded ||
      !localDecksLoaded ||
      !standardDecksLoaded ||
      presentationCards.length === 0 ||
      accountMatchStartPreferencesLoadedFor === accountId
    )
      return;
    let cancelled = false;
    void loadAccountMatchStartPreferences()
      .then((response) => {
        if (cancelled) return;
        accountMatchStartPreferencesBaselineRef.current = null;
        if (!response.preferences) {
          resetAccountMatchStartPreferencesToDefaults();
        } else {
          const applied = applyAccountMatchStartPreferences(
            response.preferences,
          );
          const invalidSlots = new Set(response.invalidDeckSlots);
          if (!applied.runnerDeckUsable) invalidSlots.add("runner");
          if (!applied.corpDeckUsable) invalidSlots.add("corp");
          if (invalidSlots.size > 0)
            setNotice(noticeT("savedDeckSelectionInvalid"));
        }
        setAccountMatchStartPreferencesLoadedFor(accountId);
      })
      .catch(() => {
        if (!cancelled) setNotice(noticeT("preferencesLoadFailed"));
      });
    return () => {
      cancelled = true;
    };
  }, [
    accountMatchStartPreferencesLoadedFor,
    accountSession.account?.accountId,
    accountSession.status,
    presentationCards.length,
    localDecksLoaded,
    matchStartSettingsLoaded,
    standardDecksLoaded,
  ]);

  useEffect(() => {
    const accountId = accountSession.account?.accountId;
    if (
      accountSession.status !== "authenticated" ||
      !accountId ||
      accountMatchStartPreferencesLoadedFor !== accountId
    )
      return;
    if (accountMatchStartPreferencesBaselineRef.current === null) {
      accountMatchStartPreferencesBaselineRef.current =
        currentAccountMatchStartPreferencesSignature;
      return;
    }
    if (
      accountMatchStartPreferencesBaselineRef.current ===
      currentAccountMatchStartPreferencesSignature
    )
      return;
    const timeout = window.setTimeout(() => {
      const preferences = accountMatchStartPreferencesRef.current;
      if (!preferences) return;
      void saveAccountMatchStartPreferences(
        preferences,
        accountSession.csrfToken,
      )
        .then((response) => {
          accountMatchStartPreferencesBaselineRef.current = JSON.stringify(
            response.preferences ?? preferences,
          );
          if (response.invalidDeckSlots.length > 0)
            setNotice(noticeT("savedDeckSelectionInvalid"));
        })
        .catch(() => setNotice(noticeT("preferencesSaveFailed")));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [
    accountMatchStartPreferencesLoadedFor,
    accountSession.account?.accountId,
    accountSession.csrfToken,
    accountSession.status,
    currentAccountMatchStartPreferencesSignature,
  ]);

  const resetSavedAccountMatchStartPreferences = async () => {
    if (!accountSession.account) return;
    setAccountMatchStartPreferencesResetting(true);
    try {
      await resetAccountMatchStartPreferences(accountSession.csrfToken);
      resetAccountMatchStartPreferencesToDefaults();
      accountMatchStartPreferencesBaselineRef.current = null;
      setNotice(noticeT("preferencesReset"));
    } catch {
      setNotice(noticeT("preferencesResetFailed"));
    } finally {
      setAccountMatchStartPreferencesResetting(false);
    }
  };

  useEffect(() => {
    if (accountSession.status === "loading") return;
    const previous = previousAccountSessionStatusRef.current;
    previousAccountSessionStatusRef.current = accountSession.status;
    if (accountSession.status !== "guest" || previous !== "authenticated")
      return;
    const stored = parseMatchStartSettingsFromStorage(
      readLocalStorage(MATCH_START_SETTINGS_STORAGE_KEY),
    );
    if (!stored) return;
    hasStoredMatchStartSettingsRef.current = true;
    if (stored.mode) setMode(stored.mode);
    if (stored.playMode) setPlayMode(stored.playMode);
    if (stored.humanSideSelection)
      setHumanSideSelection(stored.humanSideSelection);
    if (stored.humanAiSideSelection)
      setHumanAiSideSelection(stored.humanAiSideSelection);
    if (stored.matchFormat) setMatchFormat(stored.matchFormat);
    if (stored.rulesFormatId) setRulesFormatId(stored.rulesFormatId);
    if (stored.seriesGamesPlanned)
      setSeriesGamesPlanned(stored.seriesGamesPlanned);
    if (stored.matchCardPool) setMatchCardPool(stored.matchCardPool);
    if (stored.traceRulesProfile)
      setTraceRulesProfile(stored.traceRulesProfile);
    if (stored.runnerDifficulty) setRunnerDifficulty(stored.runnerDifficulty);
    if (stored.corpDifficulty) setCorpDifficulty(stored.corpDifficulty);
    if (stored.aiDeckPolicy) setAiDeckPolicy(stored.aiDeckPolicy);
    if (typeof stored.testSetupMode === "boolean")
      setTestSetupMode(stored.testSetupMode);
    if (stored.countdownSeconds) setCountdownSeconds(stored.countdownSeconds);
    if (stored.playerClockMode) setPlayerClockMode(stored.playerClockMode);
    if (stored.playerClockMinutes)
      setPlayerClockMinutes(stored.playerClockMinutes);
    if (stored.playerClockGraceSeconds !== undefined)
      setPlayerClockGraceSeconds(stored.playerClockGraceSeconds);
    setSeed(createMatchSeed());
    if (stored.runnerDeckSource) setRunnerDeckSource(stored.runnerDeckSource);
    if (stored.corpDeckSource) setCorpDeckSource(stored.corpDeckSource);
    if (stored.participantBRunnerDeckSource)
      setParticipantBRunnerDeckSource(stored.participantBRunnerDeckSource);
    if (stored.participantBCorpDeckSource)
      setParticipantBCorpDeckSource(stored.participantBCorpDeckSource);
    if (typeof stored.selectedRunnerSnapshotId === "string")
      setSelectedRunnerSnapshotId(stored.selectedRunnerSnapshotId);
    if (typeof stored.selectedCorpSnapshotId === "string")
      setSelectedCorpSnapshotId(stored.selectedCorpSnapshotId);
    if (typeof stored.selectedParticipantBRunnerSnapshotId === "string")
      setSelectedParticipantBRunnerSnapshotId(
        stored.selectedParticipantBRunnerSnapshotId,
      );
    if (typeof stored.selectedParticipantBCorpSnapshotId === "string")
      setSelectedParticipantBCorpSnapshotId(
        stored.selectedParticipantBCorpSnapshotId,
      );
    if (typeof stored.selectedRunnerLocalDeckId === "string")
      setSelectedRunnerLocalDeckId(stored.selectedRunnerLocalDeckId);
    if (typeof stored.selectedCorpLocalDeckId === "string")
      setSelectedCorpLocalDeckId(stored.selectedCorpLocalDeckId);
    if (typeof stored.selectedParticipantBRunnerLocalDeckId === "string")
      setSelectedParticipantBRunnerLocalDeckId(
        stored.selectedParticipantBRunnerLocalDeckId,
      );
    if (typeof stored.selectedParticipantBCorpLocalDeckId === "string")
      setSelectedParticipantBCorpLocalDeckId(
        stored.selectedParticipantBCorpLocalDeckId,
      );
  }, [accountSession.status]);
  const randomStandardMetadata = { deckName: noticeT("randomStandardDeck") };
  const participantARunnerMetadata =
    runnerDeckSource === RANDOM_STANDARD_DECK_SOURCE
      ? randomStandardMetadata
      : runnerDeckSource === "local"
        ? deckMetadataFromEditable(runnerLocalDeck)
        : selectedRunnerSnapshot?.publicMetadata;
  const participantACorpMetadata =
    corpDeckSource === RANDOM_STANDARD_DECK_SOURCE
      ? randomStandardMetadata
      : corpDeckSource === "local"
        ? deckMetadataFromEditable(corpLocalDeck)
        : selectedCorpSnapshot?.publicMetadata;
  const participantBRunnerMetadata =
    participantBRunnerDeckSource === RANDOM_STANDARD_DECK_SOURCE
      ? randomStandardMetadata
      : participantBRunnerDeckSource === "local"
        ? deckMetadataFromEditable(participantBRunnerLocalDeck)
        : selectedParticipantBRunnerSnapshot?.publicMetadata;
  const participantBCorpMetadata =
    participantBCorpDeckSource === RANDOM_STANDARD_DECK_SOURCE
      ? randomStandardMetadata
      : participantBCorpDeckSource === "local"
        ? deckMetadataFromEditable(participantBCorpLocalDeck)
        : selectedParticipantBCorpSnapshot?.publicMetadata;
  const matchStart = deriveMatchStart({
    playMode,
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
  const humanOpponentIsAi = isHumanVsAiMatchMode(session?.mode);
  const effectiveStartMatchFormat = matchFormat;
  const isAiVsAiStartSeries =
    gameMode === "ai_vs_ai" &&
    effectiveStartMatchFormat === "two_game_side_swap";
  const aiTurnPresentation = effectiveAiTurnPresentation(payload);
  const currentCorpRunAutoPassKey =
    session && payload?.playerView.run?.runId
      ? `${session.matchId}:${payload.playerView.run.runId}`
      : null;
  const corpRunAutoPassActive = Boolean(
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
    localAiPacingMode,
    hasPendingAiCue,
  );
  const resultSummary = payload?.resultSummary ?? null;
  const resultKey = resultSummary
    ? `${payload?.matchId ?? "match"}:${resultSummary.finalStateHash}`
    : null;
  const matchEnded = Boolean(
    payload?.winner ||
    resultSummary ||
    payload?.matchStatus === "finished" ||
    payload?.matchStatus === "forfeited" ||
    payload?.matchStatus === "cancelled",
  );
  const showAiPacingFallbackControls = Boolean(
    aiTurnPresentation?.canAdvanceAi &&
    !matchEnded &&
    !traceTagConfirmationRequired &&
    (isAiVsAiMatch ||
      (aiPacingFallbackDelay !== null &&
        (aiPacingFallbackDelay === 0 || aiPacingFallbackVisible))),
  );
  const startSummary = matchStartSummary({
    playMode,
    matchFormat: effectiveStartMatchFormat,
    seriesGamesPlanned,
    matchCardPool,
    humanSideSelection,
    humanAiSideSelection,
    aiDeckPolicy,
    testSetupMode,
  }).concat(
    RULES_FORMAT_PRESENTATION[rulesFormatId].name,
    gameMode !== "ai_vs_ai" && playerClockMode === "player_clock"
      ? [
          noticeT("playerTime", {
            minutes: playerClockMinutes,
            grace: playerClockGraceSeconds,
          }),
        ]
      : [noticeT("noPlayerTime")],
  );
  const playerClockDetailControlsDisabled = matchStartSettingsLoaded
    ? playerClockMode === "none"
    : false;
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
    (gameMode === "ai_vs_ai" ||
      (hasAiOpponent &&
        (secondary ||
          (!useSecondaryDeckSlots &&
            aiDeckPolicyUsesPrimaryDeckSlots &&
            (humanAiSideSelection === "random" ||
              humanAiSideSelection !== side)))));
  const slotEligible = (
    side: Side,
    source: DeckSlotSource,
    snapshotId: string,
    localId: string,
    secondary = false,
  ) => {
    if (!selectionRulesFormat || selectionCardPool === undefined) return false;
    const fits = (deck: (typeof formatInputs)[number]) => {
      const report = formatComparison
        .reportsFor(deck)
        ?.find((entry) => entry.rulesFormatId === selectionRulesFormat);
      return Boolean(
        report?.playable &&
        (!slotNeedsAi(side, secondary) || report.aiPlayable),
      );
    };
    const snapshots = side === "runner" ? runnerSnapshots : corpSnapshots;
    if (source === "random_standard") return snapshots.some(fits);
    const deck =
      source === "local"
        ? localDecks.find(
            (entry) => entry.deckId === localId && entry.side === side,
          )
        : snapshots.find((entry) => entry.deckSnapshotId === snapshotId);
    return Boolean(deck && fits(deck));
  };
  const primaryDecksEligible =
    slotEligible(
      "runner",
      runnerDeckSource,
      selectedRunnerSnapshotId,
      selectedRunnerLocalDeckId,
    ) &&
    slotEligible(
      "corp",
      corpDeckSource,
      selectedCorpSnapshotId,
      selectedCorpLocalDeckId,
    );
  const secondaryDecksEligible =
    slotEligible(
      "runner",
      participantBRunnerDeckSource,
      selectedParticipantBRunnerSnapshotId,
      selectedParticipantBRunnerLocalDeckId,
      true,
    ) &&
    slotEligible(
      "corp",
      participantBCorpDeckSource,
      selectedParticipantBCorpSnapshotId,
      selectedParticipantBCorpLocalDeckId,
      true,
    );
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
        ? [participantBRunnerDeckSource, participantBCorpDeckSource]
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
    joinCardPool !== undefined &&
    joinRulesFormat !== undefined &&
    secondaryDecksEligible &&
    joinMatchIdTrimmed.length > 0 &&
    (joinTokenTrimmed.length > 0 || canJoinViaOpenLan);
  const visibleDeckMetadataEntries =
    gameMode === "ai_vs_ai"
      ? aiDeckPolicyUsesPrimaryDeckSlots
        ? [
            {
              label: isAiVsAiStartSeries
                ? gameT("deckLabel.aiARunner")
                : gameT("deckLabel.runnerAi"),
              metadata: participantARunnerMetadata,
            },
            {
              label: isAiVsAiStartSeries
                ? gameT("deckLabel.aiACorp")
                : gameT("deckLabel.corpAi"),
              metadata: participantACorpMetadata,
            },
            ...(isAiVsAiStartSeries && aiDeckPolicy === "selected"
              ? [
                  {
                    label: gameT("deckLabel.aiBRunner"),
                    metadata: participantBRunnerMetadata,
                  },
                  {
                    label: gameT("deckLabel.aiBCorp"),
                    metadata: participantBCorpMetadata,
                  },
                ]
              : []),
          ]
        : []
      : [
          {
            label: gameT("deckLabel.yourRunner"),
            metadata: participantARunnerMetadata,
          },
          {
            label: gameT("deckLabel.yourCorp"),
            metadata: participantACorpMetadata,
          },
          ...(!useSecondaryDeckSlots
            ? []
            : [
                {
                  label: hasAiOpponent
                    ? gameT("deckLabel.aiRunner")
                    : gameT("deckLabel.bRunner"),
                  metadata: participantBRunnerMetadata,
                },
                {
                  label: hasAiOpponent
                    ? gameT("deckLabel.aiCorp")
                    : gameT("deckLabel.bCorp"),
                  metadata: participantBCorpMetadata,
                },
              ]),
        ];
  const selectedLocalDeck =
    localDecks.find((deck) => deck.deckId === selectedLocalDeckId) ?? null;
  const selectedDeck = selectedLocalDeck;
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
  const selectedDeckDirty = selectedLocalDeck
    ? savedDeckFingerprints[selectedLocalDeck.deckId] !==
      deckFingerprint(selectedLocalDeck)
    : false;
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
  const gripPreviewCard =
    activeView?.own.gripOrHq.find((card) => card.known) ?? null;
  const rigPreviewCard =
    activeView?.own.rig?.find((card) => card.known) ?? null;
  const currentFocusedCard =
    focusedCard?.matchId === payload?.matchId ? focusedCard : null;
  const previewSelection =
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
    setFocusedCard({
      card,
      matchId: payload.matchId,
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
  const discardOptionForCard = (
    card: VisibleCard,
  ): VisibleChoiceOption | null => {
    if (!activeDiscardChoice) return null;
    return (
      activeDiscardChoice.options.find(
        (option) => option.value === card.instanceId,
      ) ?? null
    );
  };
  const fieldChoiceOptionsForCard = (
    card: VisibleCard,
  ): VisibleChoiceOption[] => {
    return activeFieldCardChoice && activeView
      ? fieldCardChoiceOptionsForCard(activeFieldCardChoice, activeView, card)
      : [];
  };
  const toggleDiscardOption = (optionId: SelectionId) => {
    if (!activeDiscardChoice) return;
    const required = activeDiscardChoice.maxSelections;
    setDiscardChoiceSelection((current) => {
      const currentSelected =
        current?.choiceId === activeDiscardChoice.choiceId
          ? current.selectedOptionIds.filter((id) =>
              activeDiscardOptionIds.has(id),
            )
          : [];
      const nextSelected = currentSelected.includes(optionId)
        ? currentSelected.filter((id) => id !== optionId)
        : currentSelected.length >= required
          ? currentSelected
          : [...currentSelected, optionId];
      return {
        choiceId: activeDiscardChoice.choiceId,
        selectedOptionIds: nextSelected,
      };
    });
  };
  const toggleFieldCardChoiceCardOptions = (optionIds: SelectionId[]) => {
    if (!activeFieldCardChoice || optionIds.length === 0) return;
    const minSelections = Math.max(
      0,
      Math.floor(activeFieldCardChoice.minSelections),
    );
    const maxSelections = Math.max(
      minSelections,
      Math.floor(activeFieldCardChoice.maxSelections),
    );
    setFieldCardChoiceSelection((current) => {
      const currentSelected =
        current?.choiceId === activeFieldCardChoice.choiceId
          ? current.selectedOptionIds.filter((id) =>
              activeFieldCardChoiceOptionIds.has(id),
            )
          : [];
      const selectedForCard = optionIds.filter((id) =>
        currentSelected.includes(id),
      );
      const allCardOptionsSelected =
        selectedForCard.length === optionIds.length;
      if (allCardOptionsSelected) {
        return {
          choiceId: activeFieldCardChoice.choiceId,
          selectedOptionIds: currentSelected.filter(
            (id) => !optionIds.includes(id),
          ),
        };
      }
      const nextOptionId = optionIds.find(
        (id) => !currentSelected.includes(id),
      );
      if (!nextOptionId || currentSelected.length >= maxSelections) {
        if (nextOptionId && maxSelections === 1) {
          return {
            choiceId: activeFieldCardChoice.choiceId,
            selectedOptionIds: [nextOptionId],
          };
        }
        return {
          choiceId: activeFieldCardChoice.choiceId,
          selectedOptionIds: currentSelected,
        };
      }
      return {
        choiceId: activeFieldCardChoice.choiceId,
        selectedOptionIds: [...currentSelected, nextOptionId],
      };
    });
  };
  const clearFieldCardChoiceSelection = () => {
    if (!activeFieldCardChoice) return;
    setFieldCardChoiceSelection({
      choiceId: activeFieldCardChoice.choiceId,
      selectedOptionIds: [],
    });
  };
  const fieldChoiceCardProps = (card: VisibleCard): FieldChoiceCardProps => {
    if (iceCounterRepairSelection.active)
      return iceCounterRepairSelection.cardProps(card);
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
    return {
      choiceSelected: selected,
      choiceShortcut: {
        selected,
        disabled: actionInputDisabled,
        onToggle: () => toggleFieldCardChoiceCardOptions(optionIds),
        label: multiOptionCard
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
  const showSuccessfulRunOutcome = Boolean(successfulRunOutcome && !matchEnded);
  const successfulRunOutcomeCard = successfulRunOutcome
    ? (catalogDetailsById[successfulRunOutcome.sourceDefinitionId] ?? null)
    : null;
  const latestAccessRevealEvent = payload
    ? latestRetainableAccessRevealEvent(payload.playerView.publicEvents)
    : null;
  const lastDismissedAccessEventId = dismissedAccessEventIds.at(-1) ?? null;
  const retainedAccessReveal = payload
    ? retainedAccessRevealEvent(
        payload.playerView.publicEvents,
        lastDismissedAccessEventId,
      )
    : null;
  const runnerWonByAgendaPoints = Boolean(
    resultSummary?.winner === "runner" &&
    resultSummary.reason === "agenda_points",
  );
  const concludingAgendaStealEvent =
    matchEnded && runnerWonByAgendaPoints && payload
      ? latestStolenAgendaEvent(
          payload.playerView.publicEvents,
          dismissedAccessEventIds,
        )
      : null;
  const concludingAgendaReveal = payload
    ? accessRevealFromLatestEvent(
        concludingAgendaStealEvent ?? undefined,
        catalogDetailsById,
        [],
        payload.side,
        payload.playerView.publicEvents,
      )
    : null;
  const queuedAccessRevealEvent =
    (pendingAccessContinuationRef.current &&
    latestAccessRevealEvent?.eventId !==
      pendingAccessContinuationRef.current.accessEventId
      ? latestAccessRevealEvent
      : null) ??
    pendingAccessPresentationEvents.find(
      (event) => !dismissedAccessEventIds.includes(event.eventId),
    ) ??
    null;
  const accessRevealEvent = queuedAccessRevealEvent ?? retainedAccessReveal;
  const accessRevealUsesCurrentState = Boolean(
    accessRevealEvent &&
    latestAccessRevealEvent?.eventId === accessRevealEvent.eventId,
  );
  const hqAgendaRevealEvent = payload
    ? retainedHqAgendaRevealEvent(
        payload.playerView.publicEvents,
        dismissedAccessEventIds,
      )
    : null;
  const hqAgendaReveal = payload
    ? hqAgendaRevealFromLatestEvent(
        hqAgendaRevealEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const archivesRevealEvent = payload
    ? retainedArchivesRevealEvent(
        payload.playerView.publicEvents,
        dismissedAccessEventIds,
      )
    : null;
  const archivesReveal = payload
    ? archivesRevealFromLatestEvent(
        archivesRevealEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const gypsyReveal = payload
    ? gypsyScheduleAnalyzerRevealFromPendingChoice(
        payload.playerView,
        catalogDetailsById,
        payload.playerView.legalActions,
        payload.side,
        payload.playerView.publicEvents,
      )
    : null;
  const securityPurgeInstallChoiceActive =
    payload?.playerView.pendingChoice?.source.startsWith(
      "card_implementation.agenda_purge_install_targets:",
    ) === true;
  const securityPurgeRevealEvent = payload
    ? retainedSecurityPurgeRevealEvent(
        payload.playerView.publicEvents,
        dismissedAccessEventIds,
        {
          suppressTargetChoiceOpened: securityPurgeInstallChoiceActive,
        },
      )
    : null;
  const securityPurgeReveal = payload
    ? securityPurgeRevealFromLatestEvent(
        securityPurgeRevealEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const currentAccessReveal =
    payload && accessRevealUsesCurrentState
      ? accessRevealFromCurrentRun(
          payload.playerView,
          catalogDetailsById,
          payload.playerView.legalActions,
          payload.side,
          payload.playerView.publicEvents,
          accessRevealEvent,
        )
      : null;
  const retainedEventAccessReveal = payload
    ? accessRevealFromLatestEvent(
        accessRevealEvent ?? undefined,
        catalogDetailsById,
        accessRevealUsesCurrentState && !matchEnded
          ? payload.playerView.legalActions
          : [],
        payload.side,
        payload.playerView.publicEvents,
      )
    : null;
  const accessReveal =
    matchEnded && runnerWonByAgendaPoints
      ? concludingAgendaReveal
      : (gypsyReveal ??
        hqAgendaReveal ??
        archivesReveal ??
        securityPurgeReveal ??
        currentAccessReveal ??
        retainedEventAccessReveal);
  const overlayPresentation = matchOverlayPresentation({
    accessRevealAvailable: Boolean(accessReveal),
    accessRevealDismissed: Boolean(
      accessReveal && dismissedAccessEventIds.includes(accessReveal.eventId),
    ),
    accessRevealKind: accessReveal?.kind ?? null,
    accessOutcomeKind: accessReveal?.outcome?.kind ?? null,
    matchEnded,
    damagePresentationPending:
      Boolean(currentDamageImpact) || damageImpactQueue.length > 0,
    resultAvailable: Boolean(resultSummary && resultKey),
    resultDismissed: Boolean(resultKey && dismissedResultKey === resultKey),
    runnerWonByAgendaPoints,
    terminalAccessFlatline: accessRevealEvent?.publicPayload.flatline === true,
  });
  const showAccessReveal = overlayPresentation.showAccessReveal;
  const dismissAccessPresentation = useCallback(
    (eventId: AccessPresentationId) => {
      dismissAccessEvent(eventId);
      setPendingAccessPresentationEvents((events) =>
        dismissPendingAccessPresentationEvent(events, eventId),
      );
      setCurrentDamageImpact((current) =>
        current?.eventId === eventId ? null : current,
      );
    },
    [dismissAccessEvent],
  );
  const accessDamageImpact =
    currentDamageImpact &&
    accessReveal?.kind === "access" &&
    currentDamageImpact.eventId === accessReveal.eventId
      ? currentDamageImpact
      : null;
  const standaloneDamageImpact = accessDamageImpact
    ? null
    : currentDamageImpact;
  const accessOutcomeAwaitingConfirmation = Boolean(
    showAccessReveal && accessReveal?.kind === "access" && accessReveal.outcome,
  );
  const exposeReviewEvent = payload
    ? retainedExposeReviewEvent(
        payload.playerView.publicEvents,
        dismissedExposeReviewEventId,
      )
    : null;
  const exposeReview = payload
    ? exposeReviewFromLatestEvent(
        exposeReviewEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const viewedApproachIceId = approachIceExposeViewingIceId(
    payload?.playerView.legalActions ?? [],
  );
  const viewedInstalledExposeCardId = installedCorpExposeReviewCardId(
    activeView?.pendingChoice,
  );
  const showExposeReview = Boolean(
    exposeReview &&
    !matchEnded &&
    dismissedExposeReviewEventId !== exposeReview.eventId &&
    !showAccessReveal &&
    !showSuccessfulRunOutcome &&
    !viewedApproachIceId &&
    !viewedInstalledExposeCardId,
  );
  const outermostIceReviewOpen = Boolean(
    activeMatchIsGame && showExposeReview && exposeReview?.outermostIce,
  );
  const exposedBoardIce =
    outermostIceReviewOpen && exposeReview && activeView
      ? exposedBoardIceForReview(exposeReview, activeView)
      : null;
  const interactionPresentationBlocked =
    outermostIceReviewOpen ||
    interactionPresentationBlocksAi({
      damageOpen: Boolean(currentDamageImpact),
      accessOutcomeOpen: accessOutcomeAwaitingConfirmation,
      successfulRunOutcomeOpen: showSuccessfulRunOutcome,
    });
  const actionCuePresentationBlocked =
    interactionPresentationBlocked || showAccessReveal;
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
  const showResultModal = overlayPresentation.showResultModal;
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
    payload?.opponentStatus.displayName ??
    lobby?.opponentStatus.displayName ??
    null;
  const canForfeit = Boolean(
    payload &&
    payload.matchStatus === "active" &&
    !payload.winner &&
    !isAiVsAiMatch,
  );
  const canCancelSimulation = Boolean(
    isAiVsAiMatch && payload?.matchStatus === "active" && !payload.winner,
  );
  const activeMatchClockAnchor =
    matchClockAnchor?.matchId === payload?.matchId ? matchClockAnchor : null;
  useEffect(() => {
    if (!activeMatchIsGame || resourceStripMode !== "auto") {
      setStatusPanelsVisible(true);
      return;
    }
    const statusPanels = statusPanelsRef.current;
    if (!statusPanels) {
      setStatusPanelsVisible(true);
      return;
    }
    const resourceRows = Array.from(
      statusPanels.querySelectorAll(".sideStatusPanel > .stats"),
    );
    let animationFrame = 0;
    const topOffset = topbarStickyEnabled ? topbarHeightPx : 0;
    const updateVisibility = () => {
      animationFrame = 0;
      const resourceRowsBottom = Math.max(
        ...resourceRows.map((row) => row.getBoundingClientRect().bottom),
      );
      const stripHeight = resourceStripRef.current?.offsetHeight ?? 0;
      // A returning row counts as visible once it clears the pinned strip.
      const visibleTop = matchViewportTop() + topOffset + stripHeight;
      setStatusPanelsVisible(
        (current) => resourceRowsBottom > visibleTop + (current ? 0 : 8),
      );
    };
    const scheduleUpdate = () => {
      if (animationFrame) return;
      animationFrame = window.requestAnimationFrame(updateVisibility);
    };
    const stopObserving = observeMatchViewport(scheduleUpdate);
    return () => {
      stopObserving();
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, [
    activeMatchIsGame,
    payload?.matchId,
    resourceStripMode,
    topbarHeightPx,
    topbarStickyEnabled,
  ]);

  const activeCueHighlight = currentActionCue?.highlight ?? null;
  const hasDecisionCue = Boolean(
    !matchEnded &&
    (activeView?.pendingChoice ||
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
  const showFloatingActionPanel = Boolean(
    activeMatchIsGame &&
    !matchEnded &&
    activeView &&
    actionPanelMode === "floating" &&
    (!activeView.run || floatingPanelNeededDuringRun),
  );
  const aiDecisionDebugMatchId =
    activeMatchIsGame && session && payload ? session.matchId : "";
  const showAiDecisionDebugOverlay = Boolean(
    activeMatchIsGame && aiDecisionDebugOverlayEnabled && session,
  );
  const canRequestHumanAiDecisionPreview = humanAiDecisionProbeAvailable(
    session,
    payload,
  );
  const humanAiAdvice = aiDecisionDebugPreview
    ? humanAiAdviceSentence(aiDecisionDebugPreview, gameT)
    : null;
  const aiDecisionDebugPreviewStateKey =
    session && payload
      ? `${session.matchId}:${session.side}:${payload.matchVersion}:${payload.playerView.stateVersion}`
      : "";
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
    aiDecisionDebugFailedPreparationKey !== aiDecisionDebugPreparationKey &&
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
    return orderedCardContextActions(
      legalActionSplit.contextualActions.filter((action) =>
        actionMatchesContext(action, {
          kind: "card",
          id: card.instanceId,
          label: card.title ?? "Karte",
        }),
      ),
    );
  };
  const togglePaymentSupportAbility = (
    card: VisibleCard,
    ability: VisibleRunnerPaymentSupportAbility,
  ) => {
    if (!payload || !activeView || activeView.side !== "runner") return;
    if (
      hiddenResourcePaymentPreselectionEquals(
        paymentSupportPreselection,
        card.instanceId,
        ability,
      )
    ) {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentUnmarked", { ability: ability.label }));
      return;
    }
    const next = createHiddenResourcePaymentPreselection({
      matchId: payload.matchId,
      view: activeView,
      card,
      ability,
    });
    if (!next) return;
    setPaymentSupportPreselection(next);
    paymentSupportSubmittedKeyRef.current = null;
    setNotice(noticeT("paymentMarked", { ability: ability.label }));
  };
  const runActionForServer = (serverId: string): LegalAction | null => {
    const serverContext = {
      kind: "server" as const,
      id: serverId,
      label: serverDisplayLabel(serverId),
    };
    const runActions = legalActionSplit.contextualActions.filter(
      (action) =>
        action.type === "start_run" &&
        actionMatchesContext(action, serverContext),
    );
    return runActions.length === 1 ? runActions[0]! : null;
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
  const resourceStripVisible =
    resourceStripMode === "on" ||
    (resourceStripMode === "auto" && !statusPanelsVisible);
  const activeMatchClassName = [
    "app",
    "activeMatch",
    topbarStickyEnabled ? "" : "topbarStickyDisabled",
    cyberspaceBackgroundEnabled ? "cyberspaceBackgroundEnabled" : "",
    actionPanelMode === "floating" ? "actionPanelFloatingMode" : "",
    `resourceStrip-${resourceStripMode}`,
    resourceStripVisible ? "resourceStripVisible" : "",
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
      setAiDecisionDebugFailedPreparationKey("");
      return;
    }
    let current = true;
    setAiDecisionDebugStatus("activating");
    setAiDecisionDebugError("");
    setAiDecisionDebugFailedPreparationKey("");
    void fetchPreparedAiDecisionDebug(session, payload)
      .then((prepared) => {
        if (!current) return;
        setPreparedAiDecisionDebug(prepared);
        setAiDecisionDebugTurnPlanTrace((retained) =>
          retainPreparedAiDecisionDebugTurnPlanTrace(retained, prepared),
        );
        setAiDecisionDebugFailedPreparationKey("");
        setAiDecisionDebugStatus("live");
      })
      .catch((error) => {
        if (!current) return;
        setPreparedAiDecisionDebug(null);
        setAiDecisionDebugFailedPreparationKey(aiDecisionDebugPreparationKey);
        setAiDecisionDebugStatus("error");
        setAiDecisionDebugError(
          error instanceof Error
            ? error.message
            : "Die nächste KI-Entscheidung konnte nicht vorbereitet werden.",
        );
      });
    return () => {
      current = false;
    };
  }, [aiDecisionDebugPreparationKey, payload, session]);

  useEffect(() => {
    aiDecisionDebugPreviewRequestKeyRef.current = null;
    setAiDecisionDebugPreview(null);
    setAiDecisionDebugPreviewError("");
    setAiDecisionDebugPreviewLoading(false);
    const previewContext = aiDecisionDebugPreviewContextRef.current;
    if (previewContext) {
      setSelectedActionContext((current) =>
        current?.kind === previewContext.kind &&
        current.id === previewContext.id
          ? null
          : current,
      );
      aiDecisionDebugPreviewContextRef.current = null;
    }
  }, [aiDecisionDebugPreviewStateKey]);

  const requestHumanAiDecisionPreview = useCallback(async () => {
    if (
      !canRequestHumanAiDecisionPreview ||
      !session ||
      !payload ||
      !aiDecisionDebugPreviewStateKey
    )
      return;
    const requestKey = aiDecisionDebugPreviewStateKey;
    aiDecisionDebugPreviewRequestKeyRef.current = requestKey;
    setAiDecisionDebugPreviewLoading(true);
    setAiDecisionDebugPreview(null);
    setAiDecisionDebugPreviewError("");
    try {
      const preview = await fetchAiDecisionPreview(session, payload);
      if (aiDecisionDebugPreviewRequestKeyRef.current !== requestKey) return;
      const legalAction = payload.playerView.legalActions.find(
        (action) => action.actionId === preview.actionOfferId,
      );
      if (
        !humanAiDecisionProbeMatchesPayload(preview, session, payload) ||
        !legalAction
      ) {
        setAiDecisionDebugPreview(null);
        setAiDecisionDebugPreviewError(
          "Der KI-Vorschlag ist für den aktuellen Zustand nicht mehr gültig.",
        );
        return;
      }
      setAiDecisionDebugPreview(preview);
      setAiDecisionDebugPreviewError("");
    } catch (error) {
      if (aiDecisionDebugPreviewRequestKeyRef.current !== requestKey) return;
      setAiDecisionDebugPreview(null);
      setAiDecisionDebugPreviewError(
        error instanceof Error
          ? error.message
          : "KI-Vorschlag konnte nicht geladen werden.",
      );
    } finally {
      if (aiDecisionDebugPreviewRequestKeyRef.current === requestKey)
        setAiDecisionDebugPreviewLoading(false);
    }
  }, [
    aiDecisionDebugPreviewStateKey,
    canRequestHumanAiDecisionPreview,
    payload,
    session,
  ]);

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
    if (!activeDiscardChoice) {
      setDiscardChoiceSelection(null);
      autoDiscardSubmittedKeyRef.current = null;
      return;
    }
    setDiscardChoiceSelection((current) => {
      if (!current || current.choiceId !== activeDiscardChoice.choiceId)
        return {
          choiceId: activeDiscardChoice.choiceId,
          selectedOptionIds: [],
        };
      const nextSelected = current.selectedOptionIds.filter((optionId) =>
        activeDiscardOptionIds.has(optionId),
      );
      return nextSelected.length === current.selectedOptionIds.length
        ? current
        : {
            choiceId: activeDiscardChoice.choiceId,
            selectedOptionIds: nextSelected,
          };
    });
  }, [activeDiscardChoice?.choiceId, activeDiscardOptionIds]);

  useEffect(() => {
    if (!activeFieldCardChoice) {
      setFieldCardChoiceSelection(null);
      return;
    }
    setFieldCardChoiceSelection((current) => {
      if (!current || current.choiceId !== activeFieldCardChoice.choiceId)
        return {
          choiceId: activeFieldCardChoice.choiceId,
          selectedOptionIds: [],
        };
      const nextSelected = current.selectedOptionIds.filter((optionId) =>
        activeFieldCardChoiceOptionIds.has(optionId),
      );
      return nextSelected.length === current.selectedOptionIds.length
        ? current
        : {
            choiceId: activeFieldCardChoice.choiceId,
            selectedOptionIds: nextSelected,
          };
    });
  }, [activeFieldCardChoice?.choiceId, activeFieldCardChoiceOptionIds]);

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

  useEffect(() => {
    if (!resultKey || !resultSummary) {
      resultAudioPrimedRef.current = true;
      return;
    }
    if (!resultAudioPrimedRef.current) {
      lastAudioResultKeyRef.current = resultKey;
      return;
    }
    if (!audioEnabled || lastAudioResultKeyRef.current === resultKey) return;
    lastAudioResultKeyRef.current = resultKey;
    playResultSound(seriesAudioOutcome(resultSummary), audioVolume);
  }, [audioEnabled, audioVolume, resultKey, resultSummary]);

  useEffect(() => {
    lastSeenAccessPresentationEventIdRef.current =
      payload?.playerView.publicEvents.at(-1)?.eventId ?? null;
    setPendingAccessPresentationEvents([]);
    pendingAccessContinuationRef.current = null;
  }, [payload?.matchId, payload?.side]);

  const clearExposedCardHighlights = useCallback(() => {
    if (exposedCardHighlightTimerRef.current !== null) {
      clearTimeout(exposedCardHighlightTimerRef.current);
      exposedCardHighlightTimerRef.current = null;
    }
    setExposedCardHighlightIds([]);
  }, []);

  useEffect(() => {
    lastSeenExposeHighlightEventIdRef.current =
      payload?.playerView.publicEvents.at(-1)?.eventId ?? null;
    clearExposedCardHighlights();
  }, [clearExposedCardHighlights, payload?.matchId]);

  useEffect(() => {
    if (exposedCardHighlightEnabled) return;
    clearExposedCardHighlights();
  }, [clearExposedCardHighlights, exposedCardHighlightEnabled]);

  useEffect(
    () => () => {
      if (exposedCardHighlightTimerRef.current !== null)
        clearTimeout(exposedCardHighlightTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!payload) return;
    const latestId = payload.playerView.publicEvents.at(-1)?.eventId ?? null;
    const lastSeen = lastSeenExposeHighlightEventIdRef.current;
    if (lastSeen === null) {
      lastSeenExposeHighlightEventIdRef.current = latestId;
      return;
    }
    if (latestId === lastSeen) return;
    const exposedCardIds = publicEventsAfter(
      payload.playerView.publicEvents,
      lastSeen,
    ).flatMap(exposedCardInstanceIdsForEvent);
    lastSeenExposeHighlightEventIdRef.current = latestId;
    if (!exposedCardHighlightEnabled || exposedCardIds.length === 0) return;
    if (exposedCardHighlightTimerRef.current !== null)
      clearTimeout(exposedCardHighlightTimerRef.current);
    setExposedCardHighlightIds((current) => [
      ...new Set([...current, ...exposedCardIds]),
    ]);
    exposedCardHighlightTimerRef.current = setTimeout(() => {
      exposedCardHighlightTimerRef.current = null;
      setExposedCardHighlightIds([]);
    }, 10_000);
  }, [
    exposedCardHighlightEnabled,
    payload?.playerView.publicEvents,
    payload?.matchId,
  ]);

  useEffect(() => {
    if (!payload) return;
    const latestId = payload.playerView.publicEvents.at(-1)?.eventId ?? null;
    const lastSeen = lastSeenAccessPresentationEventIdRef.current;
    if (lastSeen === null) {
      lastSeenAccessPresentationEventIdRef.current = latestId;
      return;
    }
    if (latestId === lastSeen) return;
    const newEvents = publicEventsAfter(
      payload.playerView.publicEvents,
      lastSeen,
    );
    lastSeenAccessPresentationEventIdRef.current = latestId;
    if (newEvents.length === 0) return;
    setPendingAccessPresentationEvents((current) =>
      appendPendingAccessPresentationEvents(
        current,
        newEvents,
        dismissedAccessEventIds,
      ),
    );
  }, [
    payload?.matchId,
    payload?.playerView.publicEvents,
    dismissedAccessEventIds,
  ]);

  useEffect(() => {
    lastSeenCueEventIdRef.current =
      payload?.playerView.publicEvents.at(-1)?.eventId ?? null;
    lastTurnStartAudioStateRef.current = null;
    lastTurnStartAudioCueKeyRef.current = null;
    setActionCuePresentation({ current: null, queue: [] });
    lastCueSoundIdRef.current = null;
    locallyPlayedActionSoundKeysRef.current.clear();
    setDamageImpactQueue([]);
    setCurrentDamageImpact(null);
    pendingAiAdvanceKeyRef.current = null;
    setFocusedCard(null);
  }, [session?.matchId, session?.sessionToken, session?.side]);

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
    localAiPacingModeRef.current = mode;
    pendingAiAdvanceKeyRef.current = null;
    setLocalAiPacingMode(mode);
  };

  useEffect(() => {
    if (!payload) {
      lastTurnStartAudioStateRef.current = null;
      lastTurnStartAudioCueKeyRef.current = null;
      return;
    }
    const current: TurnStartAudioState = {
      matchId: payload.matchId,
      stateVersion: payload.playerView.stateVersion,
      activeSide: payload.playerView.activeSide,
      phase: payload.playerView.phase,
    };
    const cue = turnStartAudioCue(current, lastTurnStartAudioStateRef.current);
    lastTurnStartAudioStateRef.current = current;
    if (
      !audioEnabled ||
      !cue ||
      lastTurnStartAudioCueKeyRef.current === cue.key
    )
      return;
    lastTurnStartAudioCueKeyRef.current = cue.key;
    playActionCueSound(cue.sound, audioVolume);
  }, [
    audioEnabled,
    audioVolume,
    payload?.matchId,
    payload?.playerView.activeSide,
    payload?.playerView.phase,
    payload?.playerView.stateVersion,
  ]);

  useEffect(() => {
    if (!payload || presentationIndexStatus !== "ready") return;
    const latestId = payload.playerView.publicEvents.at(-1)?.eventId ?? null;
    const lastSeen = lastSeenCueEventIdRef.current;
    if (lastSeen === null) {
      lastSeenCueEventIdRef.current = latestId;
      return;
    }
    if (
      !payload.playerView.publicEvents.some(
        (event) => event.eventId === lastSeen,
      )
    ) {
      // Undo removes the previous end of the event history. Replayed choices
      // must derive their display from the new history.
      lastSeenCueEventIdRef.current = latestId;
      lastCueSoundIdRef.current = null;
      setActionCuePresentation((presentation) =>
        filterActionCues(
          presentation,
          (cue) => !cue.traceTagOutcome && !cue.creditChanges?.length,
        ),
      );
      return;
    }
    const newEvents = publicEventsAfter(
      payload.playerView.publicEvents,
      lastSeen,
    );
    const locallySoundedEventIds = new Set<MatchEventId>();
    for (const event of newEvents) {
      if (
        event.publicPayload.actor === payload.side &&
        locallyPlayedActionSoundKeysRef.current.delete(
          localActionSoundKey(
            payload.side,
            event.stateVersionBefore,
            eventActionType(event),
          ),
        )
      )
        locallySoundedEventIds.add(event.eventId);
    }
    const contextByEventId = chronicleContextByEventId(
      payload.playerView.publicEvents,
      catalogDetailsById,
      {
        cardLanguage: locale,
        cardPresentationsById: catalogCardPresentationsById,
      },
    );
    const cues =
      !matchEnded && actionCuesEnabled
        ? deriveOpponentActionCues({
            viewerSide: payload.side,
            playerView: payload.playerView,
            events: payload.playerView.publicEvents,
            lastPresentedEventId: lastSeen,
            includeOwnCreditChanges: actionCueDisplayMode === "floating",
            locallySoundedEventIds,
            includeAutomaticEffectCues: automaticEffectCuesEnabled,
            translate: chronicleTranslate,
            contextByEventId,
          })
        : [];
    const damageImpacts = deriveDamageImpactCues({
      viewerSide: payload.side,
      playerView: payload.playerView,
      events: payload.playerView.publicEvents,
      lastPresentedEventId: lastSeen,
      translate: chronicleTranslate,
    });
    lastSeenCueEventIdRef.current = latestId;
    if (cues.length > 0) {
      setActionCuePresentation(({ current, queue }) =>
        coalesceActionCues(current, queue, cues),
      );
    }
    if (damageImpacts.length > 0)
      setDamageImpactQueue((current) => [...current, ...damageImpacts]);
    if (!audioEnabled || newEvents.length === 0) return;
    const overlayEventIds = new Set(cues.map((cue) => cue.eventId));
    for (const event of newEvents) {
      for (const cue of resourceEffectSounds(event))
        playActionCueSound(cue.sound, audioVolume, cue.soundCount);
      const damageAudioCue = damageAudioCueFromPublicPayload(
        event.publicPayload,
      );
      if (damageAudioCue) {
        playActionCueSound(
          damageAudioCue.sound,
          audioVolume,
          damageAudioCue.soundCount,
        );
        continue;
      }
      if (
        overlayEventIds.has(event.eventId) ||
        locallySoundedEventIds.has(event.eventId)
      )
        continue;
      const item = formatChronicleEvent(
        event,
        payload.side,
        contextByEventId[event.eventId] ?? {},
      );
      const actionType = eventActionType(event);
      const sound = actionSoundForActionType(
        actionType,
        item.visibility,
        event.publicPayload,
      );
      if (sound)
        playActionCueSound(
          sound,
          audioVolume,
          actionSoundCountForAction(actionType, event.publicPayload),
        );
    }
  }, [
    actionCuesEnabled,
    automaticEffectCuesEnabled,
    audioEnabled,
    actionCueDisplayMode,
    audioVolume,
    matchEnded,
    payload?.playerView.publicEvents,
    payload?.playerView.stateVersion,
    payload?.side,
    catalogDetailsById,
    catalogCardPresentationsById,
    presentationIndexStatus,
    chronicleTranslate,
    locale,
  ]);

  useEffect(() => {
    const outcomeEventId = successfulRunOutcome?.eventId;
    const sourceDefinitionId = successfulRunOutcome?.sourceDefinitionId;
    if (!showSuccessfulRunOutcome || !outcomeEventId || !sourceDefinitionId)
      return;
    setActionCuePresentation((presentation) =>
      filterActionCues(
        presentation,
        (cue) =>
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
    const eventId = accessReveal.eventId;
    const timeout = window.setTimeout(
      () => dismissAccessPresentation(eventId),
      autoDismissMs,
    );
    return () => window.clearTimeout(timeout);
  }, [
    accessReveal?.eventId,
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
    if (currentDamageImpact || damageImpactQueue.length === 0) return;
    const [nextCue, ...rest] = damageImpactQueue;
    if (!nextCue) return;
    setCurrentDamageImpact(nextCue);
    setDamageImpactQueue(rest);
  }, [damageImpactQueue, currentDamageImpact]);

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

  useEffect(() => {
    if (
      !payload ||
      !aiTurnPresentation?.canAdvanceAi ||
      payload.winner ||
      connection !== "online" ||
      priorityWindowHoldEnabled ||
      humanCorpRunServerActionBlocksAiPacing ||
      aiDecisionDebugShouldWaitForPreparation ||
      interactionPresentationBlocked ||
      traceTagConfirmationRequired
    )
      return;
    const delayMs = aiPacingDelayMs(
      localAiPacingMode,
      Boolean(currentActionCue) || actionCueQueue.length > 0,
      actionCueAutoDismissMs,
    );
    if (delayMs === null) return;
    const advanceKey = `${payload.matchId}:${payload.matchVersion}:${payload.playerView.stateVersion}:${localAiPacingMode}`;
    if (pendingAiAdvanceKeyRef.current === advanceKey) return;
    pendingAiAdvanceKeyRef.current = advanceKey;
    const timeout = window.setTimeout(() => {
      if (
        localAiPacingModeRef.current !== localAiPacingMode ||
        localAiPacingModeRef.current === "manual"
      ) {
        if (pendingAiAdvanceKeyRef.current === advanceKey)
          pendingAiAdvanceKeyRef.current = null;
        return;
      }
      if (currentActionCue) dismissActionCueForAiAdvance();
      const sent = advanceAi(
        aiAdvanceRequestMode(localAiPacingModeRef.current, isAiVsAiMatch),
      );
      if (!sent && pendingAiAdvanceKeyRef.current === advanceKey)
        pendingAiAdvanceKeyRef.current = null;
    }, delayMs);
    const retryTimeout = window.setTimeout(
      () => {
        if (pendingAiAdvanceKeyRef.current === advanceKey)
          pendingAiAdvanceKeyRef.current = null;
      },
      Math.max(delayMs + 2500, 3200),
    );
    return () => {
      window.clearTimeout(timeout);
      window.clearTimeout(retryTimeout);
      if (pendingAiAdvanceKeyRef.current === advanceKey)
        pendingAiAdvanceKeyRef.current = null;
    };
  }, [
    actionCueAutoDismissMs,
    actionCueQueue.length,
    aiTurnPresentation?.canAdvanceAi,
    aiDecisionDebugShouldWaitForPreparation,
    connection,
    currentActionCue,
    dismissActionCueForAiAdvance,
    interactionPresentationBlocked,
    traceTagConfirmationRequired,
    isAiVsAiMatch,
    localAiPacingMode,
    payload?.matchId,
    payload?.matchVersion,
    payload?.playerView.stateVersion,
    payload?.winner,
    priorityWindowHoldEnabled,
    humanCorpRunServerActionBlocksAiPacing,
  ]);

  useEffect(() => {
    if (
      !aiTurnPresentation?.canAdvanceAi ||
      payload?.winner ||
      aiPacingFallbackDelay === null
    ) {
      setAiPacingFallbackVisible(false);
      return;
    }
    if (aiPacingFallbackDelay === 0) {
      setAiPacingFallbackVisible(true);
      return;
    }
    setAiPacingFallbackVisible(false);
    const timeout = window.setTimeout(
      () => setAiPacingFallbackVisible(true),
      aiPacingFallbackDelay,
    );
    return () => window.clearTimeout(timeout);
  }, [
    aiPacingFallbackDelay,
    aiTurnPresentation?.canAdvanceAi,
    payload?.matchId,
    payload?.matchVersion,
    payload?.playerView.stateVersion,
    payload?.winner,
  ]);

  const createMatch = async () => {
    setNotice("");
    if (deckSelectionInvalid) {
      setNotice(noticeT("deckNotReady"));
      return;
    }
    if (standardDeckCatalogBlocksStart) {
      setNotice(noticeT("standardDecksUnavailable"));
      return;
    }
    if (
      accountSession.account &&
      accountMatchStartPreferencesLoadedFor !== accountSession.account.accountId
    ) {
      setNotice(noticeT("preferencesStillLoading"));
      return;
    }
    if (accountSession.account) {
      try {
        const saved = await saveAccountMatchStartPreferences(
          currentAccountMatchStartPreferences,
          accountSession.csrfToken,
        );
        accountMatchStartPreferencesBaselineRef.current = JSON.stringify(
          saved.preferences ?? currentAccountMatchStartPreferences,
        );
        if (saved.invalidDeckSlots.length > 0) {
          setNotice(noticeT("savedDeckSelectionInvalid"));
          return;
        }
      } catch {
        setNotice(noticeT("preferencesSaveBeforeStartFailed"));
      }
    }
    const matchSeed = normalizeMatchSeed(seed);
    setSeed(matchSeed);
    let deckPayload: Record<string, unknown>;
    try {
      deckPayload = await matchDeckPayload(matchSeed);
    } catch {
      setNotice(noticeT("deckNotReady"));
      return;
    }
    let created: CreateMatchResponse;
    try {
      created = await postJson<CreateMatchResponse>("/api/matches", {
        ...matchStart.createRequest,
        displayName,
        seed: matchSeed,
        runnerDifficulty,
        corpDifficulty,
        ...(hasAiOpponent ? { aiPacingMode: "paced" } : {}),
        ...(hasAiOpponent && aiTraceStartMode !== "off"
          ? { aiTraceMode: aiTraceStartMode }
          : {}),
        ...(isHumanVsHuman ? { countdownSeconds } : {}),
        isPublic,
        settings: {
          matchFormat: effectiveStartMatchFormat,
          ...(effectiveStartMatchFormat !== "rules_match"
            ? { seriesGamesPlanned }
            : {}),
          cardPool: matchCardPool,
          rulesFormatId,
          traceRulesProfile,
          agendaPointsToWin: effectiveAgendaTarget,
          playerClock:
            gameMode !== "ai_vs_ai" && playerClockMode === "player_clock"
              ? {
                  mode: "player_clock",
                  startingTimeMs: playerClockMinutes * 60_000,
                  gracePeriodMs: playerClockGraceSeconds * 1000,
                }
              : { mode: "none" },
        },
        ...deckPayload,
      });
    } catch {
      setNotice(noticeT("matchCreateFailed"));
      return;
    }
    if (created.error) {
      setNotice(localizedUserError(created.error));
      return;
    }
    if (created.mode === "ai_vs_ai") updateLocalAiPacingMode("paced");
    rememberDisplayName(displayName);
    setSeed(createMatchSeed());
    const nextSession: SessionInfo = {
      matchId: created.matchId,
      side: created.hostSide,
      sessionToken: created.hostSessionToken,
      reconnectToken: created.hostReconnectToken,
      webSocketUrl: created.webSocketUrl,
      displayName,
      mode: created.mode,
      ...(created.pendingDeckHandshake ? { pendingDeckHandshake: true } : {}),
      ...(created.joinUrl ? { joinUrl: created.joinUrl } : {}),
    };
    persistSession(nextSession);
    setSession(nextSession);
    const aiTraceNotice =
      hasAiOpponent && aiTraceStartMode !== "off"
        ? noticeT("aiTraceActive")
        : "";
    const resolvedDeckNotice = created.playerView?.deckMetadata
      ? noticeT("deckInfo", {
          own: created.playerView.deckMetadata.own.deckName,
          opponent: created.playerView.deckMetadata.opponent.deckName,
        })
      : "";
    if (created.lobby || created.pendingDeckHandshake || !created.playerView) {
      setPayload(null);
      setLobby(lobbyFromInitialResponse(created, created.hostSide));
      setNotice(
        created.lobby?.sideAssignmentMode === "random_pending"
          ? noticeT("lobbyCreatedRandom")
          : noticeT("lobbyCreatedSide", {
              side: sideLabel(created.hostSide),
            }),
      );
      return;
    }
    presentMatchStartLogo(created.matchId);
    setPayload(fromInitialResponse(created, created.hostSide));
    setLobby(null);
    setNotice(
      created.mode === "ai_vs_ai"
        ? noticeT("simulationReady", {
            deckInfo: resolvedDeckNotice,
            traceInfo: aiTraceNotice,
          })
        : noticeT("matchCreated", {
            side: gameT(`side.${created.hostSide}`),
            deckInfo: resolvedDeckNotice,
            traceInfo: aiTraceNotice,
          }),
    );
  };

  const startNextSeriesGame = async () => {
    if (
      !session ||
      !resultSummary?.series?.nextAvailable ||
      seriesTransitioning
    )
      return;
    setSeriesTransitioning(true);
    setNotice("");
    try {
      const next = await postJson<CreateMatchResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/series-next`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          displayName: session.displayName,
        },
      );
      if (next.error) {
        setNotice(localizedUserError(next.error));
        return;
      }
      const nextSession: SessionInfo = {
        matchId: next.matchId,
        side: next.hostSide,
        sessionToken: next.hostSessionToken,
        reconnectToken: next.hostReconnectToken,
        webSocketUrl: next.webSocketUrl,
        displayName: session.displayName,
        mode: next.mode,
        ...(next.joinUrl ? { joinUrl: next.joinUrl } : {}),
      };
      persistSession(nextSession);
      removeRecentSession(session);
      sessionRef.current = nextSession;
      setSession(nextSession);
      presentMatchStartLogo(next.matchId);
      setPayload(fromInitialResponse(next, next.hostSide));
      setLobby(null);
      setDismissedResultKey(null);
      setNotice(
        noticeT(next.joinUrl ? "nextSeriesCreatedShare" : "nextSeriesCreated"),
      );
    } catch {
      setNotice(noticeT("nextSeriesFailed"));
    } finally {
      setSeriesTransitioning(false);
    }
  };

  async function matchDeckPayload(matchSeed: string) {
    if (gameMode === "ai_vs_ai" && !aiDeckPolicyUsesPrimaryDeckSlots)
      return { aiDeckPolicy };
    return buildMatchStartDeckPayload({
      playMode,
      matchFormat: effectiveStartMatchFormat,
      aiDeckPolicy,
      testSetupMode,
      primaryDecks: await deckPairPayload(
        runnerDeckSource,
        selectedRunnerSnapshotId,
        selectedRunnerLocalDeckId,
        corpDeckSource,
        selectedCorpSnapshotId,
        selectedCorpLocalDeckId,
        matchSeed,
        "participant_a",
      ),
      ...(useSecondaryDeckSlots
        ? {
            secondaryDecks: await deckPairPayload(
              participantBRunnerDeckSource,
              selectedParticipantBRunnerSnapshotId,
              selectedParticipantBRunnerLocalDeckId,
              participantBCorpDeckSource,
              selectedParticipantBCorpSnapshotId,
              selectedParticipantBCorpLocalDeckId,
              matchSeed,
              "participant_b",
            ),
          }
        : {}),
    });
  }

  async function deckPairPayload(
    runnerSource: DeckSlotSource,
    runnerSnapshotId: string,
    runnerLocalDeckId: string,
    corpSource: DeckSlotSource,
    corpSnapshotId: string,
    corpLocalDeckId: string,
    randomSeed: string,
    slotOwner: "participant_a" | "participant_b",
  ) {
    return {
      ...(await deckSidePayload(
        "runner",
        runnerSource,
        runnerSnapshotId,
        runnerLocalDeckId,
        randomSeed,
        `${slotOwner}:runner`,
      )),
      ...(await deckSidePayload(
        "corp",
        corpSource,
        corpSnapshotId,
        corpLocalDeckId,
        randomSeed,
        `${slotOwner}:corp`,
      )),
    };
  }

  async function deckSidePayload(
    side: Side,
    source: DeckSlotSource,
    snapshotId: string,
    localDeckId: string,
    randomSeed: string,
    slotKey: string,
  ) {
    const snapshots = side === "runner" ? runnerSnapshots : corpSnapshots;
    const sideLocalDecks = matchStartLocalDecks.filter(
      (candidate) => candidate.side === side,
    );
    const selection = resolveDeckSlotSelection({
      source,
      selectedSnapshotId: snapshotId,
      selectedLocalDeckId: localDeckId,
      snapshots,
      localDecks: sideLocalDecks,
    });
    if (!selection)
      throw new Error(
        `Kein matchstartfähiges ${sideLabel(side)}-Deck verfügbar.`,
      );
    if (selection.source === RANDOM_STANDARD_DECK_SOURCE) {
      const randomSnapshot = randomStandardSnapshotForSlot({
        snapshots: snapshots.filter((snapshot) => {
          const report = snapshot.formatReports?.find(
            (entry) => entry.rulesFormatId === selectionRulesFormat,
          );
          return (
            report?.playable &&
            (!slotNeedsAi(side, slotKey.startsWith("participant_b")) ||
              report.aiPlayable)
          );
        }),
        seed: randomSeed,
        slotKey,
      });
      if (!randomSnapshot)
        throw new Error(
          `Kein zufälliges ${sideLabel(side)}-Standard-Deck verfügbar.`,
        );
      return side === "runner"
        ? { runnerDeckSnapshotId: randomSnapshot.deckSnapshotId }
        : { corpDeckSnapshotId: randomSnapshot.deckSnapshotId };
    }
    if (selection.source === "local") {
      const deck = sideLocalDecks.find(
        (candidate) => candidate.deckId === selection.localDeckId,
      )!;
      if (savedDeckFingerprints[deck.deckId] !== deckFingerprint(deck))
        throw new Error(
          `Bitte speichere das ${sideLabel(side)}-Deck vor dem Matchstart.`,
        );
      const snapshot = await validateDeckForMatch(deck);
      return side === "runner"
        ? { runnerDeckSnapshot: snapshot }
        : { corpDeckSnapshot: snapshot };
    }
    const selected = snapshots.find(
      (snapshot) => snapshot.deckSnapshotId === selection.snapshotId,
    );
    if (
      !selected?.formatReports?.some(
        (report) =>
          report.rulesFormatId === selectionRulesFormat && report.playable,
      )
    )
      throw new Error(noticeT("deckNotReady"));
    return side === "runner"
      ? { runnerDeckSnapshotId: selection.snapshotId }
      : { corpDeckSnapshotId: selection.snapshotId };
  }

  const refreshAccountRejoinablePublicMatchIds = async () => {
    const accountId = accountSession.account?.accountId;
    if (!accountId) {
      setAccountRejoinableMatchIds([]);
      return;
    }
    try {
      const response = await loadAccountActivePublicMatchIds();
      if (accountIdRef.current !== accountId) return;
      setAccountRejoinableMatchIds(response.matchIds);
    } catch {
      if (accountIdRef.current === accountId) setAccountRejoinableMatchIds([]);
    }
  };

  const refreshOpenLanMatches = async (silent = false) => {
    if (!silent) setOpenLanLoading(true);
    setOpenLanError("");
    try {
      const response = await fetchPublicMatches();
      if (response.error) {
        setOpenLanMatches([]);
        setOpenLanError(noticeT("publicGamesLoadFailed"));
        setOpenLanUpdatedAt(new Date().toISOString());
        return;
      }
      setOpenLanMatches(response.matches ?? []);
      setOpenLanUpdatedAt(new Date().toISOString());
      void refreshAccountRejoinablePublicMatchIds();
    } catch {
      setOpenLanMatches([]);
      setOpenLanError(noticeT("publicGamesLoadFailed"));
      setOpenLanUpdatedAt(new Date().toISOString());
    } finally {
      if (!silent) setOpenLanLoading(false);
    }
  };

  const refreshRecentGameResults = async () => {
    if (!accountSession.account) {
      setRecentGameResults([]);
      setRecentGameResultsError("");
      setRecentGameResultsUpdatedAt(null);
      return;
    }
    setRecentGameResultsLoading(true);
    setRecentGameResultsError("");
    try {
      const response = await fetchPersonalRecentGameResults();
      if (response.error) {
        setRecentGameResults([]);
        setRecentGameResultsError(noticeT("recentGamesLoadFailed"));
        setRecentGameResultsUpdatedAt(new Date().toISOString());
        return;
      }
      setRecentGameResults(response.results ?? []);
      setRecentGameResultsUpdatedAt(new Date().toISOString());
    } catch {
      setRecentGameResults([]);
      setRecentGameResultsError(noticeT("recentGamesLoadFailed"));
      setRecentGameResultsUpdatedAt(new Date().toISOString());
    } finally {
      setRecentGameResultsLoading(false);
    }
  };

  useEffect(() => {
    accountIdRef.current = accountSession.account?.accountId ?? null;
    if (!accountIdRef.current) setAccountRejoinableMatchIds([]);
  }, [accountSession.account?.accountId]);

  useEffect(() => {
    const visible = shouldRefreshPublicGames({
      hasActivePlayerView: Boolean(session && payload && activeView),
      entryTab,
      activeMatchWorkspace,
    });
    if (!visible) return;
    void refreshOpenLanMatches();
    const timer = window.setInterval(() => {
      void refreshOpenLanMatches(true);
    }, 7000);
    return () => {
      window.clearInterval(timer);
    };
  }, [
    activeMatchWorkspace,
    entryTab,
    session?.matchId,
    accountSession.account?.accountId,
  ]);

  useEffect(() => {
    if (entryTab !== "recent" || session || !accountSession.account) return;
    void refreshRecentGameResults();
  }, [entryTab, session?.matchId, accountSession.account?.accountId]);

  useEffect(() => {
    if (
      activeMatchWorkspace !== "recent" ||
      !session ||
      !accountSession.account
    )
      return;
    void refreshRecentGameResults();
  }, [
    activeMatchWorkspace,
    session?.matchId,
    accountSession.account?.accountId,
  ]);

  const updateJoinLinkInput = (value: string) => {
    setJoinLinkInput(value);
    const parsed = parseJoinLinkInput(value);
    if (!parsed) {
      setJoinMatchId("");
      setJoinToken("");
      return;
    }
    setJoinMatchId(parsed.matchId);
    setJoinToken(parsed.joinToken);
  };

  const selectOpenLanMatch = (entry: PublicMatchEntry) => {
    if (entry.status !== "open" || session) return;
    setEntryTab("play");
    selectStartTab("join");
    setJoinMatchId(entry.matchId);
    setJoinToken("");
    setJoinLinkInput("");
  };

  const rejoinAccountPublicGame = async (entry: PublicMatchEntry) => {
    const account = accountSession.account;
    if (
      entry.status !== "active" ||
      !account ||
      !accountSession.csrfToken ||
      accountRejoinInFlightRef.current
    )
      return;
    accountRejoinInFlightRef.current = true;
    setAccountRejoiningMatchId(entry.matchId);
    try {
      const rejoined = await rejoinAccountPublicMatch({
        matchId: entry.matchId,
        csrfToken: accountSession.csrfToken,
      });
      if (rejoined.error) {
        setNotice(localizedUserError(rejoined.error));
        return;
      }
      if (!rejoined.playerView) {
        setNotice(noticeT("resumeNotActive"));
        return;
      }
      closeSocket();
      const nextSession: SessionInfo = {
        matchId: rejoined.matchId,
        side: rejoined.side,
        sessionToken: rejoined.sessionToken,
        reconnectToken: rejoined.reconnectToken,
        webSocketUrl: rejoined.webSocketUrl,
        displayName: account.displayName,
      };
      persistSession(nextSession);
      setSession(nextSession);
      setPayload(fromJoinedResponse(rejoined));
      setLobby(null);
      setEntryTab("play");
      setActiveMatchWorkspace("game");
      setNotice(noticeT("gameResumed"));
      void refreshOpenLanMatches(true);
    } catch {
      setNotice(noticeT("gameResumeFailed"));
    } finally {
      accountRejoinInFlightRef.current = false;
      setAccountRejoiningMatchId(null);
    }
  };

  const joinMatch = async () => {
    setNotice("");
    let deckPayload: Record<string, unknown>;
    try {
      deckPayload = await deckPairPayload(
        participantBRunnerDeckSource,
        selectedParticipantBRunnerSnapshotId,
        selectedParticipantBRunnerLocalDeckId,
        participantBCorpDeckSource,
        selectedParticipantBCorpSnapshotId,
        selectedParticipantBCorpLocalDeckId,
        normalizeMatchSeed(seed),
        "participant_b",
      );
    } catch {
      setNotice(noticeT("deckNotReady"));
      return;
    }
    let joined: JoinMatchResponse;
    try {
      joined = await postJson<JoinMatchResponse>(
        `/api/matches/${encodeURIComponent(joinMatchIdTrimmed)}/join`,
        {
          token: joinTokenTrimmed,
          displayName,
          ...deckPayload,
        },
      );
    } catch {
      setNotice(noticeT("joinStartFailed"));
      return;
    }
    if (joined.error) {
      if (canJoinViaOpenLan) {
        setNotice(noticeT("lanMatchClosed"));
        void refreshOpenLanMatches(true);
      } else {
        setNotice(localizedUserError(joined.error));
      }
      return;
    }
    rememberDisplayName(displayName);
    const nextSession: SessionInfo = {
      matchId: joined.matchId,
      side: joined.side,
      sessionToken: joined.sessionToken,
      reconnectToken: joined.reconnectToken,
      webSocketUrl: joined.webSocketUrl,
      displayName,
    };
    persistSession(nextSession);
    setSession(nextSession);
    if (joined.lobby || !joined.playerView) {
      setPayload(null);
      setLobby(lobbyFromJoinedResponse(joined));
      setNotice(noticeT("joined", { side: gameT(`side.${joined.side}`) }));
      return;
    }
    setPayload(fromJoinedResponse(joined));
    setLobby(null);
    setNotice(noticeT("joined", { side: gameT(`side.${joined.side}`) }));
  };

  const reconnectSession = async (
    baseSession: SessionInfo,
    fallbackNotice = noticeT("reconnectFailed"),
    recovery = false,
  ) => {
    if (reconnectInFlightRef.current) return false;
    reconnectInFlightRef.current = true;
    try {
      let reconnected: JoinMatchResponse;
      try {
        reconnected = await postJson<JoinMatchResponse>(
          `/api/matches/${encodeURIComponent(baseSession.matchId)}/reconnect`,
          {
            side: baseSession.side,
            ...(recovery
              ? { reconnectToken: baseSession.reconnectToken, recovery: true }
              : {
                  sessionToken: baseSession.sessionToken,
                  reconnectToken: baseSession.reconnectToken,
                }),
            displayName: baseSession.displayName,
          },
        );
      } catch {
        setNotice(fallbackNotice);
        return false;
      }
      if (reconnected.error) {
        setNotice(localizedUserError(reconnected.error));
        setSession(
          baseSession.sessionToken.trim() && baseSession.webSocketUrl.trim()
            ? baseSession
            : null,
        );
        setPayload(null);
        setLobby(null);
        setConnection("offline");
        return false;
      }
      const nextSession = {
        ...baseSession,
        sessionToken: reconnected.sessionToken,
        reconnectToken: reconnected.reconnectToken,
        webSocketUrl: reconnected.webSocketUrl,
      };
      persistSession(nextSession, reconnected);
      setSession(nextSession);
      if (reconnected.lobby || !reconnected.playerView) {
        setPayload(null);
        setLobby(lobbyFromJoinedResponse(reconnected));
      } else {
        setPayload(fromJoinedResponse(reconnected));
        setLobby(null);
      }
      reconnectSocket();
      return true;
    } finally {
      reconnectInFlightRef.current = false;
    }
  };

  const reconnect = async () => {
    if (!session || !canReconnect) return;
    await reconnectSession(session);
  };

  function applyRemotePayload(
    remotePayload: ClientPayload | LobbyClientPayload,
  ) {
    if ("playerView" in remotePayload) {
      if (lobbyRef.current?.matchId === remotePayload.matchId)
        presentMatchStartLogo(remotePayload.matchId);
      setPayload(remotePayload);
      setLobby(null);
    } else {
      setPayload(null);
      setLobby(remotePayload);
    }
    if (session) {
      updateSessionRecovery(session, remotePayload);
      setRecentSession(loadRecentSession());
    }
    if (isInvalidatingTerminalStatus(remotePayload.matchStatus)) {
      if (!session) clearStoredSession();
      closeSocket();
      setConnection("offline");
    }
  }

  const resumeRecentSession = async () => {
    if (!recentSession) return;
    const nextSession = loadStoredSession();
    if (
      !nextSession ||
      nextSession.matchId !== recentSession.matchId ||
      nextSession.side !== recentSession.side
    ) {
      setEntryTab("play");
      selectStartTab("join");
      setJoinMatchId(recentSession.matchId);
      setJoinToken("");
      setNotice(noticeT("recentNeedsToken"));
      return;
    }
    setSession(nextSession);
    setRecentSession(null);
    setNotice(noticeT("recentResuming"));
    let bootstrapped: ClientPayload | LobbyClientPayload | null;
    try {
      bootstrapped = await bootstrap(nextSession);
    } catch {
      setNotice(noticeT("recentLoadFailed"));
      return;
    }
    if (bootstrapped && "playerView" in bootstrapped) {
      setPayload(bootstrapped);
      setLobby(null);
      persistSession(nextSession, bootstrapped);
    } else if (bootstrapped) {
      setPayload(null);
      setLobby(bootstrapped);
      persistSession(nextSession, bootstrapped);
    } else {
      setNotice(noticeT("recentLoadFailed"));
    }
  };

  const reconnectFromRecentSession = () => {
    if (!recentSession) return;
    setEntryTab("play");
    selectStartTab("join");
    setJoinMatchId(recentSession.matchId);
    setJoinToken("");
    setNotice(noticeT("joinPrepared"));
  };

  const discardRecentSession = () => {
    if (!recentSession) return;
    const discardedSession = recentSession;
    removeRecentSession(discardedSession);
    clearStoredSession(discardedSession);
    const nextRecentSession = loadRecentSession();
    setRecentSession(nextRecentSession);
    if (nextRecentSession) {
      setRecoveryTabSelected(true);
      setNotice(noticeT("storedDiscardedNext"));
    } else {
      selectStartTab("host");
      setNotice(noticeT("storedDiscardedNone"));
    }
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
      !session ||
      !payload ||
      !isMatchOfferId(action.actionId) ||
      !payload.playerView.legalActions.some(
        (candidate) => candidate === action,
      ) ||
      !ensureSocketConnected()
    )
      return false;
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
    const stateVersion = payload.playerView.stateVersion;
    const sent = submitMatchAction(
      {
        matchId: session.matchId,
        side: session.side,
        actionId: action.actionId,
        clientKnownStateVersion: stateVersion,
        clientKnownMatchVersion: payload.matchVersion,
        ...(options.selectedChoices
          ? { selectedChoices: options.selectedChoices }
          : {}),
        idempotencyKey: `${session.side}-${stateVersion}-${action.actionId}-${runtimeRandomId()}`,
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
    const paymentSupportContinuation = pendingPaymentSupportContinuation(
      session.matchId,
      action,
      stateVersion,
    );
    if (actionBelongsToRunnerPaymentSupportWindow(action)) {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      paymentSupportContinuationSubmittedKeyRef.current = null;
      // A support ability is chosen inside an already-authoritative payment
      // window. Its original action is still revalidated from fresh
      // LegalActions below, but the player must not be asked to select the
      // same break/pump/install action a second time.
      setPaymentSupportContinuation(paymentSupportContinuation);
    }
    return true;
  };

  useEffect(() => {
    const continuation = pendingAccessContinuationRef.current;
    if (!continuation) return;
    if (!session || !payload || connection !== "online") {
      pendingAccessContinuationRef.current = null;
      return;
    }
    if (
      latestAccessRevealEvent &&
      latestAccessRevealEvent.eventId !== continuation.accessEventId
    ) {
      pendingAccessContinuationRef.current = null;
      dismissAccessPresentation(continuation.accessEventId);
      return;
    }
    if (continuation.nextAccessSubmitted) return;
    const nextAccessAction = confirmedNextAccessAction(
      continuation,
      payload.playerView,
      payload.playerView.legalActions,
    );
    if (!nextAccessAction) return;
    continuation.nextAccessSubmitted = true;
    if (!submitAction(nextAccessAction))
      continuation.nextAccessSubmitted = false;
  }, [
    actionPending,
    connection,
    dismissAccessPresentation,
    latestAccessRevealEvent?.eventId,
    payload?.playerView.legalActions,
    payload?.playerView,
    session,
  ]);

  useEffect(() => {
    if (!paymentSupportPreselection) return;
    if (!session || !payload || session.side !== "runner") {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      return;
    }
    if (
      !hiddenResourcePaymentPreselectionIsAvailable(
        paymentSupportPreselection,
        session.matchId,
        payload.playerView,
      )
    ) {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentUnavailable"));
      return;
    }
    if (
      paymentSupportPreselection.selectedRunId === undefined &&
      payload.playerView.run?.runId
    ) {
      setPaymentSupportPreselection({
        ...paymentSupportPreselection,
        selectedRunId: payload.playerView.run.runId,
      });
    }
  }, [paymentSupportPreselection, session, payload]);

  useEffect(() => {
    if (
      !paymentSupportPreselection ||
      !session ||
      !payload ||
      session.side !== "runner" ||
      connection !== "online"
    )
      return;
    const resolution = resolveHiddenResourcePaymentPreselection(
      paymentSupportPreselection,
      payload.playerView.legalActions,
    );
    if (resolution.kind === "waiting") return;
    if (resolution.kind === "invalid") {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentUnavailableHere"));
      return;
    }
    const submitKey = paymentSupportSubmitKey(
      session.matchId,
      resolution.windowId,
      resolution.action,
    );
    if (
      !shouldSubmitPaymentSupportAction(
        paymentSupportSubmittedKeyRef.current,
        submitKey,
      )
    )
      return;
    if (submitAction(resolution.action, { confirmationAudio: false })) {
      paymentSupportSubmittedKeyRef.current = submitKey;
      setPaymentSupportContinuation(
        pendingPaymentSupportContinuation(
          session.matchId,
          resolution.action,
          payload.playerView.stateVersion,
        ),
      );
      setPaymentSupportPreselection(null);
      setNotice(noticeT("paymentUsing", { action: resolution.action.label }));
    }
  }, [paymentSupportPreselection, session, payload, connection, submitAction]);

  useEffect(() => {
    if (!paymentSupportContinuation) return;
    if (
      !session ||
      !payload ||
      session.side !== "runner" ||
      session.matchId !== paymentSupportContinuation.matchId
    ) {
      setPaymentSupportContinuation(null);
      paymentSupportContinuationSubmittedKeyRef.current = null;
      return;
    }
    if (connection !== "online") return;
    const resolution = resolvePaymentSupportContinuation(
      paymentSupportContinuation,
      payload.playerView.stateVersion,
      payload.playerView.legalActions,
    );
    if (resolution.kind === "waiting") return;
    if (resolution.kind === "invalid") {
      setPaymentSupportContinuation(null);
      paymentSupportContinuationSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentNeedsDecision"));
      return;
    }
    const submitKey = paymentSupportSubmitKey(
      session.matchId,
      paymentSupportContinuation.windowId,
      resolution.action,
    );
    if (
      !shouldSubmitPaymentSupportAction(
        paymentSupportContinuationSubmittedKeyRef.current,
        submitKey,
      )
    )
      return;
    if (submitAction(resolution.action, { confirmationAudio: false })) {
      paymentSupportContinuationSubmittedKeyRef.current = submitKey;
      setPaymentSupportContinuation(null);
      setNotice(noticeT("paymentContinued"));
    }
  }, [paymentSupportContinuation, session, payload, connection, submitAction]);

  useEffect(() => {
    if (
      corpRunAutoPassKey &&
      corpRunAutoPassKey !== currentCorpRunAutoPassKey
    ) {
      setCorpRunAutoPassKey(null);
      corpRunAutoPassSubmittedKeyRef.current = null;
    }
  }, [corpRunAutoPassKey, currentCorpRunAutoPassKey]);

  useEffect(() => {
    if (
      !session ||
      !payload ||
      session.side !== "corp" ||
      connection !== "online" ||
      !currentCorpRunAutoPassKey ||
      corpRunAutoPassKey !== currentCorpRunAutoPassKey
    )
      return;
    const action = automaticCorpRunPassAction(
      payload.playerView,
      payload.playerView.legalActions,
      session.side,
    );
    if (!action) return;
    const key = `${currentCorpRunAutoPassKey}:${payload.playerView.stateVersion}:${action.actionId}`;
    if (corpRunAutoPassSubmittedKeyRef.current === key) return;
    if (submitAction(action, { confirmationAudio: false }))
      corpRunAutoPassSubmittedKeyRef.current = key;
  }, [
    session,
    payload,
    connection,
    currentCorpRunAutoPassKey,
    corpRunAutoPassKey,
    submitAction,
  ]);

  useEffect(() => {
    if (
      !autoCorpMandatoryDrawEnabled ||
      !gameplaySettingsLoaded ||
      !session ||
      !payload ||
      connection !== "online"
    )
      return;
    const action = automaticCorpMandatoryDrawAction(
      payload.playerView,
      payload.playerView.legalActions,
      session.side,
    );
    if (!action) return;
    const key = `${session.matchId}:${session.side}:${payload.playerView.stateVersion}:${action.actionId}`;
    if (autoCorpMandatoryDrawSubmittedKeyRef.current === key) return;
    if (submitAction(action, { confirmationAudio: false }))
      autoCorpMandatoryDrawSubmittedKeyRef.current = key;
  }, [
    autoCorpMandatoryDrawEnabled,
    gameplaySettingsLoaded,
    session,
    payload,
    connection,
    submitAction,
  ]);

  useEffect(() => {
    if (
      !autoEndTurnEnabled ||
      !gameplaySettingsLoaded ||
      !session ||
      !payload ||
      connection !== "online"
    )
      return;
    const action = automaticEndTurnAction(
      payload.playerView,
      payload.playerView.legalActions,
      session.side,
      {
        accessRevealVisible: showAccessReveal || showSuccessfulRunOutcome,
        exposeReviewVisible: showExposeReview,
        damageImpactVisible: Boolean(currentDamageImpact),
        confirmationVisible: Boolean(confirmationDialog),
        actionCueVisible:
          Boolean(currentActionCue) || actionCueQueue.length > 0,
      },
    );
    if (!action) return;
    const key = `${session.matchId}:${session.side}:${payload.playerView.stateVersion}:${action.actionId}`;
    if (autoEndTurnSubmittedKeyRef.current === key) return;
    if (submitAction(action, { confirmationAudio: false }))
      autoEndTurnSubmittedKeyRef.current = key;
  }, [
    autoEndTurnEnabled,
    gameplaySettingsLoaded,
    session,
    payload,
    connection,
    submitAction,
    showAccessReveal,
    showSuccessfulRunOutcome,
    showExposeReview,
    currentDamageImpact,
    confirmationDialog,
    currentActionCue,
    actionCueQueue.length,
  ]);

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

  useEffect(() => {
    if (
      !autoDiscardEnabled ||
      !gameplaySettingsLoaded ||
      !session ||
      !payload ||
      connection !== "online" ||
      !activeDiscardChoice
    )
      return;
    const discardAction = payload.playerView.legalActions.find(
      (action) =>
        action.type === "resolve_choice" &&
        action.payload?.choiceId === activeDiscardChoice.choiceId,
    );
    const required = activeDiscardChoice.maxSelections;
    if (
      !discardAction ||
      required <= 0 ||
      selectedDiscardOptionIds.length !== required
    )
      return;
    const key = `${session.matchId}:${session.side}:${payload.playerView.stateVersion}:${discardAction.actionId}:${selectedDiscardOptionIds.join(".")}`;
    if (autoDiscardSubmittedKeyRef.current === key) return;
    if (
      submitChoiceOptions(
        discardAction,
        activeDiscardChoice.choiceId,
        selectedDiscardOptionIds,
        { confirmationAudio: false },
      )
    )
      autoDiscardSubmittedKeyRef.current = key;
  }, [
    autoDiscardEnabled,
    gameplaySettingsLoaded,
    session,
    payload,
    connection,
    activeDiscardChoice,
    selectedDiscardOptionIds,
    submitChoiceOptions,
  ]);

  useAutomaticTurnStartOrder({
    matchId: session?.matchId,
    view: payload?.playerView,
    settings: turnStartOrderSettings,
    disabled:
      actionInputDisabled ||
      Boolean(confirmationDialog) ||
      aiTurnPresentation?.activeAiSide === session?.side,
    submit: (action, choiceId, ids) =>
      submitChoiceOptions(action, choiceId, ids, { confirmationAudio: false }),
  });

  const setReady = (ready: boolean) => {
    if (!session || !ensureSocketConnected()) return;
    sendSocketMessage("set_ready", { ready });
  };

  const cancelCountdown = () => {
    if (!session || !ensureSocketConnected()) return;
    sendSocketMessage("cancel_countdown", {});
  };

  const cancelMatchLifecycle = async () => {
    if (!session) return;
    let result: LifecycleActionResponse;
    try {
      result = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/cancel`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
        },
      );
    } catch {
      setNotice(noticeT("matchCancelFailed"));
      return;
    }
    if (!result.ok) {
      setNotice(localizedUserError(result.error));
      return;
    }
    applyRemotePayload(result.actorPayload);
    setNotice(
      noticeT(isAiVsAiMatch ? "simulationCancelled" : "matchCancelled"),
    );
  };

  const leaveMatchLifecycle = async () => {
    if (!session) {
      leaveMatch();
      return;
    }
    let result: LifecycleActionResponse;
    try {
      result = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/leave`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
        },
      );
    } catch {
      setNotice(noticeT("lobbyLeaveFailed"));
      return;
    }
    if (!result.ok) {
      setNotice(localizedUserError(result.error));
      return;
    }
    applyRemotePayload(result.actorPayload);
    if (result.actorPayload.matchStatus === "pending") {
      leaveMatch();
      setEntryTab("play");
      setNotice(noticeT("lobbyLeftInactive"));
      return;
    }
    setNotice(noticeT("lobbyLeftTerminal"));
  };

  const forfeitMatch = async () => {
    if (
      !session ||
      !payload ||
      payload.matchStatus !== "active" ||
      payload.winner
    )
      return;
    let result: LifecycleActionResponse;
    try {
      result = await postJson<LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/forfeit`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
        },
      );
    } catch {
      setNotice(noticeT("forfeitFailed"));
      return;
    }
    if (!result.ok) {
      setNotice(localizedUserError(result.error));
      return;
    }
    applyRemotePayload(result.actorPayload);
    setNotice(noticeT("forfeited"));
  };

  const requestForfeitMatch = () => {
    if (
      !session ||
      !payload ||
      payload.matchStatus !== "active" ||
      payload.winner
    )
      return;
    setConfirmationDialog({
      title: noticeT("forfeitTitle"),
      message: noticeT("forfeitMessage"),
      confirmLabel: noticeT("forfeitConfirm"),
      tone: "danger",
      onConfirm: forfeitMatch,
    });
  };

  const requestCancelSimulation = () => {
    if (!canCancelSimulation) return;
    updateLocalAiPacingMode("manual");
    setConfirmationDialog({
      title: noticeT("cancelSimulationTitle"),
      message: noticeT("cancelSimulationMessage"),
      confirmLabel: noticeT("cancelSimulationConfirm"),
      tone: "danger",
      onConfirm: cancelMatchLifecycle,
    });
  };

  const setRetentionProtection = async (protectedValue: boolean) => {
    if (!session) return;
    let result: RetentionProtectionResponse;
    try {
      result = await postJson<RetentionProtectionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/retention-protection`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          protected: protectedValue,
        },
      );
    } catch {
      setNotice(noticeT("retentionFailed"));
      return;
    }
    if (!result.ok) {
      setNotice(
        "error" in result
          ? localizedUserError(result.error)
          : noticeT("retentionFailed"),
      );
      return;
    }
    applyRemotePayload(result.payload);
    setNotice(
      noticeT(protectedValue ? "retentionProtected" : "retentionUnprotected"),
    );
  };

  const recreateMatch = async () => {
    if (!session) return;
    let recreated: CreateMatchResponse | LifecycleActionResponse;
    try {
      recreated = await postJson<CreateMatchResponse | LifecycleActionResponse>(
        `/api/matches/${encodeURIComponent(session.matchId)}/recreate`,
        {
          side: session.side,
          sessionToken: session.sessionToken,
          displayName: session.displayName,
        },
      );
    } catch {
      setNotice(noticeT("recreateFailed"));
      return;
    }
    if ("error" in recreated && recreated.error) {
      setNotice(localizedUserError(recreated.error));
      return;
    }
    if (!("matchId" in recreated)) {
      setNotice(noticeT("recreateUnavailable"));
      return;
    }
    const nextSession: SessionInfo = {
      matchId: recreated.matchId,
      side: recreated.hostSide,
      sessionToken: recreated.hostSessionToken,
      reconnectToken: recreated.hostReconnectToken,
      webSocketUrl: recreated.webSocketUrl,
      displayName: session.displayName,
      mode: recreated.mode,
      ...(recreated.pendingDeckHandshake ? { pendingDeckHandshake: true } : {}),
      ...(recreated.joinUrl ? { joinUrl: recreated.joinUrl } : {}),
    };
    persistSession(nextSession);
    setSession(nextSession);
    setDismissedResultKey(null);
    if (
      recreated.lobby ||
      recreated.pendingDeckHandshake ||
      !recreated.playerView
    ) {
      setPayload(null);
      setLobby(lobbyFromInitialResponse(recreated, recreated.hostSide));
    } else {
      presentMatchStartLogo(recreated.matchId);
      setPayload(fromInitialResponse(recreated, recreated.hostSide));
      setLobby(null);
    }
    setEntryTab("play");
    setNotice(noticeT(recreated.joinUrl ? "recreatedShare" : "recreated"));
  };

  const returnToSetupFromLobby = () => {
    if (!session || !lobby) {
      leaveMatch();
      setEntryTab("play");
      return;
    }
    const isHost = lobby.startLobby
      ? playerSlotForSide(lobby.startLobby, lobby.side) === "player_a"
      : true;
    if (isHost) void cancelMatchLifecycle();
    else void leaveMatchLifecycle();
  };

  const sendLobbyChat = () => {
    if (!session || !ensureSocketConnected()) return;
    const text = lobbyChatText.trim();
    if (!text) return;
    sendSocketMessage("send_lobby_chat", { text });
    setLobbyChatText("");
  };

  const advanceAi = (
    mode: "single_step" | "until_human" = "single_step",
  ): boolean => {
    if (!session || !payload || !aiTurnPresentation?.canAdvanceAi) return false;
    if (aiDecisionDebugShouldWaitForPreparation) {
      setNotice(noticeT("aiPreparing"));
      return false;
    }
    if (!ensureSocketConnected()) return false;
    try {
      setPreparedAiDecisionDebug(null);
      setAiDecisionDebugPreview(null);
      setAiDecisionDebugPreviewError("");
      sendSocketMessage("advance_ai", {
        knownStateVersion: payload.playerView.stateVersion,
        knownMatchVersion: payload.matchVersion,
        mode,
      });
      return true;
    } catch {
      pendingAiAdvanceKeyRef.current = null;
      setNotice(noticeT("aiStepFailed"));
      return false;
    }
  };

  const requestUndo = () => {
    if (!payload || latestEventId === undefined || !ensureSocketConnected())
      return;
    setPaymentSupportPreselection(null);
    paymentSupportSubmittedKeyRef.current = null;
    setPaymentSupportContinuation(null);
    paymentSupportContinuationSubmittedKeyRef.current = null;
    setUndoNotice("");
    sendSocketMessage("request_undo", {
      targetEventId: latestEventId,
      clientKnownMatchVersion: payload.matchVersion,
    });
  };

  const resolveUndo = (accepted: boolean) => {
    if (!payload?.pendingUndo || !ensureSocketConnected()) return;
    if (accepted) {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setPaymentSupportContinuation(null);
      paymentSupportContinuationSubmittedKeyRef.current = null;
    }
    setUndoNotice("");
    sendSocketMessage(accepted ? "accept_undo" : "decline_undo", {
      undoRequestId: payload.pendingUndo.undoRequestId,
    });
  };

  const clearMatchView = () => {
    closeSocket();
    sessionRef.current = null;
    setSession(null);
    setPayload(null);
    setLobby(null);
    setConnection("offline");
    setSeriesTransitioning(false);
    setDismissedResultKey(null);
    setNotice("");
  };

  const leaveMatch = () => {
    clearStoredSession(session ?? undefined);
    if (session) removeRecentSession(session);
    setRecentSession(loadRecentSession());
    clearMatchView();
  };

  const returnToMatchCreation = () => {
    leaveMatch();
    setEntryTab("play");
    selectStartTab("host");
  };

  const returnToStartFromGame = () => {
    if (!session || !payload || !canStartNextSeriesGame) {
      returnToMatchCreation();
      return;
    }
    updateSessionRecovery(session, payload);
    setRecentSession(loadRecentSession());
    clearMatchView();
    setEntryTab("play");
    selectStartTab("resume");
  };

  const copyJoinLink = async () => {
    if (!session?.joinUrl) return;
    const copied = await copyTextToClipboard(session.joinUrl);
    setNotice(noticeT(copied ? "joinLinkCopied" : "copyFailed"));
  };

  const copyReconnectLink = async () => {
    if (!session?.reconnectToken) return;
    const copied = await copyTextToClipboard(reconnectUrlForSession(session));
    setNotice(noticeT(copied ? "reconnectLinkCopied" : "copyFailed"));
  };

  const discardLocalActiveSession = () => {
    setConfirmationDialog({
      title: noticeT("discardSessionTitle"),
      message: noticeT("discardSessionMessage"),
      confirmLabel: noticeT("discardSessionConfirm"),
      tone: "danger",
      onConfirm: () => {
        setOptionsDialogOpen(false);
        leaveMatch();
      },
    });
  };

  const updateDisplayName = (value: string) => {
    if (accountSession.account) return;
    setDisplayName(value);
    rememberDisplayName(value);
  };

  const copyStandardToAccount = async (
    standard: StandardDeck,
    name: string,
    draft?: EditableDeck,
  ): Promise<boolean> => {
    if (!accountSession.account) return false;
    const now = new Date().toISOString();
    const copy: EditableDeck = {
      deckId: `local_${standard.side}_${runtimeRandomId().slice(0, 8)}`,
      deckVersion: "0.6.0-local",
      name,
      side: standard.side,
      identityCardId: standard.identityCardId,
      cardPoolSnapshotId: standard.cardPoolSnapshotId,
      ...(standard.cardPoolVersion
        ? { cardPoolVersion: standard.cardPoolVersion }
        : {}),
      formatProfileId: standard.formatProfileId,
      ...(standard.formatProfileVersion
        ? { formatProfileVersion: standard.formatProfileVersion }
        : {}),
      validationStatus: "needs_revalidation",
      cards: standard.cards,
      ...(draft?.tableLayout ? { tableLayout: draft.tableLayout } : {}),
      createdAt: now,
      updatedAt: now,
    };
    setAccountDeckBusy(true);
    try {
      const result = await createAccountDeck(copy, accountSession.csrfToken);
      const nextRecords = [...accountDeckRecords, result.deck];
      setAccountDeckRecords(nextRecords);
      applyLoadedDecks(nextRecords.map((record) => record.deck));
      setSelectedLocalDeckId(result.deck.cloudDeckId);
      selectDeckForSide(result.deck.deck);
      clearDeckValidation();
      setNotice(noticeT("standardCopied"));
      return true;
    } catch {
      setNotice(noticeT("standardCopyFailed"));
      return false;
    } finally {
      setAccountDeckBusy(false);
    }
  };

  const openStandardDeckOnTable = (standardDeckId: string) => {
    if (!standardDecks.some((deck) => deck.standardDeckId === standardDeckId)) {
      setNotice(noticeT("standardDecksUnavailable"));
      return;
    }
    setLocalDeckTableEditId(null);
    setStandardDeckTablePreviewId(standardDeckId);
    setEntryTab("decks");
  };

  const openLocalDeckOnTable = (deckId: string) => {
    if (!localDecks.some((deck) => deck.deckId === deckId)) {
      setNotice(noticeT("personalDeckNotFound"));
      return;
    }
    setStandardDeckTablePreviewId(null);
    setSelectedLocalDeckId(deckId);
    setLocalDeckTableEditId(deckId);
    setEntryTab("decks");
  };

  const closeStandardDeckTablePreview = () => {
    setStandardDeckTablePreviewId(null);
    setEntryTab("play");
  };

  const finishStandardDeckTablePreviewCopy = () => {
    setStandardDeckTablePreviewId(null);
    setEntryTab("decks");
  };

  const createEmptyDeck = (side: Side) => {
    const now = new Date().toISOString();
    const templateIdentity = deckTemplates.find(
      (candidate) => candidate.side === side,
    )?.identityCardId;
    const deckProfile = deckProfileForMatchCardPool(
      matchCardPool,
      rulesFormatId,
    );
    const deck: EditableDeck = {
      deckId: `local_${side}_${runtimeRandomId().slice(0, 8)}`,
      deckVersion: "0.6.0-local",
      name: noticeT(
        side === "runner" ? "newRunnerDeckName" : "newCorpDeckName",
      ),
      side,
      identityCardId: templateIdentity ?? DEFAULT_IDENTITY_BY_SIDE[side],
      cardPoolSnapshotId: DEFAULT_DECK_CARD_POOL_SNAPSHOT_ID,
      cardPoolVersion: deckProfile.cardPoolVersion,
      formatProfileId: deckProfile.formatProfileId,
      formatProfileVersion: deckProfile.formatProfileVersion,
      validationStatus: "needs_revalidation",
      cards: [],
      createdAt: now,
      updatedAt: now,
    };
    if (accountSession.account) {
      setAccountDeckBusy(true);
      void createAccountDeck(deck, accountSession.csrfToken)
        .then((result) => {
          const nextRecords = [...accountDeckRecords, result.deck];
          setAccountDeckRecords(nextRecords);
          applyLoadedDecks(nextRecords.map((record) => record.deck));
          setSelectedLocalDeckId(result.deck.cloudDeckId);
          selectDeckForSide(result.deck.deck);
          setNotice(noticeT("personalDeckCreated"));
        })
        .catch(() => setNotice(noticeT("deckCreateFailed")))
        .finally(() => setAccountDeckBusy(false));
      clearDeckValidation();
      return;
    }
    setLocalDecks((current) => [...current, deck]);
    commitDeckLibrary({ deck }, noticeT("newDeckSaved"));
    setSelectedLocalDeckId(deck.deckId);
    selectDeckForSide(deck);
    clearDeckValidation();
  };

  const updateSelectedDeck = (nextDeck: EditableDeck) => {
    setLocalDecks((current) =>
      current.map((deck) =>
        deck.deckId === nextDeck.deckId
          ? { ...nextDeck, updatedAt: new Date().toISOString() }
          : deck,
      ),
    );
    clearDeckValidation();
  };

  const saveSelectedDeck = () => {
    if (!selectedDeck) return;
    if (accountSession.account) {
      void saveAccountDeck(selectedDeck, noticeT("personalDeckSaved"));
      return;
    }
    commitDeckLibrary({ deck: selectedDeck }, noticeT("deckSaved"));
  };

  const updateDeckCardQuantity = (
    cardId: import("@netgrid/shared").CardDefinitionId,
    quantity: number,
  ) => {
    if (!selectedDeck) return;
    const nextQuantity = Math.max(0, Math.floor(quantity));
    const existing = selectedDeck.cards.some(
      (entry) => entry.cardId === cardId,
    );
    updateSelectedDeck({
      ...selectedDeck,
      cards: (existing
        ? selectedDeck.cards.map((entry) =>
            entry.cardId === cardId
              ? { ...entry, quantity: nextQuantity }
              : entry,
          )
        : [...selectedDeck.cards, { cardId, quantity: nextQuantity }]
      ).filter((entry) => entry.quantity > 0),
    });
  };

  const duplicateSelectedDeck = () => {
    if (!selectedLocalDeck) return;
    const now = new Date().toISOString();
    const copy = {
      ...selectedLocalDeck,
      deckId: `local_${selectedLocalDeck.side}_copy_${runtimeRandomId().slice(0, 8)}`,
      name: `${selectedLocalDeck.name} Kopie`,
      createdAt: now,
      updatedAt: now,
    };
    if (accountSession.account) {
      setAccountDeckBusy(true);
      void createAccountDeck(copy, accountSession.csrfToken)
        .then((result) => {
          const nextRecords = [...accountDeckRecords, result.deck];
          setAccountDeckRecords(nextRecords);
          applyLoadedDecks(nextRecords.map((record) => record.deck));
          setSelectedLocalDeckId(result.deck.cloudDeckId);
          selectDeckForSide(result.deck.deck);
          setNotice(noticeT("personalCopySaved"));
        })
        .catch(() => setNotice(noticeT("deckCopyFailed")))
        .finally(() => setAccountDeckBusy(false));
      clearDeckValidation();
      return;
    }
    setLocalDecks((current) => [...current, copy]);
    commitDeckLibrary({ deck: copy }, noticeT("deckCopySaved"));
    setSelectedLocalDeckId(copy.deckId);
    selectDeckForSide(copy);
    clearDeckValidation();
  };

  const deleteSelectedDeck = () => {
    if (!selectedLocalDeck) return;
    if (accountSession.account) {
      setAccountDeckBusy(true);
      void deleteAccountDeck(selectedLocalDeck.deckId, accountSession.csrfToken)
        .then(() => {
          const nextRecords = accountDeckRecords.filter(
            (record) => record.cloudDeckId !== selectedLocalDeck.deckId,
          );
          setAccountDeckRecords(nextRecords);
          applyLoadedDecks(nextRecords.map((record) => record.deck));
          setNotice(noticeT("personalDeckDeleted"));
        })
        .catch(() => setNotice(noticeT("deckDeleteFailed")))
        .finally(() => setAccountDeckBusy(false));
      clearDeckValidation();
      return;
    }
    commitDeckLibrary(
      { deckId: selectedLocalDeck.deckId },
      noticeT("deckDeleted"),
    );
    clearDeckValidation();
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
    setNotice(
      noticeT(result.validation.ok ? "deckValidated" : "deckNeedsCorrections"),
    );
  };

  const useValidatedDeckForMatch = async () => {
    if (!selectedDeck) return;
    try {
      const snapshot = await validateDeckForMatch(selectedDeck);
      setValidatedSnapshot(snapshot);
      selectDeckForSide(selectedDeck);
      setEntryTab("play");
      setNotice(noticeT("snapshotForSetup"));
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
    setNotice(noticeT("snapshotForNext"));
  };

  const exportSelectedDeck = () => {
    if (!selectedDeck) return;
    setDeckExportText(
      `${JSON.stringify({ schemaVersion: "editable-deck-v0.6", deck: selectedDeck }, null, 2)}\n`,
    );
  };

  const importLocalDeck = () => {
    const result = importDeck(deckImportText);
    if (!result.ok) {
      setNotice(noticeT("deckImportUnreadable"));
      return;
    }
    const { tableLayout, ...draft } = result.deck;
    const imported: EditableDeck = {
      ...draft,
      ...(tableLayout
        ? {
            tableLayout: {
              ...tableLayout,
              piles: tableLayout.piles.map((pile) => ({
                ...pile,
                sortMode: normalizeDeckTablePileSortMode(pile.sortMode),
              })),
            },
          }
        : {}),
    };
    if (accountSession.account) {
      setAccountDeckBusy(true);
      void createAccountDeck(imported, accountSession.csrfToken)
        .then((result) => {
          const nextRecords = [...accountDeckRecords, result.deck];
          setAccountDeckRecords(nextRecords);
          applyLoadedDecks(nextRecords.map((record) => record.deck));
          setSelectedLocalDeckId(result.deck.cloudDeckId);
          selectDeckForSide(result.deck.deck);
          setNotice(noticeT("serverDeckImported"));
        })
        .catch(() => setNotice(noticeT("deckImportSaveFailed")))
        .finally(() => setAccountDeckBusy(false));
      clearDeckValidation();
      return;
    }
    setLocalDecks((current) => [
      ...current.filter((deck) => deck.deckId !== imported.deckId),
      imported,
    ]);
    commitDeckLibrary({ deck: imported }, noticeT("deckImported"));
    setSelectedLocalDeckId(imported.deckId);
    selectDeckForSide(imported);
    clearDeckValidation();
  };

  function clearDeckValidation() {
    setDeckValidation(null);
    setValidatedSnapshot(null);
  }

  async function saveAccountDeck(
    deck: EditableDeck,
    successNotice?: string,
  ): Promise<EditableDeck> {
    const current = accountDeckRecords.find(
      (record) => record.cloudDeckId === deck.deckId,
    );
    if (!current) throw new Error(noticeT("personalDeckNotFound"));
    setAccountDeckBusy(true);
    try {
      const result = await updateAccountDeck(
        deck,
        current.deckVersion,
        accountSession.csrfToken,
      );
      const nextRecords = accountDeckRecords.map((record) =>
        record.cloudDeckId === result.deck.cloudDeckId ? result.deck : record,
      );
      setAccountDeckRecords(nextRecords);
      setLocalDecks(nextRecords.map((record) => record.deck));
      setSavedDeckFingerprints((currentFingerprints) => ({
        ...currentFingerprints,
        [result.deck.cloudDeckId]: deckFingerprint(result.deck.deck),
      }));
      if (successNotice) setNotice(successNotice);
      return result.deck.deck;
    } finally {
      setAccountDeckBusy(false);
    }
  }

  function commitDeckLibrary(
    change: { deck: EditableDeck } | { deckId: string },
    successNotice: string,
  ): void {
    deckLibraryWrites.current = deckLibraryWrites.current.then(async () => {
      try {
        const response = await fetch("/api/decks/library", {
          method: "deck" in change ? "PUT" : "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(change),
        });
        if (!response.ok) throw new Error("deck_library_mutation_failed");
        const result = (await response.json()) as {
          storagePath: string;
          deck?: EditableDeck;
          deckId?: string;
        };
        if (deckLibraryAccountIdRef.current) return;
        if ("deck" in change) {
          const saved = result.deck;
          if (saved?.deckId !== change.deck.deckId)
            throw new Error("deck_library_save_response_invalid");
          const submittedFingerprint = deckFingerprint(change.deck);
          setLocalDecks((current) =>
            current.map((deck) =>
              deck.deckId === saved.deckId &&
              deckFingerprint(deck) === submittedFingerprint
                ? saved
                : deck,
            ),
          );
          setSavedDeckFingerprints((current) => ({
            ...current,
            [saved.deckId]: deckFingerprint(saved),
          }));
        } else {
          const { deckId } = change;
          if (result.deckId !== deckId)
            throw new Error("deck_library_delete_response_invalid");
          setLocalDecks((current) =>
            current.filter((deck) => deck.deckId !== deckId),
          );
          setSavedDeckFingerprints((current) => {
            const next = { ...current };
            delete next[deckId];
            return next;
          });
          setSelectedLocalDeckId((current) =>
            current === deckId
              ? (localDecks.find((deck) => deck.deckId !== deckId)?.deckId ??
                null)
              : current,
          );
        }
        setDeckLibraryStoragePath(result.storagePath);
        setNotice(successNotice);
      } catch {
        if (!deckLibraryAccountIdRef.current)
          setNotice(
            noticeT(
              "deck" in change ? "localDeckSaveFailed" : "deckDeleteFailed",
            ),
          );
      }
    });
  }

  function applyLoadedDecks(decks: EditableDeck[]) {
    const firstRunnerDeckId =
      decks.find((deck) => deck.side === "runner")?.deckId ?? "";
    const firstCorpDeckId =
      decks.find((deck) => deck.side === "corp")?.deckId ?? "";
    const hasRunnerDeck = firstRunnerDeckId.length > 0;
    const hasCorpDeck = firstCorpDeckId.length > 0;
    setLocalDecks(decks);
    setSelectedLocalDeckId(decks[0]?.deckId ?? null);
    setSavedDeckFingerprints(
      Object.fromEntries(
        decks.map((deck) => [deck.deckId, deckFingerprint(deck)]),
      ),
    );
    setSelectedRunnerLocalDeckId((current) => current || firstRunnerDeckId);
    setSelectedCorpLocalDeckId((current) => current || firstCorpDeckId);
    setSelectedParticipantBRunnerLocalDeckId(
      (current) => current || firstRunnerDeckId,
    );
    setSelectedParticipantBCorpLocalDeckId(
      (current) => current || firstCorpDeckId,
    );
    if (!hasStoredMatchStartSettingsRef.current) {
      if (hasRunnerDeck) setRunnerDeckSource("local");
      if (hasCorpDeck) setCorpDeckSource("local");
    }
  }

  function selectDeckForSide(deck: EditableDeck) {
    if (deck.side === "runner") {
      setSelectedRunnerLocalDeckId(deck.deckId);
      setRunnerDeckSource("local");
      setSelectedParticipantBRunnerLocalDeckId(deck.deckId);
      setParticipantBRunnerDeckSource("local");
    } else {
      setSelectedCorpLocalDeckId(deck.deckId);
      setCorpDeckSource("local");
      setSelectedParticipantBCorpLocalDeckId(deck.deckId);
      setParticipantBCorpDeckSource("local");
    }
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
      ).join(" ");
      throw new Error(
        deckValidationT("notMatchReady", { name: deck.name, details }),
      );
    }
    if (deck.side === "runner") setRunnerLocalSnapshot(result.snapshot);
    else setCorpLocalSnapshot(result.snapshot);
    return result.snapshot;
  }

  function applyServerMessage(message: ServerMessage) {
    if (message.type === "lobby_update") {
      const next = message.payload;
      const activeSession = sessionRef.current;
      if (
        !activeSession ||
        activeSession.matchId !== next.matchId ||
        activeSession.side !== next.side
      )
        return;
      setLobby(next);
      setPayload(null);
      updateSessionRecovery(activeSession, next);
      return;
    }
    if (message.type === "state_update") {
      const next = message.payload;
      const activeSession = sessionRef.current;
      if (
        !activeSession ||
        activeSession.matchId !== next.matchId ||
        activeSession.side !== next.side
      )
        return;
      setMatchNotice((current) =>
        noticeAfterStateUpdate(current, {
          matchId: next.matchId,
          side: next.side,
          stateVersion: next.playerView.stateVersion,
        }),
      );
      pendingAiAdvanceKeyRef.current = null;
      const activeLobby = lobbyRef.current;
      if (activeLobby) presentMatchStartLogo(activeLobby.matchId);
      if (next.pendingUndo) {
        setPaymentSupportPreselection(null);
        paymentSupportSubmittedKeyRef.current = null;
        setPaymentSupportContinuation(null);
        paymentSupportContinuationSubmittedKeyRef.current = null;
      }
      setPayload((current) => latestSideUpdate(current, next));
      setLobby(null);
      if (next.matchStatus !== "active") {
        updateSessionRecovery(activeSession, next);
        setRecentSession(loadRecentSession());
      }
      return;
    }
    if (message.type === "opponent_status") {
      setPayload((current) =>
        current ? { ...current, opponentStatus: message.payload } : current,
      );
      setLobby((current) =>
        current ? { ...current, opponentStatus: message.payload } : current,
      );
      return;
    }
    if (message.type === "action_receipt") {
      setMatchNotice((current) =>
        noticeAfterActionReceipt(current, message.payload),
      );
      return;
    }
    if (message.type === "error") {
      pendingAiAdvanceKeyRef.current = null;
      setPaymentSupportContinuation(null);
      paymentSupportContinuationSubmittedKeyRef.current = null;
      const localizedError = errorT(userErrorMessageKey(message.payload.code));
      setMatchNotice((current) =>
        noticeAfterServerError(
          current,
          message.payload.code,
          localizedError,
          sessionRef.current &&
            message.payload.currentStateVersion !== undefined
            ? {
                matchId: sessionRef.current.matchId,
                side: sessionRef.current.side,
                stateVersion: message.payload.currentStateVersion,
              }
            : undefined,
        ),
      );
      if (message.payload.code.startsWith("undo_")) {
        setUndoNotice(localizedError);
        setUndoPanelOpen(true);
      }
    }
  }

  const statusText = useMemo(() => {
    if (!session) return gameT("noMatch");
    if (connection === "online") return gameT("connected");
    if (connection === "connecting") return gameT("connecting");
    return gameT("offline");
  }, [connection, gameT, session]);
  const startLobbyBlocksSetup = Boolean(
    session && lobby && matchStartLobbyBlocksSetup(lobby.matchStatus),
  );
  const showingSessionRecovery = Boolean(session && !payload && !lobby);
  const hasRecoveryStartTab = Boolean(showingSessionRecovery || recentSession);
  const activeStartTab =
    recoveryTabSelected && hasRecoveryStartTab ? "resume" : mode;
  const canResumeRecentSession = Boolean(
    recentSession && storedSessionMatches(recentSession),
  );
  const updateAudioEnabled = (enabled: boolean) => {
    if (enabled) primeAudio(audioVolume);
    setAudioEnabled(enabled);
  };
  const handCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardHandScalePercent / 100,
  );
  const zoneCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardZoneScalePercent / 100,
  );
  const boardCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardBoardScalePercent / 100,
  );
  const rigCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    cardRigScalePercent / 100,
  );
  const handCardsStyle = useMemo(
    () =>
      ({
        "--cards-min-width": `${Math.round(CARD_DISPLAY_BASE_MIN_WIDTH * handCardScale)}px`,
      }) as CSSProperties,
    [handCardScale],
  );
  const ownRigCardsStyle = useMemo(
    () =>
      ({
        "--cards-min-width": `${Math.round(CARD_DISPLAY_BASE_MIN_WIDTH * rigCardScale)}px`,
      }) as CSSProperties,
    [rigCardScale],
  );
  const zoneCardsStyle = useMemo(
    () => ({ "--zone-card-scale": String(zoneCardScale) }) as CSSProperties,
    [zoneCardScale],
  );
  const boardLaneStyle = useMemo(
    () => ({ "--lane-card-scale": String(boardCardScale) }) as CSSProperties,
    [boardCardScale],
  );

  if (!session || !payload || !activeView) {
    return (
      <CardScaleSettingsContext.Provider
        value={{
          tooltipPercent: cardTooltipScalePercent,
          handPercent: cardHandScalePercent,
          archivePercent: cardArchiveScalePercent,
          zonePercent: cardZoneScalePercent,
          boardPercent: cardBoardScalePercent,
          rigPercent: cardRigScalePercent,
          specialZonePercent: cardSpecialZoneScalePercent,
        }}
      >
        <CatalogCardPresentationsProvider value={catalogCardPresentationsById}>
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
              <main
                className={`app ${topbarStickyEnabled ? "" : "topbarStickyDisabled"}`}
                data-theme={colorScheme}
              >
                {audioLabEnabled ? (
                  <AudioLab
                    audioEnabled={audioEnabled}
                    audioVolume={audioVolume}
                    onAudioEnabled={updateAudioEnabled}
                    onAudioVolume={setAudioVolume}
                  />
                ) : null}
                <header className="topbar" ref={topbarRef}>
                  <div className="topbarStatusGroup">
                    <AppBrand
                      appName={APP_NAME}
                      iconSrc={APP_ICON_SRC}
                      wordmarkSrc={APP_WORDMARK_SRC}
                    />
                    <div className="topbarMeta">
                      <AppRuntimeStatus statusLabel={APP_STATUS_LABEL} />
                      <ConnectionBadge text={statusText} state={connection} />
                    </div>
                  </div>
                </header>
                <div className="setup v07Entry" data-testid="setup-screen">
                  <nav
                    className="entryTabs"
                    aria-label={navigationT("startAriaLabel")}
                    style={
                      {
                        "--entry-tabs-sticky-top": `${topbarHeightPx}px`,
                      } as CSSProperties
                    }
                  >
                    <button
                      className={`entryTab ${entryTab === "play" ? "active" : ""}`}
                      onClick={() => setEntryTab("play")}
                      type="button"
                      aria-current={entryTab === "play" ? "page" : undefined}
                    >
                      <Play size={16} />
                      {navigationT("play")}
                    </button>
                    <button
                      className={`entryTab ${entryTab === "games" ? "active" : ""}`}
                      onClick={() => setEntryTab("games")}
                      type="button"
                      aria-current={entryTab === "games" ? "page" : undefined}
                    >
                      <Gamepad2 size={16} />
                      {navigationT("games")}
                    </button>
                    <button
                      className={`entryTab ${entryTab === "catalog" ? "active" : ""}`}
                      onClick={() => setEntryTab("catalog")}
                      type="button"
                      aria-current={entryTab === "catalog" ? "page" : undefined}
                    >
                      <ListFilter size={16} />
                      {navigationT("catalog")}
                    </button>
                    <button
                      className={`entryTab ${entryTab === "decks" ? "active" : ""}`}
                      onClick={() => setEntryTab("decks")}
                      type="button"
                      aria-current={entryTab === "decks" ? "page" : undefined}
                    >
                      <Layers3 size={16} />
                      {navigationT("deckEditor")}
                    </button>
                    <button
                      className={`entryTab ${entryTab === "recent" ? "active" : ""}`}
                      onClick={() => setEntryTab("recent")}
                      type="button"
                      aria-current={entryTab === "recent" ? "page" : undefined}
                    >
                      <Award size={16} />
                      {navigationT("recent")}
                    </button>
                    <button
                      className={`entryTab ${entryTab === "options" ? "active" : ""}`}
                      onClick={() => setEntryTab("options")}
                      type="button"
                      aria-current={entryTab === "options" ? "page" : undefined}
                    >
                      <SlidersHorizontal size={16} />
                      {navigationT("options")}
                    </button>
                    <button
                      className={`entryTab ${entryTab === "account" ? "active" : ""}`}
                      onClick={() => setEntryTab("account")}
                      type="button"
                      aria-current={entryTab === "account" ? "page" : undefined}
                    >
                      <User size={16} />
                      {navigationT(
                        accountSession.account ? "profile" : "account",
                      )}
                    </button>
                  </nav>
                  {session && lobby ? (
                    <StartLobbyPanel
                      onRulesFormat={(rulesFormatId) =>
                        sendSocketMessage("set_lobby_rules_format", {
                          rulesFormatId,
                        })
                      }
                      lobby={lobby}
                      joinUrl={session.joinUrl}
                      chatText={lobbyChatText}
                      connection={connection}
                      onReady={setReady}
                      onCancel={cancelCountdown}
                      onCancelMatch={cancelMatchLifecycle}
                      onLeaveMatch={leaveMatchLifecycle}
                      onRecreate={recreateMatch}
                      onDiscardLocal={leaveMatch}
                      onReturnToSetup={returnToSetupFromLobby}
                      onChatText={setLobbyChatText}
                      onSendChat={sendLobbyChat}
                      onCopyJoinLink={copyJoinLink}
                    />
                  ) : null}
                  <div
                    className={`entryContent ${entryTab === "decks" ? "deckEntryContent" : ""}`}
                  >
                    {notice ? (
                      <p className="notice entryNotice">{notice}</p>
                    ) : null}
                    {entryTab === "play" && !startLobbyBlocksSetup ? (
                      <section className="setupPanel">
                        <div
                          className={`tabs ${hasRecoveryStartTab ? "threeTabs" : ""}`}
                        >
                          <button
                            className={`tab ${activeStartTab === "host" ? "active" : ""}`}
                            onClick={() => selectStartTab("host")}
                          >
                            {gameT("createMatch")}
                          </button>
                          <button
                            className={`tab ${activeStartTab === "join" ? "active" : ""}`}
                            onClick={() => selectStartTab("join")}
                          >
                            {gameT("join")}
                          </button>
                          {hasRecoveryStartTab ? (
                            <button
                              className={`tab ${activeStartTab === "resume" ? "active" : ""}`}
                              onClick={() => selectStartTab("resume")}
                            >
                              {showingSessionRecovery
                                ? gameT("reconnect")
                                : gameT("resume")}
                            </button>
                          ) : null}
                        </div>

                        {formatComparison.error ? (
                          <p className="error" role="alert">
                            {deckFormatsT("error")}{" "}
                            <code>{formatComparison.error}</code>
                          </p>
                        ) : null}
                        {activeStartTab === "resume" ? (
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
                            onReconnectFromRecentSession={
                              reconnectFromRecentSession
                            }
                            onDiscardRecentSession={discardRecentSession}
                          />
                        ) : activeStartTab === "host" ? (
                          <>
                            <MatchHostConsole
                              deckSelectionInvalid={deckSelectionInvalid}
                              rulesFormatId={rulesFormatId}
                              onRulesFormat={setRulesFormatId}
                              playMode={playMode}
                              matchFormat={effectiveStartMatchFormat}
                              seriesGamesPlanned={seriesGamesPlanned}
                              matchCardPool={matchCardPool}
                              traceRulesProfile={traceRulesProfile}
                              displayName={displayName}
                              identityKind={
                                accountSession.account ? "account" : "guest"
                              }
                              isHumanVsAi={isHumanVsAi}
                              humanAiSideSelection={humanAiSideSelection}
                              gameMode={gameMode}
                              runnerDifficulty={runnerDifficulty}
                              corpDifficulty={corpDifficulty}
                              aiDeckPolicyUsesPrimaryDeckSlots={
                                aiDeckPolicyUsesPrimaryDeckSlots
                              }
                              runnerSnapshots={runnerDeckSlotSnapshots}
                              corpSnapshots={corpDeckSlotSnapshots}
                              localDecks={matchStartLocalDecks}
                              standardDeckCatalogState={
                                standardDeckCatalogState
                              }
                              standardDeckCatalogBlocksStart={
                                standardDeckCatalogBlocksStart
                              }
                              runnerDeckSource={runnerDeckSource}
                              corpDeckSource={corpDeckSource}
                              selectedRunnerSnapshotId={
                                selectedRunnerSnapshotId
                              }
                              selectedCorpSnapshotId={selectedCorpSnapshotId}
                              selectedRunnerLocalDeckId={
                                selectedRunnerLocalDeckId
                              }
                              selectedCorpLocalDeckId={selectedCorpLocalDeckId}
                              isHumanVsHuman={isHumanVsHuman}
                              testSetupMode={testSetupMode}
                              startSummary={startSummary}
                              hasAiOpponent={hasAiOpponent}
                              humanSideSelection={humanSideSelection}
                              countdownSeconds={countdownSeconds}
                              isPublic={isPublic}
                              playerClockMode={playerClockMode}
                              playerClockMinutes={playerClockMinutes}
                              playerClockGraceSeconds={playerClockGraceSeconds}
                              playerClockDetailControlsDisabled={
                                playerClockDetailControlsDisabled
                              }
                              seed={seed}
                              aiTraceStartMode={aiTraceStartMode}
                              aiDeckPolicy={aiDeckPolicy}
                              participantBRunnerDeckSource={
                                participantBRunnerDeckSource
                              }
                              participantBCorpDeckSource={
                                participantBCorpDeckSource
                              }
                              selectedParticipantBRunnerSnapshotId={
                                selectedParticipantBRunnerSnapshotId
                              }
                              selectedParticipantBCorpSnapshotId={
                                selectedParticipantBCorpSnapshotId
                              }
                              selectedParticipantBRunnerLocalDeckId={
                                selectedParticipantBRunnerLocalDeckId
                              }
                              selectedParticipantBCorpLocalDeckId={
                                selectedParticipantBCorpLocalDeckId
                              }
                              aiSlotDisabled={aiSlotDisabled}
                              visibleDeckMetadataEntries={
                                visibleDeckMetadataEntries
                              }
                              onPlayMode={updatePlayMode}
                              onMatchFormat={setMatchFormat}
                              onSeriesGamesPlanned={setSeriesGamesPlanned}
                              onMatchCardPool={setMatchCardPool}
                              onTraceRulesProfile={setTraceRulesProfile}
                              onDisplayName={updateDisplayName}
                              onHumanAiSideSelection={setHumanAiSideSelection}
                              onRunnerDifficulty={setRunnerDifficulty}
                              onCorpDifficulty={setCorpDifficulty}
                              onRunnerDeckSource={setRunnerDeckSource}
                              onCorpDeckSource={setCorpDeckSource}
                              onSelectedRunnerSnapshotId={
                                setSelectedRunnerSnapshotId
                              }
                              onSelectedCorpSnapshotId={
                                setSelectedCorpSnapshotId
                              }
                              onSelectedRunnerLocalDeckId={
                                setSelectedRunnerLocalDeckId
                              }
                              onSelectedCorpLocalDeckId={
                                setSelectedCorpLocalDeckId
                              }
                              onOpenStandardDeck={openStandardDeckOnTable}
                              onOpenLocalDeck={openLocalDeckOnTable}
                              onReloadStandardDeckCatalog={
                                reloadStandardDeckCatalog
                              }
                              onCreateMatch={createMatch}
                              onHumanSideSelection={setHumanSideSelection}
                              onCountdownSeconds={setCountdownSeconds}
                              onIsPublic={setIsPublic}
                              onPlayerClockMode={setPlayerClockMode}
                              onPlayerClockMinutes={setPlayerClockMinutes}
                              onPlayerClockGraceSeconds={
                                setPlayerClockGraceSeconds
                              }
                              onSeed={setSeed}
                              onAiTraceStartMode={setAiTraceStartMode}
                              onTestSetupMode={setTestSetupMode}
                              onAiDeckPolicy={setAiDeckPolicy}
                              onParticipantBRunnerDeckSource={
                                setParticipantBRunnerDeckSource
                              }
                              onParticipantBCorpDeckSource={
                                setParticipantBCorpDeckSource
                              }
                              onSelectedParticipantBRunnerSnapshotId={
                                setSelectedParticipantBRunnerSnapshotId
                              }
                              onSelectedParticipantBCorpSnapshotId={
                                setSelectedParticipantBCorpSnapshotId
                              }
                              onSelectedParticipantBRunnerLocalDeckId={
                                setSelectedParticipantBRunnerLocalDeckId
                              }
                              onSelectedParticipantBCorpLocalDeckId={
                                setSelectedParticipantBCorpLocalDeckId
                              }
                            />
                            {accountSession.account ? (
                              <div className="accountMatchStartPreferences">
                                <span>
                                  {accountMatchStartPreferencesLoadedFor ===
                                  accountSession.account.accountId
                                    ? gameT("preferencesSaved")
                                    : gameT("preferencesLoading")}
                                </span>
                                <button
                                  className="button subtle"
                                  type="button"
                                  disabled={
                                    accountMatchStartPreferencesResetting ||
                                    accountMatchStartPreferencesLoadedFor !==
                                      accountSession.account.accountId
                                  }
                                  onClick={() =>
                                    void resetSavedAccountMatchStartPreferences()
                                  }
                                >
                                  {gameT("resetPreferences")}
                                </button>
                              </div>
                            ) : null}
                          </>
                        ) : (
                          <MatchJoinConsole
                            rulesFormatId={selectionRulesFormat}
                            joinMatchIdTrimmed={joinMatchIdTrimmed}
                            joinTokenTrimmed={joinTokenTrimmed}
                            joinLinkInput={joinLinkInput}
                            displayName={displayName}
                            identityKind={
                              accountSession.account ? "account" : "guest"
                            }
                            runnerSnapshots={runnerDeckSlotSnapshots}
                            corpSnapshots={corpDeckSlotSnapshots}
                            localDecks={matchStartLocalDecks}
                            participantBRunnerDeckSource={
                              participantBRunnerDeckSource
                            }
                            participantBCorpDeckSource={
                              participantBCorpDeckSource
                            }
                            selectedParticipantBRunnerSnapshotId={
                              selectedParticipantBRunnerSnapshotId
                            }
                            selectedParticipantBCorpSnapshotId={
                              selectedParticipantBCorpSnapshotId
                            }
                            selectedParticipantBRunnerLocalDeckId={
                              selectedParticipantBRunnerLocalDeckId
                            }
                            selectedParticipantBCorpLocalDeckId={
                              selectedParticipantBCorpLocalDeckId
                            }
                            joinMatchId={joinMatchId}
                            joinToken={joinToken}
                            canSubmitJoin={canSubmitJoin}
                            onJoinLinkInput={updateJoinLinkInput}
                            onDisplayName={updateDisplayName}
                            onParticipantBRunnerDeckSource={
                              setParticipantBRunnerDeckSource
                            }
                            onParticipantBCorpDeckSource={
                              setParticipantBCorpDeckSource
                            }
                            onSelectedParticipantBRunnerSnapshotId={
                              setSelectedParticipantBRunnerSnapshotId
                            }
                            onSelectedParticipantBCorpSnapshotId={
                              setSelectedParticipantBCorpSnapshotId
                            }
                            onSelectedParticipantBRunnerLocalDeckId={
                              setSelectedParticipantBRunnerLocalDeckId
                            }
                            onSelectedParticipantBCorpLocalDeckId={
                              setSelectedParticipantBCorpLocalDeckId
                            }
                            onOpenStandardDeck={openStandardDeckOnTable}
                            onOpenLocalDeck={openLocalDeckOnTable}
                            onJoinMatchId={setJoinMatchId}
                            onJoinToken={setJoinToken}
                            onJoinMatch={joinMatch}
                          />
                        )}
                      </section>
                    ) : null}
                    {entryTab === "games" ? (
                      <PublicGamesPanel
                        matches={openLanMatches}
                        loading={openLanLoading}
                        error={openLanError}
                        updatedAt={openLanUpdatedAt}
                        canJoinOpen={!session}
                        rejoinableMatchIds={accountRejoinableMatchIds}
                        rejoiningMatchId={accountRejoiningMatchId}
                        onRefresh={() => void refreshOpenLanMatches()}
                        onJoinOpen={selectOpenLanMatch}
                        onRejoin={rejoinAccountPublicGame}
                      />
                    ) : null}
                    {entryTab === "catalog" ? (
                      <CatalogPanel {...catalogPanelProps} />
                    ) : null}
                    {entryTab === "decks" ? (
                      <DeckEditorPanel
                        mode={deckEditorMode}
                        onModeChange={setDeckEditorMode}
                        localDecks={localDecks}
                        selectedDeck={selectedDeck}
                        selectedDeckDirty={selectedDeckDirty}
                        storagePath={deckLibraryStoragePath}
                        validation={deckValidation}
                        validatedSnapshot={validatedSnapshot}
                        playableCards={playableCatalogCards}
                        cardDetailsById={deckCatalogDetailsById}
                        catalogStatus={deckCatalogStatus}
                        importText={deckImportText}
                        exportText={deckExportText}
                        onCreateEmpty={createEmptyDeck}
                        onSelectDeck={setSelectedLocalDeckId}
                        onUpdateDeck={updateSelectedDeck}
                        onSave={saveSelectedDeck}
                        onUpdateQuantity={updateDeckCardQuantity}
                        onDuplicate={duplicateSelectedDeck}
                        onDelete={deleteSelectedDeck}
                        onValidate={validateSelectedDeck}
                        onUseForMatch={useValidatedDeckForMatch}
                        onExport={exportSelectedDeck}
                        onImportText={setDeckImportText}
                        onImport={importLocalDeck}
                        standardDecks={standardDecks}
                        standardDeckCatalogPhase={
                          standardDeckCatalogState.phase
                        }
                        standardDeckCatalogRefreshing={
                          standardDeckCatalogState.refreshing
                        }
                        standardCopyBusy={accountDeckBusy}
                        standardDeckPreview={standardDeckTablePreview}
                        openLocalDeckOnTableId={localDeckTableEditId}
                        onLocalDeckTableOpened={() =>
                          setLocalDeckTableEditId(null)
                        }
                        onCloseStandardDeckPreview={
                          closeStandardDeckTablePreview
                        }
                        onStandardDeckPreviewCopied={
                          finishStandardDeckTablePreviewCopy
                        }
                        {...(accountSession.account
                          ? { onCopyStandard: copyStandardToAccount }
                          : {})}
                        onReloadStandardDecks={reloadStandardDeckCatalog}
                      />
                    ) : null}
                    {entryTab === "recent" ? (
                      <RecentGamesPanel
                        results={recentGameResults}
                        loading={recentGameResultsLoading}
                        error={recentGameResultsError}
                        updatedAt={recentGameResultsUpdatedAt}
                        accountMode={Boolean(accountSession.account)}
                        onRefresh={refreshRecentGameResults}
                      />
                    ) : null}
                    {entryTab === "options" ? (
                      <OptionsPanel
                        actionCueAutoDismissMs={actionCueAutoDismissMs}
                        actionCueDisplayMode={actionCueDisplayMode}
                        actionCuesEnabled={actionCuesEnabled}
                        automaticEffectCuesEnabled={automaticEffectCuesEnabled}
                        autoCorpMandatoryDrawEnabled={
                          autoCorpMandatoryDrawEnabled
                        }
                        autoDiscardEnabled={autoDiscardEnabled}
                        autoEndTurnEnabled={autoEndTurnEnabled}
                        topbarStickyEnabled={topbarStickyEnabled}
                        cyberspaceBackgroundEnabled={
                          cyberspaceBackgroundEnabled
                        }
                        resourceStripMode={resourceStripMode}
                        actionPanelMode={actionPanelMode}
                        aiDecisionDebugOverlayEnabled={
                          aiDecisionDebugOverlayEnabled
                        }
                        exposedCardHighlightEnabled={
                          exposedCardHighlightEnabled
                        }
                        playableHandHighlightEnabled={
                          playableHandHighlightEnabled
                        }
                        audioEnabled={audioEnabled}
                        audioVolume={audioVolume}
                        cardTooltipHoverDelayMs={cardTooltipHoverDelayMs}
                        cardTooltipMode={cardTooltipMode}
                        cardTooltipLanguage={cardTooltipLanguage}
                        cardTooltipScalePercent={cardTooltipScalePercent}
                        cardHandScalePercent={cardHandScalePercent}
                        cardArchiveScalePercent={cardArchiveScalePercent}
                        cardZoneScalePercent={cardZoneScalePercent}
                        cardBoardScalePercent={cardBoardScalePercent}
                        cardRigScalePercent={cardRigScalePercent}
                        cardSpecialZoneScalePercent={
                          cardSpecialZoneScalePercent
                        }
                        cardDisplayMode={cardDisplayMode}
                        cardLanguage={cardLanguage}
                        cardImageSourcePreference={cardImageSourcePreference}
                        showSetBadges={showSetBadges}
                        chronicleDetailMode={chronicleDetailMode}
                        colorScheme={colorScheme}
                        cuePosition={cuePosition}
                        aiPacingMode={localAiPacingMode}
                        onActionCueAutoDismissMs={setActionCueAutoDismissMs}
                        onActionCueDisplayMode={setActionCueDisplayMode}
                        onActionCuesEnabled={setActionCuesEnabled}
                        onAutomaticEffectCuesEnabled={
                          setAutomaticEffectCuesEnabled
                        }
                        onAutoCorpMandatoryDrawEnabled={
                          setAutoCorpMandatoryDrawEnabled
                        }
                        onAutoDiscardEnabled={setAutoDiscardEnabled}
                        onAutoEndTurnEnabled={setAutoEndTurnEnabled}
                        onTopbarStickyEnabled={setTopbarStickyEnabled}
                        onCyberspaceBackgroundEnabled={
                          setCyberspaceBackgroundEnabled
                        }
                        onResourceStripMode={setResourceStripMode}
                        onActionPanelMode={setActionPanelMode}
                        onAiDecisionDebugOverlayEnabled={
                          setAiDecisionDebugOverlayEnabled
                        }
                        onExposedCardHighlightEnabled={
                          setExposedCardHighlightEnabled
                        }
                        onPlayableHandHighlightEnabled={
                          setPlayableHandHighlightEnabled
                        }
                        onAudioEnabled={updateAudioEnabled}
                        onAudioVolume={setAudioVolume}
                        onCardTooltipHoverDelayMs={setCardTooltipHoverDelayMs}
                        onCardTooltipMode={setCardTooltipMode}
                        onCardTooltipLanguage={setCardTooltipLanguage}
                        onCardTooltipScalePercent={setCardTooltipScalePercent}
                        onCardHandScalePercent={setCardHandScalePercent}
                        onCardArchiveScalePercent={setCardArchiveScalePercent}
                        onCardZoneScalePercent={setCardZoneScalePercent}
                        onCardBoardScalePercent={setCardBoardScalePercent}
                        onCardRigScalePercent={setCardRigScalePercent}
                        onCardSpecialZoneScalePercent={
                          setCardSpecialZoneScalePercent
                        }
                        onCardDisplayMode={setCardDisplayMode}
                        onCardLanguage={setCardLanguage}
                        onCardImageSourcePreference={
                          setCardImageSourcePreference
                        }
                        onShowSetBadges={setShowSetBadges}
                        onChronicleDetailMode={setChronicleDetailMode}
                        onColorScheme={setColorScheme}
                        onCuePosition={setCuePosition}
                        onAiPacingMode={updateLocalAiPacingMode}
                      />
                    ) : null}
                    {entryTab === "account" ? (
                      <AccountPanel accountSession={accountSession} />
                    ) : null}
                  </div>
                </div>
              </main>
            </CardTooltipSettingsContext.Provider>
          </CardImagePreferenceContext.Provider>
        </CatalogCardPresentationsProvider>
      </CardScaleSettingsContext.Provider>
    );
  }

  return (
    <CardScaleSettingsContext.Provider
      value={{
        tooltipPercent: cardTooltipScalePercent,
        handPercent: cardHandScalePercent,
        archivePercent: cardArchiveScalePercent,
        zonePercent: cardZoneScalePercent,
        boardPercent: cardBoardScalePercent,
        rigPercent: cardRigScalePercent,
        specialZonePercent: cardSpecialZoneScalePercent,
      }}
    >
      <CatalogCardPresentationsProvider value={catalogCardPresentationsById}>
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
            <IceCounterRepairSelectionContext.Provider
              value={iceCounterRepairSelection}
            >
              <TurnStartOrderPreferencesContext.Provider
                value={turnStartOrderSettings}
              >
                <main className={activeMatchClassName} data-theme={colorScheme}>
                  <TurnStartOrderStorageError
                    settings={turnStartOrderSettings}
                  />
                  {audioLabEnabled ? (
                    <AudioLab
                      audioEnabled={audioEnabled}
                      audioVolume={audioVolume}
                      onAudioEnabled={updateAudioEnabled}
                      onAudioVolume={setAudioVolume}
                    />
                  ) : null}
                  {matchStartLogoMatchId ? (
                    <div
                      className="matchStartLogoOverlay"
                      role="status"
                      aria-label="Match startet"
                      data-testid="match-start-logo-overlay"
                    >
                      <div className="matchStartLogoLockup">
                        <img
                          className="matchStartLogoIcon"
                          src={APP_ICON_SRC}
                          alt=""
                        />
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
                      topbarRef={topbarRef}
                      appName={APP_NAME}
                      appStatusLabel={APP_STATUS_LABEL}
                      appIconSrc={APP_ICON_SRC}
                      appWordmarkSrc={APP_WORDMARK_SRC}
                      statusText={statusText}
                      connection={connection}
                      workspace={activeMatchWorkspace}
                      activeMatchIsGame={activeMatchIsGame}
                      undoPanelOpen={undoPanelOpen}
                      pendingUndo={payload.pendingUndo}
                      canReconnect={canReconnect}
                      matchDetailsOpen={matchDetailsOpen}
                      canStartNextSeriesGame={canStartNextSeriesGame}
                      seriesTransitioning={seriesTransitioning}
                      canReturnToStart={canReturnToStart}
                      canForfeit={canForfeit}
                      canCancelSimulation={canCancelSimulation}
                      rightRailCollapsed={rightRailCollapsed}
                      chronicleWidth={chronicleWidth}
                      rightRailToggleDisabled={
                        chronicleWidthPreference.disabled
                      }
                      canRequestHumanAiAdvice={canRequestHumanAiDecisionPreview}
                      canOpenDeckGuide={Boolean(activeStandardDeckGuide)}
                      humanAiAdvice={humanAiAdvice}
                      humanAiAdviceError={aiDecisionDebugPreviewError}
                      humanAiAdviceLoading={aiDecisionDebugPreviewLoading}
                      onWorkspace={setActiveMatchWorkspace}
                      onToggleUndoPanel={() =>
                        setUndoPanelOpen((open) => !open)
                      }
                      onReconnect={reconnect}
                      onToggleMatchDetails={() =>
                        setMatchDetailsOpen((open) => !open)
                      }
                      onStartNextSeriesGame={startNextSeriesGame}
                      onLeaveMatch={returnToStartFromGame}
                      onRequestForfeitMatch={requestForfeitMatch}
                      onRequestCancelSimulation={requestCancelSimulation}
                      onToggleRightRail={chronicleWidthPreference.cycle}
                      onRequestHumanAiAdvice={() =>
                        void requestHumanAiDecisionPreview()
                      }
                      onOpenDeckGuide={() => setMatchDeckGuideOpen(true)}
                      onCloseHumanAiAdvice={() => {
                        setAiDecisionDebugPreview(null);
                        setAiDecisionDebugPreviewError("");
                        setAiDecisionDebugPreviewLoading(false);
                      }}
                    />
                    {activeMatchIsGame && activeView ? (
                      <ActiveMatchResourceStrip
                        ref={resourceStripRef}
                        view={activeView}
                        agendaPointsToWin={effectiveAgendaTarget}
                        actionCapacities={actionSlotCapacities}
                        ariaHidden={!resourceStripVisible}
                        observerMode={isAiVsAiMatch}
                      />
                    ) : null}
                  </ActiveMatchChrome>

                  {matchDetailsOpen ? (
                    <div
                      className="matchStrip matchDetailsStrip"
                      id="match-details-strip"
                    >
                      <dl
                        className="matchDetailsFields"
                        aria-label={gameT("activeGameStatus")}
                      >
                        <div>
                          <dt>{gameT("status")}</dt>
                          <dd>{payload.matchStatus}</dd>
                        </div>
                        <div>
                          <dt>{gameT("match")}</dt>
                          <dd>{payload.matchId}</dd>
                        </div>
                        <div>
                          <dt>{gameT("opponent")}</dt>
                          <dd>
                            {opponentDisplayName ??
                              sideLabel(payload.opponentStatus.side)}
                          </dd>
                        </div>
                        {activeView.deckMetadata ? (
                          <div>
                            <dt>{gameT("ownDeck")}</dt>
                            <dd>{activeView.deckMetadata.own.deckName}</dd>
                          </div>
                        ) : null}
                        {activeView.deckMetadata && humanOpponentIsAi ? (
                          <div>
                            <dt>{gameT("aiDeck")}</dt>
                            <dd>{activeView.deckMetadata.opponent.deckName}</dd>
                          </div>
                        ) : null}
                        <div>
                          <dt>{gameT("version")}</dt>
                          <dd>{payload.matchVersion}</dd>
                        </div>
                        <div>
                          <dt>{gameT("state")}</dt>
                          <dd>{activeView.stateVersion}</dd>
                        </div>
                      </dl>
                      {notice ? (
                        <p className="matchStripNotice" role="status">
                          {notice}
                        </p>
                      ) : null}
                    </div>
                  ) : notice ? (
                    <div
                      className="matchNotice"
                      role="status"
                      aria-live="polite"
                    >
                      {notice}
                    </div>
                  ) : null}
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
                      queued={damageImpactQueue.length}
                      onDismiss={() => setCurrentDamageImpact(null)}
                    />
                  ) : null}
                  {activeMatchIsGame &&
                  !matchEnded &&
                  !actionCuePresentationBlocked ? (
                    <OpponentActionOverlay
                      cue={currentActionCue}
                      queued={actionCueQueue.length}
                      position={cuePosition}
                      cardDetailsById={catalogDetailsById}
                      displayMode={cardDisplayMode}
                      cueDisplayMode={actionCueDisplayMode}
                      autoDismissMs={actionCueDurationMs}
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
                              titleCard
                                ? visibleCardFromCatalogDetail(titleCard)
                                : null
                            }
                            displayMode={cardDisplayMode}
                            onFocusCard={focusCard}
                          />
                        );
                      }}
                      onPosition={setCuePosition}
                      onDismiss={() => {
                        if (currentActionCueId)
                          dismissActionCue(currentActionCueId);
                      }}
                      onAdvanceAi={() => {
                        dismissActionCueForAiAdvance();
                        advanceAi(
                          aiAdvanceRequestMode(
                            localAiPacingMode,
                            isAiVsAiMatch,
                          ),
                        );
                      }}
                    />
                  ) : null}
                  {activeMatchIsGame && !matchEnded && activeView?.run ? (
                    <RunTimelineOverlay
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
                        setCorpRunAutoPassKey(
                          enabled ? currentCorpRunAutoPassKey : null,
                        );
                        corpRunAutoPassSubmittedKeyRef.current = null;
                      }}
                    />
                  ) : null}
                  {showFloatingActionPanel && activeView ? (
                    <FloatingActionPanelOverlay
                      position={actionPanelOverlayPosition}
                      onPosition={setActionPanelOverlayPosition}
                      onDock={() => setActionPanelMode("docked")}
                    >
                      <LegalActionsPanel
                        view={activeView}
                        primaryActions={floatingPanelPrimaryActions}
                        contextualActions={floatingPanelContextualActions}
                        selectedContext={selectedPanelContext}
                        hasHiddenContextActions={
                          floatingPanelHasHiddenContextActions
                        }
                        cardContextActive={
                          selectedActionContext?.kind === "card"
                        }
                        hiddenContextHint={hiddenContextHint}
                        actionCapacities={actionSlotCapacities}
                        priorityWindowHoldEnabled={priorityWindowHoldEnabled}
                        {...(aiTurnPresentation?.activeAiSide
                          ? { activeAiSide: aiTurnPresentation.activeAiSide }
                          : {})}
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
                        onPriorityWindowHoldEnabled={
                          setPriorityWindowHoldEnabled
                        }
                        enrichCard={enrichCard}
                        connection={connection}
                        onClearContext={() => setSelectedActionContext(null)}
                      />
                    </FloatingActionPanelOverlay>
                  ) : null}
                  {showAiDecisionDebugOverlay ? (
                    <FloatingAiDecisionDebugOverlay
                      position={aiDecisionDebugOverlayPosition}
                      status={
                        aiDecisionDebugTrace ? "live" : aiDecisionDebugStatus
                      }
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
                    <div
                      className={`main chronicle-${chronicleWidth}${rightRailCollapsed ? " rightRailCollapsed" : ""}`}
                      data-testid="active-game"
                    >
                      <aside
                        className="column panel sidePanel"
                        ref={statusPanelsRef}
                      >
                        <OpponentPanel
                          view={activeView}
                          showResourceStats={resourceStripMode !== "on"}
                          scoreAreaCards={scoreAreaCardsBySide(
                            opponentSide(activeView.side),
                          )}
                          scoreAreaOpen={
                            scoreAreaOverlays[opponentSide(activeView.side)]
                          }
                          agendaPointsToWin={effectiveAgendaTarget}
                          scoreAreaHighlighted={zoneHighlighted(
                            activeCueHighlight,
                            opponentSide(activeView.side),
                            "scoreArea",
                          )}
                          onToggleScoreArea={() =>
                            toggleScoreAreaOverlay(
                              opponentSide(activeView.side),
                            )
                          }
                          {...(payload.opponentStatus.displayName
                            ? {
                                displayName: payload.opponentStatus.displayName,
                              }
                            : {})}
                        />
                        {showAiPacingFallbackControls ? (
                          <AiPacingControls
                            presentation={aiTurnPresentation}
                            mode={localAiPacingMode}
                            connection={connection}
                            observerMode={isAiVsAiMatch}
                            onMode={updateLocalAiPacingMode}
                            onAdvance={() => {
                              if (isAiVsAiMatch)
                                updateLocalAiPacingMode("manual");
                              advanceAi(
                                aiAdvanceRequestMode(
                                  localAiPacingMode,
                                  isAiVsAiMatch,
                                ),
                              );
                            }}
                          />
                        ) : null}
                        {actionPanelMode === "floating" ? (
                          <ActionPanelDockPlaceholder
                            runActive={Boolean(activeView.run)}
                            floatingVisible={showFloatingActionPanel}
                            onDock={() => setActionPanelMode("docked")}
                          />
                        ) : (
                          <LegalActionsPanel
                            view={activeView}
                            primaryActions={legalActionSplit.primaryActions}
                            contextualActions={selectedPanelContextActions}
                            selectedContext={selectedPanelContext}
                            hasHiddenContextActions={
                              legalActionSplit.contextualActions.length > 0 &&
                              selectedActionContext?.kind !== "card"
                            }
                            cardContextActive={
                              selectedActionContext?.kind === "card"
                            }
                            hiddenContextHint={hiddenContextHint}
                            actionCapacities={actionSlotCapacities}
                            priorityWindowHoldEnabled={
                              priorityWindowHoldEnabled
                            }
                            {...(aiTurnPresentation?.activeAiSide
                              ? {
                                  activeAiSide: aiTurnPresentation.activeAiSide,
                                }
                              : {})}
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
                            onFieldCardChoiceClear={
                              clearFieldCardChoiceSelection
                            }
                            onPriorityWindowHoldEnabled={
                              setPriorityWindowHoldEnabled
                            }
                            onFloatPanel={() => setActionPanelMode("floating")}
                            enrichCard={enrichCard}
                            connection={connection}
                            onClearContext={() =>
                              setSelectedActionContext(null)
                            }
                          />
                        )}
                        <PlayerPanel
                          view={activeView}
                          showResourceStats={resourceStripMode !== "on"}
                          title={
                            isAiVsAiMatch
                              ? gameT("aiPlayerTitle", {
                                  side: gameT(`side.${activeView.side}`),
                                })
                              : gameT("youTitle", {
                                  side: gameT(`side.${activeView.side}`),
                                })
                          }
                          scoreAreaCards={scoreAreaCardsBySide(activeView.side)}
                          scoreAreaOpen={scoreAreaOverlays[activeView.side]}
                          agendaPointsToWin={effectiveAgendaTarget}
                          scoreAreaHighlighted={zoneHighlighted(
                            activeCueHighlight,
                            activeView.side,
                            "scoreArea",
                          )}
                          onToggleScoreArea={() =>
                            toggleScoreAreaOverlay(activeView.side)
                          }
                        >
                          {activeView.side === "corp" && !isAiVsAiMatch ? (
                            <ScoredAgendaActions
                              view={activeView}
                              actions={payload.playerView.legalActions}
                              disabled={actionInputDisabled}
                              onAction={submitAction}
                            />
                          ) : null}
                        </PlayerPanel>
                        <SpecialZonesStrip
                          view={activeView}
                          cardDetailsById={catalogDetailsById}
                          displayMode={cardDisplayMode}
                          compact
                          onFocus={focusCard}
                        />
                      </aside>

                      <section
                        className="board boardPanel"
                        data-testid="active-board"
                      >
                        {activeMatchClockAnchor || payload.playerClock ? (
                          <MatchClockCluster
                            anchor={activeMatchClockAnchor}
                            matchId={payload.matchId}
                            matchVersion={payload.matchVersion}
                            side={payload.side}
                            updates={playerClockUpdates}
                            scopeLabel={
                              payload.winner
                                ? gameT("gameEnded")
                                : matchTimerScopeLabel(
                                    activeView,
                                    payload.playerView.legalActions,
                                  )
                            }
                            snapshot={payload.playerClock}
                          />
                        ) : null}
                        {activeView.side === "corp" ? (
                          <section
                            className="opponentRunnerBoardStrip"
                            aria-label={gameT("runnerArea")}
                          >
                            <RunnerOpponentZonesStrip
                              view={activeView}
                              cardDetailsById={catalogDetailsById}
                              displayMode={cardDisplayMode}
                              selectedContext={selectedActionContext}
                              contextualActions={
                                legalActionSplit.contextualActions
                              }
                              actionDisabled={actionInputDisabled}
                              highlightedZone={activeCueHighlight}
                              onFocus={focusCard}
                              onActionContext={selectActionCard}
                              onAction={submitAction}
                            />
                            <RunnerRigStrip
                              view={activeView}
                              cardDetailsById={catalogDetailsById}
                              displayMode={cardDisplayMode}
                              selectedContext={selectedActionContext}
                              contextualActions={
                                legalActionSplit.contextualActions
                              }
                              actionDisabled={actionInputDisabled}
                              highlightedZone={activeCueHighlight}
                              fieldChoiceCardProps={fieldChoiceCardProps}
                              onFocus={focusCard}
                              onActionContext={selectActionCard}
                              onAction={submitAction}
                            />
                          </section>
                        ) : (
                          <RunnerRigStrip
                            view={activeView}
                            cardDetailsById={catalogDetailsById}
                            displayMode={cardDisplayMode}
                            selectedContext={selectedActionContext}
                            contextualActions={
                              legalActionSplit.contextualActions
                            }
                            actionDisabled={actionInputDisabled}
                            fieldChoiceCardProps={fieldChoiceCardProps}
                            onFocus={focusCard}
                            onActionContext={selectActionCard}
                            onAction={submitAction}
                          />
                        )}
                        {payload.winner ? (
                          <div className="runBar">
                            <Sparkles size={18} />
                            <span className="winner">
                              {gameT("winner", {
                                winner: gameT(`winnerSide.${payload.winner}`),
                              })}
                            </span>
                          </div>
                        ) : null}
                        <ActiveServerGrid
                          view={activeView}
                          actionDisabled={actionInputDisabled}
                          playableHandHighlightEnabled={
                            playableHandHighlightEnabled
                          }
                          activeHighlight={activeCueHighlight}
                          activeRunTargetIds={activeRunTargetIds}
                          activeRunIceId={activeRunIceId}
                          viewedApproachIceId={viewedApproachIceId}
                          viewedInstalledExposeCardId={
                            viewedInstalledExposeCardId
                          }
                          {...(exposedBoardIce ? { exposedBoardIce } : {})}
                          exposedCardHighlightIds={
                            new Set(exposedCardHighlightIds)
                          }
                          selectedActionContext={selectedActionContext}
                          selectedDiscardOptionIdSet={
                            selectedDiscardOptionIdSet
                          }
                          boardLaneStyle={boardLaneStyle}
                          handCardsStyle={handCardsStyle}
                          zoneCardsStyle={zoneCardsStyle}
                          cardDisplayMode={cardDisplayMode}
                          boardZoneCollapsedFor={boardZoneCollapsedFor}
                          toggleBoardZoneCollapsed={toggleBoardZoneCollapsed}
                          runActionForServer={runActionForServer}
                          cardActionsFor={cardActionsFor}
                          enrichCard={enrichCard}
                          scoreAreaCardsBySide={scoreAreaCardsBySide}
                          discardOptionForCard={discardOptionForCard}
                          toggleDiscardOption={toggleDiscardOption}
                          fieldChoiceCardProps={fieldChoiceCardProps}
                          onAction={submitAction}
                          onFocus={focusCard}
                          onActionContextSelect={selectActionCard}
                          onSelectActionContext={setSelectedActionContext}
                        />
                        <section className="section panel boardSection zoneBoardSection">
                          <ActiveRunnerZoneBoard
                            view={activeView}
                            actionDisabled={actionInputDisabled}
                            playableHandHighlightEnabled={
                              playableHandHighlightEnabled
                            }
                            activeHighlight={activeCueHighlight}
                            selectedActionContext={selectedActionContext}
                            selectedDiscardOptionIdSet={
                              selectedDiscardOptionIdSet
                            }
                            ownRigGroups={ownRigGroups}
                            ownRigCardsStyle={ownRigCardsStyle}
                            handCardsStyle={handCardsStyle}
                            zoneCardsStyle={zoneCardsStyle}
                            cardDisplayMode={cardDisplayMode}
                            boardZoneCollapsedFor={boardZoneCollapsedFor}
                            toggleBoardZoneCollapsed={toggleBoardZoneCollapsed}
                            cardActionsFor={cardActionsFor}
                            enrichCard={enrichCard}
                            discardOptionForCard={discardOptionForCard}
                            toggleDiscardOption={toggleDiscardOption}
                            fieldChoiceCardProps={fieldChoiceCardProps}
                            paymentSupportPreselection={
                              paymentSupportPreselection
                            }
                            onAction={submitAction}
                            onFocus={focusCard}
                            onActionContextSelect={selectActionCard}
                            onTogglePaymentSupportAbility={
                              togglePaymentSupportAbility
                            }
                          />
                        </section>
                      </section>

                      <aside className="log panel rightRail">
                        {!rightRailCollapsed ? (
                          <>
                            <CardPreviewPanel
                              card={enrichedPreviewCard}
                              displayMode={cardDisplayMode}
                              collapsed={cardPreviewCollapsed}
                              onCollapsed={updateCardPreviewCollapsed}
                              {...(previewHiddenSide
                                ? { hiddenSide: previewHiddenSide }
                                : {})}
                            />
                            <ChroniclePanel
                              events={payload.playerView.publicEvents}
                              turnContextEvents={
                                payload.playerView.publicEvents
                              }
                              side={payload.side}
                              cardDetailsById={catalogDetailsById}
                              cardDetailRequests={catalogDetailRequests}
                              cardPresentationsById={
                                catalogCardPresentationsById
                              }
                              cardPresentationStatus={presentationIndexStatus}
                              displayMode={cardDisplayMode}
                              detailMode={chronicleDetailMode}
                              cardLanguage={cardLanguage}
                              onFocusCard={focusCard}
                            />
                            <section className="section">
                              <button
                                className="button wide"
                                onClick={() =>
                                  setDiagnosticsOpen((current) => !current)
                                }
                              >
                                <PanelRightOpen size={15} />
                                Diagnostics
                              </button>
                            </section>
                            <DiagnosticsDrawer
                              open={diagnosticsOpen}
                              payload={payload}
                              connection={connection}
                            />
                          </>
                        ) : null}
                      </aside>
                    </div>
                  ) : (
                    <ActiveMatchWorkspaceArea
                      workspace={activeMatchWorkspace}
                      catalogPanelProps={catalogPanelProps}
                      deckEditorPanelProps={{
                        mode: deckEditorMode,
                        onModeChange: setDeckEditorMode,
                        localDecks,
                        selectedDeck,
                        selectedDeckDirty,
                        storagePath: deckLibraryStoragePath,
                        validation: deckValidation,
                        validatedSnapshot,
                        playableCards: playableCatalogCards,
                        cardDetailsById: deckCatalogDetailsById,
                        catalogStatus: deckCatalogStatus,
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
                        onUseForMatch: useValidatedDeckForNextMatch,
                        onExport: exportSelectedDeck,
                        onImportText: setDeckImportText,
                        onImport: importLocalDeck,
                        standardDecks,
                        standardDeckCatalogPhase:
                          standardDeckCatalogState.phase,
                        standardDeckCatalogRefreshing:
                          standardDeckCatalogState.refreshing,
                        standardCopyBusy: accountDeckBusy,
                        standardDeckPreview: standardDeckTablePreview,
                        openLocalDeckOnTableId: localDeckTableEditId,
                        onLocalDeckTableOpened: () =>
                          setLocalDeckTableEditId(null),
                        onCloseStandardDeckPreview:
                          closeStandardDeckTablePreview,
                        onStandardDeckPreviewCopied:
                          finishStandardDeckTablePreviewCopy,
                        ...(accountSession.account
                          ? { onCopyStandard: copyStandardToAccount }
                          : {}),
                        onReloadStandardDecks: reloadStandardDeckCatalog,
                      }}
                      publicGamesPanelProps={{
                        matches: openLanMatches,
                        loading: openLanLoading,
                        error: openLanError,
                        updatedAt: openLanUpdatedAt,
                        canJoinOpen: false,
                        rejoinableMatchIds: accountRejoinableMatchIds,
                        rejoiningMatchId: accountRejoiningMatchId,
                        onRefresh: () => void refreshOpenLanMatches(),
                        onJoinOpen: selectOpenLanMatch,
                        onRejoin: rejoinAccountPublicGame,
                      }}
                      recentGamesPanelProps={{
                        results: recentGameResults,
                        loading: recentGameResultsLoading,
                        error: recentGameResultsError,
                        updatedAt: recentGameResultsUpdatedAt,
                        accountMode: Boolean(accountSession.account),
                        onRefresh: refreshRecentGameResults,
                      }}
                      optionsPanelProps={{
                        actionCueAutoDismissMs,
                        actionCueDisplayMode,
                        actionCuesEnabled,
                        automaticEffectCuesEnabled,
                        autoCorpMandatoryDrawEnabled,
                        autoDiscardEnabled,
                        autoEndTurnEnabled,
                        topbarStickyEnabled,
                        cyberspaceBackgroundEnabled,
                        resourceStripMode,
                        actionPanelMode,
                        aiDecisionDebugOverlayEnabled,
                        exposedCardHighlightEnabled,
                        playableHandHighlightEnabled,
                        audioEnabled,
                        audioVolume,
                        cardTooltipHoverDelayMs,
                        cardTooltipMode,
                        cardTooltipLanguage,
                        cardTooltipScalePercent,
                        cardHandScalePercent,
                        cardArchiveScalePercent,
                        cardZoneScalePercent,
                        cardBoardScalePercent,
                        cardRigScalePercent,
                        cardSpecialZoneScalePercent,
                        cardDisplayMode,
                        cardLanguage,
                        cardImageSourcePreference,
                        showSetBadges,
                        chronicleDetailMode,
                        colorScheme,
                        cuePosition,
                        aiPacingMode: localAiPacingMode,
                        session,
                        matchView: activeView,
                        onActionCueAutoDismissMs: setActionCueAutoDismissMs,
                        onActionCueDisplayMode: setActionCueDisplayMode,
                        onActionCuesEnabled: setActionCuesEnabled,
                        onAutomaticEffectCuesEnabled:
                          setAutomaticEffectCuesEnabled,
                        onAutoCorpMandatoryDrawEnabled:
                          setAutoCorpMandatoryDrawEnabled,
                        onAutoDiscardEnabled: setAutoDiscardEnabled,
                        onAutoEndTurnEnabled: setAutoEndTurnEnabled,
                        onTopbarStickyEnabled: setTopbarStickyEnabled,
                        onCyberspaceBackgroundEnabled:
                          setCyberspaceBackgroundEnabled,
                        onResourceStripMode: setResourceStripMode,
                        onActionPanelMode: setActionPanelMode,
                        onAiDecisionDebugOverlayEnabled:
                          setAiDecisionDebugOverlayEnabled,
                        onExposedCardHighlightEnabled:
                          setExposedCardHighlightEnabled,
                        onPlayableHandHighlightEnabled:
                          setPlayableHandHighlightEnabled,
                        onAudioEnabled: updateAudioEnabled,
                        onAudioVolume: setAudioVolume,
                        onCardTooltipHoverDelayMs: setCardTooltipHoverDelayMs,
                        onCardTooltipMode: setCardTooltipMode,
                        onCardTooltipLanguage: setCardTooltipLanguage,
                        onCardTooltipScalePercent: setCardTooltipScalePercent,
                        onCardHandScalePercent: setCardHandScalePercent,
                        onCardArchiveScalePercent: setCardArchiveScalePercent,
                        onCardZoneScalePercent: setCardZoneScalePercent,
                        onCardBoardScalePercent: setCardBoardScalePercent,
                        onCardRigScalePercent: setCardRigScalePercent,
                        onCardSpecialZoneScalePercent:
                          setCardSpecialZoneScalePercent,
                        onCardDisplayMode: setCardDisplayMode,
                        onCardLanguage: setCardLanguage,
                        onCardImageSourcePreference:
                          setCardImageSourcePreference,
                        onShowSetBadges: setShowSetBadges,
                        onChronicleDetailMode: setChronicleDetailMode,
                        onColorScheme: setColorScheme,
                        onCuePosition: setCuePosition,
                        onAiPacingMode: updateLocalAiPacingMode,
                        onCopyReconnectLink: copyReconnectLink,
                        onDiscardLocalSession: discardLocalActiveSession,
                      }}
                    />
                  )}
                  {activeMatchIsGame && showResultModal && resultSummary ? (
                    <GameOverModal
                      result={resultSummary}
                      side={session.side}
                      playerName={
                        isAiVsAiMatch ? gameT("runnerAi") : session.displayName
                      }
                      observerMode={isAiVsAiMatch}
                      onDismiss={() => {
                        if (resultKey) setDismissedResultKey(resultKey);
                      }}
                      onNewMatch={returnToMatchCreation}
                      {...(payload?.isPublic
                        ? {
                            onReplay: () =>
                              router.push(
                                `/replays?matchId=${encodeURIComponent(session.matchId)}`,
                              ),
                          }
                        : {})}
                      nextSeriesPending={seriesTransitioning}
                      retentionProtected={payload?.retentionProtected === true}
                      onRetentionProtection={setRetentionProtection}
                      {...(isAiVsAiMatch
                        ? { opponentName: gameT("corpAi") }
                        : opponentDisplayName
                          ? { opponentName: opponentDisplayName }
                          : {})}
                      {...(canStartNextSeriesGame
                        ? { onNextSeriesGame: startNextSeriesGame }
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
                        dismissSuccessfulRunOutcome(
                          successfulRunOutcome.eventId,
                        )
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
                            accessEventId: accessReveal.eventId,
                            breachId: breach.breachId,
                            fromStateVersion: payload.playerView.stateVersion,
                            nextAccessSubmitted: false,
                          };
                        }
                        return submitted;
                      }}
                      onChoiceOption={submitChoiceOption}
                      onDamageDismiss={() => setCurrentDamageImpact(null)}
                      onDismiss={() =>
                        dismissAccessPresentation(accessReveal.eventId)
                      }
                    />
                  ) : null}
                  {activeMatchIsGame && showExposeReview && exposeReview ? (
                    <ExposeReviewModal
                      review={exposeReview}
                      displayMode={cardDisplayMode}
                      onDismiss={() =>
                        dismissExposeReview(exposeReview.eventId)
                      }
                    />
                  ) : null}
                  {matchDeckGuideOpen && activeStandardDeckGuide ? (
                    <StandardDeckGuideDialog
                      deckName={
                        activeView.deckMetadata?.own.deckName ??
                        activeStandardDeck?.name ??
                        ""
                      }
                      side={activeView.side}
                      guide={activeStandardDeckGuide}
                      onDismiss={() => setMatchDeckGuideOpen(false)}
                    />
                  ) : null}
                  {optionsDialogOpen ? (
                    <OptionsDialog
                      onDismiss={() => setOptionsDialogOpen(false)}
                    >
                      <OptionsPanel
                        actionCueAutoDismissMs={actionCueAutoDismissMs}
                        actionCueDisplayMode={actionCueDisplayMode}
                        actionCuesEnabled={actionCuesEnabled}
                        automaticEffectCuesEnabled={automaticEffectCuesEnabled}
                        autoCorpMandatoryDrawEnabled={
                          autoCorpMandatoryDrawEnabled
                        }
                        autoDiscardEnabled={autoDiscardEnabled}
                        autoEndTurnEnabled={autoEndTurnEnabled}
                        topbarStickyEnabled={topbarStickyEnabled}
                        cyberspaceBackgroundEnabled={
                          cyberspaceBackgroundEnabled
                        }
                        resourceStripMode={resourceStripMode}
                        actionPanelMode={actionPanelMode}
                        aiDecisionDebugOverlayEnabled={
                          aiDecisionDebugOverlayEnabled
                        }
                        exposedCardHighlightEnabled={
                          exposedCardHighlightEnabled
                        }
                        playableHandHighlightEnabled={
                          playableHandHighlightEnabled
                        }
                        audioEnabled={audioEnabled}
                        audioVolume={audioVolume}
                        cardTooltipHoverDelayMs={cardTooltipHoverDelayMs}
                        cardTooltipMode={cardTooltipMode}
                        cardTooltipLanguage={cardTooltipLanguage}
                        cardTooltipScalePercent={cardTooltipScalePercent}
                        cardHandScalePercent={cardHandScalePercent}
                        cardArchiveScalePercent={cardArchiveScalePercent}
                        cardZoneScalePercent={cardZoneScalePercent}
                        cardBoardScalePercent={cardBoardScalePercent}
                        cardRigScalePercent={cardRigScalePercent}
                        cardSpecialZoneScalePercent={
                          cardSpecialZoneScalePercent
                        }
                        cardDisplayMode={cardDisplayMode}
                        cardLanguage={cardLanguage}
                        cardImageSourcePreference={cardImageSourcePreference}
                        showSetBadges={showSetBadges}
                        chronicleDetailMode={chronicleDetailMode}
                        colorScheme={colorScheme}
                        cuePosition={cuePosition}
                        aiPacingMode={localAiPacingMode}
                        modal
                        session={session}
                        matchView={activeView}
                        onActionCueAutoDismissMs={setActionCueAutoDismissMs}
                        onActionCueDisplayMode={setActionCueDisplayMode}
                        onActionCuesEnabled={setActionCuesEnabled}
                        onAutomaticEffectCuesEnabled={
                          setAutomaticEffectCuesEnabled
                        }
                        onAutoCorpMandatoryDrawEnabled={
                          setAutoCorpMandatoryDrawEnabled
                        }
                        onAutoDiscardEnabled={setAutoDiscardEnabled}
                        onAutoEndTurnEnabled={setAutoEndTurnEnabled}
                        onTopbarStickyEnabled={setTopbarStickyEnabled}
                        onCyberspaceBackgroundEnabled={
                          setCyberspaceBackgroundEnabled
                        }
                        onResourceStripMode={setResourceStripMode}
                        onActionPanelMode={setActionPanelMode}
                        onAiDecisionDebugOverlayEnabled={
                          setAiDecisionDebugOverlayEnabled
                        }
                        onExposedCardHighlightEnabled={
                          setExposedCardHighlightEnabled
                        }
                        onPlayableHandHighlightEnabled={
                          setPlayableHandHighlightEnabled
                        }
                        onAudioEnabled={updateAudioEnabled}
                        onAudioVolume={setAudioVolume}
                        onCardTooltipHoverDelayMs={setCardTooltipHoverDelayMs}
                        onCardTooltipMode={setCardTooltipMode}
                        onCardTooltipLanguage={setCardTooltipLanguage}
                        onCardTooltipScalePercent={setCardTooltipScalePercent}
                        onCardHandScalePercent={setCardHandScalePercent}
                        onCardArchiveScalePercent={setCardArchiveScalePercent}
                        onCardZoneScalePercent={setCardZoneScalePercent}
                        onCardBoardScalePercent={setCardBoardScalePercent}
                        onCardRigScalePercent={setCardRigScalePercent}
                        onCardSpecialZoneScalePercent={
                          setCardSpecialZoneScalePercent
                        }
                        onCardDisplayMode={setCardDisplayMode}
                        onCardLanguage={setCardLanguage}
                        onCardImageSourcePreference={
                          setCardImageSourcePreference
                        }
                        onShowSetBadges={setShowSetBadges}
                        onChronicleDetailMode={setChronicleDetailMode}
                        onColorScheme={setColorScheme}
                        onCuePosition={setCuePosition}
                        onAiPacingMode={updateLocalAiPacingMode}
                        onCopyReconnectLink={copyReconnectLink}
                        onDiscardLocalSession={discardLocalActiveSession}
                      />
                    </OptionsDialog>
                  ) : null}
                  {confirmationDialog ? (
                    <ConfirmationDialog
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
            </IceCounterRepairSelectionContext.Provider>
          </CardTooltipSettingsContext.Provider>
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </CardScaleSettingsContext.Provider>
  );
}

function humanAiAdviceSentence(
  preview: AiDecisionPreview,
  t: (key: any, values?: any) => string,
): string {
  const label = preview.actionLabel.trim();
  switch (preview.actionType) {
    case "start_run":
      return label ? t("advice.runTarget", { label }) : t("advice.run");
    case "play_event":
    case "play_operation":
      return label ? t("advice.playLabel", { label }) : t("advice.play");
    case "install_card":
      return label ? t("advice.installLabel", { label }) : t("advice.install");
    case "gain_credit":
      return t("advice.credit");
    case "draw_card":
      return t("advice.draw");
    default:
      return label ? t("advice.chooseLabel", { label }) : t("advice.choose");
  }
}
