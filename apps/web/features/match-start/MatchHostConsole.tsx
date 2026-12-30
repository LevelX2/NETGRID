"use client";
import { type ReplayChoice } from "./ReplaySharingChoice";
import { LobbyControls, type LobbySetup } from "./LobbyControls";
import {
  CORP_AI_VARIANTS,
  corpBotDisplayName,
  isCorpAiVariant,
  isLobbyPin,
  type CorpAiVariant,
} from "@netgrid/shared";

import { FullStorageWarning } from "../match-session/MatchInterruptionNotice";
import type { ApiAccountMatchCapacity } from "@netgrid/shared";
import type { PlayerClockGraceReset, RulesFormatId } from "@netgrid/shared";

import {
  Bot,
  Building2,
  Dices,
  Globe,
  LockKeyhole,
  Layers,
  Package,
  Play,
  UserRound,
  Zap,
} from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";

import {
  canPlayAgainstCorpAi,
  type HumanAiSideSelection,
  type HumanSideSelection,
  type MatchCardPoolSelection,
  type MatchFormatSelection,
  type MatchStartSeriesGames,
  type PlayMode,
} from "../../app/match-start";
import type {
  MatchStartPlayerClockGraceSeconds,
  MatchStartPlayerClockMinutes,
  MatchStartPlayerClockMode,
} from "../../app/match-start-storage";
import type { StandardDeckCatalogState } from "../account/standard-deck-catalog-state";
import {
  DeckSlotSelect,
  type DeckSlotSnapshot,
} from "../decks/DeckSelectionControls";
import { MatchStartAccountIdentity } from "./MatchStartAccountIdentity";
import { MatchStartAdvancedOptions } from "./MatchStartAdvancedOptions";
import { MatchStartChoiceSections } from "./MatchStartChoiceSections";
import { StandardDeckCatalogStatus } from "./StandardDeckCatalogStatus";
import { usesSecondaryDeckSelection } from "./deck-selection-payload";
import { primaryDeckNeedsAi } from "./ai-deck-selection";
import { DeckAdvice } from "./DeckAdvice";
import type { AdviceContext } from "./first-blood-selection";
import type { DeckSlotSelection } from "../decks/deck-slot-selection";
import type { AccountMatchStartDeckSelection } from "../account/account-match-start-preferences-client";
import type { TraceRulesProfile } from "@netgrid/shared";
import type { MatchEntryKind } from "../match-session/match-entry-request";

type AiDeckPolicy =
  | "fixed"
  | "selected"
  | "seeded_random"
  | "same_as_participant_a";
type AiTraceStartMode = "off" | "detailed";
type DeckSlotSource = "snapshot" | "local" | "random_standard";

// Firefox restores dynamic button-disabled state before React hydrates.
// The spread keeps this Firefox-only attribute outside React's button typings.
const FIREFOX_DISABLED_STATE_RESET_PROPS = { autoComplete: "off" } as const;

