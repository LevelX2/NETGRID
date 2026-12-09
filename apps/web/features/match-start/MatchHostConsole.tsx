"use client";
import type { RulesFormatId } from "@netgrid/shared";

import {
  BadgeCheck,
  Bot,
  Building2,
  Dices,
  UserPlus,
  UserRound,
  Zap,
} from "lucide-react";
import { useTranslations } from "use-intl/react";

import {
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
import { MatchStartAdvancedOptions } from "./MatchStartAdvancedOptions";
import { MatchStartChoiceSections } from "./MatchStartChoiceSections";
import { StandardDeckCatalogStatus } from "./StandardDeckCatalogStatus";
import { usesSecondaryDeckSelection } from "./deck-selection-payload";
import type { TraceRulesProfile } from "@netgrid/shared";

type AiDifficulty = "easy" | "normal" | "hard";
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

type MatchStartLocalDeck = {
  deckId: string;
  name: string;
  formatReports?: import("@netgrid/decks").DeckFormatReport[];
  side: "runner" | "corp";
};

export function MatchHostConsole({
  deckSelectionInvalid,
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
  runnerDifficulty,
  corpDifficulty,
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
  playerClockMode,
  playerClockMinutes,
  playerClockGraceSeconds,
  playerClockDetailControlsDisabled,
  seed,
  aiTraceStartMode,
  aiDeckPolicy,
  participantBRunnerDeckSource,
  participantBCorpDeckSource,
  selectedParticipantBRunnerSnapshotId,
  selectedParticipantBCorpSnapshotId,
  selectedParticipantBRunnerLocalDeckId,
  selectedParticipantBCorpLocalDeckId,
  aiSlotDisabled,
  onPlayMode,
  onMatchFormat,
  onRulesFormat,
  onSeriesGamesPlanned,
  onMatchCardPool,
  onTraceRulesProfile,
  onDisplayName,
  onHumanAiSideSelection,
  onRunnerDifficulty,
  onCorpDifficulty,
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
  onPlayerClockMode,
  onPlayerClockMinutes,
  onPlayerClockGraceSeconds,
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
  deckSelectionInvalid: boolean;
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
  runnerDifficulty: AiDifficulty;
  corpDifficulty: AiDifficulty;
  aiDeckPolicyUsesPrimaryDeckSlots: boolean;
  runnerSnapshots: DeckSlotSnapshot[];
  corpSnapshots: DeckSlotSnapshot[];
  localDecks: MatchStartLocalDeck[];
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
  playerClockMode: MatchStartPlayerClockMode;
  playerClockMinutes: MatchStartPlayerClockMinutes;
  playerClockGraceSeconds: MatchStartPlayerClockGraceSeconds;
  playerClockDetailControlsDisabled: boolean;
  seed: string;
  aiTraceStartMode: AiTraceStartMode;
  aiDeckPolicy: AiDeckPolicy;
  participantBRunnerDeckSource: DeckSlotSource;
  participantBCorpDeckSource: DeckSlotSource;
  selectedParticipantBRunnerSnapshotId: string;
  selectedParticipantBCorpSnapshotId: string;
  selectedParticipantBRunnerLocalDeckId: string;
  selectedParticipantBCorpLocalDeckId: string;
  aiSlotDisabled: boolean;
  onPlayMode(mode: PlayMode): void;
  onRulesFormat(format: RulesFormatId): void;
  onMatchFormat(format: MatchFormatSelection): void;
  onSeriesGamesPlanned(games: MatchStartSeriesGames): void;
  onMatchCardPool(cardPool: MatchCardPoolSelection): void;
  onTraceRulesProfile(profile: TraceRulesProfile): void;
  onDisplayName(value: string): void;
  onHumanAiSideSelection(selection: HumanAiSideSelection): void;
  onRunnerDifficulty(difficulty: AiDifficulty): void;
  onCorpDifficulty(difficulty: AiDifficulty): void;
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
  onPlayerClockMode(mode: MatchStartPlayerClockMode): void;
  onPlayerClockMinutes(minutes: MatchStartPlayerClockMinutes): void;
  onPlayerClockGraceSeconds(seconds: MatchStartPlayerClockGraceSeconds): void;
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
  const isAiVsAiSeries =
    gameMode === "ai_vs_ai" && matchFormat === "two_game_side_swap";
  const setupNote =
    playMode === "human_vs_human"
      ? testSetupMode
        ? t("summary.testSetup")
        : null
      : playMode === "human_vs_ai"
        ? t(`summary.aiPolicy.${aiDeckPolicy}`)
        : t(`summary.simulationPolicy.${aiDeckPolicy}`);
  return (
    <div className="matchStartConsole">
      <section
        className={`matchStartIdentity ${identityKind}`}
        aria-label={
          gameMode === "ai_vs_ai" ? t("observerProfile") : t("playerProfile")
        }
      >
        <div className="matchStartIdentityIcon" aria-hidden="true">
          {identityKind === "account" ? (
            <BadgeCheck size={22} />
          ) : (
            <UserRound size={22} />
          )}
        </div>
        <label>
          <span className="matchStartIdentityLabel">
            <span>
              {identityKind === "account"
                ? t("accountDisplayName")
                : gameMode === "ai_vs_ai"
                  ? t("observerName")
                  : t("guestName")}
            </span>
            <span className={`playerIdentityBadge ${identityKind}`}>
              {identityKind === "account" ? t("account") : t("guest")}
            </span>
          </span>
          <input
            value={displayName}
            onChange={(event) => onDisplayName(event.target.value)}
            aria-label={t("name")}
            readOnly={identityKind === "account"}
            autoComplete="nickname"
            maxLength={80}
          />
          <small>
            {identityKind === "account"
              ? t("accountNameHelp")
              : gameMode === "ai_vs_ai"
                ? t("observerNameHelp")
                : t("guestNameHelp")}
          </small>
        </label>
      </section>
      <MatchStartChoiceSections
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
        {isHumanVsHuman || isHumanVsAi ? (
          <SideSelectionField
            label={isHumanVsHuman ? t("startingSide") : t("yourSide")}
            value={isHumanVsHuman ? humanSideSelection : humanAiSideSelection}
            onChange={(selection) => {
              if (isHumanVsHuman) onHumanSideSelection(selection);
              else onHumanAiSideSelection(selection);
            }}
          />
        ) : null}
        {gameMode === "ai_vs_ai" ? (
          <label>
            {isAiVsAiSeries ? t("aiAStartsRunner") : t("runnerAi")}
            <select
              value={runnerDifficulty}
              onChange={(event) =>
                onRunnerDifficulty(event.target.value as AiDifficulty)
              }
            >
              <option value="easy">Easy</option>
              <option value="normal">Normal</option>
              <option value="hard">Hard</option>
            </select>
          </label>
        ) : null}
        {gameMode === "ai_vs_ai" ? (
          <label>
            {isAiVsAiSeries ? t("aiBStartsCorp") : t("corpAi")}
            <select
              value={corpDifficulty}
              onChange={(event) =>
                onCorpDifficulty(event.target.value as AiDifficulty)
              }
            >
              <option value="easy">Easy</option>
              <option value="normal">Normal</option>
              <option value="hard">Hard</option>
            </select>
          </label>
        ) : null}
      </MatchStartChoiceSections>
      {gameMode !== "ai_vs_ai" || aiDeckPolicyUsesPrimaryDeckSlots ? (
        <div className="deckSlotGrid matchStartDecks">
          <StandardDeckCatalogStatus
            state={standardDeckCatalogState}
            onRetry={onReloadStandardDeckCatalog}
          />
          <DeckSlotSelect
            rulesFormatId={rulesFormatId}
            requireAiSupported={
              gameMode === "ai_vs_ai" ||
              (isHumanVsAi &&
                matchFormat === "rules_match" &&
                humanAiSideSelection !== "runner")
            }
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
            requireAiSupported={
              gameMode === "ai_vs_ai" ||
              (isHumanVsAi &&
                matchFormat === "rules_match" &&
                humanAiSideSelection !== "corp")
            }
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
      {setupNote ? <p className="matchStartNote">{setupNote}</p> : null}
      <button
        className="button primary wide"
        onClick={onCreateMatch}
        data-testid="create-match"
        {...FIREFOX_DISABLED_STATE_RESET_PROPS}
        disabled={standardDeckCatalogBlocksStart || deckSelectionInvalid}
        title={
          standardDeckCatalogBlocksStart
            ? t("catalogBlocksStart")
            : deckSelectionInvalid
              ? t("deckSelectionInvalid")
              : undefined
        }
      >
        {gameMode === "ai_vs_ai" ? <Bot size={16} /> : <UserPlus size={16} />}
        {gameMode === "ai_vs_ai"
          ? t("watchSimulation")
          : isHumanVsHuman
            ? t("createLobby")
            : t("createMatch")}
      </button>
      <MatchStartAdvancedOptions
        rulesFormatId={rulesFormatId}
        useSecondaryDeckSlots={usesSecondaryDeckSelection({
          playMode,
          matchFormat,
          aiDeckPolicy,
          testSetupMode,
        })}
        isHumanVsHuman={isHumanVsHuman}
        isHumanVsAi={isHumanVsAi}
        isAiVsAi={gameMode === "ai_vs_ai"}
        isAiVsAiSeries={isAiVsAiSeries}
        hasAiOpponent={hasAiOpponent}
        matchCardPool={matchCardPool}
        traceRulesProfile={traceRulesProfile}
        humanAiSideSelection={humanAiSideSelection}
        countdownSeconds={countdownSeconds}
        isPublic={isPublic}
        playerClockMode={playerClockMode}
        playerClockMinutes={playerClockMinutes}
        playerClockGraceSeconds={playerClockGraceSeconds}
        playerClockDetailControlsDisabled={playerClockDetailControlsDisabled}
        seed={seed}
        aiTraceStartMode={aiTraceStartMode}
        testSetupMode={testSetupMode}
        runnerDifficulty={runnerDifficulty}
        corpDifficulty={corpDifficulty}
        aiDeckPolicy={aiDeckPolicy}
        runnerSnapshots={runnerSnapshots}
        corpSnapshots={corpSnapshots}
        localDecks={localDecks}
        participantBRunnerDeckSource={participantBRunnerDeckSource}
        participantBCorpDeckSource={participantBCorpDeckSource}
        selectedParticipantBRunnerSnapshotId={
          selectedParticipantBRunnerSnapshotId
        }
        selectedParticipantBCorpSnapshotId={selectedParticipantBCorpSnapshotId}
        selectedParticipantBRunnerLocalDeckId={
          selectedParticipantBRunnerLocalDeckId
        }
        selectedParticipantBCorpLocalDeckId={
          selectedParticipantBCorpLocalDeckId
        }
        aiSlotDisabled={aiSlotDisabled}
        onCountdownSeconds={onCountdownSeconds}
        onIsPublic={onIsPublic}
        onTraceRulesProfile={onTraceRulesProfile}
        onPlayerClockMode={onPlayerClockMode}
        onPlayerClockMinutes={onPlayerClockMinutes}
        onPlayerClockGraceSeconds={onPlayerClockGraceSeconds}
        onSeed={onSeed}
        onAiTraceStartMode={onAiTraceStartMode}
        onTestSetupMode={onTestSetupMode}
        onRunnerDifficulty={onRunnerDifficulty}
        onCorpDifficulty={onCorpDifficulty}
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
    </div>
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