export function MatchHostConsole({
  entryPending,
  acquisition,
  onAcquisition,
  sealedPanel,
  deckSelectionInvalid,
  decksLoaded,
  savedFingerprints,
  agendaPointsToWin,
  playAccessBlocked,
  aiMatchesFull = false,
  aiVsAiOpen = true,
  storageCapacity,
  rulesFormatId,
  playMode,
  matchFormat,
  seriesGamesPlanned,
  matchCardPool,
  traceRulesProfile,
  displayName,
  identityKind,
  isHumanVsAi,
  humanAiSideSelection,
  gameMode,
  aiDeckPolicyUsesPrimaryDeckSlots,
  runnerSnapshots,
  corpSnapshots,
  localDecks,
  standardDeckCatalogState,
  standardDeckCatalogBlocksStart,
  runnerDeckSource,
  corpDeckSource,
  selectedRunnerSnapshotId,
  selectedCorpSnapshotId,
  selectedRunnerLocalDeckId,
  selectedCorpLocalDeckId,
  isHumanVsHuman,
  testSetupMode,
  hasAiOpponent,
  humanSideSelection,
  countdownSeconds,
  isPublic,
  replayChoice,
  spectatorsAllowed,
  lobbySetup,
  practice = false,
  playerClockMode,
  playerClockMinutes,
  playerClockGraceSeconds,
  playerClockGraceReset,
  preferencesLoading,
  preferencesLoadFailed,
  seed,
  canStartAiTrace,
  corpAiVariant,
  onCorpAiVariant,
  hideAiDeck,
  onHideAiDeck,
  aiTraceStartMode,
  aiDeckPolicy,
  secondaryDeckSlots,
  onAiDeck,
  aiSlotDisabled,
  onPlayMode,
  onMatchFormat,
  onRulesFormat,
  onSeriesGamesPlanned,
  onMatchCardPool,
  onTraceRulesProfile,
  onDisplayName,
  onHumanAiSideSelection,
  onRunnerDeckSource,
  onCorpDeckSource,
  onSelectedRunnerSnapshotId,
  onSelectedCorpSnapshotId,
  onSelectedRunnerLocalDeckId,
  onSelectedCorpLocalDeckId,
  onOpenStandardDeck,
  onOpenLocalDeck,
  onReloadStandardDeckCatalog,
  onCreateMatch,
  onHumanSideSelection,
  onCountdownSeconds,
  onIsPublic,
  onSpectatorsAllowed,
  onPlayerClockMode,
  onPlayerClockMinutes,
  onPlayerClockGraceSeconds,
  onPlayerClockGraceReset,
  onSeed,
  onAiTraceStartMode,
  onTestSetupMode,
  onAiDeckPolicy,
  onParticipantBRunnerDeckSource,
  onParticipantBCorpDeckSource,
  onSelectedParticipantBRunnerSnapshotId,
  onSelectedParticipantBCorpSnapshotId,
  onSelectedParticipantBRunnerLocalDeckId,
  onSelectedParticipantBCorpLocalDeckId,
}: {
  entryPending: MatchEntryKind | null;
  acquisition?: "constructed" | "sealed";
  onAcquisition?(value: "constructed" | "sealed"): void;
  sealedPanel?(configuration: ReactNode): ReactNode;
  deckSelectionInvalid: boolean;
  decksLoaded: boolean;
  playAccessBlocked?: boolean;
  aiMatchesFull?: boolean;
  aiVsAiOpen?: boolean;
  storageCapacity?: ApiAccountMatchCapacity | undefined;
  rulesFormatId: RulesFormatId;
  playMode: PlayMode;
  matchFormat: MatchFormatSelection;
  seriesGamesPlanned: MatchStartSeriesGames;
  matchCardPool: MatchCardPoolSelection;
  traceRulesProfile: TraceRulesProfile;
  displayName: string;
  identityKind: "account" | "guest";
  isHumanVsAi: boolean;
  humanAiSideSelection: HumanAiSideSelection;
  gameMode: string;
  aiDeckPolicyUsesPrimaryDeckSlots: boolean;
  runnerSnapshots: DeckSlotSnapshot[];
  corpSnapshots: DeckSlotSnapshot[];
  localDecks: AdviceContext["localDecks"];
  savedFingerprints: AdviceContext["savedFingerprints"];
  agendaPointsToWin: number;
  standardDeckCatalogState: StandardDeckCatalogState;
  standardDeckCatalogBlocksStart: boolean;
  runnerDeckSource: DeckSlotSource;
  corpDeckSource: DeckSlotSource;
  selectedRunnerSnapshotId: string;
  selectedCorpSnapshotId: string;
  selectedRunnerLocalDeckId: string;
  selectedCorpLocalDeckId: string;
  isHumanVsHuman: boolean;
  testSetupMode: boolean;
  hasAiOpponent: boolean;
  humanSideSelection: HumanSideSelection;
  countdownSeconds: 3 | 5 | 10;
  isPublic: boolean;
  replayChoice: ReplayChoice;
  spectatorsAllowed: boolean;
  lobbySetup: LobbySetup;
  practice?: boolean;
  playerClockMode: MatchStartPlayerClockMode;
  playerClockMinutes: MatchStartPlayerClockMinutes;
  playerClockGraceSeconds: MatchStartPlayerClockGraceSeconds;
  playerClockGraceReset: PlayerClockGraceReset;
  preferencesLoading: boolean;
  preferencesLoadFailed: boolean;
  seed: string;
  canStartAiTrace: boolean;
  corpAiVariant: CorpAiVariant;
  onCorpAiVariant(variant: CorpAiVariant): void;
  hideAiDeck: boolean;
  onHideAiDeck(enabled: boolean): void;
  aiTraceStartMode: AiTraceStartMode;
  aiDeckPolicy: AiDeckPolicy;
  secondaryDeckSlots: Record<"runner" | "corp", DeckSlotSelection>;
  onAiDeck(side: "runner" | "corp", deck: AccountMatchStartDeckSelection): void;
  aiSlotDisabled: boolean;
  onPlayMode(mode: PlayMode): void;
  onRulesFormat(format: RulesFormatId): void;
  onMatchFormat(format: MatchFormatSelection): void;
  onSeriesGamesPlanned(games: MatchStartSeriesGames): void;
  onMatchCardPool(cardPool: MatchCardPoolSelection): void;
  onTraceRulesProfile(profile: TraceRulesProfile): void;
  onDisplayName(value: string): void;
  onHumanAiSideSelection(selection: HumanAiSideSelection): void;
  onRunnerDeckSource(source: DeckSlotSource): void;
  onCorpDeckSource(source: DeckSlotSource): void;
  onSelectedRunnerSnapshotId(snapshotId: string): void;
  onSelectedCorpSnapshotId(snapshotId: string): void;
  onSelectedRunnerLocalDeckId(deckId: string): void;
  onSelectedCorpLocalDeckId(deckId: string): void;
  onOpenStandardDeck(standardDeckId: string): void;
  onOpenLocalDeck(deckId: string): void;
  onReloadStandardDeckCatalog(): void;
  onCreateMatch(): void;
  onHumanSideSelection(selection: HumanSideSelection): void;
  onCountdownSeconds(seconds: 3 | 5 | 10): void;
  onIsPublic(isPublic: boolean): void;
  onSpectatorsAllowed(allowed: boolean): void;
  onPlayerClockMode(mode: MatchStartPlayerClockMode): void;
  onPlayerClockMinutes(minutes: MatchStartPlayerClockMinutes): void;
  onPlayerClockGraceSeconds(seconds: MatchStartPlayerClockGraceSeconds): void;
  onPlayerClockGraceReset(reset: PlayerClockGraceReset): void;
  onSeed(seed: string): void;
  onAiTraceStartMode(mode: AiTraceStartMode): void;
  onTestSetupMode(enabled: boolean): void;
  onAiDeckPolicy(policy: AiDeckPolicy): void;
  onParticipantBRunnerDeckSource(source: DeckSlotSource): void;
  onParticipantBCorpDeckSource(source: DeckSlotSource): void;
  onSelectedParticipantBRunnerSnapshotId(snapshotId: string): void;
  onSelectedParticipantBCorpSnapshotId(snapshotId: string): void;
  onSelectedParticipantBRunnerLocalDeckId(deckId: string): void;
  onSelectedParticipantBCorpLocalDeckId(deckId: string): void;
}) {
  const t = useTranslations("MatchStart.host");
  const visibilityT = useTranslations("MatchStart.visibility");
  const accessT = useTranslations("MatchStart.access");
  const advancedRef = useRef<HTMLDetailsElement>(null);
  const accessRef = useRef<HTMLButtonElement>(null);
  const access = isHumanVsHuman
    ? lobbySetup.options.access
    : isPublic
      ? "public"
      : "private";
  const listed = access !== "private";
  const VisibilityIcon = access === "public" ? Globe : LockKeyhole;
  function editVisibility() {
    if (isHumanVsHuman && !listed) {
      accessRef.current?.focus();
      accessRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    const details = advancedRef.current!;
    details.open = true;
    details.querySelector("summary")?.focus();
    details.scrollIntoView({ block: "center" });
  }
  const sealedT = useTranslations("Sealed");
  const sealed = acquisition === "sealed" && !practice;
  const advanced = useTranslations("MatchStart.advanced");
  const separate = usesSecondaryDeckSelection({
    playMode,
    matchFormat,
    aiDeckPolicy,
    testSetupMode,
  });
  const needsAi = (side: "runner" | "corp") =>
    primaryDeckNeedsAi(
      playMode,
      matchFormat,
      aiDeckPolicy,
      humanAiSideSelection,
      side,
    );
  const isAiVsAiSeries =
    gameMode === "ai_vs_ai" && matchFormat === "two_game_side_swap";
  const isObserver = !sealed && gameMode === "ai_vs_ai";
  const profileLabel = isObserver ? t("observerProfile") : t("playerProfile");
  const setupNote =
    playMode === "human_vs_human"
      ? testSetupMode
        ? t("summary.testSetup")
        : null
      : playMode === "human_vs_ai"
        ? t(
            `summary.aiPolicy.${aiDeckPolicy === "selected" ? "same_as_participant_a" : aiDeckPolicy}`,
          )
        : t(`summary.simulationPolicy.${aiDeckPolicy}`);
  // Sealed routes this existing side/rules configuration into the New Game
  // path. It must not stay visibly above invitation or resume actions.
  const configuration = (
    <MatchStartChoiceSections
      sealed={sealed}
      practice={practice}
      aiVsAiOpen={aiVsAiOpen}
      rulesFormatId={rulesFormatId}
      onRulesFormat={onRulesFormat}
      playMode={playMode}
      matchFormat={matchFormat}
      seriesGamesPlanned={seriesGamesPlanned}
      matchCardPool={matchCardPool}
      onPlayMode={onPlayMode}
      onMatchFormat={onMatchFormat}
      onSeriesGamesPlanned={onSeriesGamesPlanned}
      onMatchCardPool={onMatchCardPool}
    >
      {sealed || isHumanVsHuman || isHumanVsAi ? (
        <SideSelectionField
          label={!sealed && isHumanVsHuman ? t("startingSide") : t("yourSide")}
          value={
            !sealed && isHumanVsHuman
              ? humanSideSelection
              : humanAiSideSelection
          }
          onChange={(selection) => {
            if (!sealed && isHumanVsHuman) onHumanSideSelection(selection);
            else onHumanAiSideSelection(selection);
          }}
        />
      ) : null}
    </MatchStartChoiceSections>
  );
  return (
    <div
      className="matchStartConsole"
      aria-busy={preferencesLoadFailed ? undefined : preferencesLoading}
    >
      <div className="matchStartProfileRow">
        {identityKind === "account" ? (
          <MatchStartAccountIdentity
            displayName={displayName}
            profileLabel={profileLabel}
            accountLabel={t("account")}
          />
        ) : (
          <section
            className="matchStartIdentity guest"
            aria-label={profileLabel}
          >
            <div className="matchStartIdentityIcon" aria-hidden="true">
              <UserRound size={22} />
            </div>
            <label>
              <span className="matchStartIdentityLabel">
                <span>{isObserver ? t("observerName") : t("guestName")}</span>
                <span className="playerIdentityBadge guest">{t("guest")}</span>
              </span>
              <input
                value={displayName}
                onChange={(event) => onDisplayName(event.target.value)}
                aria-label={t("name")}
                autoComplete="nickname"
                maxLength={80}
              />
              <small>
                {isObserver ? t("observerNameHelp") : t("guestNameHelp")}
              </small>
            </label>
          </section>
        )}
        {!practice && onAcquisition ? (
          <div
            className="matchStartChoices matchDeckMode"
            data-testid="acquisition-mode"
            role="group"
            aria-label={sealedT("acquisition")}
          >
            <button
              type="button"
              className="matchStartChoice"
              data-testid="acquisition-constructed"
              aria-pressed={!sealed}
              onClick={() => onAcquisition("constructed")}
            >
              <Layers size={16} aria-hidden="true" />
              {sealedT("constructed")}
            </button>
            <button
              type="button"
              className="matchStartChoice"
              data-testid="acquisition-sealed"
              aria-pressed={sealed}
              onClick={() => onAcquisition("sealed")}
            >
              <Package size={16} aria-hidden="true" />
              {sealedT("sealed")}
            </button>
          </div>
        ) : null}
      </div>
      {sealed ? (
        sealedPanel?.(configuration)
      ) : (
        <>
          {configuration}
          {isHumanVsHuman && <LobbyControls {...lobbySetup} accessRef={accessRef} />}
          {gameMode !== "ai_vs_ai" || aiDeckPolicyUsesPrimaryDeckSlots ? (
            <div className="deckSlotGrid matchStartDecks">
              <StandardDeckCatalogStatus
                state={standardDeckCatalogState}
                onRetry={onReloadStandardDeckCatalog}
              />
              <DeckSlotSelect
                rulesFormatId={rulesFormatId}
                requireAiSupported={needsAi("runner")}
                loaded={decksLoaded}
                label={
                  gameMode === "ai_vs_ai"
                    ? t("aiRunnerDeck", {
                        ai: isAiVsAiSeries ? t("aiA") : t("runnerAi"),
                      })
                    : isHumanVsAi && matchFormat === "rules_match"
                      ? t("matchRunnerDeck")
                      : t("yourRunnerDeck")
                }
                side="runner"
                snapshots={runnerSnapshots}
                localDecks={localDecks.filter((deck) => deck.side === "runner")}
                source={runnerDeckSource}
                selectedSnapshotId={selectedRunnerSnapshotId}
                selectedLocalDeckId={selectedRunnerLocalDeckId}
                onSource={onRunnerDeckSource}
                onSnapshot={onSelectedRunnerSnapshotId}
                onLocalDeck={onSelectedRunnerLocalDeckId}
                onOpenStandardDeck={onOpenStandardDeck}
                onOpenLocalDeck={onOpenLocalDeck}
              />
              <DeckSlotSelect
                rulesFormatId={rulesFormatId}
                requireAiSupported={needsAi("corp")}
                loaded={decksLoaded}
                label={
                  gameMode === "ai_vs_ai"
                    ? t("aiCorpDeck", {
                        ai: isAiVsAiSeries ? t("aiA") : t("corpAi"),
                      })
                    : isHumanVsAi && matchFormat === "rules_match"
                      ? t("matchCorpDeck")
                      : t("yourCorpDeck")
                }
                side="corp"
                snapshots={corpSnapshots}
                localDecks={localDecks.filter((deck) => deck.side === "corp")}
                source={corpDeckSource}
                selectedSnapshotId={selectedCorpSnapshotId}
                selectedLocalDeckId={selectedCorpLocalDeckId}
                onSource={onCorpDeckSource}
                onSnapshot={onSelectedCorpSnapshotId}
                onLocalDeck={onSelectedCorpLocalDeckId}
                onOpenStandardDeck={onOpenStandardDeck}
                onOpenLocalDeck={onOpenLocalDeck}
              />
              {isHumanVsHuman && !testSetupMode ? (
                <p className="deckHandshakeHint">{t("participantBDeckHelp")}</p>
              ) : null}
            </div>
          ) : null}
          {isHumanVsAi && separate ? (
            <div
              className="deckSlotGrid matchStartDecks"
              data-testid="ai-deck-pair"
            >
              {(["runner", "corp"] as const).map((side) => {
                const snapshots =
                  side === "runner" ? runnerSnapshots : corpSnapshots;
                return (
                  <DeckSlotSelect
                    key={side}
                    side={side}
                    label={advanced(
                      side === "runner" ? "aiRunnerDeck" : "aiCorpDeck",
                    )}
                    rulesFormatId={rulesFormatId}
                    requireAiSupported
                    loaded={decksLoaded}
                    snapshots={snapshots}
                    localDecks={localDecks.filter((deck) => deck.side === side)}
                    {...secondaryDeckSlots[side]}
                    onSource={(source) => {
                      if (source === "random_standard")
                        onAiDeck(side, { kind: source });
                    }}
                    onSnapshot={(id) => {
                      const standardDeckId = snapshots.find(
                        (entry) => entry.deckSnapshotId === id,
                      )?.sourceDeckId;
                      if (!standardDeckId)
                        throw new Error("match_start_standard_deck_id_missing");
                      onAiDeck(side, { kind: "standard", standardDeckId });
                    }}
                    onLocalDeck={(cloudDeckId) =>
                      onAiDeck(side, { kind: "account", cloudDeckId })
                    }
                    onOpenStandardDeck={onOpenStandardDeck}
                    onOpenLocalDeck={onOpenLocalDeck}
                  />
                );
              })}
            </div>
          ) : setupNote ? (
            <p className="matchStartNote">
              {setupNote}
              {isAiVsAiSeries && <> · {t("aiSeriesSeats")}</>}
            </p>
          ) : null}
          {decksLoaded && !standardDeckCatalogBlocksStart && hasAiOpponent && (
            <DeckAdvice
              playMode={playMode}
              matchFormat={matchFormat}
              aiDeckPolicy={aiDeckPolicy}
              humanSide={humanAiSideSelection}
              corpAiVariant={corpAiVariant}
              rules={{
                format: rulesFormatId,
                pool: matchCardPool,
                traceRules: traceRulesProfile,
                agendaPointsToWin,
              }}
              primary={{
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
              }}
              secondary={secondaryDeckSlots}
              snapshots={{ runner: runnerSnapshots, corp: corpSnapshots }}
              localDecks={localDecks}
              savedFingerprints={savedFingerprints}
            />
          )}
          {aiMatchesFull && !isHumanVsHuman && (
            <p className="matchStartNote" role="status">
              {t("aiMatchesFull")}
            </p>
          )}
          {(isHumanVsHuman || storageCapacity?.storedEncounters) &&
            identityKind === "account" &&
            !practice && (
              <FullStorageWarning
                capacity={storageCapacity}
                technicalHuman={isHumanVsHuman}
              />
            )}
          {!practice && (
            <div className="matchVisibility" data-testid="match-visibility">
              <VisibilityIcon size={16} aria-hidden="true" />
              <span aria-live="polite">
                <strong>{accessT(access)}</strong>
                {" · "}
                {listed && spectatorsAllowed
                  ? visibilityT("spectators")
                  : accessT("noSpectators")}
                {" · "}
                {listed ? (
                  <>
                    {visibilityT(isHumanVsHuman ? "yourReplay" : "replay")}
                    {" "}
                    {visibilityT(replayChoice.value)}
                  </>
                ) : visibilityT("noReplay")}
              </span>
              <button
                type="button"
                onClick={editVisibility}
                aria-label={visibilityT("editLabel")}
              >
                {visibilityT("edit")}
              </button>
            </div>
          )}
          <button
            className="button primary wide"
            onClick={onCreateMatch}
            data-testid="create-match"
            {...FIREFOX_DISABLED_STATE_RESET_PROPS}
            aria-busy={entryPending === "create"}
            disabled={
              playAccessBlocked === true ||
              (aiMatchesFull && !isHumanVsHuman) ||
              entryPending !== null ||
              (isHumanVsHuman &&
                lobbySetup.options.access === "pin" &&
                !isLobbyPin(lobbySetup.pin)) ||
              preferencesLoading ||
              preferencesLoadFailed ||
              standardDeckCatalogBlocksStart ||
              deckSelectionInvalid
            }
            title={
              standardDeckCatalogBlocksStart
                ? t("catalogBlocksStart")
                : deckSelectionInvalid
                  ? t("deckSelectionInvalid")
                  : undefined
            }
          >
            {gameMode === "ai_vs_ai" ? (
              <Bot size={16} />
            ) : (
              <Play size={17} fill="currentColor" aria-hidden="true" />
            )}
            {entryPending === "create"
              ? t("creating")
              : gameMode === "ai_vs_ai"
                ? t("watchSimulation")
                : isHumanVsHuman
                  ? t("createLobby")
                  : t("createMatch")}
          </button>
          <MatchStartAdvancedOptions
            detailsRef={advancedRef}
            practice={practice}
            rulesFormatId={rulesFormatId}
            showAiDeckPair={isHumanVsAi && separate}
            useSecondaryDeckSlots={!isHumanVsAi && separate}
            isHumanVsHuman={isHumanVsHuman}
            isAiVsAi={gameMode === "ai_vs_ai"}
            isAiVsAiSeries={isAiVsAiSeries}
            hasAiOpponent={hasAiOpponent}
            hideAiDeck={hideAiDeck}
            onHideAiDeck={onHideAiDeck}
            corpAiChoice={
              canPlayAgainstCorpAi(
                playMode,
                humanAiSideSelection,
                matchFormat,
              ) && (
                <CorpAiChoice
                  value={corpAiVariant}
                  onChange={onCorpAiVariant}
                />
              )
            }
            matchCardPool={matchCardPool}
            traceRulesProfile={traceRulesProfile}
            countdownSeconds={countdownSeconds}
            isPublic={listed}
            replayChoice={replayChoice}
            spectatorsAllowed={spectatorsAllowed}
            playerClockMode={playerClockMode}
            playerClockMinutes={playerClockMinutes}
            playerClockGraceSeconds={playerClockGraceSeconds}
            playerClockGraceReset={playerClockGraceReset}
            seed={seed}
            canStartAiTrace={canStartAiTrace}
            aiTraceStartMode={aiTraceStartMode}
            testSetupMode={testSetupMode}
            aiDeckPolicy={aiDeckPolicy}
            runnerSnapshots={runnerSnapshots}
            corpSnapshots={corpSnapshots}
            localDecks={localDecks}
            decksLoaded={decksLoaded}
            participantBRunnerDeckSource={secondaryDeckSlots.runner.source}
            participantBCorpDeckSource={secondaryDeckSlots.corp.source}
            selectedParticipantBRunnerSnapshotId={
              secondaryDeckSlots.runner.selectedSnapshotId
            }
            selectedParticipantBCorpSnapshotId={
              secondaryDeckSlots.corp.selectedSnapshotId
            }
            selectedParticipantBRunnerLocalDeckId={
              secondaryDeckSlots.runner.selectedLocalDeckId
            }
            selectedParticipantBCorpLocalDeckId={
              secondaryDeckSlots.corp.selectedLocalDeckId
            }
            aiSlotDisabled={aiSlotDisabled}
            onCountdownSeconds={onCountdownSeconds}
            onIsPublic={onIsPublic}
            onSpectatorsAllowed={onSpectatorsAllowed}
            onTraceRulesProfile={onTraceRulesProfile}
            onPlayerClockMode={onPlayerClockMode}
            onPlayerClockMinutes={onPlayerClockMinutes}
            onPlayerClockGraceSeconds={onPlayerClockGraceSeconds}
            onPlayerClockGraceReset={onPlayerClockGraceReset}
            onSeed={onSeed}
            onAiTraceStartMode={onAiTraceStartMode}
            onTestSetupMode={onTestSetupMode}
            onAiDeckPolicy={onAiDeckPolicy}
            onParticipantBRunnerDeckSource={onParticipantBRunnerDeckSource}
            onParticipantBCorpDeckSource={onParticipantBCorpDeckSource}
            onSelectedParticipantBRunnerSnapshotId={
              onSelectedParticipantBRunnerSnapshotId
            }
            onSelectedParticipantBCorpSnapshotId={
              onSelectedParticipantBCorpSnapshotId
            }
            onSelectedParticipantBRunnerLocalDeckId={
              onSelectedParticipantBRunnerLocalDeckId
            }
            onSelectedParticipantBCorpLocalDeckId={
              onSelectedParticipantBCorpLocalDeckId
            }
            onOpenStandardDeck={onOpenStandardDeck}
            onOpenLocalDeck={onOpenLocalDeck}
          />
        </>
      )}
    </div>
  );
}

export function CorpAiChoice({
  value,
  onChange,
}: {
  value: CorpAiVariant;
  onChange(variant: CorpAiVariant): void;
}) {
  const t = useTranslations("MatchStart.host");
  return (
    <label>
      {t("corpAiPlanner")}
      <select
        aria-label={t("corpAiPlanner")}
        data-testid="corp-ai-variant"
        value={value}
        onChange={(event) => {
          const variant = event.currentTarget.value;
          if (isCorpAiVariant(variant)) onChange(variant);
        }}
      >
        {(Object.keys(CORP_AI_VARIANTS) as CorpAiVariant[]).map((id) => (
          <option key={id} value={id}>
            {corpBotDisplayName(id)}
            {id === "maestro" ? ` · ${t("experimental")}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function SideSelectionField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: HumanSideSelection;
  onChange(selection: HumanSideSelection): void;
}) {
  const t = useTranslations("MatchStart.host");
  const Icon = value === "runner" ? Zap : value === "corp" ? Building2 : Dices;
  return (
    <label className={`sideSelectionField side-${value}`}>
      <span>{label}</span>
      <span className="sideSelectionControl">
        <span className="sideSelectionIcon" aria-hidden="true">
          <Icon size={19} />
        </span>
        <select
          value={value}
          onChange={(event) =>
            onChange(event.target.value as HumanSideSelection)
          }
          aria-label={label}
        >
          <option value="random">{t("randomSide")}</option>
          <option value="runner">Runner</option>
          <option value="corp">{t("corp")}</option>
        </select>
      </span>
    </label>
  );
}
